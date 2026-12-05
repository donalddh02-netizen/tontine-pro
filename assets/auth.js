// TontinePro — comptes utilisateurs (Supabase)
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  var ready = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  var client = ready ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;

  function msg(text, ok) {
    var el = document.getElementById('auth-message');
    if (!el) return;
    el.textContent = text;
    el.className = 'text-sm ' + (ok ? 'text-primary' : 'text-destructive');
    el.classList.remove('hidden');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var signup = document.getElementById('signup-form');
    var login = document.getElementById('login-form');
    if (!ready) {
      if (signup || login) msg("Le service de comptes est en cours d'activation. Réessayez bientôt.", false);
    }
    if (signup) {
      signup.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!ready) return msg("Le service de comptes est en cours d'activation. Réessayez bientôt.", false);
        var email = document.getElementById('email').value.trim();
        var pwd = document.getElementById('password').value;
        client.auth.signUp({
          email: email,
          password: pwd,
          options: { data: {
            full_name: document.getElementById('fullname').value.trim(),
            phone: document.getElementById('phone').value.trim()
          } }
        }).then(function (r) {
          if (r.error) return msg(r.error.message, false);
          msg('Compte créé. Vérifiez votre email pour confirmer votre adresse.', true);
          signup.reset();
        }).catch(function () { msg('Connexion impossible pour le moment.', false); });
      });
    }
    if (login) {
      login.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!ready) return msg("Le service de comptes est en cours d'activation. Réessayez bientôt.", false);
        client.auth.signInWithPassword({
          email: document.getElementById('email').value.trim(),
          password: document.getElementById('password').value
        }).then(function (r) {
          if (r.error) return msg(r.error.message, false);
          window.location.href = '/compte';
        }).catch(function () { msg('Connexion impossible pour le moment.', false); });
      });
    }
  });
})();
