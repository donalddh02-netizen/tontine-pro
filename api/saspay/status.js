// TontinePro — vérification d'un paiement SasPay et validation de la cotisation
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
  if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' });

  const cfg = await config();
  const secret = cfg.secret;
  const sbUrl = cfg.sbUrl;
  const sbKey = cfg.sbKey;
  if (!secret || !sbUrl || !sbKey) return json(res, 500, { error: 'configuration_incomplete' });

  const cotisationId = String((req.query && req.query.cotisation_id) || '');
  if (!cotisationId) return json(res, 400, { error: 'cotisation_manquante' });

  const cRes = await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId) + '&select=*', { headers: sbHeaders(sbKey) });
  const rows = await cRes.json();
  const cot = Array.isArray(rows) ? rows[0] : null;
  if (!cot) return json(res, 404, { error: 'cotisation_introuvable' });
  if (cot.statut === 'paye') return json(res, 200, { statut: 'paye', deja: true });
  if (!cot.saspay_session_id) return json(res, 200, { statut: cot.statut || 'en_attente', session: null });

  const sRes = await fetch(API + '/checkout-sessions/' + encodeURIComponent(cot.saspay_session_id) + '/status/', {
    headers: { Authorization: 'Bearer ' + secret, Accept: 'application/json' }
  });
  const sTxt = await sRes.text();
  let st;
  try { st = JSON.parse(sTxt); } catch (e) { st = null; }
  if (!sRes.ok || !st) return json(res, 502, { error: 'saspay_indisponible', detail: sTxt.slice(0, 300) });

  const paye = st.status === 'PAID' || st.transaction_status === 'SUCCESS';
  if (paye) {
    await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId), {
      method: 'PATCH',
      headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
      body: JSON.stringify({
        statut: 'paye',
        paye_le: new Date().toISOString(),
        saspay_status: st.status || 'PAID',
        saspay_transaction_id: st.transaction_id || null
      })
    });
    await fetch(sbUrl + '/rest/v1/journal', {
      method: 'POST',
      headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
      body: JSON.stringify([{ user_id: cot.user_id, type: 'paiement', message: 'Cotisation payée par SasPay', montant: cot.montant }])
    });
  } else {
    await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId), {
      method: 'PATCH',
      headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
      body: JSON.stringify({ saspay_status: st.status || 'PENDING' })
    });
  }

  return json(res, 200, { statut: paye ? 'paye' : 'en_attente', saspay: st.status, transaction: st.transaction_status || null });
};
