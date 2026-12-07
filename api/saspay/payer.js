// TontinePro — paiement d'une cotisation par SasPay (création + session)
const API = 'https://api.saspay.me/api/v1';
const { config } = require('../_config');
const { calculer } = require('../_frais');

function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
function h(key) { return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }; }

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const cfg = await config();
  const secret = cfg.secret, sbUrl = cfg.sbUrl, sbKey = cfg.sbKey, sbAnon = cfg.sbAnon;
  if (!secret || !sbUrl || !sbKey || !sbAnon) return json(res, 500, { error: 'configuration_incomplete' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'non_connecte' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  const tontineId = String(b.tontine_id || '');
  const tour = parseInt(b.tour, 10) || 0;
  if (!tontineId || tour < 1) return json(res, 400, { error: 'parametres_invalides' });

  const uRes = await fetch(sbUrl + '/auth/v1/user', { headers: { apikey: sbAnon, Authorization: 'Bearer ' + token } });
  if (!uRes.ok) return json(res, 401, { error: 'non_connecte' });
  const user = await uRes.json();

  const tRes = await fetch(sbUrl + '/rest/v1/tontines?id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: h(sbKey) });
  const tRows = await tRes.json();
  const t = Array.isArray(tRows) ? tRows[0] : null;
  if (!t) return json(res, 404, { error: 'tontine_introuvable' });
  const montant = Number(t.montant) || 0;
  if (montant < 100) return json(res, 400, { error: 'montant_invalide' });

  const mRes = await fetch(sbUrl + '/rest/v1/tontine_membres?tontine_id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: h(sbKey) });
  const membres = await mRes.json();
  const membre = (Array.isArray(membres) ? membres : []).filter(function (m) { return m.user_id === user.id; })[0];
  if (!membre && t.admin_id !== user.id) return json(res, 403, { error: 'non_membre' });
  const membreId = (membre && membre.id) || ((Array.isArray(membres) && membres[0] && membres[0].id) || null);

  const cRes = await fetch(sbUrl + '/rest/v1/cotisations?tontine_id=eq.' + encodeURIComponent(tontineId) + '&tour=eq.' + tour + '&select=*', { headers: h(sbKey) });
  const ex = (await cRes.json()) || [];
  const deja = (Array.isArray(ex) ? ex : []).filter(function (x) { return x.statut === 'paye'; })[0];
  if (deja) return json(res, 409, { error: 'deja_payee' });

  let cot = (Array.isArray(ex) ? ex : [])[0];
  if (!cot) {
    const iRes = await fetch(sbUrl + '/rest/v1/cotisations', {
      method: 'POST',
      headers: Object.assign({}, h(sbKey), { Prefer: 'return=representation' }),
      body: JSON.stringify({ tontine_id: tontineId, membre_id: membreId, user_id: user.id, tour: tour, montant: montant, statut: 'en_attente' })
    });
    const iTxt = await iRes.text();
    let iJson = null; try { iJson = JSON.parse(iTxt); } catch (e) {}
    if (!iRes.ok || !iJson || !iJson[0]) return json(res, 400, { error: 'cotisation_refusee', detail: String(iTxt).slice(0, 250) });
    cot = iJson[0];
  }

  const origin = req.headers.origin || ('https://' + (req.headers.host || 'tontine-pro-pi.vercel.app'));
  const f = calculer(montant);
  const payload = {
    amount: f.total.toFixed(2), currency: 'XOF', country: 'BJ', fee_charge_mode: 'DEDUCTED',
    description: 'Cotisation ' + (t.nom || 'TontinePro') + ' n°' + tour + ' (' + f.base + ' F + ' + f.frais + ' F de frais de service)',
    customer_email: user.email || 'membre@tontinepro.app',
    customer_name: (user.user_metadata && user.user_metadata.nom) || user.email || 'Membre TontinePro',
    return_url: origin + '/espace?paiement=' + encodeURIComponent(cot.id),
    metadata: { cotisation_id: cot.id, tontine_id: tontineId, user_id: user.id, tour: tour, montant_base: f.base, frais: f.frais, montant_total: f.total, part_saspay: f.partSaspay }
  };
  const sRes = await fetch(API + '/checkout-sessions/', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });
  const sTxt = await sRes.text();
  let sess = null; try { sess = JSON.parse(sTxt); } catch (e) {}
  if (!sRes.ok || !sess || !sess.id) return json(res, 502, { error: 'saspay_refus', status: sRes.status, detail: String(sTxt).slice(0, 300) });

  const url = sess.checkout_url || sess.payment_url || sess.url || (sess.data && (sess.data.checkout_url || sess.data.payment_url)) || null;
  await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cot.id), {
    method: 'PATCH',
    headers: Object.assign({}, h(sbKey), { Prefer: 'return=minimal' }),
    body: JSON.stringify({ saspay_session_id: sess.id, saspay_status: 'PENDING', statut: 'en_attente' })
  });

  return json(res, 200, { ok: true, cotisation_id: cot.id, checkout_url: url, montant: f.base, frais: f.frais, total: f.total });
};
