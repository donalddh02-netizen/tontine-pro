// TontinePro — enregistrement des clés secrètes (page /admin-cle, protégée par code)
const { enregistrer, config, CODE } = require('./_config');

function json(res, code, data) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  if (String(body.code || '').trim().toUpperCase() !== CODE) {
    return json(res, 403, { error: 'code_invalide' });
  }

  const saspay = String(body.saspay || '').trim();
  const service = String(body.service || '').trim();
  if (!saspay && !service) return json(res, 400, { error: 'rien_a_enregistrer' });
  if (saspay && !/^sk_(live|test)_/.test(saspay)) {
    return json(res, 400, { error: 'cle_saspay_invalide', message: 'La clé SasPay doit commencer par sk_live_ ou sk_test_.' });
  }

  const faits = [];
  if (saspay) {
    const r = await enregistrer('saspay_secret', saspay);
    if (!r.ok) return json(res, 502, { error: 'stockage_refuse', detail: r.data });
    faits.push('saspay');
  }
  if (service) {
    const r = await enregistrer('supabase_service', service);
    if (!r.ok) return json(res, 502, { error: 'stockage_refuse', detail: r.data });
    faits.push('supabase');
  }

  // Contrôle immédiat de la clé SasPay enregistrée
  let saspayOk = null, saspayDetail = null;
  const cfg = await config();
  if (cfg.secret) {
    try {
      const t = await fetch('https://api.saspay.me/api/v1/merchant-balances/?page=1&page_size=1', {
        headers: { Authorization: 'Bearer ' + cfg.secret, Accept: 'application/json' }
      });
      saspayOk = t.ok;
      saspayDetail = t.ok ? 'cle_valide' : ('refus_' + t.status);
    } catch (e) { saspayDetail = 'reseau'; }
  }

  return json(res, 200, { ok: true, enregistres: faits, saspay: saspayDetail, pret: Boolean(cfg.secret && cfg.sbKey) });
};
