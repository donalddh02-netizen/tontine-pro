// TontinePro — création d'une session de paiement SasPay (serveur uniquement)
const API = 'https://api.saspay.me/api/v1';
const mf = require('../_frais');

function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function sbHeaders(key) {
  return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  const secret = process.env.SASPAY_SECRET_KEY;
  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const sbAnon = process.env.SUPABASE_ANON_KEY;
  if (!secret || !sbUrl || !sbKey || !sbAnon) {
    return json(res, 500, { error: 'configuration_incomplete', message: 'Variables SasPay ou Supabase manquantes.' });
  }

  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'non_connecte' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const cotisationId = String(body.cotisation_id || '');
  if (!cotisationId) return json(res, 400, { error: 'cotisation_manquante' });

  // 1. Vérifier l'utilisateur connecté
  const uRes = await fetch(sbUrl + '/auth/v1/user', {
    headers: { apikey: sbAnon, Authorization: 'Bearer ' + token }
  });
  if (!uRes.ok) return json(res, 401, { error: 'session_invalide' });
  const user = await uRes.json();
  const admin = await mf.estAdmin(sbUrl, sbKey, user.id);

  // 2. Lire la cotisation (clé service)
  const cRes = await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId) + '&select=*', { headers: sbHeaders(sbKey) });
  const rows = await cRes.json();
  const cot = Array.isArray(rows) ? rows[0] : null;
  if (!cot) return json(res, 404, { error: 'cotisation_introuvable' });
  if (cot.statut === 'paye') return json(res, 409, { error: 'deja_payee' });
  if (cot.user_id && user.id && cot.user_id !== user.id) return json(res, 403, { error: 'non_autorise' });

  const fraisCalcul = mf.calculer(cot.montant, admin, true);
  const montant = Number(cot.montant) || 0;
  if (montant < 100) return json(res, 400, { error: 'montant_invalide' });

  const origin = req.headers.origin || ('https://' + (req.headers.host || 'tontine-pro-pi.vercel.app'));

  // 3. Créer la session de checkout SasPay
  const payload = {
    amount: fraisCalcul.total.toFixed(2),
    currency: 'XOF',
    country: 'BJ',
    fee_charge_mode: 'DEDUCTED',
    description: 'Cotisation TontinePro (' + fraisCalcul.base + ' F + ' + fraisCalcul.frais + ' F de frais ' + (admin ? 'SasPay' : 'de service') + ')',
    customer_email: (user.email || 'membre@tontinepro.app'),
    customer_name: (user.user_metadata && user.user_metadata.nom) || (user.email || 'Membre TontinePro'),
    return_url: origin + '/espace?paiement=' + encodeURIComponent(cotisationId),
    metadata: { cotisation_id: cotisationId, tontine_id: cot.tontine_id || null, user_id: user.id || null, montant_base: fraisCalcul.base, frais: fraisCalcul.frais, montant_total: fraisCalcul.total, part_saspay: fraisCalcul.partSaspay, admin: admin }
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
