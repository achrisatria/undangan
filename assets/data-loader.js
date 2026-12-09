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

  async function loadInvitationData() {
    const localConfig = window.INVITATION && typeof window.INVITATION === 'object'
      ? window.INVITATION
      : {};

    if (window.supabase?.createClient && localConfig.supabaseUrl &&
        localConfig.supabaseAnonKey && localConfig.invitationId) {
      try {
        const client = window.supabase.createClient(
          localConfig.supabaseUrl,
          localConfig.supabaseAnonKey
        );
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

    await loadScript('assets/script.js?v=20261209-colorfix1');
    await loadScript('assets/guestbook.js?v=20261209-colorfix1');
  }

  loadInvitationData().catch((error) => {
    console.error('Kesalahan pemuatan undangan:', error);
    loadScript('assets/script.js?v=20261209-colorfix1').then(() => loadScript('assets/guestbook.js?v=20261209-colorfix1'));
  });
})();
