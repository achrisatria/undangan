(() => {
  const cfg = window.INVITATION || {};
  const $ = id => document.getElementById(id);
  if (!window.supabase?.createClient) {
    const loginStatus = document.getElementById('loginStatus');
    if (loginStatus) loginStatus.textContent = 'Layanan Supabase belum termuat. Periksa koneksi internet lalu muat ulang.';
    return;
  }
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const invitationId = cfg.invitationId;
  let current = {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const status = (id,msg,bad=false) => { const e=$(id); if(e){e.textContent=msg;e.classList.toggle('error',bad);} };
  const val = id => $(id).value.trim();
  const set = (id,v) => { if($(id)) $(id).value = v ?? ''; };
  const photoDefs = [
    ['coverPhoto','Foto background halaman pembuka','Foto pasangan sebagai latar pembuka.'],
    ['couplePhoto','Foto utama pasangan','Foto pada bagian hero / utama.'],
    ['bridePhoto','Foto pengantin wanita','Foto profil mempelai wanita.'],
    ['groomPhoto','Foto pengantin pria','Foto profil mempelai pria.'],
    ['ogImage','Foto preview WhatsApp','Gambar yang dipakai untuk preview tautan jika metadata mendukung.']
  ];
  const interiorSections = [
    ['hero','Pembuka isi undangan','Bagian salam dan foto utama'],
    ['couple','Pengantin','Bagian profil kedua mempelai'],
    ['announcement','Informasi acara','Bagian tanggal dan lokasi acara'],
    ['gallery','Galeri foto','Bagian kumpulan foto'],
    ['gift','Hadiah digital','Bagian rekening dan wedding gift'],
    ['rsvp-section','RSVP & ucapan','Bagian konfirmasi kehadiran dan buku tamu'],
    ['closing','Kata penutup','Bagian doa dan penutup undangan']
  ];
  const colorSections = [
    ['hero','Halaman utama','#f7f4ed','#292820','#a98243'],
    ['couple','Profil pengantin','#29372f','#fffdf8','#e4c995'],
    ['announcement','Informasi acara','#f1ede4','#292820','#a98243'],
    ['gallery','Galeri foto','#303b32','#fffdf8','#e4c995'],
    ['gift','Hadiah digital','#f8f6f1','#292820','#a98243'],
    ['rsvp-section','RSVP & ucapan','#f2eee6','#292820','#a98243'],
    ['closing','Penutup','#222c25','#fffdf8','#d8c39b']
  ];
  const colorDefaults=Object.fromEntries(colorSections.map(([key,label,background,text,accent])=>[key,{background,text,accent}]));
  let authorized = false;
  let rsvpRows = [];
  let pendingUploads = [];
  let saving = false;

  async function session(){
    const {data,error}=await client.auth.getSession();
    if(error){status('loginStatus','Tidak dapat memeriksa sesi: '+error.message,true);return;}
    const activeSession=data?.session||null;
    $('loginPanel').hidden=!!activeSession;
    $('appPanel').hidden=true;
    $('logout').hidden=!!activeSession;
    authorized=false;
    if(!activeSession){status('loginStatus','Silakan masuk menggunakan akun admin.');return;}
    const {data:isAdmin,error:adminError}=await client.rpc('is_invitation_admin');
    if(adminError||isAdmin!==true){
      status('loginStatus',adminError?'Gagal memeriksa hak admin: '+adminError.message:'Akun ini belum terdaftar sebagai admin.',true);
      $('loginPanel').hidden=false;
      $('appPanel').hidden=true;
      $('logout').hidden=false;
      return;
    }
    authorized=true;
    $('loginPanel').hidden=true;
    $('appPanel').hidden=false;
    $('logout').hidden=false;
    await load();
  }
  async function load(){
    if(!authorized)return;
    const {data,error}=await client.from('invitation_settings').select('data').eq('invitation_id',invitationId).maybeSingle();
    if(error){status('profileStatus','Gagal memuat data: '+error.message,true);return;}
    current={...cfg,...(data?.data||{})};
    fillForms(); renderPhotos(); renderSectionBackgrounds(); renderGallery(); renderBanks(); renderColors(); renderTypography();
    await Promise.all([loadRsvp(),loadBook()]);
  }
  function fillForms(){
    ['groomName','brideName','groomFullName','brideFullName','openingTitle','openingButton','quote','quoteReference','announcementText','pageDescription','eventDate','eventDateShort','eventDateISO','eventDay','eventTime','eventType','mapsUrl','groomParents','brideParents','musicUrl'].forEach(k=>set(k,current[k]));
    set('addressLines',Array.isArray(current.addressLines)?current.addressLines.join('\n'):'');
  }
  const mediaKeys=['coverPhoto','couplePhoto','bridePhoto','groomPhoto','ogImage','musicUrl','galleryImages'];
  const collectMedia=(obj)=>{
    const standard=mediaKeys.flatMap(k=>Array.isArray(obj?.[k])?obj[k]:[obj?.[k]]);
    const sectionBackgroundUrls=Object.values(obj?.sectionBackgrounds||{}).map(item=>item?.url);
    return [...standard,...sectionBackgroundUrls].filter(v=>typeof v==='string'&&v.startsWith('http'));
  };
  const storagePath=(url)=>{
    try{
      const parsed=new URL(url);
      const marker='/storage/v1/object/public/invitation-media/';
      const index=parsed.pathname.indexOf(marker);
      if(index<0)return null;
      const path=decodeURIComponent(parsed.pathname.slice(index+marker.length));
      return path.startsWith(invitationId+'/')?path:null;
    }catch(_){return null;}
  };
  async function removeUnusedMedia(before,after){
    const retained=new Set(collectMedia(after));
    const obsolete=[...new Set(collectMedia(before))].filter(url=>!retained.has(url));
    const paths=obsolete.map(storagePath).filter(Boolean);
    if(paths.length){
      const {error}=await client.storage.from('invitation-media').remove(paths);
      if(error)console.warn('Media lama belum dapat dibersihkan:',error.message);
    }
    const active=new Set(collectMedia(after));
    const unusedPending=pendingUploads.filter(url=>!active.has(url));
    const pendingPaths=unusedPending.map(storagePath).filter(Boolean);
    if(pendingPaths.length){
      const {error}=await client.storage.from('invitation-media').remove(pendingPaths);
      if(error)console.warn('Upload sementara belum dapat dibersihkan:',error.message);
    }
    pendingUploads=pendingUploads.filter(url=>active.has(url));
  }
  async function savePatch(patch,statusId){
    if(!authorized){status(statusId,'Sesi admin tidak aktif. Silakan masuk kembali.',true);return false;}
    if(saving){status(statusId,'Penyimpanan sedang berlangsung. Tunggu sebentar.',true);return false;}
    saving=true;
    const before=current;
    const next={...current,...patch};
    status(statusId,'Menyimpan perubahan…');
    try{
      const {error}=await client.from('invitation_settings').upsert({
        invitation_id:invitationId,data:next,updated_at:new Date().toISOString()
      });
      if(error)throw error;
      current=next;
      status(statusId,'Berhasil disimpan. Website utama akan membaca data terbaru.');
      await removeUnusedMedia(before,next);
      return true;
    }catch(error){
      status(statusId,'Gagal menyimpan: '+(error.message||'Kesalahan tidak diketahui'),true);
      return false;
    }finally{saving=false;}
  }
  $('login').onclick=async()=>{const {error}=await client.auth.signInWithPassword({email:val('email'),password:$('password').value});status('loginStatus',error?error.message:'Berhasil masuk',!!error);if(!error)await session();};
  $('logout').onclick=async()=>{await client.auth.signOut();await session();};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab-panel').forEach(x=>x.hidden=x.id!=='tab-'+b.dataset.tab);});
  $('saveProfile').onclick=()=>savePatch(Object.fromEntries(['groomName','brideName','groomFullName','brideFullName','openingTitle','openingButton','quote','quoteReference','announcementText','pageDescription'].map(k=>[k,val(k)])),'profileStatus');
  $('saveEvent').onclick=()=>savePatch({eventDate:val('eventDate'),eventDateShort:val('eventDateShort'),eventDateISO:val('eventDateISO'),eventDay:val('eventDay'),eventTime:val('eventTime'),eventType:val('eventType'),addressLines:val('addressLines').split('\n').map(x=>x.trim()).filter(Boolean),mapsUrl:val('mapsUrl'),groomParents:val('groomParents'),brideParents:val('brideParents')},'eventStatus');
  async function optimizeInvitationPhoto(file,kind){
    if(!file||!file.type.startsWith('image/'))return file;
    try{
      const bitmap=await createImageBitmap(file);
      const isOgImage=kind==='ogImage';
      const maxSide=isOgImage?1200:
        kind==='coverPhoto'||kind.startsWith('section-bg-')?1600:
        kind==='couplePhoto'?1400:kind==='gallery'?1200:1100;
      const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
      const width=Math.max(1,Math.round(bitmap.width*scale));
      const height=Math.max(1,Math.round(bitmap.height*scale));
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d',{alpha:!isOgImage});
      if(isOgImage){
        // Social crawlers have the broadest compatibility with JPEG.
        context.fillStyle='#ffffff';
        context.fillRect(0,0,width,height);
      }
      context.drawImage(bitmap,0,0,width,height);
      bitmap.close?.();

      if(isOgImage){
        // Keep WhatsApp's preview image comfortably below its ~600 KB guidance.
        let blob=null;
        for(const quality of [0.84,0.78,0.72,0.66,0.60,0.54]){
          blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
          if(blob && blob.size<=540*1024)break;
        }
        if(!blob)throw new Error('Browser tidak dapat membuat JPEG preview.');
        window.__ogImageDimensions={width,height};
        return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{
          type:'image/jpeg',lastModified:Date.now()
        });
      }

      const quality=kind==='gallery'?0.76:0.80;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
      if(!blob)return file;
      if(blob.size>=file.size)return file;
      return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.webp',{
        type:'image/webp',lastModified:Date.now()
      });
    }catch(error){
      console.warn('Optimasi foto dilewati, file asli akan diunggah:',error);
      if(kind==='ogImage'){
        throw new Error('Foto preview harus dapat dikonversi ke JPEG. Coba gunakan JPG atau PNG.');
      }
      return file;
    }
  }
  async function upload(file,kind){
    if(!authorized)throw new Error('Akses admin tidak aktif. Masuk kembali.');
    if(!file)throw new Error('Pilih file terlebih dahulu.');
    if(file.size<=0||file.size>10*1024*1024)throw new Error('Ukuran file harus lebih dari 0 dan maksimal 10 MB.');
    const uploadFile=kind==='music'?file:await optimizeInvitationPhoto(file,kind);
    const allowed=kind==='music'?['audio/mpeg','audio/ogg']:['image/jpeg','image/png','image/webp'];
    if(!allowed.includes(uploadFile.type))throw new Error(kind==='music'?'Format musik harus MP3 atau OGG.':'Format foto harus JPG, PNG, atau WebP.');
    const extension=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/mpeg':'mp3','audio/ogg':'ogg'})[uploadFile.type];
    const path=`${invitationId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${extension}`;
    const {error}=await client.storage.from('invitation-media').upload(path,uploadFile,{upsert:false,contentType:uploadFile.type});
    if(error)throw error;
    const url=client.storage.from('invitation-media').getPublicUrl(path).data.publicUrl;
    pendingUploads.push(url);
    return url;
  }
  function renderPhotos(){
    $('photoFields').innerHTML=photoDefs.map(([key,title,desc])=>`<article class="media-card"><div class="preview" id="preview-${key}">${current[key]?`<img src="${esc(current[key])}" alt="${esc(title)}">`:'<span>Belum ada foto</span>'}</div><div class="media-info"><strong>${title}</strong><small>${desc}</small><input type="file" accept="image/jpeg,image/png,image/webp" data-photo="${key}"><input class="url-field" id="url-${key}" value="${esc(current[key]||'')}" placeholder="URL foto (otomatis setelah upload)">${key==='coverPhoto'?`
      <div class="cover-controls">
        <label for="coverPhotoOpacity">Opacity foto <output id="coverPhotoOpacityValue">100%</output></label>
        <input id="coverPhotoOpacity" type="range" min="0" max="100" step="1" value="${Math.max(0,Math.min(100,Number(current.coverPhotoOpacity ?? 100)))}">
        <label for="coverPhotoPosition">Posisi horizontal foto</label>
        <select id="coverPhotoPosition">
          <option value="left" ${current.coverPhotoPosition==='left'?'selected':''}>Kiri</option>
          <option value="center" ${!current.coverPhotoPosition||current.coverPhotoPosition==='center'?'selected':''}>Tengah</option>
          <option value="right" ${current.coverPhotoPosition==='right'?'selected':''}>Kanan</option>
        </select>
        <label for="coverPhotoZoom">Zoom foto <output id="coverPhotoZoomValue">${Math.max(100,Math.min(200,Number(current.coverPhotoZoom ?? 100)))}%</output></label>
        <input id="coverPhotoZoom" type="range" min="100" max="200" step="1" value="${Math.max(100,Math.min(200,Number(current.coverPhotoZoom ?? 100)))}">
        <small>Atur opacity, posisi, dan zoom. Semua pengaturan hanya memengaruhi background halaman pembuka.</small>
      </div>`:''}</div></article>`).join('');
    $('photoFields').querySelectorAll('[data-photo]').forEach(input=>input.onchange=async()=>{try{const key=input.dataset.photo;const url=await upload(input.files[0],key);set('url-'+key,url);$('preview-'+key).innerHTML=`<img src="${esc(url)}" alt="Preview">`;status('photoStatus','Upload berhasil. Klik Simpan semua foto untuk menerapkan.');}catch(e){status('photoStatus',e.message,true);}});
    const ogUrlInput=$('url-ogImage');
    if(ogUrlInput)ogUrlInput.addEventListener('input',()=>{window.__ogImageDimensions=null;});
    const opacity=$('coverPhotoOpacity');
    const opacityValue=$('coverPhotoOpacityValue');
    if(opacity&&opacityValue)opacity.oninput=()=>{
      opacityValue.textContent=opacity.value+'%';
      const img=$('preview-coverPhoto')?.querySelector('img');
      if(img)img.style.opacity=String(Number(opacity.value)/100);
    };
    const zoom=$('coverPhotoZoom');
    const zoomValue=$('coverPhotoZoomValue');
    if(zoom&&zoomValue)zoom.oninput=()=>{
      zoomValue.textContent=zoom.value+'%';
      const img=$('preview-coverPhoto')?.querySelector('img');
      if(img)img.style.transform=`scale(${Number(zoom.value)/100})`;
    };
  }
  $('savePhotos').onclick=()=>{
    const patch={};
    photoDefs.forEach(([k])=>patch[k]=val('url-'+k));
    patch.coverPhotoOpacity=Number($('coverPhotoOpacity')?.value??100);
    patch.coverPhotoPosition=$('coverPhotoPosition')?.value||'center';
    patch.coverPhotoZoom=Number($('coverPhotoZoom')?.value??100);
    if(window.__ogImageDimensions){
      patch.ogImageWidth=window.__ogImageDimensions.width;
      patch.ogImageHeight=window.__ogImageDimensions.height;
    }
    savePatch(patch,'photoStatus');
  };
  function sectionBgSettings(sectionKey){
    const all=current.sectionBackgrounds&&typeof current.sectionBackgrounds==='object'?current.sectionBackgrounds:{};
    const item=all[sectionKey]&&typeof all[sectionKey]==='object'?all[sectionKey]:{};
    return {url:item.url||'',opacity:Math.max(0,Math.min(100,Number(item.opacity??100))),position:['left','center','right'].includes(item.position)?item.position:'center',zoom:Math.max(100,Math.min(200,Number(item.zoom??100)))};
  }
  function renderSectionBackgrounds(){
    const root=$('sectionBackgroundFields');
    if(!root)return;
    root.innerHTML=`<div class="section-background-heading"><span class="eyebrow">BACKGROUND PER BAGIAN</span><h3>Background halaman dalam undangan</h3><p>Setiap bagian dapat memakai foto dan pengaturan sendiri. Bagian yang tidak diberi foto tetap memakai warna desain bawaan.</p></div>`+
      interiorSections.map(([key,title,desc])=>{
        const item=sectionBgSettings(key);
        return `<article class="section-bg-card" data-section-bg-card="${key}">
          <div class="section-bg-preview" id="section-bg-preview-${key}">${item.url?`<img src="${esc(item.url)}" alt="Preview ${esc(title)}" style="opacity:${item.opacity/100};object-position:${item.position} center;transform:scale(${item.zoom/100})">`:'<span>Belum ada background</span>'}</div>
          <div class="section-bg-fields">
            <strong>${title}</strong><small>${desc}</small>
            <label>Upload background<input type="file" accept="image/jpeg,image/png,image/webp" data-section-bg-upload="${key}"></label>
            <label>URL background<input class="url-field" id="section-bg-url-${key}" value="${esc(item.url)}" placeholder="URL foto background"></label>
            <label>Opacity <output id="section-bg-opacity-value-${key}">${item.opacity}%</output></label>
            <input type="range" min="0" max="100" value="${item.opacity}" id="section-bg-opacity-${key}" data-section-bg-control="${key}">
            <label>Posisi horizontal</label>
            <select id="section-bg-position-${key}" data-section-bg-control="${key}">
              <option value="left" ${item.position==='left'?'selected':''}>Kiri</option>
              <option value="center" ${item.position==='center'?'selected':''}>Tengah</option>
              <option value="right" ${item.position==='right'?'selected':''}>Kanan</option>
            </select>
            <label>Zoom <output id="section-bg-zoom-value-${key}">${item.zoom}%</output></label>
            <input type="range" min="100" max="200" value="${item.zoom}" id="section-bg-zoom-${key}" data-section-bg-control="${key}">
          </div>
        </article>`;
      }).join('')+
      `<div class="actions"><button id="saveSectionBackgrounds" class="btn">Simpan background halaman</button><span id="sectionBackgroundStatus" class="status"></span></div>`;
    root.querySelectorAll('[data-section-bg-upload]').forEach(input=>input.onchange=async()=>{
      const key=input.dataset.sectionBgUpload;
      try{
        const url=await upload(input.files[0],`section-bg-${key}`);
        set(`section-bg-url-${key}`,url);
        updateSectionBgPreview(key);
        status('sectionBackgroundStatus','Upload berhasil. Periksa preview lalu simpan background halaman.');
      }catch(error){status('sectionBackgroundStatus',error.message,true);}
    });
    root.querySelectorAll('[data-section-bg-control]').forEach(control=>control.oninput=()=>{
      const key=control.dataset.sectionBgControl;
      updateSectionBgPreview(key);
    });
    root.querySelectorAll('.url-field[id^="section-bg-url-"]').forEach(input=>input.oninput=()=>updateSectionBgPreview(input.id.replace('section-bg-url-','')));
    $('saveSectionBackgrounds').onclick=async()=>{
      const backgrounds={};
      interiorSections.forEach(([key])=>{
        backgrounds[key]={
          url:val(`section-bg-url-${key}`),
          opacity:Number($(`section-bg-opacity-${key}`).value),
          position:$(`section-bg-position-${key}`).value,
          zoom:Number($(`section-bg-zoom-${key}`).value)
        };
      });
      const ok=await savePatch({sectionBackgrounds:backgrounds},'sectionBackgroundStatus');
      if(ok)renderSectionBackgrounds();
    };
  }
  function updateSectionBgPreview(key){
    const card=document.querySelector(`[data-section-bg-card="${key}"]`);
    if(!card)return;
    const url=$(`section-bg-url-${key}`).value.trim();
    const opacity=Number($(`section-bg-opacity-${key}`).value||100);
    const position=$(`section-bg-position-${key}`).value||'center';
    const zoom=Number($(`section-bg-zoom-${key}`).value||100);
    $(`section-bg-opacity-value-${key}`).textContent=opacity+'%';
    $(`section-bg-zoom-value-${key}`).textContent=zoom+'%';
    const preview=$(`section-bg-preview-${key}`);
    if(!url){preview.innerHTML='<span>Belum ada background</span>';return;}
    let img=preview.querySelector('img');
    if(!img){preview.replaceChildren();img=document.createElement('img');img.alt='Preview background';preview.append(img);}
    if(img.src!==url)img.src=url;
    img.style.opacity=String(opacity/100);
    img.style.objectPosition=`${position} center`;
    img.style.transform=`scale(${zoom/100})`;
  }

  function renderColors(){
    const root=$('colorEditor'); if(!root)return;
    const saved=current.pageColors&&typeof current.pageColors==='object'?current.pageColors:{};
    root.innerHTML=colorSections.map(([key,label])=>{
      const c={...colorDefaults[key],...(saved[key]||{})};
      return `<article class="color-row" data-color-row="${key}"><strong>${label}</strong><label>Latar<input type="color" data-color="${key}" data-prop="background" value="${esc(c.background)}"></label><label>Warna teks<input type="color" data-color="${key}" data-prop="text" value="${esc(c.text)}"></label><label>Warna aksen<input type="color" data-color="${key}" data-prop="accent" value="${esc(c.accent)}"></label><span class="color-preview" style="background:${esc(c.background)};color:${esc(c.text)};border-color:${esc(c.accent)}">Contoh tampilan · <em style="color:${esc(c.accent)}">Aksen</em></span></article>`;
    }).join('');
    root.querySelectorAll('[data-color]').forEach(input=>input.oninput=()=>{
      const row=input.closest('.color-row'),bg=row.querySelector('[data-prop="background"]').value,fg=row.querySelector('[data-prop="text"]').value,ac=row.querySelector('[data-prop="accent"]').value,preview=row.querySelector('.color-preview');
      preview.style.background=bg;preview.style.color=fg;preview.style.borderColor=ac;preview.querySelector('em').style.color=ac;
    });
  }
  $('resetColors').onclick=()=>{current.pageColors={};renderColors();status('colorStatus','Warna awal dipulihkan. Klik Simpan warna halaman untuk menerapkan.');};
  const typographyDefaults={
    nameFont:'Playfair Display',headingFont:'Playfair Display',bodyFont:'Manrope',labelFont:'Manrope',
    scriptFont:'Manrope',arabicFont:'Amiri',buttonFont:'Manrope',accountFont:'Manrope',
    nameSize:46,coverSize:60,sectionSize:62,bodySize:14,smallSize:10,arabicSize:20,buttonSize:10,accountSize:22,formSize:13
  };
  const sharedFonts=['Playfair Display','Bodoni Moda','DM Serif Display','Cormorant Garamond','Lora','Libre Baskerville','EB Garamond','Merriweather','Manrope','Plus Jakarta Sans','Inter','DM Sans','Montserrat','Poppins','Open Sans','Lato','Roboto'];
  const arabicFonts=['Amiri','Noto Naskh Arabic','Scheherazade New','Noto Sans Arabic','Cairo'];
  const individualFonts=[...sharedFonts,...arabicFonts];
  const fontChoices={
    nameFont:sharedFonts,headingFont:sharedFonts,bodyFont:sharedFonts,labelFont:sharedFonts,
    scriptFont:['Manrope'],
    arabicFont:arabicFonts,
    buttonFont:sharedFonts,accountFont:sharedFonts
  };
  const typographyInputIds=['typeNameFont','typeHeadingFont','typeBodyFont','typeLabelFont','typeScriptFont','typeArabicFont','typeButtonFont','typeAccountFont','typeNameSize','typeCoverSize','typeSectionSize','typeBodySize','typeSmallSize','typeArabicSize','typeButtonSize','typeAccountSize','typeFormSize'];
  const typographyFontQueries={
    'Playfair Display':'Playfair+Display:wght@400;500;600;700','Bodoni Moda':'Bodoni+Moda:wght@400;500;600;700','DM Serif Display':'DM+Serif+Display:ital@0;1','Cormorant Garamond':'Cormorant+Garamond:wght@400;500;600;700','Inter':'Inter:wght@400;500;600;700','Plus Jakarta Sans':'Plus+Jakarta+Sans:wght@400;500;600;700','Lora':'Lora:wght@400;500;600;700','Libre Baskerville':'Libre+Baskerville:wght@400;700','EB Garamond':'EB+Garamond:wght@400;500;600;700','Merriweather':'Merriweather:wght@400;700','Manrope':'Manrope:wght@400;500;600;700','DM Sans':'DM+Sans:wght@400;500;600;700','Montserrat':'Montserrat:wght@400;500;600;700','Poppins':'Poppins:wght@400;500;600;700','Open Sans':'Open+Sans:wght@400;600;700','Lato':'Lato:wght@400;700','Roboto':'Roboto:wght@400;500;700','Amiri':'Amiri:wght@400;700','Noto Naskh Arabic':'Noto+Naskh+Arabic:wght@400;500;600;700','Scheherazade New':'Scheherazade+New:wght@400;700','Noto Sans Arabic':'Noto+Sans+Arabic:wght@400;500;600;700','Cairo':'Cairo:wght@400;500;600;700'
  };
  const fontFieldIds={nameFont:'typeNameFont',headingFont:'typeHeadingFont',bodyFont:'typeBodyFont',labelFont:'typeLabelFont',scriptFont:'typeScriptFont',arabicFont:'typeArabicFont',buttonFont:'typeButtonFont',accountFont:'typeAccountFont'};
  const sizeFieldIds={nameSize:'typeNameSize',coverSize:'typeCoverSize',sectionSize:'typeSectionSize',bodySize:'typeBodySize',smallSize:'typeSmallSize',arabicSize:'typeArabicSize',buttonSize:'typeButtonSize',accountSize:'typeAccountSize',formSize:'typeFormSize'};
  const sizeLimits={nameSize:[16,100],coverSize:[20,100],sectionSize:[22,76],bodySize:[11,24],smallSize:[7,22],arabicSize:[12,48],buttonSize:[8,22],accountSize:[10,40],formSize:[10,24]};
  let customTextStyles={};
  let activeTextEdit=null;
  function readTypographyForm(){
    // Tipografi kini diedit langsung dari preview. Pertahankan pengaturan
    // kategori yang sudah tersimpan agar tidak terhapus saat menyimpan gaya
    // individual; hanya customTextStyles yang berubah melalui double-click.
    const saved=current.typography&&typeof current.typography==='object'?current.typography:{};
    return {...typographyDefaults,...saved,customTextStyles:{...customTextStyles}};
  }
  function buildStableTextSelector(el,doc){
    if(!el||!doc?.body||el===doc.body||el===doc.documentElement)return '';
    // Prefer a real ID anchor when available, then add a structural path only
    // below that anchor. Without an ID, use a complete path from body.
    const parts=[];
    let node=el;
    let selector='';
    while(node&&node!==doc.body&&node.nodeType===1){
      if(node.id){
        selector=`#${CSS.escape(node.id)}${parts.length?' > '+parts.join(' > '):''}`;
        break;
      }
      const tag=node.tagName.toLowerCase();
      const parent=node.parentElement;
      if(!parent)return '';
      const sameTag=[...parent.children].filter(child=>child.tagName===node.tagName);
      const index=sameTag.indexOf(node)+1;
      if(index<1)return '';
      parts.unshift(`${tag}:nth-of-type(${index})`);
      node=parent;
    }
    if(!selector&&parts.length)selector=`body > ${parts.join(' > ')}`;
    if(!selector)return '';
    try{
      const matches=doc.querySelectorAll(selector);
      return matches.length===1&&matches[0]===el?selector:'';
    }catch(_){return '';}
  }

  function applyCustomTextStyles(doc,t){
    if(!doc?.body)return;
    const map=t.customTextStyles&&typeof t.customTextStyles==='object'?t.customTextStyles:{};
    Object.entries(map).forEach(([selector,style])=>{
      if(typeof selector!=='string'||selector.length>500||!style||typeof style!=='object')return;
      try{doc.querySelectorAll(selector).forEach(el=>{
        const n=Number(style.size);if(Number.isFinite(n)&&n>=8&&n<=120)el.style.setProperty('font-size',`${n}px`,'important');
        if(typeof style.font==='string'&&individualFonts.includes(style.font))el.style.setProperty('font-family',`"${style.font}"`,'important');
        if(['left','center','right'].includes(style.align))el.style.setProperty('text-align',style.align,'important');
      });}catch(e){}
    });
  }
  function findEditableTextElement(target){
    let el=target?.nodeType===Node.TEXT_NODE?target.parentElement:target;
    // Only visitor-submitted messages are excluded. The guestbook heading,
    // introductory copy, closing text, labels, links and button captions remain editable.
    const excludedGuestbook='.guestbook-entry, .guestbook-entry *';
    const blocked='script,style,noscript,svg,path,input,textarea,select,option,body,html,main,section,article,nav,form';
    if(el?.closest?.(excludedGuestbook))return null;
    while(el&&el.nodeType===1&&!el.matches(blocked)){
      if(el.closest?.(excludedGuestbook))return null;
      const hasDirectText=[...el.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
      if(hasDirectText&&el.textContent.trim())return el;
      el=el.parentElement;
    }
    return null;
  }
  function enableDoubleClickTextSizing(doc){
    if(!doc?.body||doc.body.dataset.adminTextSizing==='on')return;
    doc.body.dataset.adminTextSizing='on';
    const hint=doc.createElement('style');hint.id='adminTextSizingHint';hint.textContent='body :where(h1,h2,h3,h4,h5,h6,p,span,strong,em,b,i,small,label,a,time,address,blockquote,figcaption,li,button,summary,legend,th,td){cursor: text!important} .guestbook-entry, .guestbook-entry *{cursor: default!important}';doc.head.append(hint);
    doc.addEventListener('dblclick',event=>{
      const el=findEditableTextElement(event.target);
      if(!el)return;
      event.preventDefault();event.stopPropagation();
      const selector=buildStableTextSelector(el,doc);if(!selector)return;
      activeTextEdit={doc,selector,el};
      const saved=customTextStyles[selector]||{};
      const font=getComputedStyle(el).fontFamily.replace(/["']/g,'').split(',')[0].trim();
      $('textStyleTarget').textContent=`Tulisan: ${el.textContent.trim().slice(0,90)}`;
      const availableFont=individualFonts.find(f=>font.toLowerCase().includes(f.toLowerCase()));
      $('textStyleFont').value=individualFonts.includes(saved.font)?saved.font:(availableFont||'Manrope');
      $('textStyleSize').value=saved.size||Math.round(parseFloat(getComputedStyle(el).fontSize)||14);
      $('textStyleAlign').value=['left','center','right'].includes(saved.align)?saved.align:getComputedStyle(el).textAlign;
      const dialog=$('textStyleDialog');
      if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    },true);
  }
  function applyIndividualTextStyle(reset=false){
    if(!activeTextEdit)return;
    const {doc,selector}=activeTextEdit;
    if(reset)delete customTextStyles[selector];
    else customTextStyles[selector]={font:$('textStyleFont').value,size:Number($('textStyleSize').value),align:$('textStyleAlign').value};
    if(reset){activeTextEdit.el.style.removeProperty('font-size');activeTextEdit.el.style.removeProperty('font-family');activeTextEdit.el.style.removeProperty('text-align');}
    else {activeTextEdit.el.style.setProperty('font-size',`${Number($('textStyleSize').value)}px`,'important');activeTextEdit.el.style.setProperty('font-family',`"${$('textStyleFont').value}"`,'important');activeTextEdit.el.style.setProperty('text-align',$('textStyleAlign').value,'important');}
    applyTypographyToDocument(doc,readTypographyForm());
    const dialog=$('textStyleDialog');if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
    status('typographyStatus',reset?'Format tulisan dikembalikan ke font kategori.':'Font dan ukuran tulisan diterapkan pada preview. Klik Simpan pengaturan font untuk menyimpan.');
    activeTextEdit=null;
  }
  $('applyTextStyle').onclick=()=>{
    const n=Number($('textStyleSize').value);
    if(!Number.isFinite(n)||n<8||n>120){status('typographyStatus','Ukuran font harus 8–120 px.',true);return;}
    applyIndividualTextStyle(false);
  };
  $('resetTextStyle').onclick=()=>applyIndividualTextStyle(true);
  const individualFontOptions=[...new Set(individualFonts)];
  $('textStyleFont').innerHTML=individualFontOptions.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
  function typographyFontUrl(t){
    const customFamilies=Object.values(t.customTextStyles||{}).map(item=>item?.font).filter(Boolean);
    const families=[...new Set([...Object.keys(fontFieldIds).map(key=>t[key]),...customFamilies])].filter(name=>typographyFontQueries[name]);
    return families.length?`https://fonts.googleapis.com/css2?${families.map(name=>`family=${typographyFontQueries[name]}`).join('&')}&display=swap`:'';
  }
  function applyTypographyToDocument(doc,t){
    if(!doc?.documentElement)return;
    const root=doc.documentElement.style;
    Object.entries({name:'nameFont',heading:'headingFont',body:'bodyFont',label:'labelFont',script:'scriptFont',arabic:'arabicFont',button:'buttonFont',account:'accountFont'}).forEach(([css,key])=>root.setProperty(`--font-${css}-family`,`"${t[key]}"`));
    Object.entries(sizeFieldIds).forEach(([key,id])=>root.setProperty(`--font-${key.replace('Size','')}-size`,`${t[key]}px`));
    root.setProperty('--font-cover-size',`${t.coverSize}px`);root.setProperty('--font-section-size',`${t.sectionSize}px`);root.setProperty('--font-body-size',`${t.bodySize}px`);root.setProperty('--font-small-size',`${t.smallSize}px`);root.setProperty('--font-arabic-size',`${t.arabicSize}px`);root.setProperty('--font-button-size',`${t.buttonSize}px`);root.setProperty('--font-account-size',`${t.accountSize}px`);root.setProperty('--font-form-size',`${t.formSize}px`);
    // Keep the preview's layout/alignment identical to the public invitation.
    // The public page already installs its own invitationTypographyAlignment
    // rules from assets/script.js. Do not add a second, preview-only alignment
    // stylesheet here: it made bank cards and RSVP controls differ from mobile.
    const previewOnlyAlignment=doc.getElementById('adminTypographyCenterStyle');
    if(previewOnlyAlignment)previewOnlyAlignment.remove();
    applyCustomTextStyles(doc,t);
    const href=typographyFontUrl(t);let link=doc.getElementById('adminLiveTypographyFonts');
    if(href){
      if(!link){link=doc.createElement('link');link.id='adminLiveTypographyFonts';link.rel='stylesheet';doc.head.append(link);}
      if(link.href!==href){
        link.href=href;
        link.onload=()=>{try{doc.fonts?.ready?.then(()=>window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{})));}catch(e){}};
      }
    }else if(link)link.remove();
  }
  function updateTypographyPreview(){
    const t=readTypographyForm(),frame=$('fullTypographyPreviewFrame');
    if(frame?.contentDocument?.documentElement){
      try{
        const previewDoc=frame.contentDocument;
        applyTypographyToDocument(previewDoc,t);
        enableDoubleClickTextSizing(previewDoc);
        // Repaint after the selected web fonts finish loading so the preview
        // does not briefly show fallback fonts unlike the public page.
        if(previewDoc.fonts?.ready)previewDoc.fonts.ready.then(()=>{
          if(frame.contentDocument===previewDoc)previewDoc.documentElement.classList.add('admin-typography-fonts-ready');
        }).catch(()=>{});
      }
      catch(error){status('typographyStatus','Preview undangan tidak dapat diperbarui. Pastikan halaman Admin dan undangan berada pada domain yang sama.',true);}
    }
  }
  function renderTypography(){
    const saved=current.typography&&typeof current.typography==='object'?current.typography:{};
    customTextStyles=saved.customTextStyles&&typeof saved.customTextStyles==='object'?{...saved.customTextStyles}:Object.fromEntries(Object.entries(saved.customTextSizes||{}).map(([selector,size])=>[selector,{size:Number(size)}]));
    updateTypographyPreview();
  }

  const fullPreviewFrame=$('fullTypographyPreviewFrame');
  fullPreviewFrame.onload=()=>{
    fullPreviewFrame.dataset.loaded='true';
    [300,900,1800].forEach(delay=>window.setTimeout(updateTypographyPreview,delay));
    try{enableDoubleClickTextSizing(fullPreviewFrame.contentDocument);applyTypographyToDocument(fullPreviewFrame.contentDocument,readTypographyForm());}
    catch(error){status('typographyStatus','Preview undangan tidak dapat diakses. Pastikan halaman Admin dan undangan berada pada domain yang sama.',true);}
  };
  fullPreviewFrame.src='../?adminTypographyPreview=1';
  const previewViewport=$('typographyPreviewViewport');
  let previewDevice='desktop';
  function syncPreviewViewportWidth(){
    if(!previewViewport||!fullPreviewFrame)return;
    // Render the actual invitation URL at a real CSS viewport width. The old
    // phone-shaped frame reduced the iframe's content width and changed all
    // mobile media-query breakpoints compared with the public page.
    const isMobile=previewDevice==='mobile';
    // On a phone, use the real visible CSS viewport width. window.innerWidth
    // can be wider than the page's usable viewport (browser UI/zoom), which
    // makes long closing text wrap differently from the public invitation.
    const liveMobileWidth=Math.round(
      window.visualViewport?.width || document.documentElement.clientWidth || window.innerWidth
    );
    const viewportWidth=isMobile
      ? (window.innerWidth<=760 ? Math.max(280,liveMobileWidth) : 390)
      : Math.max(1024,document.documentElement.clientWidth || window.innerWidth);
    previewViewport.style.width=`${viewportWidth}px`;
    previewViewport.style.maxWidth='none';
    previewViewport.style.marginLeft=`calc(50% - ${viewportWidth/2}px)`;
    previewViewport.style.marginRight='0';
    previewViewport.classList.toggle('mobile-preview',isMobile);
    fullPreviewFrame.style.width=`${viewportWidth}px`;
    fullPreviewFrame.style.maxWidth='none';
    fullPreviewFrame.style.height=isMobile?'820px':'900px';
  }
  function setTypographyPreviewDevice(device){
    previewDevice=device==='mobile'?'mobile':'desktop';
    const mobile=previewDevice==='mobile';
    $('previewMobile').classList.toggle('active',mobile);$('previewDesktop').classList.toggle('active',!mobile);
    $('previewMobile').setAttribute('aria-pressed',String(mobile));$('previewDesktop').setAttribute('aria-pressed',String(!mobile));
    syncPreviewViewportWidth();
  }
  $('previewDesktop').onclick=()=>setTypographyPreviewDevice('desktop');
  $('previewMobile').onclick=()=>setTypographyPreviewDevice('mobile');
  window.addEventListener('resize',()=>{if(previewDevice==='mobile')syncPreviewViewportWidth();});
  setTypographyPreviewDevice('desktop');
  $('saveTypography').onclick=async()=>{
    const typography=readTypographyForm();
    const saved=await savePatch({typography},'typographyStatus');
    if(!saved)return;
    // Reload the same public invitation document after the database confirms
    // the save. This verifies the persisted result, not only inline preview CSS.
    const frame=$('fullTypographyPreviewFrame');
    if(frame){
      const previewUrl=new URL('../',window.location.href);
      previewUrl.searchParams.set('adminTypographyPreview','1');
      previewUrl.searchParams.set('typographySaved',String(Date.now()));
      frame.src=previewUrl.href;
    }
  };

  $('saveColors').onclick=()=>{
    const pageColors={};
    colorSections.forEach(([key])=>{
      const row=document.querySelector(`[data-color-row="${key}"]`);
      const values={};
      row.querySelectorAll('[data-prop]').forEach(input=>{
        const prop=input.dataset.prop;
        if(input.value.toLowerCase()!==colorDefaults[key][prop].toLowerCase())values[prop]=input.value;
      });
      if(Object.keys(values).length)pageColors[key]=values;
    });
    savePatch({pageColors},'colorStatus');
  };
  function renderGallery(){const arr=Array.isArray(current.galleryImages)?current.galleryImages:[];$('galleryEditor').innerHTML=arr.map((url,i)=>`<article class="gallery-item"><div class="preview">${url?`<img src="${esc(url)}" alt="Foto galeri ${i+1}">`:'<span>Belum ada foto</span>'}</div><div class="gallery-fields"><strong>Foto ${i+1}</strong><input type="file" accept="image/jpeg,image/png,image/webp" data-gallery-upload="${i}"><input class="url-field" data-gallery-url="${i}" value="${esc(url)}" placeholder="URL foto"><div class="inline-actions"><button class="btn btn-light" data-up="${i}" ${i===0?'disabled':''}>Naik</button><button class="btn btn-light" data-down="${i}" ${i===arr.length-1?'disabled':''}>Turun</button><button class="btn btn-danger" data-remove="${i}">Hapus</button></div></div></article>`).join('')||'<p class="muted">Belum ada foto galeri. Klik Tambah foto.</p>';
    $('galleryEditor').querySelectorAll('[data-gallery-upload]').forEach(input=>input.onchange=async()=>{try{const i=+input.dataset.galleryUpload;const url=await upload(input.files[0],'gallery');const urls=galleryValues();urls[i]=url;current.galleryImages=urls;renderGallery();status('galleryStatus','Foto terunggah. Klik Simpan galeri.');}catch(e){status('galleryStatus',e.message,true);}});
    $('galleryEditor').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const a=galleryValues();a.splice(+b.dataset.remove,1);current.galleryImages=a;renderGallery();});
    $('galleryEditor').querySelectorAll('[data-up],[data-down]').forEach(b=>b.onclick=()=>{const a=galleryValues(),i=+(b.dataset.up??b.dataset.down),j=b.dataset.up!==undefined?i-1:i+1;[a[i],a[j]]=[a[j],a[i]];current.galleryImages=a;renderGallery();});
  }
  function galleryValues(){return [...$('galleryEditor').querySelectorAll('[data-gallery-url]')].map(x=>x.value.trim());}
  $('addGallery').onclick=()=>{const values=galleryValues();if(values.length>=3){status('galleryStatus','Maksimal 3 foto galeri sesuai desain template.',true);return;}current.galleryImages=[...values,''];renderGallery();};
  $('saveGallery').onclick=()=>savePatch({galleryImages:galleryValues().filter(Boolean)},'galleryStatus');
  $('uploadMusic').onclick=async()=>{try{const url=await upload($('musicFile').files[0],'music');set('musicUrl',url);status('musicStatus','Musik berhasil diunggah. Klik Simpan musik.');}catch(e){status('musicStatus',e.message,true);}};
  $('saveMusic').onclick=()=>savePatch({musicUrl:val('musicUrl')},'musicStatus');
  function renderBanks(){const arr=Array.isArray(current.bankAccounts)?current.bankAccounts:[];$('bankEditor').innerHTML=arr.map((a,i)=>`<div class="bank-row"><label>Nama bank<input data-bank="bank" data-i="${i}" value="${esc(a.bank)}"></label><label>Nomor rekening<input data-bank="number" data-i="${i}" value="${esc(a.number)}"></label><label>Nama pemilik<input data-bank="owner" data-i="${i}" value="${esc(a.owner)}"></label><button class="btn btn-danger" data-bank-remove="${i}">Hapus</button></div>`).join('')||'<p class="muted">Belum ada rekening.</p>'; $('bankEditor').querySelectorAll('[data-bank-remove]').forEach(b=>b.onclick=()=>{const a=bankValues();a.splice(+b.dataset.bankRemove,1);current.bankAccounts=a;renderBanks();});}
  function bankValues(){const a=(current.bankAccounts||[]).map(x=>({...x}));$('bankEditor').querySelectorAll('[data-bank]').forEach(x=>a[+x.dataset.i][x.dataset.bank]=x.value.trim());return a;}
  $('addBank').onclick=()=>{current.bankAccounts=[...bankValues(),{bank:'',number:'',owner:''}];renderBanks();};
  $('saveBanks').onclick=()=>savePatch({bankAccounts:bankValues().filter(x=>x.bank&&x.number&&x.owner)},'bankStatus');
  function renderRsvp(){
    const query=($('rsvpSearch')?.value||'').trim().toLocaleLowerCase('id-ID');
    const filter=$('rsvpFilter')?.value||'all';
    const rows=rsvpRows.filter(r=>{
      const matchesName=String(r.guest_name||'').toLocaleLowerCase('id-ID').includes(query);
      const matchesStatus=filter==='all'||r.attendance===filter;
      return matchesName&&matchesStatus;
    });
    const total=rsvpRows.length;
    const hadir=rsvpRows.filter(x=>x.attendance==='hadir').length;
    const tidak=rsvpRows.filter(x=>x.attendance==='tidak_hadir').length;
    const orangHadir=rsvpRows.filter(x=>x.attendance==='hadir').reduce((sum,x)=>sum+(Number(x.guest_count)||0),0);
    $('rsvpSummary').innerHTML=`<div><b>${total}</b><span>Total RSVP</span></div><div><b>${hadir}</b><span>Konfirmasi hadir</span></div><div><b>${orangHadir}</b><span>Total orang hadir</span></div><div><b>${tidak}</b><span>Tidak hadir</span></div>`;
    $('rsvpTable').innerHTML=rows.length
      ? '<table><thead><tr><th>Nama</th><th>Kehadiran</th><th>Jumlah orang</th><th>Waktu</th></tr></thead><tbody>'+rows.map(r=>`<tr><td>${esc(r.guest_name)}</td><td>${esc(r.attendance==='hadir'?'Hadir':r.attendance==='tidak_hadir'?'Tidak hadir':r.attendance)}</td><td>${esc(r.guest_count)}</td><td>${r.created_at?new Date(r.created_at).toLocaleString('id-ID'):'-'}</td></tr>`).join('')+'</tbody></table>'
      : '<p class="muted">Tidak ada data yang cocok.</p>';
  }

  async function loadRsvp(){
    $('rsvpTable').textContent='Memuat data RSVP…';
    try{
      const {data,error}=await client
        .from('wedding_rsvps')
        .select('guest_name,attendance,guest_count,created_at')
        .eq('invitation_id',invitationId)
        .order('created_at',{ascending:false});
      if(error)throw error;
      rsvpRows=Array.isArray(data)?data:[];
      renderRsvp();
    }catch(error){
      $('rsvpTable').textContent='Gagal memuat RSVP: '+(error.message||'Periksa koneksi lalu coba lagi.');
    }
  }

  function csvCell(value){
    let text=String(value??'');
    // Cegah spreadsheet mengeksekusi teks tamu sebagai formula.
    if(/^[\s]*[=+\-@]/.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }

  function downloadCsv(rows,filename){
    const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download=filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function exportRsvp(){
    // Pesan disimpan di wedding_guestbook, bukan di wedding_rsvps.
    // Ekspor RSVP hanya berisi kolom yang benar-benar dimiliki tabel RSVP.
    const rows=[
      ['Nama','Kehadiran','Jumlah orang','Waktu'],
      ...rsvpRows.map(r=>[r.guest_name,r.attendance,r.guest_count,r.created_at])
    ];
    downloadCsv(rows,`rsvp-${invitationId}.csv`);
  }

  async function loadBook(){
    $('guestbookTable').textContent='Memuat ucapan…';
    try{
      const {data,error}=await client
        .from('wedding_guestbook')
        .select('id,guest_name,message,is_approved,created_at')
        .eq('invitation_id',invitationId)
        .order('created_at',{ascending:false});
      if(error)throw error;
      const rows=Array.isArray(data)?data:[];
      $('guestbookTable').innerHTML=rows.map(r=>`<article class="entry"><strong>${esc(r.guest_name)}</strong><p>${esc(r.message)}</p><small>${r.is_approved?'Tampil publik':'Belum disetujui'}</small><div>${!r.is_approved?`<button class="btn btn-light" data-approve="${r.id}">Setujui</button>`:''}<button class="btn btn-danger" data-delete="${r.id}">Hapus</button></div></article>`).join('')||'Belum ada ucapan.';
    }catch(error){
      $('guestbookTable').textContent='Gagal memuat ucapan: '+(error.message||'Periksa koneksi lalu coba lagi.');
    }
  }
  $('refreshRsvp').onclick=loadRsvp;$('refreshGuestbook').onclick=loadBook;
  $('rsvpSearch')?.addEventListener('input',renderRsvp);
  $('rsvpFilter')?.addEventListener('change',renderRsvp);
  $('exportRsvp')?.addEventListener('click',exportRsvp);
  $('guestbookTable').onclick=async e=>{
    const button=e.target.closest('button[data-approve],button[data-delete]');
    if(!button)return;
    const approveId=button.dataset.approve;
    const deleteId=button.dataset.delete;
    button.disabled=true;
    try{
      if(approveId){
        const {error}=await client.from('wedding_guestbook').update({is_approved:true}).eq('id',approveId);
        if(error)throw error;
      }else if(deleteId&&confirm('Hapus ucapan ini?')){
        const {error}=await client.from('wedding_guestbook').delete().eq('id',deleteId);
        if(error)throw error;
      }else{
        button.disabled=false;
        return;
      }
      await loadBook();
    }catch(error){
      alert('Perubahan ucapan gagal: '+(error.message||'Kesalahan tidak diketahui'));
      button.disabled=false;
    }
  };
  async function copyGuestLink(value,button){
    try{
      if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(value);}
      else{
        const field=document.createElement('textarea');field.value=value;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();
        const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('Browser tidak mengizinkan penyalinan otomatis.');
      }
      const previous=button.textContent;button.textContent='Tersalin ✓';button.disabled=true;
      window.setTimeout(()=>{button.textContent=previous;button.disabled=false;},1600);
    }catch(error){alert('Gagal menyalin tautan. Silakan salin tautan secara manual.');}
  }
  $('makeLinks').onclick=()=>{
    const names=$('guestNames').value.split('\n').map(x=>x.trim()).filter(Boolean);
    const container=$('guestLinks');container.replaceChildren();
    names.forEach(name=>{
      const url=new URL('../',location.href);url.searchParams.set('to',name);
      const row=document.createElement('div');row.className='guest-link-row';
      row.style.cssText='display:flex;align-items:center;gap:10px;width:100%;flex-wrap:wrap;margin:8px 0;';
      const a=document.createElement('a');a.className='link-item';a.href=url.href;a.target='_blank';a.rel='noopener';a.textContent=name+' — '+url.href;
      a.style.cssText='display:block;flex:1 1 260px;min-width:0;padding:12px;border:1px solid #dcd9d0;border-radius:9px;color:#292d26;overflow-wrap:anywhere;background:#fff;';
      const button=document.createElement('button');button.type='button';button.className='btn btn-light guest-copy-btn';button.textContent='Salin tautan';
      button.setAttribute('aria-label','Salin tautan undangan untuk '+name);
      button.style.cssText='display:inline-flex!important;visibility:visible!important;opacity:1!important;position:relative!important;flex:0 0 auto;align-items:center;justify-content:center;min-height:42px;padding:12px 18px;border:0;border-radius:10px;background:#41483b;color:#fff;font-weight:700;cursor:pointer;white-space:nowrap;';
      button.addEventListener('click',()=>copyGuestLink(url.href,button));
      row.append(a,button);container.append(row);
    });
  };
  client.auth.onAuthStateChange((_event)=>{window.setTimeout(()=>session(),0);});
  session();
})();
