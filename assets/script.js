/* =========================================================
   UNDANGAN DIGITAL — SCRIPT UTAMA
   Seluruh konten personal diambil dari config.js.
   ========================================================= */
(() => {
  'use strict';

  const data = window.INVITATION || {};
  const $ = (id) => document.getElementById(id);

  if (data.groomName || data.brideName) {
    document.title = `${data.groomName || ''} & ${data.brideName || ''} — Wedding Announcement`;
  }

  const setText = (id, value) => {
    const element = $(id);
    if (element) element.textContent = value == null ? '' : String(value);
  };

  const makeElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = String(text);
    return element;
  };

  // Identitas dan teks undangan
  setText('openingTitle', data.openingTitle || 'THE WEDDING ANNOUNCEMENT');
  setText('coverGroom', data.groomName);
  setText('coverBride', data.brideName);
  setText('coverDate', data.eventDateShort);
  setText('heroGroom', data.groomName);
  setText('heroBride', data.brideName);
  setText('heroDate', [data.eventDay, data.eventDate].filter(Boolean).join(', ').toUpperCase());
  setText('brideFullName', data.brideFullName || data.brideName);
  setText('groomFullName', data.groomFullName || data.groomName);
  setText('brideParents', data.brideParents);
  setText('groomParents', data.groomParents);
  setText('eventType', (data.eventType || 'Akad Nikah').toUpperCase());
  setText('eventDate', [data.eventDay, data.eventDate].filter(Boolean).join(', '));
  setText('eventTime', data.eventTime);
  setText('eventAddress', (data.addressLines || []).join('\n'));
  setText('announcementText', data.announcementText);
  setText('quote', data.quote ? `“${data.quote}”` : '');
  setText('quoteReference', data.quoteReference);
  setText('footerNames', [data.groomName, data.brideName].filter(Boolean).join(' & ') + (data.eventDate ? ` · ${data.eventDate}` : ''));

  // Monogram mengikuti inisial nama, bukan teks yang dikunci di HTML/CSS.
  const monogram = $('monogram');
  if (monogram) {
    monogram.replaceChildren(
      document.createTextNode((data.groomName || 'N').trim().charAt(0).toUpperCase()),
      makeElement('span', '', '&'),
      document.createTextNode((data.brideName || 'N').trim().charAt(0).toUpperCase())
    );
  }

  // Signature dibuat menggunakan DOM API agar nama aman dan dinamis.
  const signature = $('signature');
  if (signature) {
    signature.replaceChildren();
    signature.append(
      makeElement('span', 'signature-name', data.groomName || ''),
      makeElement('span', 'signature-ampersand', '&'),
      makeElement('span', 'signature-name', data.brideName || '')
    );
  }

  // Tautan lokasi hanya menerima URL HTTP/HTTPS yang valid.
  const mapsLink = $('mapsLink');
  if (mapsLink) {
    try {
      const mapsUrl = new URL(data.mapsUrl || '#', window.location.href);
      if (['http:', 'https:'].includes(mapsUrl.protocol)) mapsLink.href = mapsUrl.href;
      else mapsLink.removeAttribute('href');
    } catch (_) {
      mapsLink.removeAttribute('href');
    }
  }

  // Wedding gift: seluruh isi kartu dimasukkan sebagai text, bukan HTML mentah.
  const bankList = $('bankList');
  if (bankList) {
    bankList.replaceChildren();
    (Array.isArray(data.bankAccounts) ? data.bankAccounts : [])
      .filter((account) => account && account.bank && account.number && account.number !== '0000000000')
      .forEach((account) => {
        const card = makeElement('article', 'bank-card');
        const heading = makeElement('div', 'bank-heading');
        heading.append(
          makeElement('strong', '', account.bank),
          makeElement('span', '', 'WEDDING GIFT')
        );
        const number = makeElement('div', 'account-number', account.number);
        const owner = makeElement('div', 'account-owner', `a.n. ${account.owner || ''}`);
        const copyButton = makeElement('button', 'copy-button', 'Salin nomor rekening');
        copyButton.type = 'button';
        copyButton.addEventListener('click', () => copyAccountNumber(account.number));
        card.append(heading, number, owner, copyButton);
        bankList.append(card);
      });
  }

  // Notifikasi singkat
  let toastTimer;
  function toast(message) {
    const toastElement = $('toast');
    if (!toastElement) return;
    toastElement.textContent = message;
    toastElement.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastElement.classList.remove('show'), 2600);
  }

  async function copyAccountNumber(number) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(String(number));
        toast('Nomor rekening berhasil disalin.');
        return;
      }
      throw new Error('Clipboard API tidak tersedia');
    } catch (_) {
      // Fallback agar tetap dapat digunakan pada browser yang membatasi Clipboard API.
      const temporaryInput = makeElement('textarea');
      temporaryInput.value = String(number);
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';
      document.body.append(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand('copy');
      temporaryInput.remove();
      toast(copied ? 'Nomor rekening berhasil disalin.' : `Nomor rekening: ${number}`);
    }
  }

  // Nama tamu dari parameter URL: ?to=Nama%20Tamu
  const guestName = new URLSearchParams(window.location.search).get('to');
  if (guestName && guestName.trim()) setText('guestName', guestName.trim());

  // Musik hanya diputar setelah interaksi pengguna, sesuai aturan autoplay browser.
  const audio = $('music');
  const musicButton = $('musicButton');
  let isMusicPlaying = false;

  function updateMusicButton() {
    if (!musicButton) return;
    const label = musicButton.querySelector('span');
    if (label) label.textContent = isMusicPlaying ? 'Musik menyala' : 'Putar musik';
    musicButton.setAttribute('aria-pressed', String(isMusicPlaying));
  }

  async function playMusic() {
    if (!audio || !audio.querySelector('source')) {
      toast('Tambahkan file musik berizin ke assets/music.mp3.');
      return;
    }
    try {
      await audio.play();
      isMusicPlaying = true;
      updateMusicButton();
    } catch (_) {
      toast('Musik belum dapat diputar. Periksa file music.mp3.');
    }
  }

  const openButton = $('openButton');
  if (openButton) {
    openButton.addEventListener('click', () => {
      const opening = $('opening');
      if (opening) opening.classList.add('closed');
      playMusic();
    });
  }

  if (musicButton) {
    musicButton.addEventListener('click', async () => {
      if (isMusicPlaying && audio) {
        audio.pause();
        isMusicPlaying = false;
        updateMusicButton();
      } else {
        await playMusic();
      }
    });
  }

  if (audio) {
    audio.addEventListener('ended', () => {
      isMusicPlaying = false;
      updateMusicButton();
    });
    audio.addEventListener('pause', () => {
      if (!audio.ended) {
        isMusicPlaying = false;
        updateMusicButton();
      }
    });
  }

  // Countdown dengan validasi tanggal dan pembaruan setiap detik.
  const countdownIds = ['days', 'hours', 'minutes', 'seconds'];
  const eventTimestamp = Date.parse(data.eventDateISO || '');

  function updateCountdown() {
    if (!Number.isFinite(eventTimestamp)) {
      countdownIds.forEach((id) => setText(id, '--'));
      return;
    }
    const remaining = Math.max(0, eventTimestamp - Date.now());
    const values = [
      Math.floor(remaining / 86400000),
      Math.floor(remaining / 3600000) % 24,
      Math.floor(remaining / 60000) % 60,
      Math.floor(remaining / 1000) % 60
    ];
    countdownIds.forEach((id, index) => setText(id, String(values[index]).padStart(2, '0')));
  }

  updateCountdown();
  window.setInterval(updateCountdown, 1000);
})();
