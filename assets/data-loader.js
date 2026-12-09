/* Memuat data cloud bila tersedia, tetapi halaman utama tetap berjalan secara lokal. */
(() => {
  'use strict';

  const loadScript = (src) => new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      console.warn(`Script tidak dapat dimuat: ${src}`);
      resolve();
    };
    document.body.appendChild(script);
  });

  // Satu client Supabase dipakai bersama oleh pemuat data dan buku tamu.
  // Ini mencegah beberapa GoTrueClient memakai storage key yang sama.
  window.getInvitationSupabaseClient = function () {
    const cfg = window.INVITATION || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey ||
        !window.supabase?.createClient) return null;
    if (!window.__invitationSupabaseClient) {
      window.__invitationSupabaseClient = window.supabase.createClient(
        cfg.supabaseUrl,
        cfg.supabaseAnonKey
      );
    }
    return window.__invitationSupabaseClient;
  };

  async function loadInvitationData() {
    const localConfig = window.INVITATION && typeof window.INVITATION === 'object'
      ? window.INVITATION
      : {};

    if (window.supabase?.createClient && localConfig.supabaseUrl &&
        localConfig.supabaseAnonKey && localConfig.invitationId) {
      try {
        const client = window.getInvitationSupabaseClient();
        const { data, error } = await client
          .from('invitation_settings')
          .select('data')
          .eq('invitation_id', localConfig.invitationId)
          .maybeSingle();

        if (error) {
          console.warn('Data cloud tidak tersedia; memakai config lokal:', error.message);
        } else if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
          window.INVITATION = { ...localConfig, ...data.data };
        }
      } catch (error) {
        console.warn('Supabase tidak dapat digunakan; memakai config lokal:', error.message);
      }
    } else {
      console.warn('Supabase SDK/konfigurasi tidak tersedia; memakai config lokal.');
    }

    await loadScript('assets/script.js');
    await loadScript('assets/guestbook.js');
  }

  loadInvitationData().catch((error) => {
    console.error('Kesalahan pemuatan undangan:', error);
    loadScript('assets/script.js').then(() => loadScript('assets/guestbook.js'));
  });
})();
