// TontinePro — réconciliation des cotisations avec SasPay
// Une cotisation payée chez SasPay mais restée "en attente" (webhook manqué,
// ancienne version du site) est marquée payée dès que la session est confirmée.
const API = 'https://api.saspay.me/api/v1';

function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
function h(key) {
  return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
  try {
    const sbUrl = (process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co').replace(/\/$/, '');
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    const sbAnon = process.env.SUPABASE_ANON_KEY || sbKey;
    const secret = process.env.SASPAY_SECRET_KEY;
    if (!sbKey) return json(res, 500, { error: 'configuration_incomplete' });

    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return json(res, 401, { error: 'non_connecte' });

    const uRes = await fetch(sbUrl + '/auth/v1/user', { headers: { apikey: sbAnon, Authorization: 'Bearer ' + token } });
    if (!uRes.ok) return json(res, 401, { error: 'session_invalide' });
    const user = await uRes.json();

    const mesMembres = await fetch(sbUrl + '/rest/v1/tontine_membres?user_id=eq.' + encodeURIComponent(user.id) + '&select=id', { headers: h(sbKey) });
    const listeMembres = await mesMembres.json();
    const mesIds = (Array.isArray(listeMembres) ? listeMembres : []).map(function (m) { return m && m.id; }).filter(Boolean);
    let enAttente = [];
    if (mesIds.length) {
      const filtre = mesIds.map(function (x) { return encodeURIComponent(x); }).join(',');
      const liste = await fetch(sbUrl + '/rest/v1/cotisations?membre_id=in.(' + filtre + ')&statut=neq.paye&select=id,montant,statut,saspay_session_id', { headers: h(sbKey) });
      const rows = await liste.json();
      enAttente = (Array.isArray(rows) ? rows : []).filter(function (c) { return c.saspay_session_id; });
    }

    const payees = [];
    for (const c of enAttente.slice(0, 10)) {
      if (!secret) break;
      const sRes = await fetch(API + '/checkout-sessions/' + encodeURIComponent(c.saspay_session_id) + '/', {
        headers: { Authorization: 'Bearer ' + secret, Accept: 'application/json' }
      });
      if (!sRes.ok) continue;
      let s = null;
      try { s = await sRes.json(); } catch (e) { s = null; }
      const d = (s && s.data) ? s.data : s;
      const statut = String((d && d.status) || '').toUpperCase();
      const tx = String((d && d.transaction && d.transaction.status) || '').toUpperCase();
      const paye = ['PAID', 'SUCCESS', 'SUCCEEDED', 'COMPLETED'].indexOf(statut) >= 0 || ['SUCCESS', 'PAID', 'SUCCEEDED'].indexOf(tx) >= 0;
      if (!paye) continue;
      const p = await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(c.id), {
        method: 'PATCH',
        headers: Object.assign({}, h(sbKey), { Prefer: 'return=minimal' }),
        body: JSON.stringify({ statut: 'paye', saspay_status: 'PAID', paye_le: new Date().toISOString() })
      });
      if (p.ok) payees.push({ id: c.id, montant: Number(c.montant) || 0 });
    }

    return json(res, 200, { ok: true, payees: payees, verifiees: enAttente.length });
  } catch (e) {
    return json(res, 500, { error: 'erreur', detail: String(e && e.message || e).slice(0, 160) });
  }
};
