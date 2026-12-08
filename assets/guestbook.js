(function () {
  const cfg = window.INVITATION || {};
  const byId = (id) => document.getElementById(id);
  const form = byId('rsvpForm');
  const list = byId('guestbookList');
  const status = byId('rsvpStatus');
  const section = byId('rsvp');
  if (!section) return;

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
  if (hasConfig && typeof window.supabase.createClient === 'function') {
    try { client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey); }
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

  async function loadGuestbook() {
    if (!client || !cfg.enableGuestbook || !list) return;
    const { data, error } = await client
      .from('wedding_guestbook')
      .select('guest_name,message,created_at')
      .eq('invitation_id', cfg.invitationId)
      .eq('is_approved', true)
      .order('created_at', { ascending: false })
      .limit(Math.max(1, Math.min(100, Number(cfg.guestbookLimit) || 20)));
    if (error) {
      list.textContent = 'Ucapan belum dapat dimuat. Silakan coba lagi nanti.';
      console.error('Guestbook load error:', error.message);
      return;
    }
    renderEntries(data);
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!client) {
        showStatus('Hubungkan Supabase terlebih dahulu: isi Project URL dan Publishable Key di config.js.', true);
        return;
      }
      if (!byId('rsvpName') || !countInput || !byId('rsvpAttendance') || !byId('rsvpMessage')) {
        showStatus('Formulir belum lengkap. Muat ulang halaman.', true);
        return;
      }
      const guestName = byId('rsvpName').value.trim();
      const attendance = byId('rsvpAttendance').value;
      const guestCount = Number(countInput.value);
      const message = byId('rsvpMessage').value.trim();
      if (!guestName || guestName.length > 100) return showStatus('Nama wajib diisi (maksimal 100 karakter).', true);
      if (!['hadir', 'tidak_hadir'].includes(attendance)) return showStatus('Pilihan kehadiran tidak valid.', true);
      if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > maxGuests) return showStatus('Jumlah tamu tidak valid.', true);
      if (message.length > 500) return showStatus('Pesan maksimal 500 karakter.', true);

      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      showStatus('Mengirim konfirmasi…', false);
      let result;
      try {
        result = await client.rpc('submit_wedding_response', {
          p_invitation_id: cfg.invitationId,
          p_guest_name: guestName,
          p_attendance: attendance,
          p_guest_count: guestCount,
          p_message: message || null
        });
      } catch (error) {
        console.error('RSVP network error:', error);
        submit.disabled = false;
        showStatus('Koneksi bermasalah. Periksa internet lalu coba lagi.', true);
        return;
      }
      const { error } = result;
      submit.disabled = false;
      if (error) {
        console.error('RSVP submit error:', error.message);
        showStatus('Belum berhasil dikirim. Periksa pengaturan Supabase atau coba lagi.', true);
        return;
      }
      form.reset();
      countInput.value = '1';
      showStatus('Terima kasih. Konfirmasi dan pesan Anda berhasil dikirim.', false);
      await loadGuestbook();
    });
  }

  loadGuestbook();
})();
