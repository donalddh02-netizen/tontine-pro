// TontinePro — paiement d'une case du carnet : crée la cotisation puis ouvre SasPay
const { calculer, estAdmin } = require('./_frais');
function json(res, code, data) {
  res.status(code);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  const url = (process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co').replace(/\/$/, '');
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.SUPABASE_ANON_KEY || service;
  const saspay = process.env.SASPAY_SECRET_KEY;
  if (!service || !saspay) return json(res, 500, { error: 'configuration_incomplete' });

  const serv = { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' };
  let corps = req.body;
  if (typeof corps === 'string') { try { corps = JSON.parse(corps); } catch (e) { corps = {}; } }
  corps = corps || {};

  const jeton = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(corps.access_token || '');
  if (!jeton) return json(res, 401, { error: 'non_connecte' });

  const rUser = await fetch(url + '/auth/v1/user', { headers: { apikey: anon, Authorization: 'Bearer ' + jeton } });
  if (!rUser.ok) return json(res, 401, { error: 'non_connecte' });
  const user = await rUser.json();
  const admin = await estAdmin(url, service, user.id);

  const tontineId = String(corps.tontine_id || '');
  const tour = parseInt(corps.tour, 10) || 0;
  if (!tontineId || tour < 1) return json(res, 400, { error: 'parametres_invalides' });

  const tRes = await fetch(url + '/rest/v1/tontines?id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: serv });
  const tArr = await tRes.json();
  const t = Array.isArray(tArr) ? tArr[0] : null;
  if (!t) return json(res, 404, { error: 'tontine_introuvable' });
  const montant = Number(t.montant) || 0;
  if (montant < 100) return json(res, 400, { error: 'montant_invalide' });

  const mRes = await fetch(url + '/rest/v1/tontine_membres?tontine_id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: serv });
  const mArr = await mRes.json();
  const membres = Array.isArray(mArr) ? mArr : [];
  let membre = membres.filter(function (m) { return m.user_id === user.id; })[0];
  if (!membre && t.admin_id !== user.id) return json(res, 403, { error: 'non_membre' });
  const membreId = (membre && membre.id) || (membres[0] && membres[0].id) || null;

  const exRes = await fetch(url + '/rest/v1/cotisations?tontine_id=eq.' + encodeURIComponent(tontineId) + '&tour=eq.' + tour + '&select=*', { headers: serv });
  const ex = await exRes.json();
  const liste = Array.isArray(ex) ? ex : [];
  if (liste.filter(function (x) { return x.statut === 'paye'; }).length) return json(res, 409, { error: 'deja_payee' });

  const f = calculer(montant, admin);

  let cot = liste[0];
  if (!cot) {
    const iRes = await fetch(url + '/rest/v1/cotisations', {
      method: 'POST',
      headers: Object.assign({}, serv, { Prefer: 'return=representation' }),
      body: JSON.stringify({ tontine_id: tontineId, membre_id: membreId, tour: tour, montant: f.base, statut: 'en_attente' })
    });
    const iTxt = await iRes.text();
    let iJson = null;
    try { iJson = JSON.parse(iTxt); } catch (e) {}
    if (!iRes.ok || !iJson || !iJson[0]) return json(res, 400, { error: 'cotisation_refusee', detail: String(iTxt).slice(0, 220) });
    cot = iJson[0];
  }

  const origine = req.headers.origin || ('https://' + (req.headers.host || 'tontine-pro-pi.vercel.app'));
  const charge = {
    amount: f.total.toFixed(2),
    currency: 'XOF',
    country: 'BJ',
    fee_charge_mode: 'DEDUCTED',
    description: 'Cotisation ' + (t.nom || 'TontinePro') + ' n' + tour + ' (' + f.base + ' F + ' + f.frais + ' F de frais ' + (admin ? 'SasPay' : 'de service') + ')',
    customer_email: user.email || 'membre@tontinepro.app',
    customer_name: (user.user_metadata && user.user_metadata.nom) || user.email || 'Membre TontinePro',
    return_url: origine + '/espace?paiement=' + encodeURIComponent(cot.id),
    metadata: { cotisation_id: cot.id, tontine_id: tontineId, user_id: user.id, tour: tour, montant_base: f.base, frais: f.frais, montant_total: f.total, part_saspay: f.partSaspay, admin: admin }
  };

  const sRes = await fetch('https://api.saspay.me/api/v1/checkout-sessions/', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + saspay, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(charge)
  });
  const sTxt = await sRes.text();
  let sess = null;
  try { sess = JSON.parse(sTxt); } catch (e) {}
  const donnees = (sess && sess.data) ? sess.data : sess;
  if (!sRes.ok || !donnees || !donnees.id) return json(res, 502, { error: 'saspay_refus', status: sRes.status, detail: String(sTxt).slice(0, 260) });

  const lien = donnees.checkout_url || donnees.payment_url || donnees.url || null;
  await fetch(url + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cot.id), {
    method: 'PATCH',
    headers: Object.assign({}, serv, { Prefer: 'return=minimal' }),
    body: JSON.stringify({ saspay_session_id: donnees.id, saspay_status: 'PENDING', statut: 'en_attente' })
  });

  return json(res, 200, { ok: true, cotisation_id: cot.id, checkout_url: lien, montant: f.base, frais: f.frais, total: f.total });
};
