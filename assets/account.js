// TontinePro — espace personnel et administration
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  var ready = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  var client = ready ? (window.TP || window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tontinepro-session-v2' } })) : null;
  var $ = function (id) { return document.getElementById(id); };
  function txt(id, v) { var el = $(id); if (el) el.textContent = v; }
  function msg(id, t, ok) { var el = $(id); if (!el) return; el.textContent = t; el.classList.remove('hidden'); el.className = 'text-sm mt-3 ' + (ok ? 'text-primary' : 'text-destructive'); }

  document.addEventListener('DOMContentLoaded', function () {
    if (!ready) { txt('hello', 'Service momentanément indisponible. Rechargez la page.'); return; }
    client.auth.getSession().then(function (r) {
      var s = r.data.session;
      if (!s) { window.location.href = '/connexion'; return; }
      var user = s.user;
      var meta = user.user_metadata || {};
      txt('p-email', user.email || '—');
      txt('hello', 'Bonjour' + (meta.full_name ? ' ' + meta.full_name : '') + ' 👋');
      client.from('profiles').select('*').eq('id', user.id).maybeSingle().then(function (p) {
        var prof = p.data || {};
        txt('p-nom', prof.full_name || meta.full_name || '—');
        txt('p-tel', prof.phone || meta.phone || '—');
        var role = prof.role || 'membre';
        txt('p-role', role === 'admin' ? 'Administrateur' : 'Membre');
        if (role === 'admin') { $('admin-block').classList.remove('hidden'); chargerAdmin(); }
        else { $('cta-complete').classList.remove('hidden'); }
      });
    });
    var out = $('logout');
    if (out) out.addEventListener('click', function () { client.auth.signOut().then(function () { window.location.href = '/'; }); });
  });

  function chargerAdmin() {
    client.from('profiles').select('*').order('created_at', { ascending: false }).then(function (r) {
      if (r.error) { msg('admin-message', r.error.message, false); return; }
      var rows = r.data || [];
      txt('admin-count', String(rows.length));
      var tb = $('admin-rows'); tb.innerHTML = '';
      rows.forEach(function (p) {
        var tr = document.createElement('tr');
        tr.className = 'border-b border-border';
        tr.innerHTML = '<td class="py-2">' + (p.full_name || '—') + '</td><td class="py-2 break-all">' + (p.email || '—') + '</td><td class="py-2">' + (p.role || 'membre') + '</td><td class="py-2">' + (p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—') + '</td>';
        tb.appendChild(tr);
      });
    });
  }
})();
