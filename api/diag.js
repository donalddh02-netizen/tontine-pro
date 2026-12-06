// TontinePro — diagnostic de configuration (aucun secret affiché)
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anon = process.env.SUPABASE_ANON_KEY || '';
  function claims(k) {
    try {
      const p = JSON.parse(Buffer.from(k.split('.')[1], 'base64').toString('utf8'));
      return { role: p.role, ref: p.ref, exp: p.exp };
    } catch (e) { return null; }
  }
  let rest = null, restBody = null;
  try {
    const r = await fetch(url + '/rest/v1/tontines?select=id&limit=1', {
      headers: { apikey: service, Authorization: 'Bearer ' + service }
    });
    rest = r.status;
    restBody = String(await r.text()).slice(0, 120);
  } catch (e) { rest = 'erreur: ' + e.message; }
  res.end(JSON.stringify({
    url_hote: url.replace(/^https?:\/\//, ''),
    service_role: claims(service),
    anon_role: claims(anon),
    rest_service: rest,
    rest_detail: restBody
  }));
};
