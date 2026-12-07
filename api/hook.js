// TontinePro — notifications SasPay (endpoint autonome)
// Deux contrôles : signature HMAC si le secret est configuré, puis vérification
// serveur à serveur du paiement auprès de SasPay avant de valider la case.
const crypto = require('crypto');

function repondre(res, code, objet) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(objet));
}

function signatureValide(brut, entetes, secret) {
  const recu = String(entetes['x-webhook-signature'] || entetes['x-saspay-signature'] || '').replace(/^sha256=/, '').toLowerCase();
  const horodatage = String(entetes['x-webhook-timestamp'] || '');
  if (!recu || !horodatage) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - parseInt(horodatage, 10));
  if (!isFinite(age) || age > 300) return false;
  const attendu = crypto.createHmac('sha256', secret).update(horodatage + '.' + brut, 'utf8').digest('hex');
  if (recu.length !== attendu.length) return false;
  return crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu));
}

async function paiementConfirme(session, secret) {
  if (!session || !secret) return null;
  const r = await fetch('https://api.saspay.me/api/v1/checkout-sessions/' + encodeURIComponent(session) + '/', {
    headers: { Authorization: 'Bearer ' + secret, Accept: 'application/json' }
  });
  if (!r.ok) return null;
  let s = null;
  try { s = await r.json(); } catch (e) { return null; }
  const d = (s && s.data) ? s.data : s;
  const statut = String((d && d.status) || '').toUpperCase();
  const txStatut = String((d && d.transaction && d.transaction.status) || '').toUpperCase();
  if (statut === 'PAID' || statut === 'SUCCESS' || statut === 'COMPLETED' || statut === 'SUCCEEDED') return true;
  if (txStatut === 'SUCCESS' || txStatut === 'PAID' || txStatut === 'SUCCEEDED') return true;
  return false;
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') { repondre(res, 200, { ok: true, service: 'tontinepro-hook' }); return; }

    let brut = '';
    if (typeof req.body === 'string') brut = req.body;
    else if (req.body && typeof req.body === 'object') brut = JSON.stringify(req.body);
    else {
      const morceaux = [];
      for await (const m of req) morceaux.push(m);
      brut = Buffer.concat(morceaux).toString('utf8');
    }

    const secretHook = process.env.SASPAY_WEBHOOK_SECRET || '';
    if (secretHook && !signatureValide(brut, req.headers || {}, secretHook)) {
      repondre(res, 401, { ok: false, error: 'signature_invalide' });
      return;
    }

    let p = {};
    try { p = JSON.parse(brut || '{}'); } catch (e) { p = {}; }

    const evenement = String(p.event || p.type || '');
    const d = p.data || p.payload || p;
    const meta = (d && (d.metadata || (d.transaction && d.transaction.metadata))) || {};
    let cotisation = meta.cotisation_id || (d && d.cotisation_id) || null;
    const session = (d && (d.id || d.session_id || d.checkout_session_id)) || null;

    // Retraits : SasPay approuve et verse automatiquement ; on suit son evenement.
    const retraitId = (meta && meta.retrait_id) || null;
    if (retraitId) {
      const ev = String(evenement || '');
      const verseR = /reussi|réussi|success|succes|succès|verse|versé|effectue|effectué|completed/i.test(ev);
      const echecR = /echou|échou|echec|échec|annul|cancel|fail|refus|expire/i.test(ev);
      const approuveR = /approuv/i.test(ev);
      let statutR = null;
      if (verseR) statutR = 'verse';
      else if (echecR) statutR = 'rejete';
      else if (approuveR) statutR = 'approuve';
      if (statutR) {
        const cleR = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
        const urlR = process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co';
        if (cleR) {
          await fetch(urlR + '/rest/v1/retraits?id=eq.' + encodeURIComponent(retraitId), {
            method: 'PATCH',
            headers: { apikey: cleR, Authorization: 'Bearer ' + cleR, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ statut: statutR })
          });
        }
        repondre(res, 200, { ok: true, retrait: retraitId, statut: statutR });
        return;
      }
    }


    const url = process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co';
    const cle = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
    const secretSaspay = process.env.SASPAY_SECRET_KEY || '';

    const echec = /echou|échou|echec|échec|annul|cancel|fail|refus|expire|created|cr��ée|cree|pending|attente/i.test(evenement);
    const succes = /success|succes|succès|paid|paye|payé|reussi|réussi|completed|complete|effectue|effectué/i.test(evenement);
    const paye = succes && !echec;
    if (!paye || !cle) { repondre(res, 200, { ok: true, recu: evenement || 'sans_event', cotisation: cotisation || null }); return; }

    const entetes = { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json', Prefer: 'return=minimal' };

    if (!cotisation && session) {
      const rech = await fetch(url + '/rest/v1/cotisations?saspay_session_id=eq.' + encodeURIComponent(session) + '&select=id', { headers: { apikey: cle, Authorization: 'Bearer ' + cle } });
      if (rech.ok) {
        const liste = await rech.json();
        if (Array.isArray(liste) && liste.length) cotisation = liste[0].id;
      }
    }
    if (!cotisation) { repondre(res, 200, { ok: true, recu: evenement, cotisation: null }); return; }

    // Contrôle serveur à serveur : la session doit être réellement payée chez SasPay.
    // Si la notification ne porte pas l'identifiant de session, on reprend celui enregistré.
    let sessionControle = session;
    if (!sessionControle) {
      const cRes = await fetch(url + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisation) + '&select=saspay_session_id', { headers: { apikey: cle, Authorization: 'Bearer ' + cle } });
      if (cRes.ok) {
        const rows = await cRes.json();
        sessionControle = (Array.isArray(rows) && rows[0] && rows[0].saspay_session_id) || null;
      }
    }
    const verifie = await paiementConfirme(sessionControle, secretSaspay);
    if (verifie !== true) {
      repondre(res, 202, { ok: true, en_attente: 'paiement_non_confirme', cotisation: cotisation });
      return;
    }

    const adresse = url + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisation);
    const corps = { statut: 'paye', saspay_status: 'PAID', paye_le: new Date().toISOString() };
    let r = await fetch(adresse, { method: 'PATCH', headers: entetes, body: JSON.stringify(corps) });
    let txt = await r.text();
    if (!r.ok) {
      r = await fetch(adresse, { method: 'PATCH', headers: entetes, body: JSON.stringify({ statut: 'paye', saspay_status: 'PAID' }) });
      txt = await r.text();
    }
    repondre(res, 200, { ok: r.ok, cotisation: cotisation, statut_http: r.status, detail: String(txt).slice(0, 200) });
  } catch (e) {
    repondre(res, 200, { ok: true, traite: false });
  }
};
