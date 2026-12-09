(function () {
  'use strict';

  // Mencegah listener dan permintaan awal terpasang lebih dari sekali.
  if (window.__invitationGuestbookInitialized) return;

  const cfg = window.INVITATION || {};
  const byId = (id) => document.getElementById(id);
  const form = byId('rsvpForm');
  const list = byId('guestbookList');
  const status = byId('rsvpStatus');
  const section = byId('rsvp');
  if (!section) {
    window.__invitationGuestbookInitialized = true;
    return;
  }

  if (!cfg.enableRSVP && form) form.hidden = true;
  if (!cfg.enableGuestbook && list) list.closest('.guestbook-card').hidden = true;
  if (!cfg.enableRSVP && !cfg.enableGuestbook) { section.hidden = true; return; }

  const maxGuests = Math.max(1, Math.min(20, Number(cfg.maxGuestCount) || 5));
  const countInput = byId('rsvpCount');
  if (countInput) countInput.max = String(maxGuests);

  const hasConfig = typeof window.supabase !== 'undefined' &&
    cfg.supabaseUrl && !cfg.supabaseUrl.includes('PROJECT-REF') &&
    cfg.supabaseAnonKey && !cfg.supabaseAnonKey.includes('ISI_PUBLISHABLE');
  let client = null;
  if (hasConfig && typeof window.getInvitationSupabaseClient === 'function') {
    try { client = window.getInvitationSupabaseClient(); }
    catch (error) { console.error('Supabase initialization error:', error); }
  }

  function showStatus(message, isError) {
    if (!status) return;
    status.textContent = message;
    status.style.color = isError ? '#a33d32' : '#59634c';
  }

  function renderEntries(rows) {
    if (!list) return;
    list.replaceChildren();
    if (!rows || rows.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Belum ada ucapan yang ditampilkan.';
      list.appendChild(empty);
      return;
    }
    rows.forEach((row) => {
      const article = document.createElement('article');
      article.className = 'guestbook-entry';
      const name = document.createElement('strong');
      name.textContent = row.guest_name;
      const message = document.createElement('p');
      message.textContent = row.message;
      article.append(name, message);
      list.appendChild(article);
    });
  }

  let guestbookRequest = null;

  async function loadGuestbook() {
    if (!client || !cfg.enableGuestbook || !list) return;
    if (guestbookRequest) return guestbookRequest;

    guestbookRequest = (async () => {
      try {
        const { data, error } = await client
          .from('wedding_guestbook')
          .select('guest_name,message,created_at')
          .eq('invitation_id', cfg.invitationId)
          .eq('is_approved', true)
          .order('created_at', { ascending: false })
          .limit(Math.max(1, Math.min(100, Number(cfg.guestbookLimit) || 20)));

        if (error) throw error;
        renderEntries(Array.isArray(data) ? data : []);
      } catch (error) {
        list.textContent = 'Ucapan belum dapat dimuat. Silakan coba lagi nanti.';
        console.error('Guestbook load error:', error.message || error);
      }
    })();

    try {
      await guestbookRequest;
    } finally {
      guestbookRequest = null;
    }
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!client) {
        showStatus('Layanan RSVP belum siap. Periksa koneksi internet lalu coba lagi.', true);
        return;
      }

      const nameInput = byId('rsvpName');
      const attendanceInput = byId('rsvpAttendance');
      const messageInput = byId('rsvpMessage');
      if (!nameInput || !countInput || !attendanceInput || !messageInput) {
        showStatus('Formulir belum lengkap. Muat ulang halaman.', true);
        return;
      }

      const guestName = nameInput.value.trim();
      const attendance = attendanceInput.value;
      const guestCount = Number(countInput.value);
      const message = messageInput.value.trim();

      if (!guestName || guestName.length > 100) {
        showStatus('Nama wajib diisi (maksimal 100 karakter).', true);
        return;
      }
      if (!['hadir', 'tidak_hadir'].includes(attendance)) {
        showStatus('Pilihan kehadiran tidak valid.', true);
        return;
      }
      if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > maxGuests) {
        showStatus('Jumlah tamu tidak valid.', true);
        return;
      }
      if (message.length > 500) {
        showStatus('Pesan maksimal 500 karakter.', true);
        return;
      }

      const submit = form.querySelector('button[type="submit"]');
      if (submit?.disabled) return;
      if (submit) submit.disabled = true;
      showStatus('Mengirim konfirmasi…', false);

      let submitError = null;
      try {
        const result = await client.rpc('submit_wedding_response', {
          p_invitation_id: cfg.invitationId,
          p_guest_name: guestName,
          p_attendance: attendance,
          p_guest_count: guestCount,
          p_message: message || null
        });
        submitError = result?.error || null;
      } catch (error) {
        submitError = error;
        console.error('RSVP network error:', error);
      } finally {
        if (submit) submit.disabled = false;
      }

      if (submitError) {
        console.error('RSVP submit error:', submitError.message || submitError);
        showStatus('Belum berhasil dikirim. Periksa koneksi atau pengaturan Supabase, lalu coba lagi.', true);
        return;
      }

      form.reset();
      countInput.value = '1';
      showStatus('Terima kasih. Konfirmasi dan pesan Anda berhasil dikirim.', false);
      await loadGuestbook();
    });
  }

  loadGuestbook();
  // Tandai siap hanya setelah seluruh handler dan client berhasil disiapkan.
  window.__invitationGuestbookInitialized = true;
})();
