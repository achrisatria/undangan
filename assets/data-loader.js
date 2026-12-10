/* Data undangan wajib dibaca dari Supabase sebelum konten personal dirender. */
(() => {
  'use strict';

  // Setiap sumber script hanya boleh dimuat sekali pada halaman ini.
  const scriptLoads = new Map();
  const loadScript = (src) => {
    const absoluteSrc = new URL(src, document.baseURI).href;
    if (scriptLoads.has(absoluteSrc)) return scriptLoads.get(absoluteSrc);

    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = absoluteSrc;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error(`Script tidak dapat dimuat: ${src}`));
      };
      document.body.appendChild(script);
    }).catch((error) => {
      // Izinkan percobaan ulang jika unduhan gagal.
      scriptLoads.delete(absoluteSrc);
      throw error;
    });

    scriptLoads.set(absoluteSrc, promise);
    return promise;
  };

  // Satu client dipakai bersama oleh pemuat data dan buku tamu.
  window.getInvitationSupabaseClient = function () {
    const cfg = window.INVITATION || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey ||
        !window.supabase?.createClient) return null;
    if (!window.__invitationSupabaseClient) {
      window.__invitationSupabaseClient = window.supabase.createClient(
        cfg.supabaseUrl,
        cfg.supabaseAnonKey,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
          }
        }
      );
    }
    return window.__invitationSupabaseClient;
  };

  function showLoadError(message) {
    console.error('Undangan gagal dimuat dari Supabase:', message);
    const opening = document.getElementById('opening');
    const errorPanel = document.getElementById('openingLoadError');
    if (opening) {
      opening.classList.remove('is-loading', 'data-ready');
      opening.classList.add('load-failed');
      opening.setAttribute('aria-busy', 'false');
    }
    if (errorPanel) errorPanel.hidden = false;
    const retry = document.getElementById('retryInvitationLoad');
    if (retry && !retry.dataset.bound) {
      retry.dataset.bound = 'true';
      retry.addEventListener('click', () => window.location.reload());
    }
  }

  async function fetchInvitationData(localConfig) {
    const endpoint = new URL(
      `${String(localConfig.supabaseUrl).replace(/\/$/, '')}/rest/v1/invitation_settings`
    );
    endpoint.searchParams.set('select', 'data');
    endpoint.searchParams.set('invitation_id', `eq.${localConfig.invitationId}`);
    endpoint.searchParams.set('limit', '1');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);
    let response;
    try {
      response = await fetch(endpoint.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        // Supabase publishable keys are API keys, not JWTs.
        // Send them only through apikey; do not put them in Authorization.
        apikey: localConfig.supabaseAnonKey,
        Accept: 'application/json'
      },
      cache: 'no-store',
      priority: 'high'
      });
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error('Koneksi ke Supabase terlalu lama. Periksa internet lalu coba lagi.');
      }
      throw error;
    } finally {
      window.clearTimeout(timeoutId);
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Supabase HTTP ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`);
    }
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.data || typeof row.data !== 'object' || Array.isArray(row.data)) {
      throw new Error('Data undangan tidak ditemukan di Supabase.');
    }
    return row.data;
  }

  async function loadInvitationData() {
    const localConfig = window.INVITATION && typeof window.INVITATION === 'object'
      ? window.INVITATION : {};

    if (!localConfig.supabaseUrl || !localConfig.supabaseAnonKey ||
        !localConfig.invitationId) {
      throw new Error('Konfigurasi Supabase belum lengkap.');
    }

    // Ambil data undangan terlebih dahulu. SDK Supabase untuk RSVP/buku tamu
    // ditunda sampai pengunjung mendekati bagian RSVP agar tidak berebut
    // bandwidth dengan foto utama dan aset yang dibutuhkan saat halaman dibuka.
    const invitationDataPromise = fetchInvitationData(localConfig);

    const invitationData = await invitationDataPromise;
    // Invitation content comes from Supabase, but connection identity must
    // always remain the trusted local configuration.
    window.INVITATION = {
      ...localConfig,
      ...invitationData,
      supabaseUrl: localConfig.supabaseUrl,
      supabaseAnonKey: localConfig.supabaseAnonKey,
      invitationId: localConfig.invitationId
    };

    // Mulai unduh foto utama dan galeri seketika setelah URL dari Supabase
    // diketahui, paralel dengan pemuatan script tampilan.
    // Prioritaskan hanya foto utama. Foto profil dan galeri dimuat saat diperlukan
    // agar tidak berebut bandwidth pada saat halaman pertama dibuka.
    const primaryPhotoUrl = invitationData.couplePhoto;
    if (typeof primaryPhotoUrl === 'string' && /^https?:\/\//i.test(primaryPhotoUrl.trim())) {
      const primaryPhoto = new Image();
      primaryPhoto.decoding = 'async';
      primaryPhoto.fetchPriority = 'high';
      primaryPhoto.loading = 'eager';
      primaryPhoto.src = primaryPhotoUrl.trim();
      window.__invitationPrimaryPhotoPreload = primaryPhoto;
    }

    // Konten undangan bisa dirender segera setelah data utama tersedia.
    await loadScript('assets/script.js?v=typography-all-text-20261210-1');

    // Muat SDK resmi hanya saat RSVP/buku tamu hampir terlihat.
    // Promise tunggal dan cache loadScript mencegah script dimuat dua kali.
    if (localConfig.enableRSVP === false && localConfig.enableGuestbook === false) {
      return;
    }

    let guestbookLoadPromise = null;
    let guestbookLoadState = 'idle';
    const rsvpForm = document.getElementById('rsvpForm');
    const rsvpStatus = document.getElementById('rsvpStatus');

    const loadGuestbookFeatures = () => {
      if (guestbookLoadState === 'ready') return Promise.resolve(true);
      if (guestbookLoadPromise) return guestbookLoadPromise;

      guestbookLoadState = 'loading';
      guestbookLoadPromise = loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2')
        .then(() => loadScript('assets/guestbook.js?v=js-fix-20261210-2'))
        .then(() => {
          // onload hanya memastikan file selesai diunduh; pastikan inisialisasi
          // listener dan client di guestbook.js benar-benar selesai.
          if (!window.__invitationGuestbookInitialized) {
            throw new Error('Fitur RSVP/buku tamu belum berhasil diinisialisasi.');
          }
          guestbookLoadState = 'ready';
          if (rsvpForm) {
            rsvpForm.removeEventListener('submit', guardRsvpUntilReady, true);
          }
          return true;
        })
        .catch((error) => {
          guestbookLoadState = 'error';
          guestbookLoadPromise = null;
          // Jika file sempat terunduh tetapi gagal diinisialisasi, izinkan
          // percobaan ulang dengan URL yang sama.
          scriptLoads.delete(new URL('assets/guestbook.js?v=js-fix-20261210-2', document.baseURI).href);
          console.error('Fitur RSVP/buku tamu gagal dimuat:', error);
          return false;
        });

      return guestbookLoadPromise;
    };

    // Jika pengunjung menekan Kirim sebelum script selesai dimuat,
    // cegah submit native/reload dan minta pengunjung menekan Kirim kembali.
    const guardRsvpUntilReady = (event) => {
      if (guestbookLoadState === 'ready') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (rsvpStatus) {
        rsvpStatus.textContent = 'Menyiapkan formulir. Silakan tunggu sebentar…';
        rsvpStatus.style.color = '#59634c';
      }
      loadGuestbookFeatures().then((ready) => {
        if (!rsvpStatus) return;
        rsvpStatus.textContent = ready
          ? 'Formulir sudah siap. Silakan tekan Kirim Konfirmasi kembali.'
          : 'Formulir belum dapat dimuat. Periksa koneksi lalu coba lagi.';
        rsvpStatus.style.color = ready ? '#59634c' : '#a33d32';
      });
    };

    if (rsvpForm && localConfig.enableRSVP !== false) {
      rsvpForm.addEventListener('submit', guardRsvpUntilReady, true);
    }

    const rsvpSection = document.getElementById('rsvp');
    if (rsvpSection && 'IntersectionObserver' in window) {
      const guestbookObserver = new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadGuestbookFeatures();
      }, { rootMargin: '700px 0px', threshold: 0 });
      guestbookObserver.observe(rsvpSection);
    } else {
      loadGuestbookFeatures();
    }
  }

  loadInvitationData().catch((error) => showLoadError(error?.message || String(error)));
})();
