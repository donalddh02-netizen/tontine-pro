if(!document.getElementById('tp-theme-script')){var _t=document.createElement('script');_t.id='tp-theme-script';_t.src='/assets/theme.js?v=14';document.head.appendChild(_t);}
// TontinePro — application installable, hors-ligne et interactions
(function () {
  var VERSION = '2026-12-08-4';
  try {
    if (localStorage.getItem('tp_version') !== VERSION) {
      localStorage.setItem('tp_version', VERSION);
      if (window.caches && caches.keys) {
        caches.keys().then(function (noms) { noms.forEach(function (n) { caches.delete(n); }); });
      }
    }
  } catch (e) {}

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js?v=20261206', { updateViaCache: 'none', scope: '/' }).then(function (reg) {
        reg.update();
        var deja = false;
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (deja) return; deja = true;
          window.location.reload();
        });
      }).catch(function () {});
    });
  }

  var installEvent = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvent = e;
    if (localStorage.getItem('tp_install_vu') === '1') return;
    var boite = document.createElement('div');
    boite.id = 'install-app';
    boite.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:40;display:flex;align-items:center;gap:6px';
    var btn = document.createElement('button');
    btn.textContent = 'Installer l\'application';
    btn.className = 'gradient-primary text-white';
    btn.style.cssText = 'padding:10px 14px;border-radius:9999px;font-size:13px;font-weight:600;box-shadow:0 6px 14px rgba(0,0,0,.18);border:none;cursor:pointer';
    btn.addEventListener('click', function () {
      if (!installEvent) return;
      installEvent.prompt();
      installEvent.userChoice.then(function () { boite.remove(); installEvent = null; });
    });
    var fermer = document.createElement('button');
    fermer.type = 'button'; fermer.setAttribute('aria-label', 'Fermer');
    fermer.textContent = '×';
    fermer.style.cssText = 'width:28px;height:28px;border-radius:9999px;border:none;background:rgba(0,0,0,.55);color:#fff;font-size:16px;line-height:1;cursor:pointer';
    fermer.addEventListener('click', function () { try { localStorage.setItem('tp_install_vu', '1'); } catch (e) {} boite.remove(); });
    boite.appendChild(btn); boite.appendChild(fermer);
    document.body.appendChild(boite);
  });

  document.addEventListener('DOMContentLoaded', function () {
    var menuBtn = document.querySelector('header button[aria-label="Menu"]');
    var nav = document.querySelector('header nav');
    if (menuBtn && nav) {
      var panel = document.createElement('div');
      panel.id = 'mobile-menu';
      panel.style.display = 'none';
      panel.className = 'md:hidden border-t border-border bg-background px-4 py-3';
      var links = [['/', 'Accueil'], ['/tarifs', 'Tarifs'], ['/a-propos', 'À propos'], ['/faq', 'FAQ'], ['/contact', 'Contact']];
      var html = '';
      links.forEach(function (l) {
        html += '<a class="block px-3 py-2 rounded-lg text-sm font-medium text-foreground hover:bg-muted" href="' + l[0] + '">' + l[1] + '</a>';
      });
      var sess = null;
      try { sess = JSON.parse(localStorage.getItem('tontinepro-session-v2') || 'null'); } catch (e) { sess = null; }
      var connecte = !!(sess && (sess.access_token || sess.user || sess.currentSession));
      html += '<div id="menu-auth" style="display:flex;gap:8px;margin-top:8px;">' + (connecte
        ? '<a style="flex:1" href="/espace"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-transparent hover:bg-accent px-4 py-2 h-10" style="width:100%">Mes tontines</button></a>' +
          '<a style="flex:1" href="/compte"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium gradient-primary text-white px-4 py-2 h-10" style="width:100%">Mon compte</button></a>'
        : '<a style="flex:1" href="/connexion"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-transparent hover:bg-accent px-4 py-2 h-10" style="width:100%">Se connecter</button></a>' +
          '<a style="flex:1" href="/inscription"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium gradient-primary text-white px-4 py-2 h-10" style="width:100%">Créer ma tontine</button></a>') +
        '</div>';
      panel.innerHTML = html;
      nav.parentNode.parentNode.parentNode.appendChild(panel);
      menuBtn.addEventListener('click', function () {
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
      });
    }

    var form = document.querySelector('form');
    if (form && document.querySelector('#message')) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = (document.querySelector('#name') || {}).value || '';
        var m = (document.querySelector('#email') || {}).value || '';
        var t = (document.querySelector('#message') || {}).value || '';
        var body = 'Nom : ' + n + '\nEmail : ' + m + '\n\n' + t;
        window.location.href = 'mailto:contact@tontinepro.com?subject=' +
          encodeURIComponent('Message depuis le site TontinePro') +
          '&body=' + encodeURIComponent(body);
      });
    }

    var triggers = document.querySelectorAll('[data-orientation="vertical"] > h3 > button');
    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('[data-state]');
        var content = document.getElementById(btn.getAttribute('aria-controls'));
        var open = item.getAttribute('data-state') === 'open';
        item.setAttribute('data-state', open ? 'closed' : 'open');
        btn.setAttribute('data-state', open ? 'closed' : 'open');
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (content) {
          content.setAttribute('data-state', open ? 'closed' : 'open');
          content.style.display = open ? 'none' : 'block';
          content.style.paddingBottom = open ? '0' : '16px';
        }
      });
    });
  });
})();
