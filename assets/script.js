
/* =========================================================
   UNDANGAN DIGITAL — SCRIPT UTAMA
   Seluruh konten personal diambil dari config.js.
   ========================================================= */
(() => {
  'use strict';

  const rawData = window.INVITATION && typeof window.INVITATION === 'object'
    ? window.INVITATION
    : {};

  const clean = (value) => value == null ? '' : String(value).trim();
  const groomName = clean(rawData.groomName || rawData.groomFullName);
  const brideName = clean(rawData.brideName || rawData.brideFullName);

  const data = {
    ...rawData,
    groomName,
    brideName,
    groomFullName: clean(rawData.groomFullName) || groomName,
    brideFullName: clean(rawData.brideFullName) || brideName,
    addressLines: Array.isArray(rawData.addressLines)
      ? rawData.addressLines.map(clean).filter(Boolean)
      : [],
    bankAccounts: Array.isArray(rawData.bankAccounts)
      ? rawData.bankAccounts
      : []
  };

  const DESIGN_PALETTE_VERSION = '2026-12-original-forest-ivory';
  const applyDesignSettings = (design) => {
    if (!design || typeof design !== 'object') return;
    const root = document.documentElement;
    const fonts = ['Cormorant Garamond','Georgia','Playfair Display','Lora'];
    const bodyFonts = ['DM Sans','Manrope','Arial','Georgia','Lora'];
    const heading = fonts.includes(design.headingFont) ? design.headingFont : 'Cormorant Garamond';
    const body = bodyFonts.includes(design.bodyFont) ? design.bodyFont : 'DM Sans';
    const align = design.align === 'left' ? 'left' : 'center';
    const radius = design.radius === 'square' ? '4px' : design.radius === 'round' ? '24px' : '12px';
    root.style.setProperty('--design-heading-font', `'${heading}', Georgia, serif`);
    root.style.setProperty('--design-body-font', `'${body}', Arial, sans-serif`);
    root.style.setProperty('--design-text-align', align);
    root.style.setProperty('--design-radius', radius);
    const defaults = {
    opening:{background:'#23352D',heading:'#FFFDF7',text:'#E9E2D4',accent:'#D6B77A',card:'#2D4036',button:'#D6B77A',border:'#BDA878'},
    header:{background:'#F7F4EC',heading:'#26352D',text:'#5C6258',accent:'#9A7A45',card:'#FFFEFA',button:'#26352D',border:'#D9CEB9'},
    hero:{background:'#F4F1E8',heading:'#26352D',text:'#555B52',accent:'#927343',card:'#FFFEFA',button:'#26352D',border:'#D8CBB3'},
    couple:{background:'#293B32',heading:'#FFFDF7',text:'#E9E4D8',accent:'#DCC18B',card:'#35483D',button:'#D6B77A',border:'#BFA879'},
    announcement:{background:'#F7F4EC',heading:'#2B332C',text:'#555B52',accent:'#927343',card:'#FFFEFA',button:'#26352D',border:'#D9CEB9'},
    gallery:{background:'#26372F',heading:'#FFFDF7',text:'#E9E4D8',accent:'#DCC18B',card:'#31443A',button:'#D6B77A',border:'#C5B184'},
    gift:{background:'#F4F1E8',heading:'#2B332C',text:'#555B52',accent:'#927343',card:'#FFFEFA',button:'#26352D',border:'#D8CBB3'},
    rsvp:{background:'#EAEDE5',heading:'#29372F',text:'#555D52',accent:'#927343',card:'#FFFEFA',button:'#29372F',border:'#CCD2C4'},
    closing:{background:'#293B32',heading:'#FFFDF7',text:'#E9E4D8',accent:'#DCC18B',card:'#35483D',button:'#D6B77A',border:'#BFA879'},
    footer:{background:'#1C2923',heading:'#E0C994',text:'#E8E3D8',accent:'#D0AE6B',card:'#26372F',button:'#D0AE6B',border:'#BDA878'}
  };
    // Migrate old editor palettes once: stale saved colors were responsible for washed-out/incorrect section colors.
    const colors = design.paletteVersion === DESIGN_PALETTE_VERSION && design.sectionColors && typeof design.sectionColors === 'object' ? design.sectionColors : {};
    Object.entries(defaults).forEach(([section, fields]) => Object.entries(fields).forEach(([field, fallback]) => {
      const rawValue = colors[section]?.[field];
      const value = typeof rawValue === 'string' ? rawValue.trim() : '';
      const valid = /^#[0-9a-f]{6}$/i.test(value);
      const variable = `--ec-${section}-${field}`;
      if (valid && value.toLowerCase() !== fallback.toLowerCase()) {
        root.style.setProperty(variable, value);
      } else {
        root.style.removeProperty(variable);
      }
    }));
  };
  applyDesignSettings(data.design);
  window.addEventListener('message', event => {
    if (event.origin !== window.location.origin || event.data?.type !== 'invitation-design-preview') return;
    applyDesignSettings(event.data.design);
  });

  const $ = (id) => document.getElementById(id);
  const coupleNames = [data.groomName, data.brideName]
    .filter(Boolean).join(' & ');

  const pageTitle = [
    coupleNames,
    clean(data.pageTitleSuffix) || 'Wedding Announcement'
  ].filter(Boolean).join(' — ');

  const pageDescription = clean(data.pageDescription) ||
    `Informasi pernikahan ${coupleNames}${data.eventDate ? ` pada ${clean(data.eventDate)}` : ''}.`;

  if (pageTitle) document.title = pageTitle;

  const setMeta = (selector, attribute, value) => {
    const element = document.head.querySelector(selector);
    if (element && value) {
      element.setAttribute(attribute, value);
    }
  };

  setMeta('meta[name="description"]', 'content', pageDescription);
  setMeta('meta[property="og:title"]', 'content', pageTitle);
  setMeta('meta[property="og:description"]', 'content', pageDescription);
  setMeta('meta[name="twitter:title"]', 'content', pageTitle);
  setMeta('meta[name="twitter:description"]', 'content', pageDescription);
  const socialImage = clean(data.ogImage) || 'assets/og-wedding.png';
  try {
    const absoluteSocialImage = new URL(socialImage, window.location.href).href;
    setMeta('meta[property="og:image"]', 'content', absoluteSocialImage);
    setMeta('meta[name="twitter:image"]', 'content', absoluteSocialImage);
  } catch (_) {
    console.warn('URL gambar preview sosial tidak valid.');
  }

  const initials = (name) =>
    Array.from(clean(name))[0]?.toLocaleUpperCase('id-ID') || 'N';

  const fitName = (element, value) => {
    if (!element) return;

    element.textContent = clean(value);
    element.classList.toggle('name-long', clean(value).length > 17);
    element.title = clean(value);
  };

  const setText = (id, value) => {
    const element = $(id);
    if (element) {
      element.textContent = value == null ? '' : String(value);
    }
  };

  const makeElement = (tag, className, text) => {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text != null) element.textContent = String(text);

    return element;
  };

  // IDENTITAS DAN TEKS UNDANGAN

  setText(
    'openingTitle',
    data.openingTitle || 'THE WEDDING ANNOUNCEMENT'
  );
  setText('openButton', data.openingButton || 'Buka Undangan');

  fitName($('coverGroom'), data.groomName);
  fitName($('coverBride'), data.brideName);

  setText('coverDate', data.eventDateShort);

  fitName($('heroGroom'), data.groomName);
  fitName($('heroBride'), data.brideName);

  setText(
    'heroDate',
    [data.eventDay, data.eventDate]
      .filter(Boolean)
      .join(', ')
      .toUpperCase()
  );

  fitName($('brideFullName'), data.brideFullName);
  fitName($('groomFullName'), data.groomFullName);

  setText('brideParents', data.brideParents);
  setText('groomParents', data.groomParents);

  setText(
    'eventType',
    (data.eventType || 'Akad Nikah').toUpperCase()
  );

  setText(
    'eventDate',
    [data.eventDay, data.eventDate]
      .filter(Boolean)
      .join(', ')
  );

  setText('eventTime', data.eventTime);
  setText('eventAddress', data.addressLines.join('\n'));
  setText('announcementText', data.announcementText);

  setText(
    'quote',
    data.quote ? `“${data.quote}”` : ''
  );

  setText('quoteReference', data.quoteReference);

  setText(
    'footerNames',
    coupleNames + (data.eventDate ? ` · ${data.eventDate}` : '')
  );

  // MONOGRAM DINAMIS

  const monogram = $('monogram');

  if (monogram) {
    monogram.replaceChildren(
      document.createTextNode(initials(data.groomName)),
      makeElement('span', '', '&'),
      document.createTextNode(initials(data.brideName))
    );
  }

  // SIGNATURE DINAMIS

  const signature = $('signature');

  if (signature) {
    signature.replaceChildren();

    signature.append(
      makeElement(
        'span',
        `signature-name${data.groomName.length > 17 ? ' name-long' : ''}`,
        data.groomName
      ),
      makeElement('span', 'signature-ampersand', '&'),
      makeElement(
        'span',
        `signature-name${data.brideName.length > 17 ? ' name-long' : ''}`,
        data.brideName
      )
    );
  }

  // GOOGLE MAPS

  const mapsLink = $('mapsLink');

  if (mapsLink) {
    try {
      const mapsUrl = new URL(
        data.mapsUrl || '',
        window.location.href
      );

      if (
        ['http:', 'https:'].includes(mapsUrl.protocol) &&
        data.mapsUrl
      ) {
        mapsLink.href = mapsUrl.href;
        mapsLink.target = '_blank';
        mapsLink.rel = 'noopener noreferrer';
        mapsLink.removeAttribute('aria-disabled');
        mapsLink.removeAttribute('tabindex');
        mapsLink.classList.remove('is-disabled');

        mapsLink.setAttribute(
          'aria-label',
          'Buka lokasi acara di Google Maps'
        );
      } else {
        mapsLink.removeAttribute('href');
        mapsLink.setAttribute('aria-disabled', 'true');
        mapsLink.setAttribute('tabindex', '-1');
        mapsLink.classList.add('is-disabled');
      }
    } catch (_) {
      mapsLink.removeAttribute('href');
      mapsLink.setAttribute('aria-disabled', 'true');
      mapsLink.setAttribute('tabindex', '-1');
      mapsLink.classList.add('is-disabled');
    }
  }

  // WEDDING GIFT

  const bankList = $('bankList');

  if (bankList) {
    bankList.replaceChildren();

    data.bankAccounts
      .filter((account) =>
        account &&
        account.bank &&
        account.number &&
        account.number !== '0000000000'
      )
      .forEach((account) => {
        const card = makeElement('article', 'bank-card');
        const heading = makeElement('div', 'bank-heading');

        heading.append(
          makeElement('strong', '', account.bank),
          makeElement('span', '', 'WEDDING GIFT')
        );

        const number = makeElement(
          'div',
          'account-number',
          account.number
        );

        const owner = makeElement(
          'div',
          'account-owner',
          `a.n. ${account.owner || ''}`
        );

        const copyButton = makeElement(
          'button',
          'copy-button',
          'Salin nomor rekening'
        );

        copyButton.type = 'button';

        copyButton.setAttribute(
          'aria-label',
          `Salin nomor rekening ${account.bank}`
        );

        copyButton.addEventListener('click', () =>
          copyAccountNumber(account.number, copyButton)
        );

        card.append(
          heading,
          number,
          owner,
          copyButton
        );

        bankList.append(card);
      });
  }

  // NOTIFIKASI

  let toastTimer;

  function toast(message) {
    const toastElement = $('toast');

    if (!toastElement) return;

    toastElement.textContent = message;
    toastElement.classList.add('show');

    window.clearTimeout(toastTimer);

    toastTimer = window.setTimeout(() => {
      toastElement.classList.remove('show');
    }, 2600);
  }

  // SALIN NOMOR REKENING

  async function copyAccountNumber(number, button) {
    let copied = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(String(number));
        copied = true;
      } else {
        throw new Error('Clipboard API tidak tersedia');
      }
    } catch (_) {
      const temporaryInput = makeElement('textarea');

      temporaryInput.value = String(number);
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.setAttribute('aria-hidden', 'true');

      temporaryInput.style.position = 'fixed';
      temporaryInput.style.left = '-9999px';
      temporaryInput.style.opacity = '0';

      document.body.append(temporaryInput);
      temporaryInput.select();

      try {
        copied = document.execCommand('copy');
      } catch (_) {
        copied = false;
      }

      temporaryInput.remove();
    }

    if (button) {
      const originalLabel =
        button.dataset.originalLabel || button.textContent;

      button.dataset.originalLabel = originalLabel;

      button.textContent = copied
        ? 'Tersalin ✓'
        : 'Salin kembali';

      button.classList.toggle('is-copied', copied);

      button.setAttribute(
        'aria-label',
        copied
          ? 'Nomor rekening berhasil disalin'
          : 'Gagal menyalin nomor rekening'
      );

      window.setTimeout(() => {
        button.textContent = originalLabel;
        button.classList.remove('is-copied');

        const bankName = button
          .closest('.bank-card')
          ?.querySelector('.bank-heading strong')
          ?.textContent || '';

        button.setAttribute(
          'aria-label',
          `Salin nomor rekening ${bankName}`.trim()
        );
      }, 2200);
    }

    toast(
      copied
        ? 'Nomor rekening berhasil disalin.'
        : `Gagal menyalin. Nomor rekening: ${number}`
    );
  }

  // PERSONALISASI NAMA TAMU

  const guestName = new URLSearchParams(
    window.location.search
  ).get('to');

  if (guestName && guestName.trim()) {
    setText(
      'guestName',
      guestName.trim().slice(0, 120)
    );
  }

  // Terapkan foto dan musik yang dapat diubah dari dashboard admin.
  // Setiap slot foto berdiri sendiri: background cover tidak boleh
  // mengambil alih foto utama pasangan, dan sebaliknya.
  const coverPhoto = clean(data.coverPhoto);
  const couplePhotoUrl = clean(data.couplePhoto);
  const bridePhotoUrl = clean(data.bridePhoto);
  const groomPhotoUrl = clean(data.groomPhoto);
  const coverLayer = document.querySelector('.opening-photo');
  if (coverLayer) {
    let coverImage = coverLayer.querySelector('img.cover-background-image');
    if (!coverImage) {
      coverImage = document.createElement('img');
      coverImage.className = 'cover-background-image';
      coverImage.alt = '';
      coverImage.setAttribute('aria-hidden', 'true');
      coverLayer.replaceChildren(coverImage);
    }

    const rawOpacity = Number(data.coverPhotoOpacity ?? 100);
    const coverOpacity = Number.isFinite(rawOpacity) ? Math.max(0, Math.min(100, rawOpacity)) : 100;
    const coverPosition = ['left','center','right'].includes(data.coverPhotoPosition)
      ? data.coverPhotoPosition : 'center';
    const rawZoom = Number(data.coverPhotoZoom ?? 100);
    const coverZoom = Number.isFinite(rawZoom) ? Math.max(100, Math.min(200, rawZoom)) : 100;

    coverImage.style.opacity = String(coverOpacity / 100);
    coverImage.style.objectPosition = `${coverPosition} center`;
    coverImage.style.transform = `scale(${coverZoom / 100})`;

    if (coverPhoto) {
      if (coverImage.src !== coverPhoto) coverImage.src = coverPhoto;
      coverImage.hidden = false;
      coverImage.onerror = () => {
        console.error('Gagal memuat Foto background halaman pembuka:', coverPhoto);
        coverImage.hidden = true;
        coverLayer.dataset.imageError = 'true';
      };
      coverImage.onload = () => {
        delete coverLayer.dataset.imageError;
        coverImage.hidden = false;
      };
    } else {
      coverImage.removeAttribute('src');
      coverImage.hidden = true;
    }
  }

  // Load section backgrounds only when their sections approach the viewport.
  // This avoids downloading every large background during the initial page load.
  const sectionBackgrounds = data.sectionBackgrounds && typeof data.sectionBackgrounds === 'object'
    ? data.sectionBackgrounds : {};
  const sectionBackgroundTargets = [
    ['hero','.hero.section'],
    ['couple','.couple.section'],
    ['announcement','.announcement.section'],
    ['gallery','.gallery.section'],
    ['gift','.gift.section'],
    ['rsvp-section','.rsvp-section.section'],
    ['closing','.closing.section']
  ];
  const applySectionBackground = (key, section, layer) => {
    const settings=sectionBackgrounds[key]&&typeof sectionBackgrounds[key]==='object'?sectionBackgrounds[key]:{};
    const url=clean(settings.url);
    if(!url){
      layer.replaceChildren();
      layer.style.display='none';
      section.classList.remove('has-custom-section-background');
      return;
    }
    section.classList.add('has-custom-section-background');
    layer.style.display='block';
    layer.style.backgroundColor='#f1eee6';
    const opacityValue=Number(settings.opacity??100);
    const opacity=Number.isFinite(opacityValue)?Math.max(0,Math.min(100,opacityValue)):100;
    const position=['left','center','right'].includes(settings.position)?settings.position:'center';
    const zoomValue=Number(settings.zoom??100);
    const zoom=Number.isFinite(zoomValue)?Math.max(100,Math.min(200,zoomValue)):100;
    let image=layer.querySelector('img');
    if(image?.dataset.sourceUrl===url){
      image.style.opacity=String(opacity/100);
      image.style.objectPosition=`${position} center`;
      image.style.transform=`scale(${zoom/100})`;
      return;
    }
    layer.replaceChildren();
    const nextImage=new Image();
    nextImage.alt='';
    nextImage.decoding='async';
    // IntersectionObserver di atas sudah mengatur kapan gambar mulai dimuat.
    // Jangan gunakan loading='lazy' pada Image yang belum masuk DOM: ini dapat
    // menunda fetch dan membuat background tidak pernah terpasang.
    nextImage.style.opacity=String(opacity/100);
    nextImage.style.objectPosition=`${position} center`;
    nextImage.style.transform=`scale(${zoom/100})`;
    nextImage.dataset.sourceUrl=url;
    nextImage.onload=()=>{
      layer.replaceChildren(nextImage);
      layer.style.backgroundColor='transparent';
    };
    nextImage.onerror=()=>{
      layer.replaceChildren();
      layer.style.backgroundColor='#f1eee6';
      console.error(`Gagal memuat background bagian ${key}:`,url);
    };
    nextImage.src=url;
  };
  const backgroundObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if(!entry.isIntersecting)return;
          const {key,section,layer}=entry.target.__sectionBackgroundTask;
          applySectionBackground(key,section,layer);
          backgroundObserver.unobserve(section);
        });
      },{rootMargin:'500px 0px'})
    : null;
  sectionBackgroundTargets.forEach(([key,selector])=>{
    const section=document.querySelector(selector);
    if(!section)return;
    let layer=section.querySelector(':scope > .section-background-layer');
    if(!layer){
      layer=document.createElement('div');
      layer.className='section-background-layer';
      layer.setAttribute('aria-hidden','true');
      section.prepend(layer);
    }
    const configured=sectionBackgrounds[key]&&typeof sectionBackgrounds[key]==='object'&&clean(sectionBackgrounds[key].url);
    if(configured)section.classList.add('has-custom-section-background');
    section.__sectionBackgroundTask={key,section,layer};
    if(backgroundObserver)backgroundObserver.observe(section);
    else applySectionBackground(key,section,layer);
  });

  const setPhoto = (selector, url) => {
    const img = document.querySelector(selector);
    if (img && url) img.src = url;
  };
  setPhoto('#couplePhoto', couplePhotoUrl);
  setPhoto('#bridePhoto', bridePhotoUrl);
  setPhoto('#groomPhoto', groomPhotoUrl);
  if (Object.prototype.hasOwnProperty.call(data, 'musicUrl')) {
    const source = document.querySelector('#music source');
    const audioElement = document.getElementById('music');
    if (source && audioElement) {
      if (clean(data.musicUrl)) {
        source.src = data.musicUrl;
        const cleanUrl = String(data.musicUrl).split('?')[0].toLowerCase();
        const mime = cleanUrl.endsWith('.ogg') ? 'audio/ogg'
          : cleanUrl.endsWith('.wav') ? 'audio/wav'
          : cleanUrl.endsWith('.mp3') ? 'audio/mpeg' : '';
        if (mime) source.type = mime;
        else source.removeAttribute('type');
      } else {
        source.removeAttribute('src');
        source.removeAttribute('type');
      }
      audioElement.load();
    }
  }
  const galleryRoot = document.getElementById('weddingGallery');
  if (galleryRoot && Array.isArray(data.galleryImages)) {
    galleryRoot.replaceChildren();
    data.galleryImages.filter(Boolean).slice(0, 3).forEach((url, index) => {
      const figure = document.createElement('figure');
      if (index === 0) figure.className = 'gallery-large';
      const image = document.createElement('img');
      image.src = url;
      image.alt = `Foto galeri ${index + 1}`;
      figure.append(image);
      galleryRoot.append(figure);
    });
    if (!data.galleryImages.filter(Boolean).length) {
      galleryRoot.hidden = true;
      galleryRoot.style.display = 'none';
    } else {
      galleryRoot.hidden = false;
      galleryRoot.style.removeProperty('display');
    }
  }

  // ALT FOTO OTOMATIS

  const bridePhoto = document.getElementById('bridePhoto');
  const groomPhoto = document.getElementById('groomPhoto');
  const couplePhoto = document.getElementById('couplePhoto');

  if (bridePhoto) {
    bridePhoto.alt = `Foto ${data.brideFullName}`;
  }

  if (groomPhoto) {
    groomPhoto.alt = `Foto ${data.groomFullName}`;
  }

  if (couplePhoto) {
    couplePhoto.alt = `Foto ${coupleNames}`;
  }

  // MUSIK

  const audio = $('music');
  const musicButton = $('musicButton');

  let isMusicPlaying = false;

  function updateMusicButton() {
    if (!musicButton) return;

    const label = musicButton.querySelector('span');

    if (label) {
      label.textContent = isMusicPlaying
        ? 'Musik menyala'
        : 'Putar musik';
    }

    musicButton.setAttribute(
      'aria-pressed',
      String(isMusicPlaying)
    );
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

  // TOMBOL BUKA UNDANGAN

  const openButton = $('openButton');

  if (openButton) {
    openButton.addEventListener('click', () => {
      const opening = $('opening');

      if (opening) {
        opening.classList.add('closed');
      }

      playMusic();
    });
  }

  // TOMBOL MUSIK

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

  // COUNTDOWN

  const countdownIds = [
    'days',
    'hours',
    'minutes',
    'seconds'
  ];

  const eventTimestamp = data.eventDateISO ? Date.parse(data.eventDateISO) : NaN;
  const countdownElement = $('countdown');
  const countdownTitle = $('countdownTitle');
  const countdownUnavailable = $('countdownUnavailable');
  const eventTimeLabel = clean(data.eventTime).toLowerCase();
  const timeIsUnconfirmed = !eventTimeLabel || /akan diinformasikan|belum ditentukan|menyusul/.test(eventTimeLabel);
  const hasExactEventTime = Number.isFinite(eventTimestamp) &&
    /T\d{2}:\d{2}/.test(String(data.eventDateISO)) && !timeIsUnconfirmed;

  if (!hasExactEventTime) {
    if (countdownElement) countdownElement.hidden = true;
    if (countdownTitle) countdownTitle.hidden = true;
    if (countdownUnavailable) countdownUnavailable.hidden = false;
  }

  function updateCountdown() {
    if (!hasExactEventTime) return;

    const remaining = Math.max(0, eventTimestamp - Date.now());
    const values = [
      Math.floor(remaining / 86400000),
      Math.floor(remaining / 3600000) % 24,
      Math.floor(remaining / 60000) % 60,
      Math.floor(remaining / 1000) % 60
    ];

    countdownIds.forEach((id, index) => {
      setText(id, String(values[index]).padStart(2, '0'));
    });
  }

  updateCountdown();
  if (hasExactEventTime) window.setInterval(updateCountdown, 1000);

})();
