// TontinePro — décaissement automatique du retrait via SasPay
// L'admin n'a plus à valider : la demande part chez SasPay dès son enregistrement.
const API = 'https://api.saspay.me/api/v1';
const { estAdmin } = require('../_frais');
const METHODES = { 'MTN MoMo': 'mtn_bj', 'Moov Money': 'moov_bj', 'Celtiis Cash': 'celtiis_bj' };
// Barème réel de décaissement SasPay Bénin (frais ajoutés, minimum appliqué).
const COUT_DECAISSEMENT = {
  mtn_bj: { pct: 2.2, fixe: 50, mini: 52, seuil: 100 },
  moov_bj: { pct: 2.3, fixe: 50, mini: 52, seuil: 200 },
  celtiis_bj: { pct: 3.0, fixe: 50, mini: 80, seuil: 1000 }
};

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

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'non_connecte' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const retraitId = String(body.retrait_id || '');
  if (!retraitId) return json(res, 400, { error: 'retrait_manquant' });

  // 1. Utilisateur connecté
  const uRes = await fetch(sbUrl + '/auth/v1/user', { headers: { apikey: sbAnon, Authorization: 'Bearer ' + token } });
  if (!uRes.ok) return json(res, 401, { error: 'session_invalide' });
  const user = await uRes.json();
  const admin = await estAdmin(sbUrl, sbKey, user.id);

  // 2. Demande de retrait
  const rRes = await fetch(sbUrl + '/rest/v1/retraits?id=eq.' + encodeURIComponent(retraitId) + '&select=*', { headers: sbHeaders(sbKey) });
  const rows = await rRes.json();
  const ret = Array.isArray(rows) ? rows[0] : null;
  if (!ret) return json(res, 404, { error: 'retrait_introuvable' });
  if (ret.user_id && user.id && ret.user_id !== user.id) return json(res, 403, { error: 'non_autorise' });
  if (ret.statut !== 'en_attente') return json(res, 409, { error: 'deja_traite', statut: ret.statut });

  const montant = Math.round(Number(ret.montant) || 0);
  if (montant < 100) return json(res, 400, { error: 'montant_invalide', message: 'Le retrait minimum est de 100 FCFA.' });

  // 3. Solde réellement disponible
  // Les cotisations ne portent pas l'utilisateur : on passe par ses fiches de membre.
  const mRes = await fetch(sbUrl + '/rest/v1/tontine_membres?user_id=eq.' + encodeURIComponent(user.id) + '&select=id', { headers: sbHeaders(sbKey) });
  const mesMembres = await mRes.json();
  const mesIds = (Array.isArray(mesMembres) ? mesMembres : []).map(m => m && m.id).filter(Boolean);
  let total = 0;
  if (mesIds.length) {
    const filtre = mesIds.map(x => encodeURIComponent(x)).join(',');
    const cotRes = await fetch(sbUrl + '/rest/v1/cotisations?membre_id=in.(' + filtre + ')&statut=eq.paye&select=montant', { headers: sbHeaders(sbKey) });
    const cots = await cotRes.json();
    total = (Array.isArray(cots) ? cots : []).reduce((s, c) => s + (Number(c.montant) || 0), 0);
  }
  const retRes = await fetch(sbUrl + '/rest/v1/retraits?user_id=eq.' + encodeURIComponent(user.id) + '&select=id,montant,statut,created_at', { headers: sbHeaders(sbKey) });
  const rets = await retRes.json();
  // La demande en cours ne doit pas se bloquer elle-même : on l'exclut du calcul.
  // Une demande restée "en_attente" plus de 30 minutes est considérée comme abandonnée
  // et ne réserve plus le solde du client.
  const limiteAttente = Date.now() - 30 * 60 * 1000;
  const sorti = (Array.isArray(rets) ? rets : []).reduce((s, x) => {
    if (String(x.id) === retraitId) return s;
    const st = String(x.statut || '');
    const recent = x.created_at ? (Date.parse(x.created_at) > limiteAttente) : true;
    const reserve = st === 'verse' || st === 'approuve' || (st === 'en_attente' && recent);
    return s + (reserve ? (Number(x.montant) || 0) : 0);
  }, 0);
  const dispo = Math.max(0, total - sorti);
  if (montant > dispo) return json(res, 400, { error: 'solde_insuffisant', message: 'Solde insuffisant : ' + dispo + ' FCFA disponibles.', disponible: dispo });

  const methode = METHODES[String(ret.operateur || '').trim()];
  if (!methode) return json(res, 400, { error: 'operateur_inconnu', message: 'Opérateur non pris en charge par SasPay.' });

  // Seuil de versement de chaque réseau chez SasPay (Celtiis démarre à 1 000 F).
  const seuil = (COUT_DECAISSEMENT[methode] || {}).seuil || 200;
  if (montant < seuil) return json(res, 400, { error: 'montant_invalide', message: 'Le retrait minimum est de ' + seuil + ' FCFA pour cet opérateur.' });

  const msisdn = String(ret.numero || '').replace(/[^0-9]/g, '');
  if (msisdn.length < 8) return json(res, 400, { error: 'numero_invalide', message: 'Numéro de réception invalide.' });

  // Le client paie 5 % ; le super admin paie le coût réel. Dans les deux cas,
  // les frais ne peuvent pas être inférieurs au coût de décaissement de SasPay.
  const bareme = COUT_DECAISSEMENT[methode] || COUT_DECAISSEMENT.mtn_bj;
  const coutSaspay = Math.max(bareme.mini, Math.ceil(montant * bareme.pct / 100) + bareme.fixe);
  const frais = Math.min(admin ? coutSaspay : Math.max(Math.round(montant * 0.05), coutSaspay), Math.max(0, montant - 1));
  const net = montant - frais;

  const payload = {
    amount: net.toFixed(2),
    currency: 'XOF',
    country: 'BJ',
    customer: { phone: '+229' + msisdn.slice(-10), first_name: (user.user_metadata && user.user_metadata.nom) || '' },
    method: methode,
    recipient: { msisdn: msisdn },
    description: 'Retrait TontinePro ' + retraitId.slice(0, 8),
    metadata: { retrait_id: retraitId, user_id: user.id, montant_demande: montant, frais: frais, admin: admin },
    fee_charge_mode: 'ADD_ON'
  };

  // 4. Envoi chez SasPay (clé d'idempotence = identifiant du retrait)
  const pRes = await fetch(API + '/payouts/initialize/', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': retraitId },
    body: JSON.stringify(payload)
  });
  const pTxt = await pRes.text();
  let p = null;
  try { p = JSON.parse(pTxt); } catch (e) { p = null; }
  const d = (p && p.data) ? p.data : p;

  if (!pRes.ok) {
    const code = (p && (p.code || p.error && p.error.code)) || 'saspay_refus';
    let message = (p && (p.message || p.detail)) || '';
    if (!message && p && p.error && typeof p.error === 'object') {
      message = Object.keys(p.error).map(k => k + ' : ' + [].concat(p.error[k]).join(' ')).join(' · ');
    }
    const brut = String(pTxt || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (code === 'ip_not_whitelisted') message = "SasPay exige l'IP du serveur en liste blanche pour les retraits.";
    if (code === 'payout_not_enabled') message = "Les retraits SasPay ne sont pas encore activés sur le compte marchand.";
    // Toujours joindre la réponse brute : un refus sans libellé doit rester exploitable.
    message = (message ? message + ' ' : 'SasPay a refusé le retrait. ') + '[' + code + ' · HTTP ' + pRes.status + '] ' + (brut || 'réponse vide');
    // Le versement n'a pas abouti : la demande est rejetée pour ne plus bloquer le solde.
    await fetch(sbUrl + '/rest/v1/retraits?id=eq.' + encodeURIComponent(retraitId), {
      method: 'PATCH',
      headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
      body: JSON.stringify({ statut: 'a_valider', note: ('SasPay : ' + message).slice(0, 400) })
    });
    return json(res, 502, { error: 'saspay_refus', code, message, detail: brut, statut_http: pRes.status, statut_retrait: 'a_valider' });
  }

  const payoutId = (d && (d.id || d.payout_id || d.reference)) || null;
  const statutSaspay = String((d && (d.status || d.transaction && d.transaction.status)) || 'PENDING').toUpperCase();
  const verse = statutSaspay === 'SUCCESS';

  const nouvelleNote = ((ret.note || '') + ' | saspay:' + (payoutId || 'sans_id')).slice(0, 480);
  await fetch(sbUrl + '/rest/v1/retraits?id=eq.' + encodeURIComponent(retraitId), {
    method: 'PATCH',
    headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
    body: JSON.stringify({ statut: verse ? 'verse' : 'approuve', note: nouvelleNote })
  });

  try {
    await fetch(sbUrl + '/rest/v1/journal', {
      method: 'POST',
      headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
      body: JSON.stringify({ user_id: user.id, type: 'retrait', message: (verse ? 'Retrait versé' : 'Retrait approuvé par SasPay') + ' : ' + montant + ' FCFA (frais ' + frais + ' FCFA : ' + frais + ', net ' + net + ')', montant: net })
    });
  } catch (e) {}

  return json(res, 200, { ok: true, statut: verse ? 'verse' : 'approuve', payout_id: payoutId, statut_saspay: statutSaspay, montant: montant, net: net, frais: frais });
};
