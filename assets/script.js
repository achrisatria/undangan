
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

  // Typography is stored as a small, validated settings object in Supabase.
  // CSS variables keep the design system consistent across all screen sizes.
  const typographyDefaults = {
    nameFont:'Playfair Display',headingFont:'Playfair Display',bodyFont:'Manrope',labelFont:'Manrope',scriptFont:'Manrope',arabicFont:'Amiri',buttonFont:'Manrope',accountFont:'Manrope',
    nameSize:46,coverSize:60,sectionSize:62,bodySize:14,smallSize:10,arabicSize:20,buttonSize:10,accountSize:22,formSize:13
  };
  const sharedFonts=['Playfair Display','Bodoni Moda','DM Serif Display','Cormorant Garamond','Lora','Libre Baskerville','EB Garamond','Merriweather','Manrope','Plus Jakarta Sans','Inter','DM Sans','Montserrat','Poppins','Open Sans','Lato','Roboto'];
  const allowedFonts={nameFont:sharedFonts,headingFont:sharedFonts,bodyFont:sharedFonts,labelFont:sharedFonts,buttonFont:sharedFonts,accountFont:sharedFonts,scriptFont:['Manrope'],arabicFont:['Amiri','Noto Naskh Arabic','Scheherazade New','Noto Sans Arabic','Cairo']};
  const savedTypography=rawData.typography&&typeof rawData.typography==='object'?rawData.typography:{};
  const typography={...typographyDefaults};
  Object.entries(allowedFonts).forEach(([key,choices])=>{if(choices.includes(savedTypography[key]))typography[key]=savedTypography[key];});
  const sizeLimits={nameSize:[16,100],coverSize:[20,100],sectionSize:[22,76],bodySize:[11,24],smallSize:[7,22],arabicSize:[12,48],buttonSize:[8,22],accountSize:[10,40],formSize:[10,24]};
  Object.entries(sizeLimits).forEach(([key,[min,max]])=>{const value=Number(savedTypography[key]);if(Number.isFinite(value))typography[key]=Math.max(min,Math.min(max,value));});
  // Per-element font sizes saved from the Admin full-page preview.
  const allowedFontsForIndividual=['Playfair Display','Bodoni Moda','DM Serif Display','Cormorant Garamond','Lora','Libre Baskerville','EB Garamond','Merriweather','Manrope','Plus Jakarta Sans','Inter','DM Sans','Montserrat','Poppins','Open Sans','Lato','Roboto','Amiri','Noto Naskh Arabic','Scheherazade New','Noto Sans Arabic','Cairo'];
  const customTextStyles=savedTypography.customTextStyles&&typeof savedTypography.customTextStyles==='object'?savedTypography.customTextStyles:{};
  // Apply per-element typography only after the invitation has completed its
  // initial DOM updates. This avoids selectors binding to an intermediate
  // state and ensures the public URL uses the same final elements as Admin.
  function applySavedCustomTextStyles(){
    Object.entries(customTextStyles).forEach(([selector,style])=>{
      if(typeof selector!=='string'||selector.length>500||!style||typeof style!=='object')return;
      try{
        const matches=document.querySelectorAll(selector);
        matches.forEach(element=>{
          const size=Number(style.size);
          if(Number.isFinite(size)&&size>=8&&size<=120)element.style.setProperty('font-size',`${size}px`,'important');
          if(typeof style.font==='string'&&allowedFontsForIndividual.includes(style.font))element.style.setProperty('font-family',`"${style.font}"`,'important');
          if(['left','center','right'].includes(style.align))element.style.setProperty('text-align',style.align,'important');
        });
      }catch(error){console.warn('Pengaturan tipografi individual dilewati:',error);}
    });
  }
  const rootStyle=document.documentElement.style;
  Object.entries({name:'nameFont',heading:'headingFont',body:'bodyFont',label:'labelFont',script:'scriptFont',arabic:'arabicFont',button:'buttonFont',account:'accountFont'}).forEach(([css,key])=>rootStyle.setProperty(`--font-${css}-family`,`"${typography[key]}"`));
  rootStyle.setProperty('--me-serif','var(--font-heading-family)');rootStyle.setProperty('--me-sans','var(--font-body-family)');rootStyle.setProperty('--serif','var(--font-heading-family)');rootStyle.setProperty('--sans','var(--font-body-family)');rootStyle.setProperty('--script','var(--font-script-family)');
  Object.entries(typography).filter(([key])=>key.endsWith('Size')).forEach(([key,value])=>rootStyle.setProperty(`--font-${key.replace('Size','')}-size`,`${value}px`));
  const googleFontQueries={
    'Playfair Display':'Playfair+Display:wght@400;500;600;700','Bodoni Moda':'Bodoni+Moda:wght@400;500;600;700','DM Serif Display':'DM+Serif+Display:ital@0;1','Cormorant Garamond':'Cormorant+Garamond:wght@400;500;600;700','Plus Jakarta Sans':'Plus+Jakarta+Sans:wght@400;500;600;700','Inter':'Inter:wght@400;500;600;700','Lora':'Lora:wght@400;500;600;700','Libre Baskerville':'Libre+Baskerville:wght@400;700','EB Garamond':'EB+Garamond:wght@400;500;600;700','Merriweather':'Merriweather:wght@400;700','Manrope':'Manrope:wght@400;500;600;700','DM Sans':'DM+Sans:wght@400;500;600;700','Montserrat':'Montserrat:wght@400;500;600;700','Poppins':'Poppins:wght@400;500;600;700','Open Sans':'Open+Sans:wght@400;600;700','Lato':'Lato:wght@400;700','Roboto':'Roboto:wght@400;500;700','Amiri':'Amiri:wght@400;700','Noto Naskh Arabic':'Noto+Naskh+Arabic:wght@400;500;600;700','Scheherazade New':'Scheherazade+New:wght@400;700','Noto Sans Arabic':'Noto+Sans+Arabic:wght@400;500;600;700','Cairo':'Cairo:wght@400;500;600;700'
  };
  const customFontFamilies=Object.values(customTextStyles).map(style=>style&&typeof style==='object'?style.font:null).filter(name=>typeof name==='string'&&allowedFontsForIndividual.includes(name));
  const selectedGoogleFamilies=[...new Set([...Object.keys(allowedFonts).map(key=>typography[key]),...customFontFamilies])].filter(name=>googleFontQueries[name]);
  if(selectedGoogleFamilies.length){const fontLink=document.createElement('link');fontLink.rel='stylesheet';fontLink.href=`https://fonts.googleapis.com/css2?${selectedGoogleFamilies.map(name=>`family=${googleFontQueries[name]}`).join('&')}&display=swap`;document.head.append(fontLink);}
  const typographyCenterStyle=document.createElement('style');typographyCenterStyle.id='invitationTypographyAlignment';typographyCenterStyle.textContent='body :where(h1,h2,h3,h4,h5,h6,p,span,strong,em,b,i,small,label,a,time,address,blockquote,figcaption,dt,dd,li,.names,.person,.guest-name,.signature,.signature-name,.account-number,.account-owner,.rsvp-status){text-align:center!important}.bank-card,.bank-heading{text-align:left!important}.bank-heading{display:flex!important;flex-direction:row!important;justify-content:space-between!important;align-items:center!important}.bank-heading span{text-align:right!important;white-space:nowrap!important}.rsvp-card input,.rsvp-card select,.rsvp-card textarea{text-align:center!important}';document.head.append(typographyCenterStyle);

  const $ = (id) => document.getElementById(id);
  const coupleNames = [data.groomName, data.brideName]
    .filter(Boolean).join(' & ');
  const coupleFullNames = [data.groomFullName, data.brideFullName]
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

  // Social preview (Open Graph/Twitter) is intentionally fixed in index.html.
  // Do not overwrite og:image from Supabase here: older ogImage values in the
  // database could silently replace the current preview artwork after page load.
  setMeta('meta[name="description"]', 'content', pageDescription);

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

  // Foto sengaja tetap kosong sampai file foto sebenarnya selesai dimuat.
  // Setelah siap, foto tumbuh dari tengah; tidak pernah menampilkan SVG placeholder.
  const preparePhotoReveal = (image) => {
    if (!image || image.dataset.photoRevealReady === 'true') return;
    image.classList.add('photo-reveal');
    image.dataset.photoRevealReady = 'true';
    const reveal = () => {
      if (!image.naturalWidth) return;
      image.classList.add('is-photo-visible');
    };
    image.addEventListener('load', reveal, { once: true });
    image.addEventListener('error', () => {
      image.classList.remove('is-photo-visible');
      console.warn('Foto gagal dimuat:', image.currentSrc || image.src);
    }, { once: true });
    if (image.complete && image.naturalWidth > 0) reveal();
  };

  const prepareAllPhotos = (root = document) => {
    root.querySelectorAll('#couplePhoto, #bridePhoto, #groomPhoto, #weddingGallery img').forEach(preparePhotoReveal);
  };

  prepareAllPhotos();

  // IDENTITAS DAN TEKS UNDANGAN

  setText(
    'openingTitle',
    data.openingTitle || 'THE WEDDING ANNOUNCEMENT'
  );
  const openingTitleElement = $('openingTitle');
  if (openingTitleElement) openingTitleElement.classList.toggle('has-arabic', /[\u0600-\u06FF]/.test(openingTitleElement.textContent));
  setText('openButton', data.openingButton || 'Buka Undangan');

  fitName($('coverGroom'), data.groomName);
  fitName($('coverBride'), data.brideName);

  setText('coverDate', data.eventDateShort);

  // Nama panggilan hanya ditampilkan pada halaman pembuka.
  // Setelah undangan dibuka, gunakan nama lengkap.
  fitName($('heroGroom'), data.groomFullName);
  fitName($('heroBride'), data.brideFullName);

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
    coupleFullNames + (data.eventDate ? ` · ${data.eventDate}` : '')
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
        `signature-name${data.groomFullName.length > 17 ? ' name-long' : ''}`,
        data.groomFullName
      ),
      makeElement('span', 'signature-ampersand', '&'),
      makeElement(
        'span',
        `signature-name${data.brideFullName.length > 17 ? ' name-long' : ''}`,
        data.brideFullName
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

  // Per-section color palette controlled from the admin dashboard.
  const pageColors=data.pageColors&&typeof data.pageColors==='object'?data.pageColors:{};
  const colorTargets=[['hero','.hero.section'],['couple','.couple.section'],['announcement','.announcement.section'],['gallery','.gallery.section'],['gift','.gift.section'],['rsvp-section','.rsvp-section.section'],['closing','.closing.section']];
  const validColor=value=>/^#[0-9a-f]{6}$/i.test(String(value||''));
  colorTargets.forEach(([key,selector])=>{
    const section=document.querySelector(selector),colors=pageColors[key];
    if(!section||!colors||typeof colors!=='object')return;
    if(validColor(colors.background))section.style.setProperty('--custom-section-bg',colors.background);
    if(validColor(colors.text))section.style.setProperty('--custom-section-text',colors.text);
    if(validColor(colors.accent))section.style.setProperty('--custom-section-accent',colors.accent);
    section.dataset.customColors='true';
  });

  // Apply independent section backgrounds. Hide the old CSS background immediately,
  // then reveal the optimized image as soon as the new file is ready.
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
  // Background section dimuat saat mendekati layar agar tidak berebut bandwidth
  // dengan foto utama. Tampilan dan pengaturan background tetap sama.
  const pendingSectionBackgrounds = new Map();
  const sectionBackgroundObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const load = pendingSectionBackgrounds.get(entry.target);
          if (load) load();
          pendingSectionBackgrounds.delete(entry.target);
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '350px 0px', threshold: 0 })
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
    layer.style.backgroundColor='transparent';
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
    const loadBackground = () => {
      // Do not leave the old image visible while the new one is downloading.
      layer.replaceChildren();
      const nextImage=new Image();
      nextImage.alt='';
      nextImage.decoding='async';
      nextImage.fetchPriority='low';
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
        layer.style.backgroundColor='transparent';
        console.error(`Gagal memuat background bagian ${key}:`,url);
      };
      nextImage.src=url;
    };
    if (sectionBackgroundObserver) {
      pendingSectionBackgrounds.set(section, loadBackground);
      sectionBackgroundObserver.observe(section);
    } else {
      loadBackground();
    }
  });

  const setPhoto = (selector, url) => {
    const img = document.querySelector(selector);
    if (img && url) {
      preparePhotoReveal(img);
      const isPrimaryPhoto = selector === '#couplePhoto';
      img.loading = isPrimaryPhoto ? 'eager' : 'lazy';
      img.fetchPriority = isPrimaryPhoto ? 'high' : 'low';
      img.decoding = 'async';
      img.src = url;
    }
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
      image.alt = `Foto galeri ${index + 1}`;
      preparePhotoReveal(image);
      image.loading = 'lazy';
      image.fetchPriority = 'low';
      image.decoding = 'async';
      image.src = url;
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

  // Apply individual typography after all invitation sections and text nodes
  // have reached their final initial state, matching the public URL exactly.
  applySavedCustomTextStyles();

  // Reveal only after Supabase data has been fetched and all invitation content is rendered.
  const openingScreen = $('opening');
  if (openingScreen) {
    openingScreen.setAttribute('aria-busy', 'false');
    openingScreen.classList.remove('is-loading');
    openingScreen.classList.add('data-ready');
  }

})();
