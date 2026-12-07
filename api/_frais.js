// TontinePro — règle de frais unique du site.
// Le membre paie la cotisation + 5 % de frais de service. SasPay prélève 3,5 %
// sur la cotisation ; le reste des 5 % constitue la marge de la plateforme.
const TAUX_FRAIS = 0.05;     // 5 % ajoutés au prix affiché
const TAUX_SASPAY = 0.035;   // 3,5 % prélevés par SasPay

function calculer(montant) {
  const base = Math.round(Number(montant) || 0);
  const frais = Math.round(base * TAUX_FRAIS);
  const total = base + frais;
  const partSaspay = Math.round(base * TAUX_SASPAY);
  const marge = frais - partSaspay;
  return { base: base, frais: frais, total: total, partSaspay: partSaspay, marge: marge, tauxFrais: TAUX_FRAIS, tauxSaspay: TAUX_SASPAY };
}

module.exports = { calculer: calculer, TAUX_FRAIS: TAUX_FRAIS, TAUX_SASPAY: TAUX_SASPAY };
