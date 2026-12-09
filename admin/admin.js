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
  async function session(){const {data:{session}}=await client.auth.getSession();$('loginPanel').hidden=!!session;$('appPanel').hidden=!session;$('logout').hidden=!session;if(session)await load();}
  async function load(){
    const {data,error}=await client.from('invitation_settings').select('data').eq('invitation_id',invitationId).maybeSingle();
    if(error){status('profileStatus',error.message,true);return;}
    current={...cfg,...(data?.data||{})}; fillForms(); renderDesign(); renderPhotos(); renderGallery(); renderBanks(); await Promise.all([loadRsvp(),loadBook()]);
  }
  function fillForms(){
    ['groomName','brideName','groomFullName','brideFullName','openingTitle','openingButton','quote','quoteReference','announcementText','pageDescription','eventDate','eventDateShort','eventDateISO','eventDay','eventTime','eventType','mapsUrl','groomParents','brideParents','musicUrl'].forEach(k=>set(k,current[k]));
    set('addressLines',Array.isArray(current.addressLines)?current.addressLines.join('\n'):'');
  }
  function savePatch(patch,statusId){
    current={...current,...patch};
    return client.from('invitation_settings').upsert({invitation_id:invitationId,data:current,updated_at:new Date().toISOString()}).then(({error})=>{status(statusId,error?error.message:'Berhasil disimpan. Refresh website utama untuk melihat perubahan.',!!error);return !error;});
  }
  $('login').onclick=async()=>{const {error}=await client.auth.signInWithPassword({email:val('email'),password:$('password').value});status('loginStatus',error?error.message:'Berhasil masuk',!!error);if(!error)await session();};
  $('logout').onclick=async()=>{await client.auth.signOut();await session();};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab-panel').forEach(x=>x.hidden=x.id!=='tab-'+b.dataset.tab);});
  $('saveProfile').onclick=()=>savePatch(Object.fromEntries(['groomName','brideName','groomFullName','brideFullName','openingTitle','openingButton','quote','quoteReference','announcementText','pageDescription'].map(k=>[k,val(k)])),'profileStatus');
  $('saveEvent').onclick=()=>savePatch({eventDate:val('eventDate'),eventDateShort:val('eventDateShort'),eventDateISO:val('eventDateISO'),eventDay:val('eventDay'),eventTime:val('eventTime'),eventType:val('eventType'),addressLines:val('addressLines').split('\n').map(x=>x.trim()).filter(Boolean),mapsUrl:val('mapsUrl'),groomParents:val('groomParents'),brideParents:val('brideParents')},'eventStatus');
  async function upload(file,kind){if(!file)throw new Error('Pilih file terlebih dahulu.');if(file.size>10*1024*1024)throw new Error('Ukuran file maksimal 10 MB.');const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'-');const path=`${invitationId}/${kind}-${Date.now()}-${safe}`;const {error}=await client.storage.from('invitation-media').upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;return client.storage.from('invitation-media').getPublicUrl(path).data.publicUrl;}
  const sectionBackgroundDefs=[
    ['hero','Bagian utama / Hero'],['couple','Profil pasangan'],['announcement','Pengumuman'],['gallery','Galeri'],['gift','Wedding gift'],['rsvp-section','RSVP'],['closing','Penutup']
  ];
  function renderSectionBackgrounds(){
    const values=current.sectionBackgrounds&&typeof current.sectionBackgrounds==='object'?current.sectionBackgrounds:{};
    $('sectionBackgroundFields').innerHTML=`<div class="section-background-heading"><div><span class="eyebrow">BACKGROUND BAGIAN DALAM</span><h3>Atur latar setiap bagian undangan</h3><p>Pengaturan ini terpisah dari foto halaman pembuka. Unggah gambar atau masukkan URL, lalu atur transparansi, posisi horizontal, dan zoom.</p></div></div>`+sectionBackgroundDefs.map(([key,title])=>{const v=values[key]||{};return `<article class="section-bg-card"><div class="section-bg-preview">${v.url?`<img src="${esc(v.url)}" alt="Preview ${title}">`:'<span>Belum ada background</span>'}</div><div class="section-bg-fields"><strong>${title}</strong><input type="file" accept="image/jpeg,image/png,image/webp" data-bg-upload="${key}"><input class="url-field" data-bg-url="${key}" value="${esc(v.url||'')}" placeholder="URL background"><label>Transparansi <output data-bg-opacity-label="${key}">${Number(v.opacity??100)}%</output><input type="range" min="0" max="100" value="${Number(v.opacity??100)}" data-bg-opacity="${key}"></label><label>Posisi horizontal<select data-bg-position="${key}"><option value="left" ${v.position==='left'?'selected':''}>Kiri</option><option value="center" ${!v.position||v.position==='center'?'selected':''}>Tengah</option><option value="right" ${v.position==='right'?'selected':''}>Kanan</option></select></label><label>Zoom <output data-bg-zoom-label="${key}">${Number(v.zoom??100)}%</output><input type="range" min="100" max="200" value="${Number(v.zoom??100)}" data-bg-zoom="${key}"></label><button class="btn btn-light" type="button" data-bg-clear="${key}">Hapus background</button></div></article>`;}).join('');
    $('sectionBackgroundFields').querySelectorAll('[data-bg-upload]').forEach(input=>input.onchange=async()=>{try{const key=input.dataset.bgUpload;const url=await upload(input.files[0],'background-'+key);$('sectionBackgroundFields').querySelector(`[data-bg-url="${key}"]`).value=url;const preview=input.closest('.section-bg-card').querySelector('.section-bg-preview');preview.innerHTML=`<img src="${esc(url)}" alt="Preview">`;status('photoStatus','Background terunggah. Klik Simpan semua foto untuk menerapkan.');}catch(e){status('photoStatus',e.message,true);}});
    $('sectionBackgroundFields').querySelectorAll('[data-bg-opacity],[data-bg-zoom]').forEach(input=>input.oninput=()=>{const key=input.dataset.bgOpacity||input.dataset.bgZoom;const kind=input.dataset.bgOpacity?'opacity':'zoom';const label=$('sectionBackgroundFields').querySelector(`[data-bg-${kind}-label="${key}"]`);if(label)label.textContent=input.value+'%';});
    $('sectionBackgroundFields').querySelectorAll('[data-bg-clear]').forEach(button=>button.onclick=()=>{const card=button.closest('.section-bg-card');card.querySelector(`[data-bg-url="${button.dataset.bgClear}"]`).value='';card.querySelector('.section-bg-preview').innerHTML='<span>Background dihapus</span>';});
  }
  function renderPhotos(){ $('photoFields').innerHTML=photoDefs.map(([key,title,desc])=>`<article class="media-card"><div class="preview" id="preview-${key}">${current[key]?`<img src="${esc(current[key])}" alt="${esc(title)}">`:'<span>Belum ada foto</span>'}</div><div class="media-info"><strong>${title}</strong><small>${desc}</small><input type="file" accept="image/jpeg,image/png,image/webp" data-photo="${key}"><input class="url-field" id="url-${key}" value="${esc(current[key]||'')}" placeholder="URL foto (otomatis setelah upload)"></div></article>`).join('');
    $('photoFields').querySelectorAll('[data-photo]').forEach(input=>input.onchange=async()=>{try{const key=input.dataset.photo;const url=await upload(input.files[0],key);set('url-'+key,url);$('preview-'+key).innerHTML=`<img src="${esc(url)}" alt="Preview">`;status('photoStatus','Upload berhasil. Klik Simpan semua foto untuk menerapkan.');}catch(e){status('photoStatus',e.message,true);}});
    renderSectionBackgrounds();
  }
  $('savePhotos').onclick=()=>{const patch={};photoDefs.forEach(([k])=>patch[k]=val('url-'+k));const backgrounds={};sectionBackgroundDefs.forEach(([key])=>{const urlInput=document.querySelector(`[data-bg-url="${key}"]`);const card=urlInput?.closest('.section-bg-card');if(!card){throw new Error(`Kontrol background untuk bagian ${key} tidak ditemukan.`);}const url=card.querySelector(`[data-bg-url="${key}"]`).value.trim();backgrounds[key]={url,opacity:Number(card.querySelector(`[data-bg-opacity="${key}"]`).value),position:card.querySelector(`[data-bg-position="${key}"]`).value,zoom:Number(card.querySelector(`[data-bg-zoom="${key}"]`).value)};});patch.sectionBackgrounds=backgrounds;savePatch(patch,'photoStatus');};
  function renderGallery(){const arr=Array.isArray(current.galleryImages)?current.galleryImages:[];$('galleryEditor').innerHTML=arr.map((url,i)=>`<article class="gallery-item"><div class="preview">${url?`<img src="${esc(url)}" alt="Foto galeri ${i+1}">`:'<span>Belum ada foto</span>'}</div><div class="gallery-fields"><strong>Foto ${i+1}</strong><input type="file" accept="image/jpeg,image/png,image/webp" data-gallery-upload="${i}"><input class="url-field" data-gallery-url="${i}" value="${esc(url)}" placeholder="URL foto"><div class="inline-actions"><button class="btn btn-light" data-up="${i}" ${i===0?'disabled':''}>Naik</button><button class="btn btn-light" data-down="${i}" ${i===arr.length-1?'disabled':''}>Turun</button><button class="btn btn-danger" data-remove="${i}">Hapus</button></div></div></article>`).join('')||'<p class="muted">Belum ada foto galeri. Klik Tambah foto.</p>';
    $('galleryEditor').querySelectorAll('[data-gallery-upload]').forEach(input=>input.onchange=async()=>{try{const i=+input.dataset.galleryUpload;const url=await upload(input.files[0],'gallery');const urls=galleryValues();urls[i]=url;current.galleryImages=urls;renderGallery();status('galleryStatus','Foto terunggah. Klik Simpan galeri.');}catch(e){status('galleryStatus',e.message,true);}});
    $('galleryEditor').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const a=galleryValues();a.splice(+b.dataset.remove,1);current.galleryImages=a;renderGallery();});
    $('galleryEditor').querySelectorAll('[data-up],[data-down]').forEach(b=>b.onclick=()=>{const a=galleryValues(),i=+(b.dataset.up??b.dataset.down),j=b.dataset.up!==undefined?i-1:i+1;[a[i],a[j]]=[a[j],a[i]];current.galleryImages=a;renderGallery();});
  }
  function galleryValues(){return [...$('galleryEditor').querySelectorAll('[data-gallery-url]')].map(x=>x.value.trim());}
  $('addGallery').onclick=()=>{current.galleryImages=[...galleryValues(),''];renderGallery();};
  $('saveGallery').onclick=()=>savePatch({galleryImages:galleryValues().filter(Boolean)},'galleryStatus');
  $('uploadMusic').onclick=async()=>{try{const url=await upload($('musicFile').files[0],'music');set('musicUrl',url);status('musicStatus','Musik berhasil diunggah. Klik Simpan musik.');}catch(e){status('musicStatus',e.message,true);}};
  $('saveMusic').onclick=()=>savePatch({musicUrl:val('musicUrl')},'musicStatus');
  function renderBanks(){const arr=Array.isArray(current.bankAccounts)?current.bankAccounts:[];$('bankEditor').innerHTML=arr.map((a,i)=>`<div class="bank-row"><label>Nama bank<input data-bank="bank" data-i="${i}" value="${esc(a.bank)}"></label><label>Nomor rekening<input data-bank="number" data-i="${i}" value="${esc(a.number)}"></label><label>Nama pemilik<input data-bank="owner" data-i="${i}" value="${esc(a.owner)}"></label><button class="btn btn-danger" data-bank-remove="${i}">Hapus</button></div>`).join('')||'<p class="muted">Belum ada rekening.</p>'; $('bankEditor').querySelectorAll('[data-bank-remove]').forEach(b=>b.onclick=()=>{const a=bankValues();a.splice(+b.dataset.bankRemove,1);current.bankAccounts=a;renderBanks();});}
  function bankValues(){const a=(current.bankAccounts||[]).map(x=>({...x}));$('bankEditor').querySelectorAll('[data-bank]').forEach(x=>a[+x.dataset.i][x.dataset.bank]=x.value.trim());return a;}
  $('addBank').onclick=()=>{current.bankAccounts=[...bankValues(),{bank:'',number:'',owner:''}];renderBanks();};
  $('saveBanks').onclick=()=>savePatch({bankAccounts:bankValues().filter(x=>x.bank&&x.number&&x.owner)},'bankStatus');
  async function loadRsvp(){const {data,error}=await client.from('wedding_rsvps').select('*').eq('invitation_id',invitationId).order('created_at',{ascending:false});if(error){$('rsvpTable').textContent=error.message;return;}const hadir=data.filter(x=>x.attendance==='hadir').length,absen=data.filter(x=>x.attendance==='tidak_hadir').length;$('rsvpSummary').innerHTML=`<div><b>${data.length}</b><span>Total RSVP</span></div><div><b>${hadir}</b><span>Hadir</span></div><div><b>${absen}</b><span>Belum dapat hadir</span></div>`;$('rsvpTable').innerHTML='<table><thead><tr><th>Nama</th><th>Kehadiran</th><th>Jumlah</th><th>Waktu</th></tr></thead><tbody>'+data.map(r=>`<tr><td>${esc(r.guest_name)}</td><td>${esc(r.attendance)}</td><td>${esc(r.guest_count)}</td><td>${new Date(r.created_at).toLocaleString('id-ID')}</td></tr>`).join('')+'</tbody></table>'||'Belum ada RSVP.';}
  async function loadBook(){const {data,error}=await client.from('wedding_guestbook').select('*').eq('invitation_id',invitationId).order('created_at',{ascending:false});if(error){$('guestbookTable').textContent=error.message;return;}$('guestbookTable').innerHTML=data.map(r=>`<article class="entry"><strong>${esc(r.guest_name)}</strong><p>${esc(r.message)}</p><small>${r.is_approved?'Tampil publik':'Belum disetujui'}</small><div>${!r.is_approved?`<button class="btn btn-light" data-approve="${r.id}">Setujui</button>`:''}<button class="btn btn-danger" data-delete="${r.id}">Hapus</button></div></article>`).join('')||'Belum ada ucapan.';}
  $('refreshRsvp').onclick=loadRsvp;$('refreshGuestbook').onclick=loadBook;
  $('guestbookTable').onclick=async e=>{const a=e.target.dataset.approve,d=e.target.dataset.delete;if(a){const {error}=await client.from('wedding_guestbook').update({is_approved:true}).eq('id',a);if(error)alert(error.message);await loadBook();}if(d&&confirm('Hapus ucapan ini?')){const {error}=await client.from('wedding_guestbook').delete().eq('id',d);if(error)alert(error.message);await loadBook();}};
  $('makeLinks').onclick=()=>{const names=$('guestNames').value.split('\n').map(x=>x.trim()).filter(Boolean);$('guestLinks').replaceChildren();names.forEach(name=>{const url=new URL('../',location.href);url.searchParams.set('to',name);const a=document.createElement('a');a.className='link-item';a.href=url.href;a.target='_blank';a.rel='noopener';a.textContent=name+' — '+url.href;$('guestLinks').append(a);});};

  const sectionColorDefaults={
    opening:{background:'#26332b',heading:'#fffdf7',text:'#f0e8d9',accent:'#e1c58f',card:'#26332b',button:'#b08a4e',border:'#e8d3ae'},
    header:{background:'#faf8f3',heading:'#29332c',text:'#55584b',accent:'#b69a69',card:'#faf8f3',button:'#faf8f3',border:'#bfae8f'},
    hero:{background:'#f8f6f1',heading:'#29352d',text:'#514e45',accent:'#78633f',card:'#fffefa',button:'#b08a4e',border:'#d9c9a8'},
    couple:{background:'#29372f',heading:'#fffdf8',text:'#f0eadf',accent:'#e4c995',card:'#414b40',button:'#b08a4e',border:'#d3be95'},
    announcement:{background:'#f8f6f1',heading:'#302e27',text:'#514e45',accent:'#765c32',card:'#fffefa',button:'#29372f',border:'#d8c7aa'},
    gallery:{background:'#303b32',heading:'#fffdf8',text:'#f0eadf',accent:'#e4c995',card:'#34443a',button:'#b08a4e',border:'#e8d5b2'},
    gift:{background:'#f8f6f1',heading:'#343229',text:'#514e45',accent:'#745b35',card:'#fffefa',button:'#29372f',border:'#d8c9b2'},
    rsvp:{background:'#f0ece3',heading:'#302e27',text:'#514e45',accent:'#ad9365',card:'#fffefa',button:'#29372f',border:'#d8cbb7'},
    closing:{background:'#29372f',heading:'#fffdf8',text:'#f1ede4',accent:'#e8d8b9',card:'#34443a',button:'#b08a4e',border:'#d8c39b'},
    footer:{background:'#222c25',heading:'#cdbb96',text:'#cdbb96',accent:'#b69a69',card:'#29332c',button:'#b08a4e',border:'#e5ddcf'}
  };
  const DESIGN_PALETTE_VERSION='2026-12-original-forest-ivory';
  const designDefaults={headingFont:'Cormorant Garamond',bodyFont:'DM Sans',align:'center',radius:'soft',paletteVersion:DESIGN_PALETTE_VERSION,sectionColors:{}};
  const designFields={headingFont:'designHeading',bodyFont:'designBody',align:'designAlign',radius:'designRadius'};
  function readDesign(){const saved=current.design||{};const useSavedPalette=saved.paletteVersion===DESIGN_PALETTE_VERSION;const sectionColors={};Object.entries(sectionColorDefaults).forEach(([section,values])=>{sectionColors[section]={...values,...(useSavedPalette?(saved.sectionColors?.[section]||{}):{})};});return {...designDefaults,...saved,paletteVersion:DESIGN_PALETTE_VERSION,sectionColors};}
  function getDesignFromForm(){const d={...designDefaults,paletteVersion:DESIGN_PALETTE_VERSION,sectionColors:{}};Object.entries(designFields).forEach(([key,id])=>d[key]=$(id)?.value||designDefaults[key]);Object.entries(sectionColorDefaults).forEach(([section,values])=>{d.sectionColors[section]={};Object.keys(values).forEach(field=>{const input=document.querySelector(`[data-section-color="${section}.${field}"]`);d.sectionColors[section][field]=input?.value||values[field];});});return d;}
  function applyDesignPreview(){const d=getDesignFromForm();const frame=$('designPreview');if(frame?.contentWindow){frame.contentWindow.postMessage({type:'invitation-design-preview',design:d},location.origin);}}
  function renderDesign(){const d=readDesign();Object.entries(designFields).forEach(([key,id])=>set(id,d[key]));document.querySelectorAll('[data-section-color]').forEach(input=>{const [section,field]=input.dataset.sectionColor.split('.');input.value=d.sectionColors[section][field];input.oninput=applyDesignPreview;});Object.values(designFields).forEach(id=>$(id).onchange=applyDesignPreview);applyDesignPreview();}
  $('designPreview').addEventListener('load',applyDesignPreview);
  $('reloadPreview').onclick=()=>{$('designPreview').contentWindow.location.reload();};
  $('saveDesign').onclick=()=>savePatch({design:getDesignFromForm()},'designStatus');
  $('resetDesign').onclick=()=>{Object.entries(designFields).forEach(([key,id])=>set(id,designDefaults[key]));document.querySelectorAll('[data-section-color]').forEach(input=>{const [section,field]=input.dataset.sectionColor.split('.');input.value=sectionColorDefaults[section][field];});applyDesignPreview();status('designStatus','Palet asli hijau forest, ivory, dan emas diterapkan. Klik Simpan desain untuk menyimpan.');};

  const originalLoad=load;
  session();
})();
