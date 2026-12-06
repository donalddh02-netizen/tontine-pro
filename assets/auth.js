// TontinePro — comptes utilisateurs (Supabase)
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  var ready = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  var client = ready ? (window.TP || window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tontinepro-session-v2' } })) : null;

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
          signup.reset();
          if (r.data && r.data.session) { window.location.href = '/espace'; return; }
          window.location.href = '/confirmation?email=' + encodeURIComponent(email);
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

  // validation par code reçu par e-mail
  var otpForm = document.getElementById('otp-form');
  if (otpForm && client) {
    otpForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = document.getElementById('otp-email').value.trim();
      var code = document.getElementById('otp-code').value.trim();
      client.auth.verifyOtp({ email: em, token: code, type: 'signup' }).then(function (r) {
        var el = document.getElementById('otp-message');
        el.classList.remove('hidden');
        if (r.error) { el.className = 'text-sm text-destructive'; el.textContent = r.error.message; }
        else { el.className = 'text-sm text-primary'; el.textContent = 'Adresse confirmée, redirection…'; window.location.href = '/compte'; }
      });
    });
  }
})();
