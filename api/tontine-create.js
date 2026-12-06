// TontinePro — création d'une tontine individuelle côté serveur (contourne les règles RLS)
function json(res, code, data) {
  res.status(code);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  const url = process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co';
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!cle) return json(res, 500, { error: 'configuration_incomplete' });

  const entetes = { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' };
  let corps = req.body;
  if (typeof corps === 'string') { try { corps = JSON.parse(corps); } catch (e) { corps = {}; } }
  corps = corps || {};

  let jeton = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!jeton && corps.access_token) jeton = String(corps.access_token);
  if (!jeton) return json(res, 401, { error: 'non_connecte' });

  const anon = process.env.SUPABASE_ANON_KEY || cle;
  let rUser = await fetch(url + '/auth/v1/user', { headers: { apikey: anon, Authorization: 'Bearer ' + jeton } });
  if (!rUser.ok) rUser = await fetch(url + '/auth/v1/user', { headers: { apikey: cle, Authorization: 'Bearer ' + jeton } });
  if (!rUser.ok) return json(res, 401, { error: 'non_connecte' });
  const user = await rUser.json();

  const nom = String(corps.nom || '').trim();
  const montant = parseInt(corps.montant, 10) || 0;
  const nb = parseInt(corps.nb_paiements, 10) || 0;
  const frequence = String(corps.frequence || 'quotidien');
  const momo = String(corps.momo || '').trim();
  const whatsapp = String(corps.whatsapp || '').trim();
  const debut = corps.date_debut ? String(corps.date_debut) : null;

  if (!nom || montant < 100 || nb < 2) return json(res, 400, { error: 'donnees_invalides' });

  const ligne = {
    nom: nom, montant: montant, frequence: frequence, nb_membres: 1, nb_paiements: nb,
    admin_id: user.id, type: 'individuelle', statut: 'active', plan: 'Gratuit'
  };
  if (debut) { ligne.date_debut = debut; }

  let r = await fetch(url + '/rest/v1/tontines', {
    method: 'POST',
    headers: Object.assign({}, entetes, { Prefer: 'return=representation' }),
    body: JSON.stringify(ligne)
  });
  if (!r.ok) {
    const t = await r.text();
    if (debut && /column|date_debut/i.test(t)) {
      delete ligne.date_debut;
      r = await fetch(url + '/rest/v1/tontines', {
        method: 'POST',
        headers: Object.assign({}, entetes, { Prefer: 'return=representation' }),
        body: JSON.stringify(ligne)
      });
    } else {
      return json(res, 400, { error: 'insertion_refusee', detail: String(t).slice(0, 300) });
    }
  }
  if (!r.ok) return json(res, 400, { error: 'insertion_refusee', detail: String(await r.text()).slice(0, 300) });
  const tontine = (await r.json())[0];

  await fetch(url + '/rest/v1/tontine_membres', {
    method: 'POST',
    headers: Object.assign({}, entetes, { Prefer: 'return=minimal' }),
    body: JSON.stringify({ tontine_id: tontine.id, user_id: user.id, nom: nom, telephone: momo || whatsapp || null, position: 1 })
  });

  return json(res, 200, { ok: true, tontine: tontine });
};
