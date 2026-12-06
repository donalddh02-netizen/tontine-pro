// TontinePro — thème clair / sombre
(function () {
  var CLE = 'tp-theme';
  var racine = document.documentElement;
  function icone(t) {
    var b = document.getElementById('tp-theme-btn');
    if (!b) return;
    b.textContent = t === 'dark' ? '\u2600\uFE0F' : '\uD83C\uDF19';
    b.title = t === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre';
    b.setAttribute('aria-label', b.title);
  }
  function appliquer(t) {
    racine.setAttribute('data-theme', t);
    try { localStorage.setItem(CLE, t); } catch (e) {}
    icone(t);
  }
  var courant;
  try { courant = localStorage.getItem(CLE); } catch (e) { courant = null; }
  if (!courant) courant = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  appliquer(courant);

  function poserBouton() {
    if (document.getElementById('tp-theme-btn')) return;
    var header = document.querySelector('header');
    if (!header) return;
    var b = document.createElement('button');
    b.id = 'tp-theme-btn';
    b.type = 'button';
    b.className = 'p-2 rounded-lg hover:bg-muted';
    b.style.marginLeft = '4px';
    b.addEventListener('click', function () {
      appliquer(racine.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    var cible = header.querySelector('.hidden.md\\:flex') || header.querySelector('div.hidden') || header.querySelector('button[aria-label="Menu"]');
    if (cible && cible.parentNode) cible.parentNode.insertBefore(b, cible);
    else header.appendChild(b);
    icone(racine.getAttribute('data-theme'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poserBouton);
  else poserBouton();
})();
