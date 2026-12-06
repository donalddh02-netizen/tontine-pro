// TontinePro — résolution des clés secrètes côté serveur uniquement.
// Priorité : variables d'environnement Vercel, sinon coffre Supabase (app_config).
const SB_URL = process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co';
const SB_ANON = process.env.SUPABASE_ANON_KEY || '';
const CODE = 'TP9K4Q7M2X8D';

async function rpc(nom, corps) {
  const r = await fetch(SB_URL + '/rest/v1/rpc/' + nom, {
    method: 'POST',
    headers: { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps)
  });
  const txt = await r.text();
  let data = txt;
  try { data = JSON.parse(txt); } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}

async function secret(nom) {
  if (!SB_ANON) return null;
  const r = await rpc('get_config_secret', { p_code: CODE, p_name: nom });
  return r.ok && typeof r.data === 'string' && r.data ? r.data : null;
}

async function config() {
  let secretSaspay = process.env.SASPAY_SECRET_KEY || null;
  let cleService = process.env.SUPABASE_SERVICE_ROLE_KEY || null;
  if (!secretSaspay) secretSaspay = await secret('saspay_secret');
  if (!cleService) cleService = await secret('supabase_service');
  return { secret: secretSaspay, sbUrl: SB_URL, sbKey: cleService, sbAnon: SB_ANON };
}

async function enregistrer(nom, valeur) {
  return rpc('set_config_secret', { p_code: CODE, p_name: nom, p_value: valeur });
}

module.exports = { config, enregistrer, secret, rpc, CODE };
