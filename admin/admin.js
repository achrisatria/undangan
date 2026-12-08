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
    fillForms(); renderPhotos(); renderGallery(); renderBanks();
    await Promise.all([loadRsvp(),loadBook()]);
  }
  function fillForms(){
    ['groomName','brideName','groomFullName','brideFullName','openingTitle','openingButton','quote','quoteReference','announcementText','pageDescription','eventDate','eventDateShort','eventDateISO','eventDay','eventTime','eventType','mapsUrl','groomParents','brideParents','musicUrl'].forEach(k=>set(k,current[k]));
    set('addressLines',Array.isArray(current.addressLines)?current.addressLines.join('\n'):'');
  }
  const mediaKeys=['coverPhoto','couplePhoto','bridePhoto','groomPhoto','ogImage','musicUrl','galleryImages'];
  const collectMedia=(obj)=>mediaKeys.flatMap(k=>Array.isArray(obj?.[k])?obj[k]:[obj?.[k]]).filter(v=>typeof v==='string'&&v.startsWith('http'));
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
  async function upload(file,kind){
    if(!authorized)throw new Error('Akses admin tidak aktif. Masuk kembali.');
    if(!file)throw new Error('Pilih file terlebih dahulu.');
    if(file.size<=0||file.size>10*1024*1024)throw new Error('Ukuran file harus lebih dari 0 dan maksimal 10 MB.');
    const allowed=kind==='music'?['audio/mpeg','audio/ogg']:['image/jpeg','image/png','image/webp'];
    if(!allowed.includes(file.type))throw new Error(kind==='music'?'Format musik harus MP3 atau OGG.':'Format foto harus JPG, PNG, atau WebP.');
    const extension=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/mpeg':'mp3','audio/ogg':'ogg'})[file.type];
    const path=`${invitationId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${extension}`;
    const {error}=await client.storage.from('invitation-media').upload(path,file,{upsert:false,contentType:file.type});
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
    savePatch(patch,'photoStatus');
  };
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
    const {data,error}=await client.from('wedding_rsvps').select('*').eq('invitation_id',invitationId).order('created_at',{ascending:false});
    if(error){$('rsvpTable').textContent='Gagal memuat RSVP: '+error.message;return;}
    rsvpRows=Array.isArray(data)?data:[];
    renderRsvp();
  }
  function exportRsvp(){
    const rows=[['Nama','Kehadiran','Jumlah orang','Pesan','Waktu']];
    rsvpRows.forEach(r=>rows.push([r.guest_name,r.attendance,r.guest_count,r.message,r.created_at]));
    const csv='\ufeff'+rows.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download=`rsvp-${invitationId}.csv`;
    document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  }
  async function loadBook(){const {data,error}=await client.from('wedding_guestbook').select('*').eq('invitation_id',invitationId).order('created_at',{ascending:false});if(error){$('guestbookTable').textContent=error.message;return;}$('guestbookTable').innerHTML=data.map(r=>`<article class="entry"><strong>${esc(r.guest_name)}</strong><p>${esc(r.message)}</p><small>${r.is_approved?'Tampil publik':'Belum disetujui'}</small><div>${!r.is_approved?`<button class="btn btn-light" data-approve="${r.id}">Setujui</button>`:''}<button class="btn btn-danger" data-delete="${r.id}">Hapus</button></div></article>`).join('')||'Belum ada ucapan.';}
  $('refreshRsvp').onclick=loadRsvp;$('refreshGuestbook').onclick=loadBook;
  $('rsvpSearch')?.addEventListener('input',renderRsvp);
  $('rsvpFilter')?.addEventListener('change',renderRsvp);
  $('exportRsvp')?.addEventListener('click',exportRsvp);
  $('guestbookTable').onclick=async e=>{const a=e.target.dataset.approve,d=e.target.dataset.delete;if(a){const {error}=await client.from('wedding_guestbook').update({is_approved:true}).eq('id',a);if(error)alert(error.message);await loadBook();}if(d&&confirm('Hapus ucapan ini?')){const {error}=await client.from('wedding_guestbook').delete().eq('id',d);if(error)alert(error.message);await loadBook();}};
  $('makeLinks').onclick=()=>{const names=$('guestNames').value.split('\n').map(x=>x.trim()).filter(Boolean);$('guestLinks').replaceChildren();names.forEach(name=>{const url=new URL('../',location.href);url.searchParams.set('to',name);const a=document.createElement('a');a.className='link-item';a.href=url.href;a.target='_blank';a.rel='noopener';a.textContent=name+' — '+url.href;$('guestLinks').append(a);});};
  client.auth.onAuthStateChange((_event)=>{window.setTimeout(()=>session(),0);});
  session();
})();
