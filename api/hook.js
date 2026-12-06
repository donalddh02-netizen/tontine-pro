// TontinePro - notifications SasPay (endpoint autonome)
module.exports = async function handler(req, res) {
  function repondre(code, objet) {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(objet));
  }

  try {
    if (req.method !== 'POST') { repondre(200, { ok: true, service: 'tontinepro-hook' }); return; }

    let brut = '';
    if (typeof req.body === 'string') brut = req.body;
    else if (req.body && typeof req.body === 'object') brut = JSON.stringify(req.body);
    else {
      const morceaux = [];
      for await (const m of req) morceaux.push(m);
      brut = Buffer.concat(morceaux).toString('utf8');
    }

    let p = {};
    try { p = JSON.parse(brut || '{}'); } catch (e) { p = {}; }

    const evenement = String(p.event || p.type || '');
    const d = p.data || p.payload || p;
    const meta = (d && (d.metadata || (d.transaction && d.transaction.metadata))) || {};
    let cotisation = meta.cotisation_id || (d && d.cotisation_id) || null;
    const session = (d && (d.id || d.session_id || d.checkout_session_id)) || null;

    const url = process.env.SUPABASE_URL || 'https://hrbgnzmrlimwfszaphve.supabase.co';
    const cle = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

    const echec = /echou|échou|echec|échec|annul|cancel|fail|refus|expire/i.test(evenement);
    const paye = !echec && !!evenement;

    if (!paye || !cle) {
      repondre(200, { ok: true, recu: evenement || 'sans_event', cotisation: cotisation || null });
      return;
    }

    const entetes = { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json', Prefer: 'return=minimal' };

    if (!cotisation && session) {
      const rech = await fetch(url + '/rest/v1/cotisations?saspay_session_id=eq.' + encodeURIComponent(session) + '&select=id', { headers: { apikey: cle, Authorization: 'Bearer ' + cle } });
      if (rech.ok) {
        const liste = await rech.json();
        if (Array.isArray(liste) && liste.length) cotisation = liste[0].id;
      }
    }

    if (!cotisation) { repondre(200, { ok: true, recu: evenement, cotisation: null }); return; }

    const adresse = url + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisation);

    let r = await fetch(adresse, { method: 'PATCH', headers: entetes, body: JSON.stringify({ statut: 'paye', saspay_status: 'PAID' }) });
    let txt = await r.text();
    if (!r.ok) {
      r = await fetch(adresse, { method: 'PATCH', headers: entetes, body: JSON.stringify({ statut: 'paye' }) });
      txt = await r.text();
    }
    repondre(200, { ok: r.ok, cotisation: cotisation, statut_http: r.status, detail: String(txt).slice(0, 200) });
  } catch (e) {
    repondre(200, { ok: true, traite: false });
  }
};
