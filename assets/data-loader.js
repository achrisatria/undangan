// Memuat data undangan dari Supabase sebelum script utama dijalankan.
(async () => {
  const cfg = window.INVITATION || {};
  if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.invitationId) return;
  try {
    const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const { data, error } = await client.from('invitation_settings').select('data').eq('invitation_id', cfg.invitationId).maybeSingle();
    if (!error && data?.data && typeof data.data === 'object') window.INVITATION = { ...cfg, ...data.data };
  } catch (e) { console.warn('Data undangan menggunakan config lokal:', e.message); }
  const run = () => { const s=document.createElement('script'); s.src='assets/script.js'; document.body.appendChild(s); const g=document.createElement('script');g.src='assets/guestbook.js';document.body.appendChild(g); };
  run();
})();
