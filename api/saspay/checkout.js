// TontinePro — création d'une session de paiement SasPay (serveur uniquement)
const API = 'https://api.saspay.me/api/v1';
const { config } = require('../_config');

function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function sbHeaders(key) {
  return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const cfg = await config();
  const secret = cfg.secret;
  const sbUrl = cfg.sbUrl;
  const sbKey = cfg.sbKey;
  const sbAnon = cfg.sbAnon;
  if (!secret || !sbUrl || !sbKey || !sbAnon) {
    return json(res, 500, { error: 'configuration_incomplete', message: 'Variables SasPay ou Supabase manquantes.' });
  }

  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'non_connecte' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  let cotisationId = String(body.cotisation_id || '');

  // 1. Vérifier l'utilisateur connecté
  const uRes = await fetch(sbUrl + '/auth/v1/user', {
    headers: { apikey: sbAnon, Authorization: 'Bearer ' + token }
  });
  if (!uRes.ok) return json(res, 401, { error: 'session_invalide' });
  const user = await uRes.json();

  // 1bis. Sans cotisation existante : la créer pour le tour demandé (paiement d'une case du carnet)
  if (!cotisationId) {
    const tontineId = String(body.tontine_id || '');
    const tour = parseInt(body.tour, 10) || 0;
    if (!tontineId || tour < 1) return json(res, 400, { error: 'cotisation_manquante' });
    const tRes = await fetch(sbUrl + '/rest/v1/tontines?id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: sbHeaders(sbKey) });
    const tArr = await tRes.json();
    const t = Array.isArray(tArr) ? tArr[0] : null;
    if (!t) return json(res, 404, { error: 'tontine_introuvable' });
    const mRes = await fetch(sbUrl + '/rest/v1/tontine_membres?tontine_id=eq.' + encodeURIComponent(tontineId) + '&select=*', { headers: sbHeaders(sbKey) });
    const mArr = await mRes.json();
    const membres = Array.isArray(mArr) ? mArr : [];
    const membre = membres.filter(function (m) { return m.user_id === user.id; })[0];
    if (!membre && t.admin_id !== user.id) return json(res, 403, { error: 'non_membre' });
    const membreId = (membre && membre.id) || (membres[0] && membres[0].id) || null;
    const exRes = await fetch(sbUrl + '/rest/v1/cotisations?tontine_id=eq.' + encodeURIComponent(tontineId) + '&tour=eq.' + tour + '&select=*', { headers: sbHeaders(sbKey) });
    const ex = (await exRes.json()) || [];
    const deja = (Array.isArray(ex) ? ex : []).filter(function (x) { return x.statut === 'paye'; })[0];
    if (deja) return json(res, 409, { error: 'deja_payee' });
    let row = (Array.isArray(ex) ? ex : [])[0];
    if (!row) {
      const iRes = await fetch(sbUrl + '/rest/v1/cotisations', {
        method: 'POST',
        headers: Object.assign({}, sbHeaders(sbKey), { Prefer: 'return=representation' }),
        body: JSON.stringify({ tontine_id: tontineId, membre_id: membreId, user_id: user.id, tour: tour, montant: Number(t.montant) || 0, statut: 'en_attente' })
      });
      const iTxt = await iRes.text();
      let iJson = null; try { iJson = JSON.parse(iTxt); } catch (e) {}
      if (!iRes.ok || !iJson || !iJson[0]) return json(res, 400, { error: 'cotisation_refusee', detail: String(iTxt).slice(0, 220) });
      row = iJson[0];
    }
    cotisationId = row.id;
  }

  // 2. Lire la cotisation (clé service)
  const cRes = await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId) + '&select=*', { headers: sbHeaders(sbKey) });
  const rows = await cRes.json();
  const cot = Array.isArray(rows) ? rows[0] : null;
  if (!cot) return json(res, 404, { error: 'cotisation_introuvable' });
  if (cot.statut === 'paye') return json(res, 409, { error: 'deja_payee' });
  if (cot.user_id && user.id && cot.user_id !== user.id) return json(res, 403, { error: 'non_autorise' });

  const montant = Number(cot.montant) || 0;
  if (montant < 100) return json(res, 400, { error: 'montant_invalide' });

  const origin = req.headers.origin || ('https://' + (req.headers.host || 'tontine-pro-pi.vercel.app'));

  // 3. Créer la session de checkout SasPay
  const payload = {
    amount: montant.toFixed(2),
    currency: 'XOF',
    country: 'BJ',
    description: 'Cotisation TontinePro',
    customer_email: (user.email || 'membre@tontinepro.app'),
    customer_name: (user.user_metadata && user.user_metadata.nom) || (user.email || 'Membre TontinePro'),
    return_url: origin + '/espace?paiement=' + encodeURIComponent(cotisationId),
    metadata: { cotisation_id: cotisationId, tontine_id: cot.tontine_id || null, user_id: user.id || null }
  };

  const sRes = await fetch(API + '/checkout-sessions/', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });
  const sTxt = await sRes.text();
  let sess;
  try { sess = JSON.parse(sTxt); } catch (e) { sess = null; }
  if (!sRes.ok || !sess || !sess.id) {
    return json(res, 502, { error: 'saspay_refus', status: sRes.status, detail: sTxt.slice(0, 400) });
  }

  // 4. Mémoriser la session sur la cotisation
  await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId), {
    method: 'PATCH',
    headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
    body: JSON.stringify({ saspay_session_id: sess.id, saspay_status: sess.status || 'PENDING' })
  });

  return json(res, 200, {
    ok: true,
    session_id: sess.id,
    checkout_url: sess.checkout_url,
    amount: sess.amount,
    currency: sess.currency
  });
};
