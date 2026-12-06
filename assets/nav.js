// TontinePro — en-tête adapté à la session
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  var CLE = 'tontinepro-session-v2';

  function sessionStockee() {
    try {
      var brut = localStorage.getItem(CLE);
      if (!brut) return null;
      var o = JSON.parse(brut);
      return (o && (o.access_token || (o.currentSession && o.currentSession.access_token))) ? o : null;
    } catch (e) { return null; }
  }

  // Affichage immédiat à partir du stockage local
  if (sessionStockee()) appliquer({ local: true });

  if (!cfg.supabaseUrl || !window.supabase) return;
  var c = window.TP || window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tontinepro-session-v2' }
  });
  var bouton = 'inline-flex items-center justify-center rounded-md text-sm font-medium px-4 py-2 h-10 ';
  function appliquer(session) {
    var header = document.querySelector('header');
    if (!header) return;
    var lien = header.querySelector('a[href="/connexion"]');
    if (!lien) return;
    var boite = lien.parentElement;
    if (session) {
      boite.innerHTML = '<a href="/espace"><button class="' + bouton + 'hover:bg-muted">Mes tontines</button></a>' +
        '<a href="/compte"><button class="' + bouton + 'gradient-primary text-white font-semibold">Mon compte</button></a>';
    } else {
      boite.innerHTML = '<a href="/connexion"><button class="' + bouton + 'hover:bg-muted">Se connecter</button></a>' +
        '<a href="/inscription"><button class="' + bouton + 'gradient-primary text-white font-semibold">Créer ma tontine</button></a>';
    }
    var mob = document.getElementById('mobile-menu');
    if (mob) {
      var liens = mob.querySelectorAll('a[href="/connexion"], a[href="/inscription"]');
      for (var i = 0; i < liens.length; i++) {
        var a = liens[i];
        if (session && a.getAttribute('href') === '/connexion') { a.setAttribute('href', '/espace'); a.textContent = 'Mes tontines'; }
        else if (session && a.getAttribute('href') === '/inscription') { a.setAttribute('href', '/compte'); a.textContent = 'Mon compte'; }
        else if (!session && a.getAttribute('href') === '/espace') { a.setAttribute('href', '/connexion'); a.textContent = 'Se connecter'; }
        else if (!session && a.getAttribute('href') === '/compte') { a.setAttribute('href', '/inscription'); a.textContent = 'Créer ma tontine'; }
      }
    }
  }
  c.auth.getSession().then(function (r) { appliquer(r.data.session); });
  c.auth.onAuthStateChange(function (_e, s) { appliquer(s); });
})();
