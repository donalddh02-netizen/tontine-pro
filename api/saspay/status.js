// TontinePro — état d'une cotisation après retour de la page SasPay.
// Vérifie la session auprès de SasPay et valide la case si le paiement est confirmé.
function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
function h(key) { return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }; }

module.exports = async function handler(req, res) {
  try {
    const sbUrl = (process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co').replace(/\/$/, '');
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    const secret = process.env.SASPAY_SECRET_KEY;
    if (!sbKey) return json(res, 500, { error: 'configuration_incomplete' });

    const id = String((req.query && (req.query.cotisation_id || req.query.id)) || '').trim();
    if (!id) return json(res, 400, { error: 'cotisation_manquante' });

    const cRes = await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(id) + '&select=*', { headers: h(sbKey) });
    const rows = await cRes.json();
    const cot = Array.isArray(rows) ? rows[0] : null;
    if (!cot) return json(res, 404, { error: 'cotisation_introuvable' });
    if (cot.statut === 'paye') return json(res, 200, { statut: 'paye', source: 'base' });

    let paye = false;
    let statutSaspay = cot.saspay_status || null;
    if (secret && cot.saspay_session_id) {
      const sRes = await fetch('https://api.saspay.me/api/v1/checkout-sessions/' + encodeURIComponent(cot.saspay_session_id) + '/', {
        headers: { Authorization: 'Bearer ' + secret, Accept: 'application/json' }
      });
      let s = null;
      try { s = await sRes.json(); } catch (e) { s = null; }
      const d = (s && s.data) ? s.data : s;
      statutSaspay = String((d && d.status) || '').toUpperCase() || statutSaspay;
      const tx = String((d && d.transaction && d.transaction.status) || '').toUpperCase();
      paye = ['PAID', 'SUCCESS', 'SUCCEEDED', 'COMPLETED'].indexOf(statutSaspay) >= 0 || ['SUCCESS', 'PAID', 'SUCCEEDED'].indexOf(tx) >= 0;
    }

    if (paye) {
      await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: Object.assign({}, h(sbKey), { Prefer: 'return=minimal' }),
        body: JSON.stringify({ statut: 'paye', paye_le: new Date().toISOString(), saspay_status: 'PAID' })
      });
      return json(res, 200, { statut: 'paye', source: 'saspay', saspay_statut: statutSaspay });
    }

    return json(res, 200, { statut: cot.statut || 'en_attente', saspay_statut: statutSaspay, session: !!cot.saspay_session_id });
  } catch (e) {
    return json(res, 500, { error: 'erreur', detail: String(e && e.message || e).slice(0, 160) });
  }
};
