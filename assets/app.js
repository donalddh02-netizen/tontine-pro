// TontinePro — gestion des tontines
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  if (!cfg.supabaseUrl) return;
  var sb = window.TP || window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tontinepro-session-v2' } });
  var $ = function (id) { return document.getElementById(id); };
  var etat = { user: null, profil: null, tontines: [], tontine: null, membres: [], cotisations: [], tours: [] };
  var fmt = function (n) { return (n || 0).toLocaleString('fr-FR') + ' FCFA'; };
  function msg(id, t, ok) { var el = $(id); if (!el) return; el.classList.remove('hidden'); el.className = 'text-sm mt-3 ' + (ok ? 'text-primary' : 'text-destructive'); el.textContent = t; }

  document.addEventListener('DOMContentLoaded', function () {
    sb.auth.getSession().then(function (r) {
      if (!r.data.session) { window.location.href = '/connexion'; return; }
      etat.user = r.data.session.user;
      var meta = etat.user.user_metadata || {};
      sb.from('profiles').select('*').eq('id', etat.user.id).maybeSingle().then(function (p) {
        etat.profil = p.data || {};
        $('app-hello').textContent = 'Bonjour ' + (etat.profil.full_name || meta.full_name || '') + ' — gérez vos groupes et vos cotisations.';
        chargerTontines();
      });
    });
    $('form-tontine').addEventListener('submit', creerTontine);
    $('retour').addEventListener('click', function () { window.location.hash = ''; });
    window.addEventListener('hashchange', router);
  });

  function router() {
    var h = window.location.hash || '';
    if (h.indexOf('#t/') === 0) { ouvrirTontine(h.slice(3)); }
    else { $('vue-detail').classList.add('hidden'); $('vue-liste').classList.remove('hidden'); }
  }

  function chargerTontines() {
    sb.from('tontines').select('*').order('created_at', { ascending: false }).then(function (r) {
      etat.tontines = r.data || [];
      var box = $('liste-tontines');
      if (!etat.tontines.length) { box.innerHTML = '<p class="text-sm text-muted-foreground">Aucun groupe pour le moment. Créez votre première tontine ci-dessus.</p>'; router(); return; }
      box.innerHTML = '';
      etat.tontines.forEach(function (t) {
        var a = document.createElement('a');
        a.href = '#t/' + t.id;
        a.className = 'block p-5 rounded-2xl border border-border bg-card hover:border-primary transition-colors';
        a.innerHTML = '<div class="flex items-start justify-between gap-3"><div><p class="font-semibold text-lg">' + t.nom + '</p><p class="text-sm text-muted-foreground">' + fmt(t.montant) + ' · ' + t.frequence + '</p></div><span class="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">' + (t.statut === 'active' ? 'Active' : t.statut) + '</span></div><p class="text-sm text-muted-foreground mt-3">' + t.nb_membres + ' membres prévus</p>';
        box.appendChild(a);
      });
      router();
    });
  }

  function creerTontine(e) {
    e.preventDefault();
    var d = {
      nom: $('nom').value.trim(),
      montant: parseInt($('montant').value, 10) || 5000,
      nb_membres: parseInt($('nb').value, 10) || 10,
      frequence: $('freq').value,
      admin_id: etat.user.id
    };
    sb.from('tontines').insert(d).select().single().then(function (r) {
      if (r.error) { msg('msg-tontine', r.error.message, false); return; }
      var nomAdmin = etat.profil.full_name || (etat.user.user_metadata || {}).full_name || etat.user.email;
      sb.from('tontine_membres').insert({ tontine_id: r.data.id, user_id: etat.user.id, nom: nomAdmin, telephone: etat.profil.phone || null, position: 1 }).then(function () {
        msg('msg-tontine', 'Tontine créée.', true);
        $('form-tontine').reset();
        chargerTontines();
        window.location.hash = '#t/' + r.data.id;
      });
    });
  }

  function tourCourant() {
    var max = 0;
    etat.tours.forEach(function (t) { if (t.numero > max) max = t.numero; });
    return max + 1;
  }

  function ouvrirTontine(id) {
    $('vue-liste').classList.add('hidden');
    $('vue-detail').classList.remove('hidden');
    sb.from('tontines').select('*').eq('id', id).single().then(function (r) {
      if (r.error) { $('d-nom').textContent = 'Tontine introuvable'; return; }
      etat.tontine = r.data;
      etat.estAdmin = (r.data.admin_id === etat.user.id);
      $('d-nom').textContent = r.data.nom;
      $('d-infos').textContent = fmt(r.data.montant) + ' · ' + r.data.frequence + ' · ' + r.data.nb_membres + ' membres';
      Promise.all([
        sb.from('tontine_membres').select('*').eq('tontine_id', id).order('position'),
        sb.from('cotisations').select('*').eq('tontine_id', id),
        sb.from('tours').select('*').eq('tontine_id', id).order('numero')
      ]).then(function (res) {
        etat.membres = res[0].data || [];
        etat.cotisations = res[1].data || [];
        etat.tours = res[2].data || [];
        rendreDetail();
      });
    });
  }

  function rendreDetail() {
    var admin = !!etat.estAdmin;
    var tour = tourCourant();
    $('d-tour').textContent = 'Tour ' + tour;
    var duTour = etat.cotisations.filter(function (c) { return c.tour === tour; });
    var payes = duTour.filter(function (c) { return c.statut === 'paye'; });
    var collecte = payes.reduce(function (s, c) { return s + c.montant; }, 0);
    $('d-collecte').textContent = fmt(collecte);
    $('d-attendu').textContent = fmt(etat.membres.length * (etat.tontine.montant || 0));
    $('d-payes').textContent = payes.length + ' / ' + etat.membres.length;
    var dernier = etat.tours.length ? etat.tours[etat.tours.length - 1] : null;
    var nomBenef = '—';
    if (dernier) { var m = etat.membres.filter(function (x) { return x.id === dernier.beneficiaire_id; })[0]; if (m) nomBenef = m.nom; }
    $('d-benef').textContent = nomBenef;

    var tb = $('d-membres'); tb.innerHTML = '';
    etat.membres.forEach(function (m) {
      var cot = duTour.filter(function (c) { return c.membre_id === m.id; })[0];
      var paye = cot && cot.statut === 'paye';
      var tr = document.createElement('tr'); tr.className = 'border-b border-border';
      var rappel = (!admin || paye) ? '<span class="text-xs text-muted-foreground">—</span>' :
        '<div class="flex gap-2"><button data-r="wa" data-id="' + m.id + '" class="btn-rap text-xs font-semibold px-2 py-2 rounded-md border border-input">WhatsApp</button>' +
        (m.email ? '<button data-r="mail" data-id="' + m.id + '" class="btn-rap text-xs font-semibold px-2 py-2 rounded-md border border-input">E-mail</button>' : '') + '</div>';
      tr.innerHTML = '<td class="py-2">' + m.nom + '</td><td class="py-2">' + (m.telephone || '—') + '</td><td class="py-2">' + (paye ? '<span class="text-primary font-medium">Payé</span>' : '<span class="text-muted-foreground">En attente</span>') + '</td>' +
        '<td class="py-2">' + rappel + '</td>' +
        (admin ? '<td class="py-2 text-right"><button data-m="' + m.id + '" data-c="' + (cot ? cot.id : '') + '" data-p="' + (paye ? '1' : '0') + '" class="btn-cot text-xs font-semibold px-3 py-2 rounded-md border border-input">' + (paye ? 'Annuler' : 'Confirmer réception') + '</button></td>' : '<td></td>');
      tb.appendChild(tr);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.btn-rap'), function (b) {
      b.addEventListener('click', function () { relancer(b.getAttribute('data-id'), b.getAttribute('data-r')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.btn-cot'), function (b) {
      b.addEventListener('click', function () { basculerCotisation(b.getAttribute('data-m'), b.getAttribute('data-c'), b.getAttribute('data-p') === '1'); });
    });

    var ul = $('d-tours');
    if (!etat.tours.length) { ul.innerHTML = '<li>Aucun tour terminé.</li>'; }
    else {
      ul.innerHTML = etat.tours.map(function (t) {
        var m = etat.membres.filter(function (x) { return x.id === t.beneficiaire_id; })[0];
        return '<li>Tour ' + t.numero + ' — bénéficiaire : <strong>' + (m ? m.nom : '—') + '</strong></li>';
      }).join('');
    }
    $('btn-tirage').style.display = admin ? '' : 'none';
    $('btn-whatsapp').style.display = admin ? '' : 'none';
    $('form-membre').style.display = admin ? '' : 'none';
    if (admin) { $('btn-tirage').onclick = tirage; $('btn-whatsapp').onclick = inviterWhatsApp; $('form-membre').onsubmit = ajouterMembre; }
  }

  function basculerCotisation(membreId, cotId, paye) {
    var tour = tourCourant();
    if (paye && cotId) {
      sb.from('cotisations').update({ statut: 'en_attente', paye_le: null }).eq('id', cotId).then(function () { rafraichir(); });
      return;
    }
    if (cotId) {
      sb.from('cotisations').update({ statut: 'paye', paye_le: new Date().toISOString() }).eq('id', cotId).then(function () { rafraichir(); });
    } else {
      sb.from('cotisations').insert({ tontine_id: etat.tontine.id, membre_id: membreId, tour: tour, montant: etat.tontine.montant, statut: 'paye', paye_le: new Date().toISOString() }).then(function (r) {
        if (r.error) { msg('d-message', r.error.message, false); return; }
        rafraichir();
      });
    }
  }

  function rafraichir() { ouvrirTontine(etat.tontine.id); }

  function relancer(membreId, canal) {
    var m = etat.membres.filter(function (x) { return x.id === membreId; })[0];
    if (!m) return;
    var tour = tourCourant();
    var texte = 'Bonjour ' + m.nom + ', petit rappel : votre cotisation de ' + fmt(etat.tontine.montant) + ' pour la tontine "' + etat.tontine.nom + '" (tour ' + tour + ') est en attente. Merci de régler avant la date limite. — TontinePro';
    if (canal === 'mail') {
      window.location.href = 'mailto:' + m.email + '?subject=' + encodeURIComponent('Rappel de cotisation — ' + etat.tontine.nom) + '&body=' + encodeURIComponent(texte);
      return;
    }
    var num = (m.telephone || '').replace(/[^0-9]/g, '');
    window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(texte), '_blank');
  }

  function ajouterMembre(e) {
    e.preventDefault();
    var nom = $('m-nom').value.trim();
    if (!nom) return;
    var tel = $('m-tel').value.trim();
    var mail = ($('m-email') || {}).value ? $('m-email').value.trim() : '';
    sb.from('tontine_membres').insert({ tontine_id: etat.tontine.id, nom: nom, telephone: tel || null, email: mail || null, position: etat.membres.length + 1 }).then(function (r) {
      if (r.error) { msg('d-message', r.error.message, false); return; }
      $('m-nom').value = ''; $('m-tel').value = ''; if ($('m-email')) $('m-email').value = '';
      rafraichir();
    });
  }

  function tirage() {
    var dejaGagnes = etat.tours.map(function (t) { return t.beneficiaire_id; });
    var restants = etat.membres.filter(function (m) { return dejaGagnes.indexOf(m.id) === -1; });
    if (!restants.length) { msg('d-message', 'Tous les membres ont déjà reçu la cagnotte.', false); return; }
    var choisi = restants[Math.floor(Math.random() * restants.length)];
    sb.from('tours').insert({ tontine_id: etat.tontine.id, numero: tourCourant(), beneficiaire_id: choisi.id, statut: 'termine' }).then(function (r) {
      if (r.error) { msg('d-message', r.error.message, false); return; }
      msg('d-message', 'Bénéficiaire du tour : ' + choisi.nom, true);
      rafraichir();
    });
  }

  function inviterWhatsApp() {
    var t = etat.tontine;
    var texte = 'Bonjour, je vous invite à rejoindre ma tontine "' + t.nom + '" sur TontinePro. Cotisation : ' + fmt(t.montant) + ' par ' + t.frequence + '. Inscrivez-vous ici : https://tontine-pro-pi.vercel.app/inscription';
    var tel = etat.membres.filter(function (m) { return m.telephone; })[0];
    var num = tel && tel.telephone ? tel.telephone.replace(/[^0-9]/g, '') : '';
    window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(texte), '_blank');
  }
})();
