(() => {
  const cfg = window.INVITATION || {};
  const $ = id => document.getElementById(id);
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const id = cfg.invitationId;
  let current = {};
  const status = (id, msg, bad=false) => { const e=$(id); if(e){e.textContent=msg;e.style.color=bad?'#a33d32':'#59634c';} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function session(){ const {data:{session}}=await client.auth.getSession(); $('loginPanel').hidden=!!session; $('appPanel').hidden=!session; $('logout').hidden=!session; if(session) await load(); }
  async function load(){
    let {data,error}=await client.from('invitation_settings').select('data').eq('invitation_id',id).maybeSingle();
    if(error){status('saveStatus',error.message,true);return;}
    current=data?.data || {...cfg}; $('dataEditor').value=JSON.stringify(current,null,2);
    await Promise.all([loadRsvp(),loadBook()]);
  }
  $('login').onclick=async()=>{const {error}=await client.auth.signInWithPassword({email:$('email').value,password:$('password').value});status('loginStatus',error?error.message:'Berhasil masuk',!!error);if(!error)await session();};
  $('logout').onclick=async()=>{await client.auth.signOut();await session();};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));['content','rsvp','guestbook','guests'].forEach(t=>$('tab-'+t).hidden=t!==b.dataset.tab);});
  $('saveData').onclick=async()=>{let obj;try{obj=JSON.parse($('dataEditor').value);}catch(e){status('saveStatus','JSON tidak valid: '+e.message,true);return;}const {error}=await client.from('invitation_settings').upsert({invitation_id:id,data:obj,updated_at:new Date().toISOString()});if(error){status('saveStatus',error.message,true);return;}current=obj;status('saveStatus','Perubahan tersimpan. Muat ulang website untuk melihat hasilnya.');};
  $('uploadMedia').onclick=async()=>{const f=$('mediaFile').files[0];if(!f)return status('mediaStatus','Pilih file terlebih dahulu.',true);if(f.size>10*1024*1024)return status('mediaStatus','Ukuran maksimal 10 MB.',true);const safe=f.name.replace(/[^a-zA-Z0-9._-]/g,'-');const path=`${id}/${Date.now()}-${safe}`;const {error}=await client.storage.from('invitation-media').upload(path,f,{upsert:false,contentType:f.type});if(error)return status('mediaStatus',error.message,true);const {data}=client.storage.from('invitation-media').getPublicUrl(path);status('mediaStatus','URL media: '+data.publicUrl);};
  async function loadRsvp(){const {data,error}=await client.from('wedding_rsvps').select('*').eq('invitation_id',id).order('created_at',{ascending:false});if(error){$('rsvpTable').textContent=error.message;return;}$('rsvpTable').innerHTML='<table><thead><tr><th>Nama</th><th>Kehadiran</th><th>Jumlah</th><th>Waktu</th></tr></thead><tbody>'+data.map(r=>`<tr><td>${esc(r.guest_name)}</td><td>${esc(r.attendance)}</td><td>${esc(r.guest_count)}</td><td>${new Date(r.created_at).toLocaleString('id-ID')}</td></tr>`).join('')+'</tbody></table>';}
  async function loadBook(){const {data,error}=await client.from('wedding_guestbook').select('*').eq('invitation_id',id).order('created_at',{ascending:false});if(error){$('guestbookTable').textContent=error.message;return;} $('guestbookTable').innerHTML=data.map(r=>`<article><strong>${esc(r.guest_name)}</strong><p>${esc(r.message)}</p><small>${r.is_approved?'Tampil publik':'Belum disetujui'}</small><div>${!r.is_approved?`<button data-approve="${r.id}">Setujui</button>`:''}<button class="secondary" data-delete="${r.id}">Hapus</button></div></article>`).join('')||'Belum ada ucapan.';}
  $('refreshRsvp').onclick=loadRsvp;$('refreshGuestbook').onclick=loadBook;
  $('guestbookTable').onclick=async e=>{const a=e.target.dataset.approve,d=e.target.dataset.delete;if(a){await client.from('wedding_guestbook').update({is_approved:true}).eq('id',a);await loadBook();}if(d){if(confirm('Hapus ucapan ini?')){await client.from('wedding_guestbook').delete().eq('id',d);await loadBook();}}};
  $('makeLinks').onclick=()=>{const names=$('guestNames').value.split('\n').map(x=>x.trim()).filter(Boolean);$('guestLinks').replaceChildren();names.forEach(name=>{const url=new URL('../',location.href);url.searchParams.set('to',name);const a=document.createElement('a');a.className='link-item';a.href=url.href;a.target='_blank';a.rel='noopener';a.textContent=name+' — '+url.href;$('guestLinks').append(a);});};
  session();
})();
