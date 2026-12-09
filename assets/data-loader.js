/*
 * Data undangan: render lokal secepat mungkin, sinkronisasi cloud di belakang layar.
 * Supabase tidak boleh menahan tampilan awal halaman.
 */
(() => {
  'use strict';

  const localConfig = window.INVITATION && typeof window.INVITATION === 'object'
    ? window.INVITATION
    : {};

  // Satu client dipakai bersama oleh pemuat data dan buku tamu.
  window.getInvitationSupabaseClient = function () {
    const cfg = window.INVITATION || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey ||
        !window.supabase?.createClient) return null;
    if (!window.__invitationSupabaseClient) {
      window.__invitationSupabaseClient = window.supabase.createClient(
        cfg.supabaseUrl, cfg.supabaseAnonKey,
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
      );
    }
    return window.__invitationSupabaseClient;
  };

  // Sinkronisasi identitas setelah data cloud tiba; tidak mengulang script utama
  // sehingga event listener, musik, dan countdown tidak terpasang dua kali.
  function updateVisibleNames(data) {
    const text = (id, value) => {
      const el = document.getElementById(id);
      if (!el || value == null) return;
      el.textContent = String(value).trim();
      el.classList.toggle('name-long', String(value).trim().length > 17);
    };
    const groom = String(data.groomName || data.groomFullName || '').trim();
    const bride = String(data.brideName || data.brideFullName || '').trim();
    const groomFull = String(data.groomFullName || groom).trim();
    const brideFull = String(data.brideFullName || bride).trim();

    if (groom) { text('coverGroom', groom); text('groomFullName', groomFull); }
    if (bride) { text('coverBride', bride); text('brideFullName', brideFull); }
    if (groomFull) text('heroGroom', groomFull);
    if (brideFull) text('heroBride', brideFull);

    const signature = document.getElementById('signature');
    if (signature && (groomFull || brideFull)) {
      signature.replaceChildren();
      const a = document.createElement('span');
      a.className = `signature-name${groomFull.length > 17 ? ' name-long' : ''}`;
      a.textContent = groomFull;
      const amp = document.createElement('span');
      amp.className = 'signature-ampersand';
      amp.textContent = '&';
      const b = document.createElement('span');
      b.className = `signature-name${brideFull.length > 17 ? ' name-long' : ''}`;
      b.textContent = brideFull;
      signature.replaceChildren(a, amp, b);
    }

    const footer = document.getElementById('footerNames');
    if (footer && (groomFull || brideFull)) {
      footer.textContent = [groomFull, brideFull].filter(Boolean).join(' & ') +
        (data.eventDate ? ` · ${data.eventDate}` : '');
    }
    if (groom || bride) {
      const suffix = data.pageTitleSuffix || 'Wedding Announcement';
      document.title = [groom || groomFull, bride || brideFull].filter(Boolean).join(' & ') + ` — ${suffix}`;
    }
  }

  async function syncCloudInBackground() {
    if (!localConfig.supabaseUrl || !localConfig.supabaseAnonKey ||
        !localConfig.invitationId || !window.supabase?.createClient) return;

    try {
      const client = window.getInvitationSupabaseClient();
      if (!client) return;
      const { data, error } = await client
        .from('invitation_settings')
        .select('data')
        .eq('invitation_id', localConfig.invitationId)
        .maybeSingle();

      if (error) {
        console.warn('Sinkronisasi cloud gagal; menggunakan config lokal:', error.message);
        return;
      }
      if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        window.INVITATION = { ...localConfig, ...data.data };
        updateVisibleNames(window.INVITATION);
        window.dispatchEvent(new CustomEvent('invitation:cloud-ready', {
          detail: { invitation: window.INVITATION }
        }));
      }
    } catch (error) {
      console.warn('Cloud tidak tersedia; undangan tetap berjalan dari config lokal:', error);
    }
  }

  // Jalankan tanpa menunda render lokal.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncCloudInBackground, { once: true });
  } else {
    syncCloudInBackground();
  }
})();
