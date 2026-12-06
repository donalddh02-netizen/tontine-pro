// TontinePro — thème clair / sombre + barre d'en-tête (langue, profil)
(function () {
  var CLE = 'tp-theme';
  var racine = document.documentElement;

  function session() {
    try { return JSON.parse(localStorage.getItem('tontinepro-session-v2') || 'null'); } catch (e) { return null; }
  }
  function initiales() {
    var s = session();
    var u = s && (s.user || (s.currentSession && s.currentSession.user));
    var exp = s && s.expires_at;
    if (!u) return '';
    if (exp && Number(exp) * 1000 < Date.now()) return '';
    var meta = u.user_metadata || {};
    var nom = meta.full_name || meta.name || '';
    if (nom) {
      var p = nom.trim().split(/\s+/);
      return ((p[0] || '')[0] || '').toUpperCase() + ((p[1] || '')[0] || '').toUpperCase();
    }
    return ((u.email || '?')[0] || '?').toUpperCase();
  }
  function toast(t) {
    var z = document.createElement('div');
    z.textContent = t;
    z.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#0B1F2A;color:#fff;padding:10px 16px;border-radius:12px;font:500 14px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    document.body.appendChild(z);
    setTimeout(function () { z.remove(); }, 3000);
  }
  function dessinerIcone() {
    var b = document.getElementById('tp-theme-btn');
    if (!b) return;
    var sombre = racine.getAttribute('data-theme') === 'dark';
    b.textContent = sombre ? '\u2600\uFE0F' : '\uD83C\uDF19';
    b.title = sombre ? 'Passer en mode clair' : 'Passer en mode sombre';
    b.setAttribute('aria-label', b.title);
  }
  function appliquer(t) {
    racine.setAttribute('data-theme', t);
    try { localStorage.setItem(CLE, t); } catch (e) {}
    dessinerIcone();
  }
  var courant;
  try { courant = localStorage.getItem(CLE); } catch (e) {}
  if (!courant) courant = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  appliquer(courant);

  function poserBarre() {
    if (document.getElementById('tp-topbar')) return;
    var header = document.querySelector('header');
    if (!header) return;
    var cible = header.querySelector('.flex.h-16') || header.querySelector('div.flex') || header;

    var barre = document.createElement('div');
    barre.id = 'tp-topbar';
    barre.className = 'tp-topbar';

    var bouton = document.createElement('button');
    bouton.id = 'tp-theme-btn';
    bouton.type = 'button';
    bouton.className = 'tp-ico';
    bouton.addEventListener('click', function () {
      appliquer(racine.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    barre.appendChild(bouton);

    var fr = document.createElement('button');
    fr.type = 'button'; fr.className = 'tp-lang actif'; fr.textContent = 'Fr';
    fr.addEventListener('click', function () { fr.classList.add('actif'); en.classList.remove('actif'); });
    var en = document.createElement('button');
    en.type = 'button'; en.className = 'tp-lang'; en.textContent = 'En';
    en.addEventListener('click', function () { en.classList.add('actif'); fr.classList.remove('actif'); toast('Version anglaise en préparation.'); });
    barre.appendChild(fr); barre.appendChild(en);

    var av = document.createElement('a');
    var ini = initiales();
    av.href = ini ? '/compte' : '/connexion';
    av.className = 'tp-avatar';
    av.textContent = ini || '\u25CF';
    barre.appendChild(av);

    var burger = header.querySelector('button[aria-label="Menu"]');
    if (burger && burger.parentNode) burger.parentNode.insertBefore(barre, burger);
    else cible.appendChild(barre);
    dessinerIcone();
  }
  document.addEventListener('click', function (e) {
    var c = e.target && e.target.closest ? e.target.closest('[aria-label="Menu"], #btn-menu-mobile') : null;
    if (!c) return;
    var dr = document.getElementById('drawer');
    if (!dr) return;
    e.preventDefault();
    var fd = document.getElementById('drawer-fond');
    dr.classList.add('ouvert');
    if (fd) fd.classList.remove('hidden');
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poserBarre);
  else poserBarre();
})();
