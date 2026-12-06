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
    if (document.body) document.body.classList.toggle('connecte', !!session);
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
    var auth = document.getElementById('menu-auth');
    if (auth) {
      var b = 'w-full inline-flex items-center justify-center rounded-md text-sm font-medium px-4 py-2 h-10';
      auth.innerHTML = session
        ? '<a style="flex:1" href="/espace"><button class="' + b + ' border border-input bg-transparent hover:bg-accent" style="width:100%">Mes tontines</button></a>' +
          '<a style="flex:1" href="/compte"><button class="' + b + ' gradient-primary text-white" style="width:100%">Mon compte</button></a>'
        : '<a style="flex:1" href="/connexion"><button class="' + b + ' border border-input bg-transparent hover:bg-accent" style="width:100%">Se connecter</button></a>' +
          '<a style="flex:1" href="/inscription"><button class="' + b + ' gradient-primary text-white" style="width:100%">Créer ma tontine</button></a>';
    }
  }
  c.auth.getSession().then(function (r) { appliquer(r.data.session); });
  c.auth.onAuthStateChange(function (_e, s) { appliquer(s); });
})();
