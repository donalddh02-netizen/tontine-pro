// TontinePro — espace connecté (parcours membre et administrateur)
(function () {
  var sb = window.TP;
  if (!sb) {
    var zone = document.getElementById('vue');
    if (zone) zone.innerHTML = '<div class="p-6 rounded-2xl border border-border bg-card"><p class="font-semibold mb-1">Connexion au service impossible</p><p class="text-sm text-muted-foreground">Vérifiez votre connexion internet puis rechargez la page.</p></div>';
    return;
  }
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return (Number(n) || 0).toLocaleString('fr-FR') + ' FCFA'; };
  var fraisDe = function (m) { var b = Math.round(Number(m) || 0); if (S && S.isAdmin) { b = b + Math.round(b * 0.035); var fa = Math.round(b * 0.035); return { base: b, frais: fa, total: b + fa }; } var f = Math.round(b * 0.05); return { base: b, frais: f, total: b + f }; };
  var dfr = function (v) { return v ? new Date(v).toLocaleDateString('fr-FR') : '—'; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var S = { user: null, profil: {}, isAdmin: false, t: [], m: [], c: [], r: [], j: [], cfg: { commission_retrait: 1.5, limite_retrait: 200000 }, wiz: { step: 1, data: {} } };

  var GROUPES_EN_PAUSE = true; // Tontines de groupe en pause : badge « Bientôt ».

  var MENU = [
    ['/tableau', 'Tableau de bord', 'principal'],
    ['/revenus', 'Revenus', 'principal'],
    ['/retraits', 'Mon solde & retraits', 'principal'],
    ['/depots', 'Dépôts', 'principal'],
    ['/retraits-admin', 'Retraits à traiter', 'principal'],
    ['/individuelles', 'Tontines individuelles', 'principal'],
    ['/groupes', 'Groupes', 'principal'],
    ['/utilisateurs', 'Utilisateurs', 'principal'],
    ['/journal', 'Journal financier', 'principal'],
    ['/configuration', 'Configuration', 'principal'],
    ['/calendrier', 'Calendrier', 'outils'],
    ['/rapports', 'Rapports', 'outils'],
    ['/annuaire', 'Annuaire', 'outils'],
    ['/rappels', 'Rappels WhatsApp', 'outils'],
    ['/notifications', 'Notifications', 'outils'],
    ['/aide', 'Aide & tutoriels', 'compte'],
    ['/profil', 'Mon profil', 'compte']
  ];

  // Écrans réservés à l'administration : masqués du menu et bloqués par URL pour les membres.
  var ADMIN_ONLY = { '/depots': 1, '/retraits-admin': 1, '/revenus': 1, '/utilisateurs': 1, '/journal': 1, '/configuration': 1, '/rapports': 1, '/annuaire': 1, '/rappels': 1 };
  function ecranAutorise(route) { return !!S.isAdmin || !ADMIN_ONLY[route]; }

  function message(texte, ok) {
    var z = document.createElement('div');
    z.className = 'fixed left-1/2 -translate-x-1/2 bottom-6 z-[200] px-4 py-3 rounded-xl shadow-lg text-sm text-white ' + (ok ? 'bg-primary' : 'bg-red-600');
    z.textContent = texte;
    document.body.appendChild(z);
    setTimeout(function () { z.remove(); }, 3500);
  }

  // Vérifie auprès de SasPay les cotisations restées "en attente" et les valide
  // si le paiement a bien été encaissé (webhook manqué ou ancienne version du site).
  function verifierPaiements() {
    var aVerifier = S.c.filter(function (c) { return c.statut !== 'paye' && c.saspay_session_id; });
    if (!aVerifier.length) return Promise.resolve(false);
    return sb.auth.getSession().then(function (s) {
      var tok = s.data && s.data.session ? s.data.session.access_token : null;
      if (!tok) return false;
      return fetch('/api/saspay/reconcile', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: '{}' })
        .then(function (x) { return x.json(); })
        .then(function (d) { return !!(d && d.payees && d.payees.length); })
        .catch(function () { return false; });
    });
  }

  function charger(deja) {
    return Promise.all([
      sb.from('tontines').select('*').order('created_at', { ascending: false }),
      sb.from('tontine_membres').select('*'),
      sb.from('cotisations').select('*').order('created_at', { ascending: false }),
      sb.from('retraits').select('*').order('created_at', { ascending: false }),
      sb.from('journal').select('*').order('created_at', { ascending: false }).limit(200),
      sb.from('config_plateforme').select('*').limit(1)
    ]).then(function (res) {
      S.t = res[0].data || [];
      S.m = res[1].data || [];
      S.c = res[2].data || [];
      S.r = res[3].data || [];
      S.j = res[4].data || [];
      S.cfg = (res[5].data && res[5].data[0]) || S.cfg;
      if (deja) return;
      return verifierPaiements().then(function (change) { if (change) return charger(true); });
    });
  }

  function mesTontines(type) {
    return S.t.filter(function (x) { return (!type || x.type === type); });
  }
  function membresDe(id) { return S.m.filter(function (x) { return x.tontine_id === id; }); }
  function cotsDe(id) { return S.c.filter(function (x) { return x.tontine_id === id; }); }
  function estAdminT(t) { return t && t.admin_id === S.user.id; }
  function tourCourant(id) {
    var max = 0;
    cotsDe(id).forEach(function (c) { if (c.tour > max) max = c.tour; });
    return max || 1;
  }

  function dessinerMenu() {
    var courant = (location.hash || '#/tableau').replace('#', '');
    ['principal', 'outils', 'compte'].forEach(function (groupe) {
      var zone = $('menu-' + groupe);
      if (!zone) return;
      zone.innerHTML = MENU.filter(function (x) { return x[2] === groupe && ecranAutorise(x[0]); }).map(function (x) {
        var actif = (courant === x[0]) || (courant.indexOf(x[0] + '/') === 0);
        return '<a href="#' + x[0] + '" class="block px-2 py-2 rounded-lg ' + (actif ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted') + '">' + x[1] + (GROUPES_EN_PAUSE && x[0] === '/groupes' ? ' <span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(245,158,11,.16);color:#B45309;margin-left:6px;white-space:nowrap">Bientôt</span>' : '') + '</a>';
      }).join('');
      var sel = $('menu-mobile');
      if (sel && groupe === 'principal') {
        sel.innerHTML = MENU.filter(function (x) { return ecranAutorise(x[0]); }).map(function (x) { return '<option value="#' + x[0] + '"' + (courant.indexOf(x[0]) === 0 ? ' selected' : '') + '>' + x[1] + (GROUPES_EN_PAUSE && x[0] === '/groupes' ? ' (bientôt)' : '') + '</option>'; }).join('');
      }
    });
    var u = $('menu-user');
    if (u) u.textContent = (S.profil.full_name || S.user.email) + ' · ' + (S.isAdmin ? 'Super-Admin' : 'Membre');
  }

  function carte(titre, valeur, sous) {
    return '<div class="p-4 rounded-2xl border border-border bg-card"><p class="text-xs text-muted-foreground">' + titre + '</p><p class="text-2xl font-bold mt-1">' + valeur + '</p>' + (sous ? '<p class="text-xs text-muted-foreground mt-1">' + sous + '</p>' : '') + '</div>';
  }

  function vueTableau() {
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    var total = payes.reduce(function (s, c) { return s + (c.montant || 0); }, 0);
    var comm = Math.round(total * (Number(S.cfg.commission_retrait) || 1.5) / 100);
    var attente = S.c.filter(function (c) { return c.statut !== 'paye'; }).length;
    return '<h1 class="text-2xl font-bold mb-1">Tableau de bord</h1><p class="text-sm text-muted-foreground mb-6">' + (S.isAdmin ? 'Espace administrateur' : 'Votre espace') + ' · ' + dfr(new Date()) + '</p>' +
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
      carte('Total collecté', fmt(total)) + (S.isAdmin ? carte('Marge nette', fmt(comm)) : carte('Cotisations payées', payes.length)) +
      carte('Cotisations en attente', attente) + carte('Groupes' + (GROUPES_EN_PAUSE ? ' · bientôt' : ''), mesTontines('groupe').length) + '</div>' +
      '<div class="mt-6 p-5 rounded-2xl border border-border bg-card"><h2 class="font-semibold mb-3">Dernières activités</h2>' +
      (S.j.length ? '<ul class="space-y-2 text-sm">' + S.j.slice(0, 8).map(function (e) { return '<li class="flex justify-between gap-3"><span>' + esc(e.message) + '</span><span class="text-muted-foreground whitespace-nowrap">' + dfr(e.created_at) + '</span></li>'; }).join('') + '</ul>' : '<p class="text-sm text-muted-foreground">Aucune activité pour l\'instant.</p>') + '</div>';
  }

  function vueGroupes() {
    var liste = mesTontines('groupe');
    return '<div class="mb-4 p-4 rounded-2xl" style="background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35)"><p class="font-semibold" style="color:#B45309">Tontines de groupe en pause</p><p class="text-sm text-muted-foreground mt-1">La création de nouveaux groupes est suspendue le temps de finaliser les parcours. Vos groupes existants restent consultables.</p></div>' + '<div class="flex items-center justify-between mb-4"><div><h1 class="text-2xl font-bold">Mes groupes</h1><p class="text-sm text-muted-foreground">' + liste.length + ' tontine(s)</p></div><span class="inline-flex items-center rounded-md h-10 px-4 font-semibold text-sm" style="background:rgba(148,163,184,.18);color:#64748b;cursor:not-allowed">Bientôt disponible</span></div>' +
      (liste.length ? '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' + liste.map(function (t) {
        var mb = membresDe(t.id); var payes = cotsDe(t.id).filter(function (c) { return c.statut === 'paye'; });
        return '<a href="#/groupe/' + t.id + '" class="block p-5 rounded-2xl border border-border bg-card hover:border-primary"><div class="flex justify-between gap-2"><p class="font-semibold">' + esc(t.nom) + '</p><span class="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">' + (t.statut === 'active' ? 'Actif' : t.statut) + '</span></div><p class="text-sm text-muted-foreground mt-1">' + mb.length + ' membres · ' + fmt(t.montant) + ' · ' + esc(t.frequence) + '</p><p class="text-xs text-muted-foreground mt-2">' + payes.length + ' cotisation(s) validée(s)</p></a>';
      }).join('') + '</div>' : '<div class="p-8 rounded-2xl border border-dashed border-border text-center"><p class="text-sm text-muted-foreground">Aucun groupe pour l\'instant.</p><span class="inline-flex items-center rounded-md h-10 px-4 mt-3 font-semibold text-sm" style="background:rgba(148,163,184,.18);color:#64748b">Bientôt disponible</span></div>');
  }

  function vuePauseGroupes() {
    return '<h1 class="text-2xl font-bold mb-1">Créer une tontine de groupe</h1><p class="text-sm text-muted-foreground mb-5">Bientôt disponible</p>' +
      '<div class="p-6 rounded-2xl border border-border bg-card"><p class="font-semibold mb-2">Les tontines de groupe sont en pause</p><p class="text-sm text-muted-foreground">Nous finalisons les parcours de groupe (membres, tours, tirages) avant de les rouvrir. En attendant, vous pouvez créer et gérer une tontine individuelle.</p><a href="#/individuelles" class="inline-flex items-center rounded-md h-10 px-4 mt-4 gradient-primary text-white font-semibold text-sm">Aller aux tontines individuelles</a></div>';
  }

  function vueNouvelle() {
    var w = S.wiz;
    if (w.step === 1) {
      return '<h1 class="text-2xl font-bold mb-1">Créer une tontine</h1><p class="text-sm text-muted-foreground mb-5">Étape 1 sur 3 — Cotisation et fréquence</p>' +
        '<div class="p-5 rounded-2xl border border-border bg-card space-y-4">' +
        '<div class="flex flex-wrap gap-2">' + [500, 1000, 2000, 5000, 10000].map(function (v) { return '<button type="button" class="btn-montant px-3 py-2 rounded-md border border-input text-sm" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Montant de la cotisation (FCFA)</label><input id="f-montant" type="number" min="100" value="' + (w.data.montant || 5000) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
        '<div class="space-y-2"><label class="text-sm font-medium">Fréquence</label><select id="f-freq" class="w-full rounded-md border border-input bg-transparent px-3 h-11"><option value="hebdomadaire">Hebdomadaire</option><option value="bimensuel">Tous les 15 jours</option><option value="mensuel">Mensuelle</option><option value="quotidien">Quotidienne</option></select></div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Jour</label><select id="f-jour" class="w-full rounded-md border border-input bg-transparent px-3 h-11">' + ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map(function (j) { return '<option>' + j + '</option>'; }).join('') + '</select></div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Début</label><input id="f-debut" type="date" value="' + (w.data.date_debut || new Date().toISOString().slice(0, 10)) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div></div>' +
        '<div id="apercu1" class="p-4 rounded-xl bg-muted/40 text-sm"></div>' +
        '<button id="suite1" class="w-full sm:w-auto rounded-md h-11 px-6 gradient-primary text-white font-semibold">Continuer</button></div>';
    }
    if (w.step === 2) {
      return '<h1 class="text-2xl font-bold mb-1">Créer une tontine</h1><p class="text-sm text-muted-foreground mb-5">Étape 2 sur 3 — Personnes et paiements</p>' +
        '<div class="p-5 rounded-2xl border border-border bg-card space-y-4">' +
        '<div class="space-y-2"><label class="text-sm font-medium">Nom du groupe *</label><input id="f-nom" value="' + esc(w.data.nom || '') + '" placeholder="Tontine Famille 2026" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Description</label><input id="f-desc" value="' + esc(w.data.description || '') + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<div class="space-y-2"><label class="text-sm font-medium">Nombre de personnes</label><input id="f-nb" type="number" min="2" max="60" value="' + (w.data.nb_membres || 8) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Paiements par personne</label><input id="f-pay" type="number" min="1" max="60" value="' + (w.data.nb_paiements || 8) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div></div>' +
        '<div class="space-y-2"><label class="text-sm font-medium">Ordre des bénéficiaires</label><select id="f-ordre" class="w-full rounded-md border border-input bg-transparent px-3 h-11"><option value="tirage">Tirage au sort (automatique)</option><option value="manuel">Ordre manuel</option></select></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div class="space-y-2"><label class="text-sm font-medium">Règle de retard</label><input id="f-regle" placeholder="500 FCFA par jour de retard" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div><div class="space-y-2"><label class="text-sm font-medium">Pénalité (FCFA)</label><input id="f-pen" type="number" min="0" value="' + (w.data.penalite_montant || 0) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div></div>' +
        '<div id="apercu2" class="p-4 rounded-xl bg-muted/40 text-sm"></div>' +
        '<div class="flex gap-3"><button id="retour1" class="rounded-md h-11 px-5 border border-input font-medium">Modifier</button><button id="suite2" class="rounded-md h-11 px-6 gradient-primary text-white font-semibold">Continuer</button></div></div>';
    }
    var d = w.data; var cagnotte = (d.montant || 5000) * (d.nb_membres || 8);
    return '<h1 class="text-2xl font-bold mb-1">Créer une tontine</h1><p class="text-sm text-muted-foreground mb-5">Étape 3 sur 3 — Résumé</p>' +
      '<div class="p-5 rounded-2xl border border-border bg-card space-y-3 text-sm">' +
      '<p><span class="text-muted-foreground">Groupe :</span> <strong>' + esc(d.nom) + '</strong></p>' +
      '<p><span class="text-muted-foreground">Cotisation :</span> ' + fmt(d.montant) + ' ' + esc(d.frequence) + '</p>' +
      '<p><span class="text-muted-foreground">Personnes :</span> ' + d.nb_membres + ' · ' + d.nb_paiements + ' paiements chacun</p>' +
      '<p><span class="text-muted-foreground">Cagnotte par tour :</span> ' + fmt(cagnotte) + '</p>' +
      '<p><span class="text-muted-foreground">Marge nette après SasPay (' + (S.cfg.commission_retrait || 1.5) + ' %) :</span> ' + fmt(Math.round(cagnotte * (S.cfg.commission_retrait || 1.5) / 100)) + '</p>' +
      '<p><span class="text-muted-foreground">Total collecté :</span> ' + fmt(cagnotte * d.nb_paiements) + '</p>' +
      '<div class="flex gap-3 pt-2"><button id="retour2" class="rounded-md h-11 px-5 border border-input font-medium">Modifier</button><button id="valider" class="rounded-md h-11 px-6 gradient-primary text-white font-semibold">Valider et créer la tontine</button></div></div>';
  }

  function lierNouvelle() {
    var w = S.wiz;
    if (w.step === 1) {
      Array.prototype.forEach.call(document.querySelectorAll('.btn-montant'), function (b) {
        b.addEventListener('click', function () { $('f-montant').value = b.getAttribute('data-v'); calculer(); });
      });
      var maj = function () { calculer(); };
      $('f-montant').addEventListener('input', maj);
      function calculer() {
        var m = parseInt($('f-montant').value, 10) || 0;
        var nb = w.data.nb_membres || 8;
        $('apercu1').innerHTML = 'Cagnotte par tour : <strong>' + fmt(m * nb) + '</strong><br>Marge nette (' + (S.cfg.commission_retrait || 1.5) + ' %) : ' + fmt(Math.round(m * nb * (S.cfg.commission_retrait || 1.5) / 100)) + '<br>Bénéficiaire net : <strong>' + fmt(m * nb - Math.round(m * nb * (S.cfg.commission_retrait || 1.5) / 100)) + '</strong>';
      }
      calculer();
      $('suite1').addEventListener('click', function () {
        w.data.montant = parseInt($('f-montant').value, 10) || 5000;
        w.data.frequence = $('f-freq').value;
        w.data.jour = $('f-jour').value;
        w.data.date_debut = $('f-debut').value;
        w.step = 2; rendre();
      });
      return;
    }
    if (w.step === 2) {
      var maj2 = function () {
        var m = w.data.montant || 5000, n = parseInt($('f-nb').value, 10) || 8, p = parseInt($('f-pay').value, 10) || 8;
        $('apercu2').innerHTML = 'Cagnotte par tour : <strong>' + fmt(m * n) + '</strong> · Total collecté : ' + fmt(m * n * p);
      };
      $('f-nb').addEventListener('input', maj2); $('f-pay').addEventListener('input', maj2); maj2();
      $('retour1').addEventListener('click', function () { w.step = 1; rendre(); });
      $('suite2').addEventListener('click', function () {
        if (!$('f-nom').value.trim()) { message('Veuillez saisir un nom de groupe.', false); return; }
        w.data.nom = $('f-nom').value.trim();
        w.data.description = $('f-desc').value.trim();
        w.data.nb_membres = parseInt($('f-nb').value, 10) || 8;
        w.data.nb_paiements = parseInt($('f-pay').value, 10) || 8;
        w.data.ordre = $('f-ordre').value;
        w.data.regle = $('f-regle').value.trim();
        w.data.penalite_montant = parseInt($('f-pen').value, 10) || 0;
        w.step = 3; rendre();
      });
      return;
    }
    $('retour2').addEventListener('click', function () { w.step = 2; rendre(); });
    $('valider').addEventListener('click', function () { creerGroupe(); });
  }

  function creerGroupe() {
    var d = S.wiz.data;
    sb.from('tontines').insert({
      nom: d.nom, description: d.description, montant: d.montant, frequence: d.frequence,
      nb_membres: d.nb_membres, admin_id: S.user.id, type: 'groupe', statut: 'active',
      jour_semaine: d.jour, date_debut: d.date_debut, nb_paiements: d.nb_paiements,
      ordre_beneficiaires: d.ordre, penalite_montant: d.penalite_montant, plan: 'Gratuit'
    }).select().single().then(function (r) {
      if (r.error) { message(r.error.message, false); return; }
      var nom = S.profil.full_name || S.user.email;
      sb.from('tontine_membres').insert({ tontine_id: r.data.id, user_id: S.user.id, nom: nom, telephone: S.profil.phone || null, position: 1 }).then(function () {
        sb.from('journal').insert({ user_id: S.user.id, tontine_id: r.data.id, type: 'creation', message: 'Création de la tontine ' + d.nom, montant: 0 });
        message('Tontine créée.', true);
        S.wiz = { step: 1, data: {} };
        charger().then(function () { location.hash = '#/groupe/' + r.data.id; });
      });
    });
  }

  function vueGroupe(id) {
    var t = S.t.filter(function (x) { return x.id === id; })[0];
    if (!t) return '<p class="text-sm text-muted-foreground">Tontine introuvable.</p>';
    var mb = membresDe(id), admin = estAdminT(t), tour = tourCourant(id);
    var payes = cotsDe(id).filter(function (c) { return c.statut === 'paye' && c.tour === tour; });
    var collecte = payes.reduce(function (s, c) { return s + (c.montant || 0); }, 0);
    var benef = S.j.filter(function (e) { return e.tontine_id === id && e.type === 'tirage'; })[0];
    var rows = mb.map(function (m) {
      var c = cotsDe(id).filter(function (x) { return x.membre_id === m.id && x.tour === tour; })[0];
      var paye = c && c.statut === 'paye';
      return '<tr class="border-b border-border"><td class="py-2">' + esc(m.nom) + '</td><td class="py-2">' + esc(m.telephone || '—') + '</td><td class="py-2">' + (paye ? '<span class="text-primary font-medium">Payé</span>' : '<span class="text-muted-foreground">En attente</span>') + '</td><td class="py-2 text-right">' +
        (admin ? '<button class="btn-cot text-xs px-3 py-2 rounded-md border border-input mr-2" data-m="' + m.id + '" data-c="' + (c ? c.id : '') + '" data-p="' + (paye ? '1' : '0') + '">' + (paye ? 'Annuler' : 'Confirmer') + '</button>' : '') +
        (!paye ? '<button class="btn-rap text-xs px-2 py-2 rounded-md border border-input" data-m="' + m.id + '">Rappel</button>' : '') + '</td></tr>';
    }).join('');
    return '<a href="#/groupes" class="text-sm text-primary">← Mes groupes</a>' +
      '<div class="mt-3 p-5 rounded-2xl border border-border bg-card"><div class="flex flex-wrap justify-between gap-3"><div><h1 class="text-xl font-bold">' + esc(t.nom) + '</h1><p class="text-sm text-muted-foreground">' + fmt(t.montant) + ' · ' + esc(t.frequence) + ' · ' + mb.length + '/' + t.nb_membres + ' membres</p></div><span class="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary self-start">Tour ' + tour + '</span></div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm"><div><p class="text-muted-foreground">Collecté</p><p class="font-semibold">' + fmt(collecte) + '</p></div><div><p class="text-muted-foreground">Attendu</p><p class="font-semibold">' + fmt(mb.length * t.montant) + '</p></div><div><p class="text-muted-foreground">Payés</p><p class="font-semibold">' + payes.length + '/' + mb.length + '</p></div><div><p class="text-muted-foreground">Bénéficiaire</p><p class="font-semibold">' + (benef ? esc(benef.message.replace('Tirage : ', '')) : '—') + '</p></div></div>' +
      (admin ? '<div class="flex flex-wrap gap-3 mt-4"><button id="btn-tirage" class="rounded-md h-10 px-4 border border-input text-sm font-medium">Tirer le bénéficiaire</button><button id="btn-wa" class="rounded-md h-10 px-4 gradient-primary text-white text-sm font-semibold">Inviter sur WhatsApp</button></div>' : '') + '</div>' +
      '<div class="mt-5 p-5 rounded-2xl border border-border bg-card"><h2 class="font-semibold mb-3">Membres</h2>' +
      (admin ? '<form id="form-membre" class="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-4"><input id="m-nom" required placeholder="Nom" class="rounded-md border border-input bg-transparent px-3 h-10 text-sm"><input id="m-tel" placeholder="WhatsApp" class="rounded-md border border-input bg-transparent px-3 h-10 text-sm"><input id="m-mail" type="email" placeholder="E-mail" class="rounded-md border border-input bg-transparent px-3 h-10 text-sm"><button class="rounded-md h-10 px-4 bg-primary text-white text-sm font-semibold">Ajouter</button></form>' : '') +
      '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-muted-foreground border-b border-border"><th class="py-2">Membre</th><th class="py-2">Téléphone</th><th class="py-2">Cotisation</th><th class="py-2"></th></tr></thead><tbody>' + (rows || '<tr><td class="py-3 text-muted-foreground" colspan="4">Aucun membre.</td></tr>') + '</tbody></table></div></div>';
  }

  function lierGroupe(id) {
    var t = S.t.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    Array.prototype.forEach.call(document.querySelectorAll('.btn-cot'), function (b) {
      b.addEventListener('click', function () {
        var membre = b.getAttribute('data-m'), cot = b.getAttribute('data-c'), paye = b.getAttribute('data-p') === '1';
        if (paye && cot) { sb.from('cotisations').update({ statut: 'en_attente', paye_le: null }).eq('id', cot).then(function () { recharger(id); }); return; }
        if (cot) { sb.from('cotisations').update({ statut: 'paye', paye_le: new Date().toISOString() }).eq('id', cot).then(function () { recharger(id); }); return; }
        sb.from('cotisations').insert({ tontine_id: id, membre_id: membre, tour: tourCourant(id), montant: t.montant, statut: 'paye', paye_le: new Date().toISOString() }).then(function (r) {
          if (r.error) { message(r.error.message, false); return; }
          sb.from('journal').insert({ user_id: S.user.id, tontine_id: id, type: 'cotisation', message: 'Cotisation confirmée', montant: t.montant });
          recharger(id);
        });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.btn-rap'), function (b) {
      b.addEventListener('click', function () { rappelMembre(b.getAttribute('data-m'), t); });
    });
    var ti = $('btn-tirage');
    if (ti) ti.addEventListener('click', function () { tirage(t); });
    var wa = $('btn-wa');
    if (wa) wa.addEventListener('click', function () { inviter(t); });
    var fm = $('form-membre');
    if (fm) fm.addEventListener('submit', function (e) {
      e.preventDefault();
      sb.from('tontine_membres').insert({ tontine_id: id, nom: $('m-nom').value.trim(), telephone: $('m-tel').value.trim() || null, email: $('m-mail').value.trim() || null, position: membresDe(id).length + 1 }).then(function (r) {
        if (r.error) { message(r.error.message, false); return; }
        recharger(id);
      });
    });
  }

  function recharger(id) { charger().then(function () { if (id) location.hash = '#/groupe/' + id; rendre(); }); }

  function rappelMembre(membreId, t) {
    var m = S.m.filter(function (x) { return x.id === membreId; })[0];
    if (!m) return;
    var texte = 'Bonjour ' + m.nom + ', petit rappel : votre cotisation de ' + fmt(t.montant) + ' pour la tontine "' + t.nom + '" est en attente. Merci de régler avant la date limite. — TontinePro';
    var num = (m.telephone || '').replace(/[^0-9]/g, '');
    window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(texte), '_blank');
    sb.from('journal').insert({ user_id: S.user.id, tontine_id: t.id, type: 'rappel', message: 'Rappel WhatsApp envoyé à ' + m.nom, montant: 0 });
  }

  function tirage(t) {
    var deja = S.j.filter(function (e) { return e.tontine_id === t.id && e.type === 'tirage'; }).map(function (e) { return e.message; });
    var restants = membresDe(t.id).filter(function (m) { return deja.indexOf('Tirage : ' + m.nom) === -1; });
    if (!restants.length) { message('Tous les membres ont déjà reçu la cagnotte.', false); return; }
    var choisi = restants[Math.floor(Math.random() * restants.length)];
    sb.from('journal').insert({ user_id: S.user.id, tontine_id: t.id, type: 'tirage', message: 'Tirage : ' + choisi.nom, montant: t.montant * membresDe(t.id).length }).then(function () { message('Bénéficiaire : ' + choisi.nom, true); recharger(t.id); });
  }

  function inviter(t) {
    var texte = 'Bonjour, je vous invite à rejoindre ma tontine "' + t.nom + '" sur TontinePro. Cotisation : ' + fmt(t.montant) + ' par ' + t.frequence + '. Inscrivez-vous ici : https://tontine-pro-pi.vercel.app/inscription';
    window.open('https://wa.me/?text=' + encodeURIComponent(texte), '_blank');
  }

  function vueIndividuelles() {
    var liste = mesTontines('individuelle');
    return '<div class="flex items-center justify-between mb-4"><div><h1 class="text-2xl font-bold">Tontines individuelles</h1><p class="text-sm text-muted-foreground">' + liste.length + ' épargne(s)</p></div><a href="#/nouvelle-individuelle" class="rounded-md h-10 px-4 gradient-primary text-white text-sm font-semibold inline-flex items-center">+ Nouvelle</a></div>' +
      (liste.length ? '<div class="grid grid-cols-2 gap-3">' + liste.map(function (t) {
        var c = cotsDe(t.id).filter(function (x) { return x.statut === 'paye'; }).length;
        var paye = cotsDe(t.id).filter(function (x) { return x.statut === 'paye'; }).reduce(function (s2, x) { return s2 + (Number(x.montant) || 0); }, 0);
        var attendu = (Number(t.nb_paiements) || 1) * (Number(t.montant) || 0);
        var part = Math.min(100, Math.round(c / (Number(t.nb_paiements) || 1) * 100));
        return '<a href="#/individuelle/' + t.id + '" class="tp-carte block p-4 rounded-2xl border hover:border-primary">' +
          '<div class="flex items-start justify-between gap-2"><p class="text-[11px] uppercase tracking-wide" style="color:#9FB3BF">' + esc(t.nom) + '</p>' +
          '<span class="text-[10px] px-2 py-0.5 rounded-full" style="background:rgba(16,185,129,.18);color:#10B981;white-space:nowrap">' + (t.statut === 'terminee' ? 'Terminée' : 'Active') + '</span></div>' +
          '<p class="text-2xl font-bold mt-2" style="color:#FFFFFF">' + fmt(t.montant) + '</p>' +
          '<p class="text-[11px] mt-0.5" style="color:#9FB3BF">/ ' + esc(t.frequence) + '</p>' +
          '<div class="tp-carte-barre"><div style="height:100%;width:' + part + '%;background:#10B981"></div></div>' +
          '<p class="text-[11px] mt-2" style="color:#9FB3BF">' + c + ' / ' + (t.nb_paiements || 1) + ' versées</p>' +
          '<p class="text-[10px] mt-1" style="color:#7F919E">' + dfr(t.created_at) + ' → ' + (t.date_fin ? dfr(t.date_fin) : '—') + '</p></a>';
      }).join('') + '</div>' : '<p class="text-sm text-muted-foreground">Aucune tontine individuelle.</p>') +
      '<div id="form-indiv" class="hidden mt-6 p-5 rounded-2xl border border-border bg-card"><h2 class="font-semibold mb-3">Nouvelle tontine individuelle</h2>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><input id="i-nom" placeholder="Nom du client" class="rounded-md border border-input bg-transparent px-3 h-11 text-sm"><input id="i-montant" type="number" min="100" value="500" class="rounded-md border border-input bg-transparent px-3 h-11 text-sm"><select id="i-freq" class="rounded-md border border-input bg-transparent px-3 h-11 text-sm"><option value="quotidien">Tous les jours</option><option value="hebdomadaire">Chaque semaine</option><option value="mensuel">Chaque mois</option></select><input id="i-nb" type="number" min="2" value="31" class="rounded-md border border-input bg-transparent px-3 h-11 text-sm"></div>' +
      '<button id="i-creer" class="mt-3 rounded-md h-11 px-6 gradient-primary text-white font-semibold text-sm">Créer la tontine</button></div>';
  }

  function lierIndividuelles() {
    var b = $('btn-indiv');
    if (b) b.addEventListener('click', function () { $('form-indiv').classList.remove('hidden'); });
    var c = $('i-creer');
    if (c) c.addEventListener('click', function () {
      var nom = ($('i-nom').value || '').trim() || (S.profil.full_name || S.user.email);
      sb.from('tontines').insert({ nom: nom, montant: parseInt($('i-montant').value, 10) || 500, frequence: $('i-freq').value, nb_membres: 1, nb_paiements: parseInt($('i-nb').value, 10) || 31, admin_id: S.user.id, type: 'individuelle', statut: 'active', plan: 'Gratuit' }).select().single().then(function (r) {
        if (r.error) { message(r.error.message, false); return; }
        sb.from('tontine_membres').insert({ tontine_id: r.data.id, user_id: S.user.id, nom: nom, telephone: S.profil.phone || null, position: 1 }).then(function () { message('Tontine individuelle créée.', true); charger().then(function () { location.hash = '#/individuelle/' + r.data.id; }); });
      });
    });
  }

  function jourISO(d) { var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 10); }
  function libFreq(f) { return f === 'hebdomadaire' ? 'par semaine' : (f === 'mensuel' ? 'par mois' : 'tous les jours'); }

  function vueNouvelleIndiv() {
    var champ = 'w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm';
    var lab = 'block text-sm font-medium mb-1';
    var auj = jourISO(new Date());
    return '<div class="flex items-center gap-3 mb-4"><a href="#/individuelles" class="p-2 rounded-lg border border-border" aria-label="Retour">&#8592;</a><div><h1 class="text-2xl font-bold">Tontine individuelle</h1><p class="text-sm text-muted-foreground">Épargne personnelle — une seule personne cotise.</p></div></div>' +
    '<div class="grid grid-cols-2 gap-2 mb-5"><span class="text-center text-sm py-2 rounded-md border border-border text-muted-foreground">Tontine de groupe · bientôt</span><span class="text-center text-sm py-2 rounded-md gradient-primary text-white font-semibold">Tontine individuelle</span></div>' +
    '<div class="p-5 rounded-2xl border border-border bg-card space-y-4">' +
      '<h2 class="font-semibold">Informations du client</h2>' +
      '<div><label class="' + lab + '">Nom complet du client *</label><input id="n-client" class="' + champ + '" value="' + esc(S.profil.full_name || '') + '"></div>' +
      '<h2 class="font-semibold pt-2">Paramètres de cotisation</h2>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<div><label class="' + lab + '">Montant par cotisation (FCFA) *</label><input id="n-montant" type="number" min="100" step="100" value="500" class="' + champ + '"></div>' +
        '<div><label class="' + lab + '">Fréquence *</label><select id="n-freq" class="' + champ + '"><option value="quotidien">Tous les jours</option><option value="hebdomadaire">Chaque semaine</option><option value="mensuel">Chaque mois</option></select></div>' +
        '<div><label class="' + lab + '">Durée du cycle (nombre de cotisations) *</label><input id="n-nb" type="number" min="2" value="31" class="' + champ + '"></div>' +
        '<div><label class="' + lab + '">Date de début *</label><input id="n-debut" type="date" value="' + auj + '" class="' + champ + '"><p id="n-fin" class="text-xs text-muted-foreground mt-1"></p></div>' +
      '</div>' +
      '<h2 class="font-semibold pt-2">Numéros de téléphone</h2>' +
      '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
        '<div><label class="' + lab + '">Opérateur</label><select id="n-op" class="' + champ + '"><option>MTN</option><option>Moov</option></select></div>' +
        '<div><label class="' + lab + '">Numéro Mobile Money *</label><input id="n-momo" class="' + champ + '" placeholder="Ex: 01 23 45 67 89"></div>' +
        '<div><label class="' + lab + '">Numéro WhatsApp *</label><input id="n-wa" class="' + champ + '" placeholder="Ex: 01 23 45 67 89"></div>' +
      '</div>' +
      '<label class="flex items-center gap-2 text-sm"><input id="n-meme" type="checkbox" checked> Mon numéro WhatsApp est le même</label>' +
      '<div id="n-apercu" class="p-4 rounded-xl border border-border"></div>' +
      '<label class="flex items-start gap-2 text-sm"><input id="n-ok" type="checkbox" class="mt-1"><span>' + (S.isAdmin ? 'J\'accepte les conditions d\'utilisation. Aucune cotisation n\'est retenue sur mon compte administrateur.' : 'J\'accepte les conditions d\'utilisation. Je comprends qu\'à la fin du cycle, je recevrai (nombre de cotisations – 1) × montant, soit une cotisation retenue par la plateforme comme gain.') + '</span></label>' +
      '<p id="n-msg" class="text-sm hidden"></p>' +
      '<div class="flex flex-wrap gap-3 pt-1"><button id="n-creer" class="rounded-md h-11 px-6 gradient-primary text-white font-semibold text-sm">Créer la tontine individuelle</button><a href="#/individuelles" class="rounded-md h-11 px-6 border border-input text-sm font-medium inline-flex items-center">Annuler</a></div>' +
    '</div>';
  }

  function lierNouvelleIndiv() {
    var $i = function (id) { return document.getElementById(id); };
    function lire() {
      var montant = Math.max(100, parseInt(($i('n-montant') || {}).value, 10) || 500);
      var nb = Math.max(2, parseInt(($i('n-nb') || {}).value, 10) || 31);
      var freq = ($i('n-freq') || {}).value || 'quotidien';
      var debut = ($i('n-debut') || {}).value;
      var total = montant * nb;
      var recu = S.isAdmin ? total : total - montant;
      var fin = '';
      if (debut) {
        var d = new Date(debut + 'T00:00:00');
        var pas = freq === 'mensuel' ? 31 : (freq === 'hebdomadaire' ? 7 : 1);
        d.setDate(d.getDate() + pas * (nb - 1));
        fin = d.toLocaleDateString('fr-FR');
      }
      var zone = $i('n-apercu');
      if (zone) {
        zone.innerHTML = '<p class="font-semibold mb-2">Aperçu du cycle</p>' +
          '<div class="grid grid-cols-2 gap-2 text-sm">' +
          '<div><p class="text-xs text-muted-foreground">Cotisations</p><p class="font-medium">' + nb + '</p></div>' +
          '<div><p class="text-xs text-muted-foreground">Total cotisé</p><p class="font-medium">' + fmt(total) + '</p></div>' +
          (S.isAdmin ? '' : '<div><p class="text-xs text-muted-foreground">Retenu (gain plateforme)</p><p class="font-medium">−' + fmt(montant) + '</p></div>') +
          '<div><p class="text-xs text-muted-foreground">Vous recevrez</p><p class="font-semibold" style="color:#0E9F6E">' + fmt(recu) + '</p></div></div>' +
          '<p class="text-xs text-muted-foreground mt-3">Si vous cotisez ' + nb + ' fois, vous recevrez ' + fmt(recu) + '' + (S.isAdmin ? '. Aucune cotisation n\'est retenue.' : '. La plateforme retient 1 cotisation (' + fmt(montant) + ') comme gain.') + '</p>';
      }
      var f = $i('n-fin');
      if (f) f.textContent = fin ? 'Date de fin prévue : ' + fin : '';
      var meme = $i('n-meme'), wa = $i('n-wa'), momo = $i('n-momo');
      if (meme && wa && momo && meme.checked) wa.value = momo.value;
      return { montant: montant, nb: nb, freq: freq, debut: debut };
    }
    ['n-montant', 'n-nb', 'n-freq', 'n-debut', 'n-momo'].forEach(function (id) { var e = $i(id); if (e) { e.addEventListener('input', lire); e.addEventListener('change', lire); } });
    var m = $i('n-meme'); if (m) m.addEventListener('change', lire);
    lire();
    var b = $i('n-creer');
    if (b) b.addEventListener('click', function () {
      var v = lire();
      var nom = (($i('n-client') || {}).value || '').trim();
      var momo = (($i('n-momo') || {}).value || '').trim();
      var wa = (($i('n-wa') || {}).value || '').trim();
      var ok = $i('n-ok');
      var msg = $i('n-msg');
      function erreur(t) { if (msg) { msg.textContent = t; msg.className = 'text-sm text-destructive'; } }
      if (!nom) return erreur('Indiquez le nom complet du client.');
      if (momo.replace(/\D/g, '').length < 8) return erreur('Numéro Mobile Money invalide.');
      if (wa.replace(/\D/g, '').length < 8) return erreur('Numéro WhatsApp invalide.');
      if (!ok || !ok.checked) return erreur('Veuillez accepter les conditions d\'utilisation.');
      b.disabled = true;
      (function () {
        function local() {
          try {
            var o = JSON.parse(localStorage.getItem('tontinepro-session-v2') || '{}');
            return o.access_token || (o.currentSession && o.currentSession.access_token) || '';
          } catch (e) { return ''; }
        }
        return sb.auth.getSession().then(function (r) {
          var s = r.data && r.data.session;
          if (s && s.access_token) return s.access_token;
          return sb.auth.refreshSession().then(function (r2) {
            var s2 = r2.data && r2.data.session;
            return (s2 && s2.access_token) || local();
          });
        });
      })().then(function (jeton) {
        if (!jeton) { b.disabled = false; return erreur('Session expirée. Reconnectez-vous.'); }
        return fetch('/api/tontine-create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jeton },
          body: JSON.stringify({ nom: nom, montant: v.montant, frequence: v.freq, nb_paiements: v.nb, date_debut: v.debut, momo: momo, whatsapp: wa })
        }).then(function (x) { return x.json(); });
      }).then(function (d) {
        if (!d || !d.ok) { b.disabled = false; return erreur((d && d.error) ? 'Création refusée : ' + d.error : 'Création impossible pour le moment.'); }
        message('Tontine individuelle créée.', true);
        charger().then(function () { location.hash = '#/individuelle/' + d.tontine.id; });
      }).catch(function () { b.disabled = false; erreur('Connexion impossible. Réessayez.'); });
    });
  }
  function vueIndividuelle(id) {
    var t = S.t.filter(function (x) { return x.id === id; })[0];
    if (!t) return '<p class="text-sm text-muted-foreground">Introuvable.</p>';
    var c = cotsDe(id).filter(function (x) { return x.statut === 'paye'; });
    var nb = t.nb_paiements || 1;
    var cases = '';
    for (var i = 1; i <= nb; i++) {
      var faite = c.some(function (x) { return x.tour === i; });
      var enAtt = cotsDe(id).filter(function (x) { return x.tour === i && x.statut !== 'paye'; }).length > 0;
      cases += '<button class="case tp-case ' + (faite ? 'paye' : (enAtt ? 'attente' : '')) + '" data-t="' + i + '" data-etat="' + (faite ? 'paye' : (enAtt ? 'attente' : 'libre')) + '">' + i + '</button>';
    }
    var admin = !!S.isAdmin;
    return '<a href="#/individuelles" class="text-sm text-primary">← Tontines individuelles</a>' +
      '<div class="mt-3 p-5 rounded-2xl border border-border bg-card"><h1 class="text-xl font-bold">' + esc(t.nom) + '</h1><p class="text-sm text-muted-foreground">' + fmt(t.montant) + ' / ' + esc(t.frequence) + '</p>' +
      '<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm"><div><p class="text-muted-foreground">Versées</p><p class="font-semibold">' + c.length + '/' + nb + '</p></div><div><p class="text-muted-foreground">Total cotisé</p><p class="font-semibold">' + fmt(c.reduce(function (s, x) { return s + x.montant; }, 0)) + '</p></div><div><p class="text-muted-foreground">Vous recevrez</p><p class="font-semibold">' + fmt(Math.max(0, (S.isAdmin ? nb : nb - 1) * t.montant)) + '</p></div><div><p class="text-muted-foreground">Restantes</p><p class="font-semibold">' + (nb - c.length) + '</p></div></div></div>' +
      '<div class="mt-5"><h2 class="font-semibold mb-3">Carnet de cotisation</h2><div class="tp-carnet">' +
      '<div class="tp-carnet-tete"><div><p class="tp-carnet-nom">' + esc(t.nom) + '</p><p class="tp-carnet-sous">' + fmt(t.montant) + '<span> / ' + esc(t.frequence) + '</span></p></div><span class="tp-carnet-pastille">' + c.length + ' / ' + nb + '</span></div>' +
      '<div class="tp-carnet-grille">' + cases + '</div>' +
      (c.length < nb ? '<button id="btn-payer-cot" class="tp-carnet-btn">Payer ' + fmt(fraisDe(t.montant).total) + '</button><p class="tp-carnet-aide">Cotisation ' + fmt(t.montant) + ' + ' + (S.isAdmin ? 'frais SasPay ' : 'frais de service ') + fmt(fraisDe(t.montant).frais) + ' = ' + fmt(fraisDe(t.montant).total) + '. La case se valide dès que SasPay confirme.</p>' : '<p class="tp-carnet-aide">Carnet complet : toutes les cotisations sont versées.</p>') +
      '<p class="tp-carnet-pied">' + fmt(c.reduce(function (som, x) { return som + (Number(x.montant) || 0); }, 0)) + ' cotisés</p>' +
      '</div></div>' +
      (admin ? '<p class="text-xs text-muted-foreground mt-3">En super admin, cliquez sur une case pour enregistrer ou annuler une cotisation.</p>' : '') + '</div>' +
      '<div class="mt-5 p-5 rounded-2xl border border-border bg-card"><h2 class="font-semibold mb-2">Retrait</h2><p class="text-sm text-muted-foreground">' + ((S.isAdmin ? c.length < 1 : c.length < 2) ? 'Vous devez cotiser au moins ' + (S.isAdmin ? '1 fois' : '2 fois') + ' pour demander un retrait.' : 'Vous pouvez demander un retrait depuis « Mon solde & retraits ».') + '</p><a href="#/retraits" class="inline-block mt-3 text-sm text-primary font-medium">Aller aux retraits →</a></div>';
  }

  function lierIndividuelle(id) {
    var t = S.t.filter(function (x) { return x.id === id; })[0];
    var bp = document.getElementById('btn-payer-cot');
    if (bp && t) {
      bp.addEventListener('click', function () {
        var deja = cotsDe(id).filter(function (x) { return x.statut === 'paye'; }).map(function (x) { return x.tour; });
        var tour = 1;
        for (var i = 1; i <= (t.nb_paiements || 1); i++) { if (deja.indexOf(i) < 0) { tour = i; break; } }
        bp.disabled = true; bp.textContent = 'Ouverture du paiement…';
        sb.auth.getSession().then(function (r) {
          var tok = (r.data && r.data.session && r.data.session.access_token) || '';
          return fetch('/api/cotisation-payer', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ tontine_id: id, tour: tour }) }).then(function (x) { return x.json(); });
        }).then(function (d) {
          if (d && d.checkout_url) { location.href = d.checkout_url; return; }
          bp.disabled = false; bp.textContent = 'Payer ' + fmt(fraisDe(t.montant).total) + ' par Mobile Money';
          message((d && d.error) ? 'Paiement indisponible : ' + d.error : 'Paiement indisponible pour le moment.', false);
        }).catch(function () { bp.disabled = false; bp.textContent = 'Payer ' + fmt(fraisDe(t.montant).total) + ' par Mobile Money'; message('Connexion impossible.', false); });
      });
    }
    if (!t || !S.isAdmin) return;
    Array.prototype.forEach.call(document.querySelectorAll('.case'), function (b) {
      b.addEventListener('click', function () {
        var tour = parseInt(b.getAttribute('data-t'), 10);
        var exist = S.c.filter(function (x) { return x.tontine_id === id && x.tour === tour; })[0];
        if (exist) { sb.from('cotisations').delete().eq('id', exist.id).then(function () { rechargerIndiv(id); }); return; }
        sb.from('cotisations').insert({ tontine_id: id, membre_id: membresDe(id)[0].id, tour: tour, montant: t.montant, statut: 'paye', paye_le: new Date().toISOString() }).then(function () { rechargerIndiv(id); });
      });
    });
  }

  function verifierPaiementRetour() {
    try {
      var m = /[?&]paiement=([^&]+)/.exec(location.search || '');
      if (!m) return;
      fetch('/api/saspay/status?cotisation_id=' + encodeURIComponent(decodeURIComponent(m[1]))).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.statut === 'paye') { message('Paiement confirmé, case validée.', true); charger().then(function () { rendre(); }); }
        else { message('Paiement en attente de confirmation.', false); }
        history.replaceState(null, '', '/espace');
      }).catch(function () {});
    } catch (e) {}
  }

  function rechargerIndiv(id) { charger().then(function () { location.hash = '#/individuelle/' + id; rendre(); }); }

  function vueRetraits() {
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    var total = payes.reduce(function (s, c) { return s + (Number(c.montant) || 0); }, 0);
    var enAttente = S.r.filter(function (x) { return x.statut === 'en_attente'; });
    var dejaSorti = S.r.reduce(function (s, x) { return s + ((x.statut === 'verse' || x.statut === 'approuve' || (x.statut === 'en_attente' && (!x.created_at || Date.parse(x.created_at) > Date.now() - 1800000))) ? (Number(x.montant) || 0) : 0); }, 0);
    var soldeReel = Math.max(0, total - dejaSorti);
    var attenteTotal = enAttente.reduce(function (s, x) { return s + (Number(x.montant) || 0); }, 0);
    var verses = S.r.filter(function (x) { return x.statut === 'verse'; }).length;
    var ops = ['MTN MoMo', 'Moov Money', 'Celtiis Cash'];
    var pastille = function (st) {
      var map = { en_attente: ['En attente', 'tp-ret-pill tp-ret-pill-gold'], approuve: ['Approuvé', 'tp-ret-pill tp-ret-pill-ok'], verse: ['Versé', 'tp-ret-pill tp-ret-pill-ok'], rejete: ['Rejeté', 'tp-ret-pill tp-ret-pill-ko'] };
      var v = map[st] || [st, 'tp-ret-pill'];
      return '<span class="' + v[1] + '">' + esc(v[0]) + '</span>';
    };
    return '<div class="tp-ret">' +
      '<div class="tp-ret-title"><h1>Mon solde &amp; retraits</h1><p>Retirez vos cotisations validées vers votre compte Mobile Money.</p></div>' +
      '<div class="tp-ret-hero"><div class="tp-ret-hero-main"><p>Solde retirable</p><strong>' + fmt(soldeReel) + '</strong></div>' +
        '<div class="tp-ret-hero-grid"><div><span>En attente</span><b>' + fmt(attenteTotal) + '</b></div><div><span>Retraits effectués</span><b>' + verses + '</b></div></div></div>' +
      '<div class="tp-ret-card"><h2>Nouvelle demande de retrait</h2>' +
        '<label class="tp-ret-lab" for="r-montant">Montant (FCFA)</label>' +
        '<input id="r-montant" class="tp-ret-input" type="number" inputmode="numeric" min="100" step="100" placeholder="Ex. 5 000">' +
        '<div class="tp-ret-chips" id="r-chips"><button type="button" class="tp-ret-chip" data-m="1000">1 000</button><button type="button" class="tp-ret-chip" data-m="2500">2 500</button><button type="button" class="tp-ret-chip" data-m="5000">5 000</button><button type="button" class="tp-ret-chip" data-m="max">Tout</button></div>' +
        '<p class="tp-ret-hint">Disponible : <b>' + fmt(soldeReel) + '</b> · minimum <span id="r-mini">' + fmt(seuilRetrait(ops[0])) + '</span></p>' +
        '<label class="tp-ret-lab">Opérateur</label>' +
        '<div class="tp-ret-ops" id="r-ops">' + ops.map(function (o, i) { return '<button type="button" class="tp-ret-op' + (i === 0 ? ' is-on' : '') + '" data-op="' + o + '"><span class="tp-ret-op-dot"></span><span>' + o + '</span></button>'; }).join('') + '</div>' +
        '<input type="hidden" id="r-op" value="' + ops[0] + '">' +
        '<label class="tp-ret-lab" for="r-num">Numéro de réception</label>' +
        '<input id="r-num" class="tp-ret-input" type="tel" inputmode="numeric" autocomplete="tel" placeholder="Ex. 0197000000">' +
        '<label class="tp-ret-lab" for="r-note">Motif (facultatif)</label>' +
        '<input id="r-note" class="tp-ret-input" placeholder="Ex. frais de scolarité">' +
        '<div class="tp-ret-sum"><div><span>Frais de transaction' + (S.isAdmin ? '' : ' (5 %)') + '</span><b id="r-frais-v">—</b></div><div class="tp-ret-sum-net"><span>Vous recevez</span><b id="r-net-v">—</b></div></div>' +
        '<button id="r-envoyer" type="button" class="tp-ret-btn">Enregistrer ma demande</button>' +
        '<p class="tp-ret-legal">Minimum 200 FCFA. La demande est approuvée automatiquement par SasPay, puis versée sur le numéro indiqué. Limite quotidienne : ' + fmt(S.cfg.limite_retrait) + '.</p></div>' +
      '<div id="r-conf" class="tp-conf"><div class="tp-conf-box">' +
        '<h3>Confirmer le retrait</h3>' +
        '<p class="tp-conf-intro">Vérifiez le numéro et le montant : une fois confirmé, le versement est définitif.</p>' +
        '<div class="tp-conf-ligne"><span>Montant demandé</span><b id="r-conf-montant">—</b></div>' +
        '<div class="tp-conf-ligne"><span>Opérateur</span><b id="r-conf-op">—</b></div>' +
        '<div class="tp-conf-ligne"><span>Numéro de réception</span><b id="r-conf-num">—</b></div>' +
        '<div class="tp-conf-ligne"><span>Frais</span><b id="r-conf-frais">—</b></div>' +
        '<div class="tp-conf-ligne tp-conf-net"><span>Vous recevez</span><b id="r-conf-net">—</b></div>' +
        '<p class="tp-conf-note">Si une information est fausse, touchez « Modifier » pour la corriger avant d’accepter.</p>' +
        '<div class="tp-conf-actions"><button type="button" id="r-conf-modifier" class="tp-conf-modifier">Modifier</button><button type="button" id="r-conf-valider" class="tp-conf-valider">Confirmer et envoyer</button></div>' +
      '</div></div>' +
      '<div class="tp-ret-card"><h2>Historique</h2>' + (S.r.length ?
        '<ul class="tp-ret-hist">' + S.r.map(function (x) { return '<li><div class="tp-ret-hist-l"><b>' + fmt(x.montant) + '</b><span>' + esc(x.operateur || '—') + ' · ' + dfr(x.created_at) + '</span>' + (x.note ? '<span style="display:block;font-size:11px;color:#B45309">' + esc(x.note) + '</span>' : '') + '</div>' + pastille(x.statut) + '</li>'; }).join('') + '</ul>'
        : '<p class="tp-ret-empty">Aucun retrait pour le moment.</p>') + '</div></div>';
  }

  // Coût réel du versement SasPay (Bénin) par opérateur.
  var COUT_RETRAIT = {
    'MTN MoMo': { pct: 2.2, fixe: 50, mini: 52, seuil: 100 },
    'Moov Money': { pct: 2.3, fixe: 50, mini: 52, seuil: 200 },
    'Celtiis Cash': { pct: 3, fixe: 50, mini: 80, seuil: 1000 }
  };
  function seuilRetrait(op) {
    var o = COUT_RETRAIT[op] || COUT_RETRAIT['MTN MoMo'];
    return o.seuil;
  }
  function coutSaspayRetrait(m, op) {
    var brut = Math.round(Number(m) || 0);
    var o = COUT_RETRAIT[op] || COUT_RETRAIT['MTN MoMo'];
    return Math.max(o.mini, Math.ceil(brut * o.pct / 100) + o.fixe);
  }
  function fraisRetrait(m, op) {
    var brut = Math.round(Number(m) || 0);
    var cout = coutSaspayRetrait(brut, op);
    var part = (S && S.isAdmin) ? cout : Math.max(Math.round(brut * 0.05), cout);
    return Math.min(part, Math.max(0, brut - 1));
  }

  function lierRetraits() {
    var btn = $('r-envoyer');
    if (!btn) return;
    var champ = $('r-montant'), num = $('r-num'), note = $('r-note');
    var solde = Math.max(0, S.c.filter(function (c) { return c.statut === 'paye'; }).reduce(function (s, c) { return s + (Number(c.montant) || 0); }, 0) - S.r.reduce(function (s, x) { return s + ((x.statut === 'verse' || x.statut === 'approuve' || (x.statut === 'en_attente' && (!x.created_at || Date.parse(x.created_at) > Date.now() - 1800000))) ? (Number(x.montant) || 0) : 0); }, 0));
    var puces = function () { return document.querySelectorAll('#r-chips .tp-ret-chip'); };
    var tuiles = function () { return document.querySelectorAll('#r-ops .tp-ret-op'); };
    var conf = $('r-conf');

    var maj = function () {
      var m = parseInt((champ.value || '').replace(/\s/g, ''), 10) || 0;
      var sel = ($('r-op') && $('r-op').value) || '';
      var mv = $('r-mini');
      if (mv) mv.textContent = fmt(seuilRetrait(sel));
      var fv = $('r-frais-v'), nv = $('r-net-v');
      if (fv && nv) {
        var op = ($('r-op') && $('r-op').value) || '';
        if (m > 0) { var f = fraisRetrait(m, op); fv.textContent = fmt(f); nv.textContent = fmt(m - f); }
        else { fv.textContent = '—'; nv.textContent = '—'; }
      }
      Array.prototype.forEach.call(puces(), function (b) { b.classList.toggle('is-on', parseInt(b.getAttribute('data-m'), 10) === m); });
    };
    champ.addEventListener('input', maj);
    Array.prototype.forEach.call(puces(), function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-m');
        champ.value = v === 'max' ? String(solde) : v;
        maj();
      });
    });
    Array.prototype.forEach.call(tuiles(), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(tuiles(), function (o) { o.classList.remove('is-on'); });
        b.classList.add('is-on');
        $('r-op').value = b.getAttribute('data-op');
        maj();
      });
    });
    maj();

    var fermer = function () { if (conf) conf.classList.remove('ouvert'); };
    var occupe = false;
    var fin = function (ok, texte) {
      occupe = false;
      if (btn.parentNode) { btn.disabled = false; btn.textContent = 'Enregistrer ma demande'; }
      message(texte, !!ok);
    };

    var envoyer = function (m, tel, f) {
      occupe = true;
      btn.disabled = true;
      btn.textContent = 'Approbation SasPay…';
      champ.value = '';
      var finEnvoi = function (d) {
        if (d && d.ok) {
          message(d.statut === 'verse' ? 'Retrait versé : ' + fmt(d.net) + ' envoyés sur votre numéro.' : 'Retrait approuvé par SasPay : ' + fmt(d.net) + ' en cours de versement.', true);
        } else {
          message((d && d.statut_retrait === 'rejete' ? 'Retrait non effectué : ' : 'Demande enregistrée. ') + ((d && d.message) || 'SasPay doit encore approuver ce retrait.'), false);
        }
        occupe = false;
        if (btn.parentNode) { btn.disabled = false; btn.textContent = 'Enregistrer ma demande'; }
        recharger();
      };
      var req = null;
      try {
        req = sb.from('retraits').insert({ user_id: S.user.id, montant: m, operateur: $('r-op').value, numero: tel, note: (note.value || '').trim(), statut: 'en_attente' }).select('id');
      } catch (e) { fin(false, 'Erreur inattendue : ' + e.message); return; }
      try {
        req.then(function (r) {
          if (r && r.error) { fin(false, 'Demande refusée : ' + r.error.message); return; }
          try {
            sb.from('journal').insert({ user_id: S.user.id, type: 'retrait', message: 'Demande de retrait de ' + fmt(m) + ' (frais ' + (S.isAdmin ? '3,5 %' : '5 %') + ' : ' + fmt(f) + ', net ' + fmt(m - f) + ')', montant: m - f });
          } catch (e2) {}
          var id = (r && r.data && r.data[0] && r.data[0].id) || null;
          if (!id) { finEnvoi({ ok: false, message: 'Demande enregistrée, en attente de SasPay.' }); return; }
          sb.auth.getSession().then(function (s) {
            var tok = s.data && s.data.session ? s.data.session.access_token : null;
            if (!tok) { finEnvoi({ ok: false, message: 'Session expirée, la demande reste en attente.' }); return; }
            fetch('/api/saspay/payout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ retrait_id: id }) })
              .then(function (x) { return x.json(); })
              .then(finEnvoi)
              .catch(function () { finEnvoi({ ok: false, message: 'SasPay injoignable, la demande reste en attente.' }); });
          });
        }, function () { fin(false, 'Connexion impossible. Vérifiez votre réseau et réessayez.'); });
      } catch (e3) { fin(false, 'Erreur inattendue : ' + e3.message); }
    };

    btn.addEventListener('click', function () {
      if (occupe) return;
      var m = parseInt((champ.value || '').replace(/\s/g, ''), 10) || 0;
      var tel = (num.value || '').replace(/[^0-9]/g, '');
      if (!S.user || !S.user.id) { message('Session expirée : reconnectez-vous pour continuer.', false); return; }
      var mini = seuilRetrait($('r-op').value);
      if (m < mini) { message('Le minimum pour ' + $('r-op').value + ' est de ' + fmt(mini) + '.', false); champ.focus(); return; }
      if (m > solde) { message('Solde insuffisant : ' + fmt(solde) + ' disponibles.', false); return; }
      if (tel.length < 8) { message('Saisissez un numéro de réception valide.', false); num.focus(); return; }
      var f = fraisRetrait(m, $('r-op').value);
      if (conf) {
        $('r-conf-montant').textContent = fmt(m);
        $('r-conf-op').textContent = $('r-op').value;
        $('r-conf-num').textContent = tel;
        $('r-conf-frais').textContent = fmt(f);
        $('r-conf-net').textContent = fmt(m - f);
        conf.classList.add('ouvert');
        conf.setAttribute('data-m', String(m));
        conf.setAttribute('data-tel', tel);
        conf.setAttribute('data-f', String(f));
        return;
      }
      envoyer(m, tel, f);
    });

    var bModif = $('r-conf-modifier'), bValide = $('r-conf-valider');
    if (bModif) bModif.addEventListener('click', fermer);
    if (conf) conf.addEventListener('click', function (e) { if (e.target === conf) fermer(); });
    if (bValide) bValide.addEventListener('click', function () {
      var m = parseInt(conf.getAttribute('data-m'), 10) || 0;
      var tel = conf.getAttribute('data-tel') || '';
      var f = parseInt(conf.getAttribute('data-f'), 10) || 0;
      fermer();
      envoyer(m, tel, f);
    });
  }

  function vueVerification() {
    var attente = S.c.filter(function (c) { return c.statut !== 'paye'; });
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    return '<h1 class="text-2xl font-bold mb-4">Paiements SasPay</h1>' +
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + carte('Confirmées', payes.length) + carte('En attente', attente.length) + carte('À régler', attente.length) + carte('Total', S.c.length) + '</div>' +
      '<div class="mt-6 p-5 rounded-2xl border border-border bg-card"><h2 class="font-semibold mb-3">Transactions</h2>' +
      (S.c.length ? '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-muted-foreground border-b border-border"><th class="py-2">Membre</th><th class="py-2">Tontine</th><th class="py-2">Montant</th><th class="py-2">Statut</th><th class="py-2"></th></tr></thead><tbody>' + S.c.slice(0, 50).map(function (c) {
        var m = S.m.filter(function (x) { return x.id === c.membre_id; })[0];
        var t = S.t.filter(function (x) { return x.id === c.tontine_id; })[0];
        return '<tr class="border-b border-border"><td class="py-2">' + esc(m ? m.nom : '—') + '</td><td class="py-2">' + esc(t ? t.nom : '—') + '</td><td class="py-2">' + fmt(fraisDe(c.montant).total) + '<span class="block text-[11px] text-muted-foreground">dont ' + fmt(fraisDe(c.montant).frais) + ' de frais</span></td><td class="py-2">' + (c.statut === 'paye' ? 'Confirmé' : 'En attente') + '</td><td class="py-2 text-right">' + (c.statut === 'paye' ? '' : '<button class="btn-payer text-xs px-3 py-2 rounded-md gradient-primary text-white font-semibold" data-c="' + c.id + '">Payer avec SasPay</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="text-sm text-muted-foreground">Aucune transaction.</p>') + '</div>';
  }

  function lierVerification() {
    Array.prototype.forEach.call(document.querySelectorAll('.btn-payer'), function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-c');
        b.disabled = true; b.textContent = 'Ouverture…';
        sb.auth.getSession().then(function (r) {
          var tok = r.data && r.data.session ? r.data.session.access_token : null;
          if (!tok) { message('Reconnectez-vous pour payer.', false); b.disabled = false; b.textContent = 'Payer avec SasPay'; return; }
          fetch('/api/saspay/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
            body: JSON.stringify({ cotisation_id: id })
          }).then(function (x) { return x.json(); }).then(function (d) {
            if (d && d.checkout_url) { window.location.href = d.checkout_url; return; }
            message((d && d.message) || 'Le paiement SasPay n\'a pas pu être ouvert.', false);
            b.disabled = false; b.textContent = 'Payer avec SasPay';
          }).catch(function () {
            message('Connexion au paiement impossible.', false);
            b.disabled = false; b.textContent = 'Payer avec SasPay';
          });
        });
      });
    });
  }

  function vueUtilisateurs() {
    if (!S.isAdmin) return '<p class="text-sm text-muted-foreground">Section réservée à l\'administrateur.</p>';
    return '<h1 class="text-2xl font-bold mb-4">Utilisateurs</h1><div id="liste-users" class="p-5 rounded-2xl border border-border bg-card"><p class="text-sm text-muted-foreground">Chargement…</p></div>';
  }

  function lierUtilisateurs() {
    if (!S.isAdmin) return;
    sb.from('profiles').select('*').order('created_at', { ascending: false }).then(function (r) {
      var box = $('liste-users'); if (!box) return;
      var rows = r.data || [];
      box.innerHTML = '<p class="text-sm text-muted-foreground mb-3">' + rows.length + ' compte(s)</p>' +
        '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-muted-foreground border-b border-border"><th class="py-2">Nom</th><th class="py-2">Email</th><th class="py-2">Rôle</th><th class="py-2">Inscrit</th></tr></thead><tbody>' +
        rows.map(function (p) { return '<tr class="border-b border-border"><td class="py-2">' + esc(p.full_name || '—') + '</td><td class="py-2 break-all">' + esc(p.email || '—') + '</td><td class="py-2">' + esc(p.role === 'admin' ? 'Administrateur' : 'Membre') + '</td><td class="py-2">' + dfr(p.created_at) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    });
  }

  function vueJournal() {
    return '<h1 class="text-2xl font-bold mb-4">Journal financier</h1><div class="p-5 rounded-2xl border border-border bg-card">' +
      (S.j.length ? '<ul class="space-y-3 text-sm">' + S.j.map(function (e) { return '<li class="flex justify-between gap-3 border-b border-border pb-2"><div><p>' + esc(e.message) + '</p><p class="text-xs text-muted-foreground">' + esc(e.type) + ' · ' + dfr(e.created_at) + '</p></div><span class="whitespace-nowrap font-medium">' + fmt(e.montant) + '</span></li>'; }).join('') + '</ul>' : '<p class="text-sm text-muted-foreground">Aucune écriture.</p>') + '</div>';
  }

  function vueConfiguration() {
    if (!S.isAdmin) return '<p class="text-sm text-muted-foreground">Section réservée à l\'administrateur.</p>';
    return '<h1 class="text-2xl font-bold mb-4">Configuration</h1><div class="p-5 rounded-2xl border border-border bg-card grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">' +
      '<div class="space-y-2"><label class="text-sm font-medium">Marge nette après SasPay (%)</label><input id="c-com" type="number" step="0.5" value="' + (S.cfg.commission_retrait || 1.5) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Limite de retrait (FCFA)</label><input id="c-lim" type="number" value="' + (S.cfg.limite_retrait || 200000) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Prix Standard</label><input id="c-std" type="number" value="' + (S.cfg.prix_standard || 500) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Prix Premium</label><input id="c-pem" type="number" value="' + (S.cfg.prix_premium || 1500) + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="sm:col-span-2"><button id="c-save" class="rounded-md h-11 px-6 gradient-primary text-white font-semibold">Enregistrer</button></div></div>';
  }

  function lierConfiguration() {
    var b = $('c-save'); if (!b) return;
    b.addEventListener('click', function () {
      var d = { commission_retrait: Number($('c-com').value), limite_retrait: parseInt($('c-lim').value, 10), prix_standard: parseInt($('c-std').value, 10), prix_premium: parseInt($('c-pem').value, 10) };
      sb.from('config_plateforme').update(d).eq('id', true).then(function (r) { if (r.error) { message(r.error.message, false); return; } message('Configuration enregistrée.', true); charger().then(rendre); });
    });
  }

  function vueRappels() {
    var retard = S.c.filter(function (c) { return c.statut !== 'paye'; });
    return '<h1 class="text-2xl font-bold mb-1">Rappels WhatsApp</h1><p class="text-sm text-muted-foreground mb-4">Membres en retard de cotisation.</p>' +
      '<div class="p-5 rounded-2xl border border-border bg-card">' +
      (retard.length ? '<ul class="space-y-2 text-sm">' + retard.map(function (c) {
        var m = S.m.filter(function (x) { return x.id === c.membre_id; })[0];
        var t = S.t.filter(function (x) { return x.id === c.tontine_id; })[0];
        return '<li class="flex flex-wrap justify-between items-center gap-2 border-b border-border pb-2"><span>' + esc(m ? m.nom : '—') + ' · ' + esc(t ? t.nom : '—') + ' · tour ' + c.tour + '</span><button class="btn-relance text-xs px-3 py-2 rounded-md border border-input" data-m="' + c.membre_id + '" data-t="' + c.tontine_id + '">Relancer</button></li>';
      }).join('') + '</ul>' : '<p class="text-sm text-muted-foreground">Aucun retard détecté.</p>') + '</div>';
  }

  function lierRappels() {
    Array.prototype.forEach.call(document.querySelectorAll('.btn-relance'), function (b) {
      b.addEventListener('click', function () {
        var t = S.t.filter(function (x) { return x.id === b.getAttribute('data-t'); })[0];
        rappelMembre(b.getAttribute('data-m'), t);
      });
    });
  }

  function vueProfil() {
    return '<h1 class="text-2xl font-bold mb-4">Mon profil</h1><div class="p-5 rounded-2xl border border-border bg-card max-w-xl space-y-3">' +
      '<div class="space-y-2"><label class="text-sm font-medium">Nom complet</label><input id="p-nom" value="' + esc(S.profil.full_name || '') + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Téléphone</label><input id="p-tel" value="' + esc(S.profil.phone || '') + '" class="w-full rounded-md border border-input bg-transparent px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Email</label><input value="' + esc(S.user.email) + '" disabled class="w-full rounded-md border border-input bg-muted px-3 h-11"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Rôle</label><input value="' + (S.isAdmin ? 'Super-Admin' : 'Membre') + '" disabled class="w-full rounded-md border border-input bg-muted px-3 h-11"></div>' +
      '<button id="p-save" class="rounded-md h-11 px-6 gradient-primary text-white font-semibold">Enregistrer</button></div>';
  }

  function lierProfil() {
    var b = $('p-save'); if (!b) return;
    b.addEventListener('click', function () {
      sb.from('profiles').update({ full_name: $('p-nom').value.trim(), phone: $('p-tel').value.trim() }).eq('id', S.user.id).then(function (r) {
        if (r.error) { message(r.error.message, false); return; }
        S.profil.full_name = $('p-nom').value.trim(); S.profil.phone = $('p-tel').value.trim();
        message('Profil enregistré.', true); dessinerMenu();
      });
    });
  }

  function vueCalendrier() {
    var lignes = [];
    mesTontines().forEach(function (t) { lignes.push({ nom: t.nom, date: t.date_debut, freq: t.frequence, montant: t.montant }); });
    return '<h1 class="text-2xl font-bold mb-4">Calendrier des tours</h1><div class="p-5 rounded-2xl border border-border bg-card">' +
      (lignes.length ? '<ul class="space-y-2 text-sm">' + lignes.map(function (l) { return '<li class="flex justify-between border-b border-border pb-2"><span>' + esc(l.nom) + ' · ' + esc(l.freq) + '</span><span class="text-muted-foreground">' + dfr(l.date) + ' · ' + fmt(l.montant) + '</span></li>'; }).join('') + '</ul>' : '<p class="text-sm text-muted-foreground">Aucun tour planifié.</p>') + '</div>';
  }

  function vueRapports() {
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    var total = payes.reduce(function (s, c) { return s + c.montant; }, 0);
    return '<h1 class="text-2xl font-bold mb-4">Rapports financiers</h1><div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + carte('Total cotisé', fmt(total)) + carte('Paiements', payes.length) + carte('Commissions', fmt(Math.round(total * (S.cfg.commission_retrait || 1.5) / 100))) + carte('Retraits', S.r.length) + '</div>';
  }

  function vueAnnuaire() {
    return '<h1 class="text-2xl font-bold mb-4">Annuaire des membres</h1><div class="p-5 rounded-2xl border border-border bg-card"><input id="a-q" placeholder="Rechercher par nom ou téléphone" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm mb-3"><div id="a-res"></div></div>';
  }

  function lierAnnuaire() {
    var q = $('a-q'); if (!q) return;
    var afficher = function () {
      var v = q.value.trim().toLowerCase();
      var liste = S.m.filter(function (m) { return !v || (m.nom || '').toLowerCase().indexOf(v) >= 0 || (m.telephone || '').indexOf(v) >= 0; });
      $('a-res').innerHTML = '<p class="text-sm text-muted-foreground mb-2">' + liste.length + ' membre(s)</p>' + liste.slice(0, 50).map(function (m) { return '<div class="flex justify-between border-b border-border py-2 text-sm"><span>' + esc(m.nom) + '</span><span class="text-muted-foreground">' + esc(m.telephone || '—') + '</span></div>'; }).join('');
    };
    q.addEventListener('input', afficher); afficher();
  }

  function vueAide() {
    return '<h1 class="text-2xl font-bold mb-4">Aide & tutoriels</h1><div class="p-5 rounded-2xl border border-border bg-card space-y-3 text-sm"><p><strong>Créer votre première tontine</strong> — Groupes → + Nouvelle tontine, puis les 3 étapes.</p><p><strong>Inviter et gérer les membres</strong> — ouvrez le groupe, ajoutez les membres et utilisez « Inviter sur WhatsApp ».</p><p><strong>Enregistrer les cotisations</strong> — dans le groupe, bouton « Confirmer » sur chaque membre.</p><p><strong>Effectuer un versement</strong> — Mon solde & retraits, puis « Enregistrer la demande ».</p></div>';
  }

  function vueRevenus() {
    if (!S.isAdmin) return '<p class="text-sm text-muted-foreground">Section réservée à l\'administrateur.</p>';
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    var total = payes.reduce(function (s, c) { return s + c.montant; }, 0);
    return '<h1 class="text-2xl font-bold mb-4">Revenus</h1><div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + carte('Montant total', fmt(total)) + carte('Commissions', fmt(Math.round(total * (S.cfg.commission_retrait || 1.5) / 100))) + carte('Transactions', payes.length) + carte('Retraits en attente', S.r.filter(function (x) { return x.statut === 'en_attente'; }).length) + '</div>';
  }

  function vueNotifications() {
    var toutes = mesTontines();
    var options = toutes.map(function (t) {
      return '<option value="' + t.id + '">' + esc(t.nom) + ((t.type === 'individuelle' || t.type === 'individuel') ? ' — individuelle' : '') + '</option>';
    }).join('');
    return '<h1 class="text-2xl font-bold mb-1">Notifications</h1><p class="text-sm text-muted-foreground mb-4">Envoyez un message aux membres par e-mail ou par WhatsApp.</p>' +
      '<div class="p-5 rounded-2xl border border-border bg-card space-y-3 max-w-2xl">' +
      '<div class="space-y-2"><label class="text-sm font-medium">Tontine</label><select id="n-tontine" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm">' + (options || '<option value="">Aucune tontine</option>') + '</select></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Destinataires</label><select id="n-cible" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm"><option value="tous">Tous les membres</option><option value="retard">Membres en retard</option></select></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Message</label><textarea id="n-texte" rows="4" class="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm">Bonjour, votre cotisation est attendue. Merci de régler avant la prochaine échéance. — TontinePro</textarea></div>' +
      '<div class="flex flex-wrap gap-3"><button id="n-wa" class="rounded-md h-11 px-5 gradient-primary text-white font-semibold text-sm">Envoyer par WhatsApp</button><button id="n-mail" class="rounded-md h-11 px-5 border border-input font-semibold text-sm">Envoyer par e-mail</button></div>' +
      '<p id="n-info" class="text-xs text-muted-foreground"></p></div>' +
      '<div id="n-liste" class="mt-5"></div>';
  }

  function destinataires() {
    var tid = ($('n-tontine') || {}).value;
    var cible = ($('n-cible') || {}).value;
    if (!tid) return [];
    var mb = membresDe(tid);
    if (cible === 'retard') {
      var tour = tourCourant(tid);
      var enRetard = cotsDe(tid).filter(function (c) { return c.tour === tour && c.statut !== 'paye'; }).map(function (c) { return c.membre_id; });
      mb = mb.filter(function (m) { return enRetard.indexOf(m.id) !== -1 || !cotsDe(tid).some(function (c) { return c.membre_id === m.id && c.tour === tour; }); });
    }
    return mb;
  }

  function lierNotifications() {
    var info = function (texte) { var i = $('n-info'); if (i) i.textContent = texte; };
    var envoyer = function (canal) {
      var box = $('n-liste');
      var texte = ($('n-texte') || {}).value ? $('n-texte').value.trim() : '';
      var tid = ($('n-tontine') || {}).value;
      if (!tid) { info('Créez d\'abord une tontine pour envoyer un message.'); return; }
      if (!texte) { info('Écrivez le message avant d\'envoyer.'); return; }
      var tous = destinataires();
      var liste = tous.filter(function (m) {
        return canal === 'wa' ? !!(m.telephone || '').replace(/[^0-9]/g, '') : !!m.email;
      });
      if (!tous.length) { box.innerHTML = ''; info('Cette tontine n\'a aucun membre.'); return; }
      if (!liste.length) {
        box.innerHTML = '';
        info(canal === 'wa' ? 'Aucun membre de cette tontine n\'a de numéro de téléphone.' : 'Aucun membre de cette tontine n\'a d\'adresse e-mail.');
        return;
      }
      box.innerHTML = '<div class="p-5 rounded-2xl border border-border bg-card"><p class="text-sm mb-3">' + liste.length + ' destinataire(s) — appuyez sur « Envoyer » :</p><div class="space-y-2">' +
        liste.map(function (m) {
          var lien = '';
          if (canal === 'wa') {
            var num = (m.telephone || '').replace(/[^0-9]/g, '');
            lien = 'https://wa.me/' + num + '?text=' + encodeURIComponent(texte.replace(/\{nom\}/g, m.nom));
          } else {
            lien = 'mailto:' + (m.email || '') + '?subject=' + encodeURIComponent('TontinePro — information') + '&body=' + encodeURIComponent(texte.replace(/\{nom\}/g, m.nom));
          }
          return '<div class="flex items-center justify-between gap-3 border-b border-border pb-2"><span class="text-sm">' + esc(m.nom) + '</span><a href="' + lien + '" target="_blank" rel="noopener" class="text-xs font-semibold px-3 py-2 rounded-md border border-input">Envoyer</a></div>';
        }).join('') + '</div></div>';
      var info2 = $('n-info');
      if (info2) info2.textContent = canal === 'wa' ? 'Chaque bouton ouvre WhatsApp avec le message prérempli.' : 'Chaque bouton ouvre votre messagerie avec l\'e-mail prérempli.';
      sb.from('journal').insert({ user_id: S.user.id, tontine_id: tid, type: 'notification', message: 'Notification ' + (canal === 'wa' ? 'WhatsApp' : 'e-mail') + ' préparée pour ' + liste.length + ' membre(s)', montant: 0 });
    };
    var a = $('n-wa'); if (a) a.addEventListener('click', function () { envoyer('wa'); });
    var b = $('n-mail'); if (b) b.addEventListener('click', function () { envoyer('mail'); });
  }


  function vueDepots() {
    if (!S.isAdmin) return '<p class="text-sm text-muted-foreground">Section réservée à l\'administrateur.</p>';
    var attente = S.c.filter(function (c) { return c.statut !== 'paye'; });
    var payes = S.c.filter(function (c) { return c.statut === 'paye'; });
    var totalC = payes.reduce(function (a, c) { return a + (Number(c.montant) || 0); }, 0);
    var ligne = function (c, actions) {
      var m = S.m.filter(function (x) { return x.id === c.membre_id; })[0];
      var t = S.t.filter(function (x) { return x.id === c.tontine_id; })[0];
      return '<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 text-sm">' +
        '<div><p class="font-medium">' + esc(m ? m.nom : '—') + ' · ' + esc(t ? t.nom : '—') + '</p>' +
        '<p class="text-xs text-muted-foreground">Tour ' + (c.tour || '—') + ' · ' + fmt(c.montant) + ' · ' + dfr(c.created_at) + '</p></div>' +
        '<div class="flex gap-2">' + actions + '</div></div>';
    };
    var options = S.t.map(function (t) { return '<option value="' + t.id + '" data-m="' + t.montant + '">' + esc(t.nom) + ' — ' + fmt(t.montant) + '</option>'; }).join('');
    return '<h1 class="text-2xl font-bold mb-1">Dépôts</h1><p class="text-sm text-muted-foreground mb-4">Confirmez une cotisation reçue ou enregistrez un dépôt manuel.</p>' +
      '<div class="grid grid-cols-2 lg:grid-cols-3 gap-3">' + carte('À confirmer', attente.length) + carte('Confirmés', payes.length) + carte('Total confirmé', fmt(totalC)) + '</div>' +
      '<div class="p-5 rounded-2xl border border-border bg-card mt-5"><h2 class="font-semibold mb-3">En attente de confirmation</h2>' +
      (attente.length ? attente.slice(0, 40).map(function (c) {
        return ligne(c, '<button class="btn-dep-ok text-xs px-3 py-2 rounded-md gradient-primary text-white font-semibold" data-c="' + c.id + '">Confirmer</button>' +
          '<button class="btn-dep-del text-xs px-3 py-2 rounded-md border border-input" data-c="' + c.id + '">Supprimer</button>');
      }).join('') : '<p class="text-sm text-muted-foreground">Aucun dépôt en attente.</p>') + '</div>' +
      '<div class="p-5 rounded-2xl border border-border bg-card mt-5"><h2 class="font-semibold mb-3">Derniers dépôts confirmés</h2>' +
      (payes.length ? payes.slice(0, 15).map(function (c) {
        return ligne(c, '<button class="btn-dep-ann text-xs px-3 py-2 rounded-md border border-input" data-c="' + c.id + '">Annuler</button>');
      }).join('') : '<p class="text-sm text-muted-foreground">Aucun dépôt confirmé.</p>') + '</div>' +
      '<div class="p-5 rounded-2xl border border-border bg-card mt-5"><h2 class="font-semibold mb-3">Enregistrer un dépôt reçu</h2>' +
      '<div class="grid grid-cols-1 sm:grid-cols-4 gap-3">' +
      '<div class="space-y-2 sm:col-span-2"><label class="text-sm font-medium">Tontine</label><select id="d-tontine" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm">' + (options || '<option value="">Aucune tontine</option>') + '</select></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Tour</label><input id="d-tour" type="number" min="1" value="1" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm"></div>' +
      '<div class="space-y-2"><label class="text-sm font-medium">Montant (FCFA)</label><input id="d-montant" type="number" min="100" class="w-full rounded-md border border-input bg-transparent px-3 h-11 text-sm"></div>' +
      '</div><button id="d-save" class="mt-3 rounded-md h-11 px-5 gradient-primary text-white font-semibold text-sm">Enregistrer comme payé</button></div>';
  }

  function lierDepots() {
    if (!S.isAdmin) return;
    var maj = function (id, champs) {
      sb.from('cotisations').update(champs).eq('id', id).then(function (r) {
        if (r.error) { message(r.error.message, false); return; }
        message(champs.statut === 'paye' ? 'Dépôt confirmé.' : 'Dépôt remis en attente.', true);
        charger().then(rendre);
      });
    };
    Array.prototype.forEach.call(document.querySelectorAll('.btn-dep-ok'), function (b) {
      b.addEventListener('click', function () { maj(b.getAttribute('data-c'), { statut: 'paye', paye_le: new Date().toISOString() }); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.btn-dep-ann'), function (b) {
      b.addEventListener('click', function () { maj(b.getAttribute('data-c'), { statut: 'en_attente', paye_le: null }); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.btn-dep-del'), function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Supprimer définitivement ce dépôt ?')) return;
        sb.from('cotisations').delete().eq('id', b.getAttribute('data-c')).then(function () { charger().then(rendre); });
      });
    });
    var sel = $('d-tontine'), mt = $('d-montant');
    if (sel && mt) {
      var poser = function () { var o = sel.options[sel.selectedIndex]; if (o && o.getAttribute('data-m')) mt.value = fraisDe(Number(o.getAttribute('data-m'))).base; };
      sel.addEventListener('change', poser); poser();
    }
    var btn = $('d-save');
    if (btn) btn.addEventListener('click', function () {
      var tid = sel ? sel.value : '';
      var tour = parseInt(($('d-tour') || {}).value, 10) || 0;
      var montant = parseInt(mt ? mt.value : 0, 10) || 0;
      if (!tid || tour < 1 || montant < 100) { message('Choisissez une tontine, un tour et un montant valide.', false); return; }
      var t = S.t.filter(function (x) { return x.id === tid; })[0];
      var mb = membresDe(tid)[0];
      btn.disabled = true;
      sb.from('cotisations').insert({ tontine_id: tid, membre_id: mb ? mb.id : null, tour: tour, montant: montant, statut: 'paye', paye_le: new Date().toISOString() }).then(function (r) {
        btn.disabled = false;
        if (r.error) { message(r.error.message, false); return; }
        sb.from('journal').insert({ user_id: S.user.id, type: 'depot', message: 'Dépôt confirmé manuellement : ' + (t ? t.nom : tid) + ' tour ' + tour + ' (' + fmt(montant) + ')', montant: montant });
        message('Dépôt enregistré.', true);
        charger().then(rendre);
      });
    });
  }

  function vueRetraitsAdmin() {
    if (!S.isAdmin) return '<p class="text-sm text-muted-foreground">Section réservée à l\'administrateur.</p>';
    var attente = S.r.filter(function (x) { return x.statut === 'en_attente' || x.statut === 'approuve' || x.statut === 'a_valider'; });
    var verses = S.r.filter(function (x) { return x.statut === 'verse'; });
    var montantVerse = verses.reduce(function (a, x) { return a + (Number(x.montant) || 0); }, 0);
    return '<h1 class="text-2xl font-bold mb-1">Retraits</h1><p class="text-sm text-muted-foreground mb-4">Confirmez le versement d\'un retrait ou rejetez-le.</p>' +
      '<div class="grid grid-cols-2 lg:grid-cols-3 gap-3">' + carte('À traiter', attente.length) + carte('Versés', verses.length) + carte('Total versé', fmt(montantVerse)) + '</div>' +
      '<div id="ra-liste" class="p-5 rounded-2xl border border-border bg-card mt-5"><p class="text-sm text-muted-foreground">Chargement…</p></div>';
  }

  function lierRetraitsAdmin() {
    if (!S.isAdmin) return;
    var box = $('ra-liste'); if (!box) return;
    sb.from('profiles').select('id,full_name,email').then(function (rp) {
      var profs = (rp && rp.data) || [];
      var nom = function (id) { var p = profs.filter(function (x) { return x.id === id; })[0]; return p ? (p.full_name || p.email || 'Membre') : 'Membre'; };
      var action = function (x) {
        if (x.statut === 'verse') return '<span class="text-xs text-muted-foreground">Versé</span>';
        if (x.statut === 'rejete') return '<span class="text-xs text-muted-foreground">Rejeté</span>'; if (x.statut === 'a_valider') return '<span class="text-xs" style="color:#B45309">À payer dans SasPay</span>';
        return '<button class="btn-ret-sas text-xs px-3 py-2 rounded-md border border-input font-semibold" data-r="' + x.id + '">Envoyer à SasPay</button>' +
          '<button class="btn-ret-ok text-xs px-3 py-2 rounded-md gradient-primary text-white font-semibold" data-r="' + x.id + '">Marquer versé</button>' +
          '<button class="btn-ret-ko text-xs px-3 py-2 rounded-md border border-input" data-r="' + x.id + '">Rejeter</button>';
      };
      box.innerHTML = '<h2 class="font-semibold mb-3">Demandes de retrait</h2>' +
        '<p id="ra-msg" class="text-xs mb-3" style="color:#667085"></p>' +
        (S.r.length ? S.r.map(function (x) {
          return '<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 text-sm">' +
            '<div><p class="font-medium">' + esc(nom(x.user_id)) + ' · ' + fmt(x.montant) + '</p>' +
            '<p class="text-xs text-muted-foreground">' + esc(x.operateur || '—') + ' · ' + esc(x.numero || '—') + ' · ' + dfr(x.created_at) + ' · ' + esc(x.statut) + '</p></div>' +
            '<div class="flex gap-2">' + action(x) + '</div></div>';
        }).join('') : '<p class="text-sm text-muted-foreground">Aucun retrait enregistré.</p>');
      var set = function (id, statut) {
        sb.from('retraits').update({ statut: statut }).eq('id', id).then(function (r) {
          if (r.error) { message(r.error.message, false); return; }
          sb.from('journal').insert({ user_id: S.user.id, type: 'retrait', message: 'Retrait ' + (statut === 'verse' ? 'confirmé comme versé' : 'rejeté') + ' par l\'administrateur', montant: 0 });
          message(statut === 'verse' ? 'Retrait marqué comme versé.' : 'Retrait rejeté.', true);
          charger().then(rendre);
        });
      };
      Array.prototype.forEach.call(document.querySelectorAll('.btn-ret-sas'), function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-r');
          var dire = function (texte, ok) {
            var z = document.getElementById('ra-msg');
            if (z) { z.textContent = texte; z.style.color = ok ? '#1a7f37' : '#b42318'; }
            try { message(texte, !!ok); } catch (e) {}
          };
          b.disabled = true; b.textContent = 'Envoi…';
          dire('Envoi à SasPay en cours…', true);
          sb.auth.getSession().then(function (sn) {
            var tok = sn.data && sn.data.session ? sn.data.session.access_token : null;
            if (!tok) { b.disabled = false; b.textContent = 'Envoyer à SasPay'; dire('Session expirée, reconnectez-vous.', false); return; }
            var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            var minuterie = ctl ? setTimeout(function () { ctl.abort(); }, 45000) : null;
            return fetch('/api/saspay/payout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ retrait_id: id }), signal: ctl ? ctl.signal : undefined })
              .then(function (x) {
                return x.text().then(function (t) {
                  var d = null; try { d = JSON.parse(t); } catch (e) { d = null; }
                  return { ko: !x.ok, code: x.status, d: d, brut: t || '' };
                });
              })
              .then(function (r) {
                if (minuterie) clearTimeout(minuterie);
                b.disabled = false; b.textContent = 'Envoyer à SasPay';
                var d = r.d || {};
                if (!r.ko && d.ok) {
                  dire(d.statut === 'verse' ? 'SasPay a versé le retrait.' : 'SasPay a accepté le retrait, versement en cours.', true);
                  charger().then(rendre); return;
                }
                var motif = d.message || d.code || d.error || (r.brut || '').replace(/<[^>]*>/g, ' ').slice(0, 140) || 'refus sans motif';
                var deSaspay = (d.error === 'saspay_refus');
                dire((deSaspay ? 'SasPay a refusé : ' : 'Blocage côté TontinePro : ') + motif + ' (HTTP ' + r.code + ')', false);
              })
              .catch(function (e) {
                if (minuterie) clearTimeout(minuterie);
                b.disabled = false; b.textContent = 'Envoyer à SasPay';
                var m = (e && e.name === 'AbortError') ? 'délai dépassé (45 s), aucun retour de SasPay' : ((e && e.message) || 'erreur réseau');
                dire('SasPay injoignable : ' + m, false);
              });
          }, function () { b.disabled = false; b.textContent = 'Envoyer à SasPay'; dire('Session illisible, reconnectez-vous.', false); });
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll('.btn-ret-ok'), function (b) {
        b.addEventListener('click', function () { if (confirm('Confirmer que ce retrait a bien été versé ?')) set(b.getAttribute('data-r'), 'verse'); });
      });
      Array.prototype.forEach.call(document.querySelectorAll('.btn-ret-ko'), function (b) {
        b.addEventListener('click', function () { if (confirm('Rejeter cette demande de retrait ?')) set(b.getAttribute('data-r'), 'rejete'); });
      });
    });
  }

  function rendre() {
    var h = (location.hash || '#/tableau').replace('#', '');
    var parts = h.split('/').filter(Boolean);
    var route = '/' + (parts[0] || 'tableau');
    if (!ecranAutorise(route)) { route = '/tableau'; h = '/tableau'; }
    var id = parts[1];
    var html = '', apres = null;
    if (route === '/tableau') { html = vueTableau(); }
    else if (route === '/revenus') { html = vueRevenus(); }
    else if (route === '/groupes') { html = vueGroupes(); }
    else if (route === '/nouvelle') { if (GROUPES_EN_PAUSE) { html = vuePauseGroupes(); } else { html = vueNouvelle(); apres = lierNouvelle; } }
    else if (route === '/groupe') { html = vueGroupe(id); apres = function () { lierGroupe(id); }; }
    else if (route === '/individuelles') { html = vueIndividuelles(); apres = lierIndividuelles; }
    else if (route === '/nouvelle-individuelle') { html = vueNouvelleIndiv(); apres = lierNouvelleIndiv; }
    else if (route === '/individuelle') { html = vueIndividuelle(id); apres = function () { lierIndividuelle(id); }; }
    else if (route === '/retraits') { html = vueRetraits(); apres = lierRetraits; }
    else if (route === '/depots') { html = vueDepots(); apres = lierDepots; }
    else if (route === '/retraits-admin') { html = vueRetraitsAdmin(); apres = lierRetraitsAdmin; }
    else if (route === '/verification') { html = vueVerification(); apres = lierVerification; }
    else if (route === '/utilisateurs') { html = vueUtilisateurs(); apres = lierUtilisateurs; }
    else if (route === '/journal') { html = vueJournal(); }
    else if (route === '/configuration') { html = vueConfiguration(); apres = lierConfiguration; }
    else if (route === '/rappels') { html = vueRappels(); apres = lierRappels; }
    else if (route === '/notifications') { html = vueNotifications(); apres = lierNotifications; }
    else if (route === '/profil') { html = vueProfil(); apres = lierProfil; }
    else if (route === '/calendrier') { html = vueCalendrier(); }
    else if (route === '/rapports') { html = vueRapports(); }
    else if (route === '/annuaire') { html = vueAnnuaire(); apres = lierAnnuaire; }
    else if (route === '/aide') { html = vueAide(); }
    else { html = '<p class="text-sm text-muted-foreground">Page introuvable.</p>'; }
    $('vue').innerHTML = html;
    dessinerMenu();
    if (apres) apres();
  }

  document.addEventListener('DOMContentLoaded', function () {
    sb.auth.getSession().then(function (r) {
      if (!r.data.session) { window.location.href = '/connexion'; return; }
      S.user = r.data.session.user;
      sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle().then(function (p) {
        S.profil = p.data || {};
        S.isAdmin = S.profil.role === 'admin';
        charger().then(function () { rendre(); verifierPaiementRetour(); });
      });
    });
    window.addEventListener('hashchange', rendre);
    var bm = $('btn-menu-mobile'), dr = $('drawer'), fd = $('drawer-fond');
    function fermerMenu() { if (dr) dr.classList.remove('ouvert'); if (fd) fd.classList.add('hidden'); }
    if (bm && dr) bm.addEventListener('click', function () { dr.classList.add('ouvert'); if (fd) fd.classList.remove('hidden'); });
    var bh = document.querySelector('header button[aria-label="Menu"]');
    if (bh && dr) bh.addEventListener('click', function (e) { e.preventDefault(); dr.classList.add('ouvert'); if (fd) fd.classList.remove('hidden'); });
    if (fd) fd.addEventListener('click', fermerMenu);
    if (dr) dr.addEventListener('click', function (e) { var a = e.target && e.target.closest ? e.target.closest('a') : null; if (a) fermerMenu(); });
    window.addEventListener('hashchange', fermerMenu);
    var b = $('btn-deconnexion');
    if (b) b.addEventListener('click', function () { sb.auth.signOut().then(function () { window.location.href = '/'; }); });
    var sel = $('menu-mobile');
    if (sel) sel.addEventListener('change', function () { location.hash = sel.value; });
  });
})();

// Retour depuis la page de paiement SasPay
(function () {
  if (!/paiement=/.test(location.search)) return;
  var id = decodeURIComponent((location.search.match(/paiement=([^&]+)/) || [])[1] || '');
  if (!id) return;
  fetch('/api/saspay/status?cotisation_id=' + encodeURIComponent(id))
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var ok = d && d.statut === 'paye';
      var bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9999;padding:12px 18px;border-radius:14px;font:600 14px Inter,sans-serif;color:#fff;box-shadow:0 8px 24px rgba(11,31,42,.25);background:' + (ok ? '#0E9F6E' : '#0B1F2A');
      bar.textContent = ok ? 'Paiement confirmé. Merci !' : 'Paiement en cours de vérification.';
      document.body.appendChild(bar);
      setTimeout(function () { bar.remove(); }, 6000);
      if (ok && window.history.replaceState) window.history.replaceState({}, '', '/espace');
    })
    .catch(function () {});
})();
