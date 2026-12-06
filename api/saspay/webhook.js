// TontinePro - reception des notifications SasPay
const crypto = require('crypto');
const { config } = require('../_config');

function sbHeaders(key) {
  return { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
}

async function readRaw(req) {
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      res.status(200).json({ ok: true, service: 'tontinepro-webhook' });
      return;
    }

    const raw = await readRaw(req);
    const secret = process.env.SASPAY_WEBHOOK_SECRET;

    if (secret) {
      const header = req.headers['x-saspay-signature'] || req.headers['saspay-signature'] || '';
      const recu = String(header).replace(/^sha256=/, '');
      const attendu = crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
      const ok = recu.length === attendu.length && crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu));
      if (!ok) { res.status(401).json({ ok: false, error: 'signature_invalide' }); return; }
    }

    let payload = {};
    try { payload = JSON.parse(raw || '{}'); } catch (e) { payload = {}; }

    const event = payload.event || payload.type || '';
    const data = payload.data || payload.payload || payload;
    if (!/transaction\.success|payment\.succeeded|checkout\.(completed|paid)/i.test(String(event))) {
      res.status(200).json({ ok: true, ignored: event || 'sans_event' });
      return;
    }

    const cfg = await config();
    const meta = (data && (data.metadata || (data.transaction && data.transaction.metadata))) || {};
    const cotisationId = meta.cotisation_id || data.cotisation_id || null;
    if (!cfg.sbUrl || !cfg.sbKey || !cotisationId) {
      res.status(200).json({ ok: true, ignored: 'sans_cotisation' });
      return;
    }

    await fetch(cfg.sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId), {
      method: 'PATCH',
      headers: Object.assign(sbHeaders(cfg.sbKey), { Prefer: 'return=minimal' }),
      body: JSON.stringify({ statut: 'paye', saspay_status: 'PAID' })
    });

    res.status(200).json({ ok: true, cotisation: cotisationId });
  } catch (e) {
    res.status(200).json({ ok: true, traite: false, detail: String(e && e.message || e).slice(0, 120) });
  }
};
