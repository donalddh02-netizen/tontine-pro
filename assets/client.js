// TontinePro — client Supabase partagé, session persistante
(function () {
  var cfg = window.TONTINE_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) { window.TP = null; return; }
  window.TP = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'tontinepro-session-v2',
      flowType: 'pkce',
      storage: window.localStorage
    }
  });
})();
