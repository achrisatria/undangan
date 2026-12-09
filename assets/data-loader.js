/*
 * Pemuat data undangan: Supabase tetap menjadi sumber data utama.
 * Data pengaturan diambil langsung melalui REST API agar halaman tidak
 * menunggu Supabase JS SDK yang ukurannya lebih besar.
 * SDK dimuat paralel dan tetap dipakai oleh RSVP/buku tamu.
 */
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
    document.head.appendChild(script);
  });

  const cfg = window.INVITATION && typeof window.INVITATION === 'object'
    ? window.INVITATION
    : {};

  // Client tunggal tetap digunakan bersama oleh RSVP dan buku tamu.
  window.getInvitationSupabaseClient = function () {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase?.createClient) return null;
    if (!window.__invitationSupabaseClient) {
      window.__invitationSupabaseClient = window.supabase.createClient(
        cfg.supabaseUrl,
        cfg.supabaseAnonKey
      );
    }
    return window.__invitationSupabaseClient;
  };

  // Tampilkan identitas dari config sebagai tampilan awal yang cepat.
  // Setelah respons diterima, nilai Supabase langsung menggantikannya.
  const setInitialCover = () => {
    const groom = cfg.groomName || cfg.groomFullName;
    const bride = cfg.brideName || cfg.brideFullName;
    const groomEl = document.getElementById('coverGroom');
    const brideEl = document.getElementById('coverBride');
    const dateEl = document.getElementById('coverDate');
    if (groomEl && groom) groomEl.textContent = groom;
    if (brideEl && bride) brideEl.textContent = bride;
    if (dateEl && cfg.eventDateShort) dateEl.textContent = cfg.eventDateShort;
  };

  async function loadInvitationSettings() {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.invitationId) return;

    const endpoint = `${cfg.supabaseUrl.replace(/\/$/, '')}/rest/v1/invitation_settings`;
    const params = new URLSearchParams({
      select: 'data',
      invitation_id: `eq.${cfg.invitationId}`,
      limit: '1'
    });

    try {
      const response = await fetch(`${endpoint}?${params.toString()}`, {
        method: 'GET',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          Accept: 'application/json'
        },
        cache: 'no-store'
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new Error(`Supabase HTTP ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`);
      }
      const rows = await response.json();
      const cloudData = Array.isArray(rows) ? rows[0]?.data : null;
      if (cloudData && typeof cloudData === 'object' && !Array.isArray(cloudData)) {
        // Supabase adalah sumber utama; config hanya fallback/default.
        window.INVITATION = { ...cfg, ...cloudData };
      }
    } catch (error) {
      console.warn('Data Supabase belum dapat dimuat; memakai nilai fallback config:', error.message);
    }
  }

  async function boot() {
    setInitialCover();

    // Ambil pengaturan Supabase dan unduh SDK secara bersamaan.
    const sdkPromise = loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
    await loadInvitationSettings();

    // Script utama langsung dijalankan setelah pengaturan cloud diterima.
    await loadScript('assets/script.js');

    // RSVP/buku tamu tetap memakai SDK Supabase dan client yang sama.
    await sdkPromise;
    await loadScript('assets/guestbook.js');
  }

  boot().catch((error) => {
    console.error('Kesalahan pemuatan undangan:', error);
    loadScript('assets/script.js').then(() => loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))
      .then(() => loadScript('assets/guestbook.js'));
  });
})();
