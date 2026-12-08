// TontinePro — règle de frais unique du site.
// Le membre paie la cotisation + 5 % de frais de service. SasPay prélève 3,5 %
// sur la cotisation ; le reste des 5 % constitue la marge de la plateforme.
// Le compte super admin (profil role = admin) ne paie que les 3,5 % de SasPay,
// sans marge de plateforme.
const TAUX_FRAIS = 0.05;     // 5 % ajoutés au prix affiché
const TAUX_SASPAY = 0.035;   // 3,5 % prélevés par SasPay

function calculer(montant, admin, dejaBase) {
  const nominal = Math.round(Number(montant) || 0);
  // Compte admin : la cotisation créditée inclut d'avance les frais SasPay du retrait.
  const base = (admin && !dejaBase) ? nominal + Math.round(nominal * TAUX_SASPAY) : nominal;
  const taux = admin ? TAUX_SASPAY : TAUX_FRAIS;
  const frais = Math.round(base * taux);
  const total = base + frais;
  const partSaspay = Math.round(base * TAUX_SASPAY);
  const marge = admin ? 0 : frais - partSaspay;
  return { base: base, frais: frais, total: total, partSaspay: partSaspay, marge: marge, tauxFrais: taux, tauxSaspay: TAUX_SASPAY, admin: !!admin };
}

// Vrai si le profil Supabase de cet utilisateur porte le rôle admin.
async function estAdmin(sbUrl, sbKey, userId) {
  if (!userId || !sbKey) return false;
  try {
    const u = String(sbUrl || '').replace(/\/$/, '') + '/rest/v1/profiles?id=eq.' + encodeURIComponent(userId) + '&select=role';
    const r = await fetch(u, { headers: { apikey: sbKey, Authorization: 'Bearer ' + sbKey } });
    const a = await r.json();
    return !!(Array.isArray(a) && a[0] && String(a[0].role || '').toLowerCase() === 'admin');
  } catch (e) { return false; }
}

module.exports = { calculer: calculer, estAdmin: estAdmin, TAUX_FRAIS: TAUX_FRAIS, TAUX_SASPAY: TAUX_SASPAY };
