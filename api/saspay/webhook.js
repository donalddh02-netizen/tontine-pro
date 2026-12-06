// TontinePro — réception des webhooks SasPay (validation serveur à serveur)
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
  if (req.method !== 'POST') {
    res.status(200).setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, service: 'tontinepro-webhook' }));
    return;
  }

  const raw = await readRaw(req);
  const secretHook = process.env.SASPAY_WEBHOOK_SECRET;

  if (secretHook) {
    const header = req.headers['x-saspay-signature'] || req.headers['saspay-signature'] || '';
    const recu = String(header).replace(/^sha256=/, '');
    const attendu = crypto.createHmac('sha256', secretHook).update(raw, 'utf8').digest('hex');
    if (!recu || recu.length !== attendu.length ||
        !crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu))) {
      res.status(401).end('signature_invalide');
      return;
    }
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
  const sbUrl = cfg.sbUrl;
  const sbKey = cfg.sbKey;
  const meta = (data && (data.metadata || (data.transaction && data.transaction.metadata))) || {};
  const cotisationId = meta.cotisation_id || data.cotisation_id || null;
  if (!sbUrl || !sbKey || !cotisationId) {
    res.status(200).json({ ok: true, ignored: 'sans_cotisation' });
    return;
  }

  await fetch(sbUrl + '/rest/v1/cotisations?id=eq.' + encodeURIComponent(cotisationId), {
    method: 'PATCH',
    headers: { ...sbHeaders(sbKey), Prefer: 'return=minimal' },
    body: JSON.stringify({
      statut: 'paye',
      saspay_status: 'PAID'
    })
  });

  res.status(200).json({ ok: true, cotisation: cotisationId });
};
