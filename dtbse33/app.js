// Halaman ini TIDAK memuat data customer. Data diambil dari Supabase setelah login dan dibatasi RLS.
'use strict';
const URL_='https://wxettidiaevslxpbwekp.supabase.co',KEY='sb_publishable_tHCHb-TCFOgIRsn4-W32IQ_705ww-No';
const $=i=>document.getElementById(i),CABANG=['Surabaya','Malang','Denpasar','Makassar','Balikpapan','Kediri','Gresik','Bojonegoro','Tabanan','Samarinda','Gianyar'];
let tok=null,timer;
const ikon=h=>{const s=document.querySelector(`nav a[data-p="${h}"] svg`);$('tic').innerHTML=s?s.outerHTML:'';if(s&&innerWidth<861){const l=s.closest('a'),n=l.parentNode;n.scrollLeft=l.offsetLeft-n.clientWidth/2+l.offsetWidth/2}};
const save=s=>{tok=s;try{s?sessionStorage.setItem('dt33',JSON.stringify(s)):sessionStorage.removeItem('dt33')}catch(e){}};
async function api(path,opt={}){
  const r=await fetch(URL_+path,{...opt,cache:'no-store',headers:{apikey:KEY,'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok.t}:{}),...opt.headers}});
  if(r.status===401&&tok){keluar('Sesi habis, silakan masuk lagi.');throw Error('Sesi habis')}
  return r}
function keluar(msg){if(tok)fetch(URL_+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+tok.t}}).catch(()=>{});save(null);try{if(msg)sessionStorage.setItem('dt33m',msg)}catch(e){}location.reload()}
// keluar otomatis setelah 30 menit tidak dipakai
const idle=()=>{clearTimeout(timer);if(tok)timer=setTimeout(()=>keluar('Keluar otomatis karena lama tidak dipakai.'),18e5)};
['click','keydown','scroll','touchstart'].forEach(e=>addEventListener(e,idle,{passive:true}));
$('lf').onsubmit=async e=>{e.preventDefault();$('go').disabled=true;$('er').textContent='';
  try{const r=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('em').value.trim(),password:$('pw').value})}),j=await r.json();
    if(!r.ok)throw Error(r.status===429?'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.':j.error_code==='user_banned'?'Akun ini dinonaktifkan. Hubungi admin.':j.error_code==='email_not_confirmed'?'Email akun ini belum dikonfirmasi.':r.status<500?'Email atau password salah.':'Server sedang bermasalah. Coba lagi.');
    $('pw').value='';save({t:j.access_token,x:Date.now()+j.expires_in*1e3});await buka()}
  catch(x){$('er').textContent=x instanceof TypeError?'Tidak bisa terhubung. Periksa internet.':x.message}
  $('go').disabled=false};
$('out').onclick=()=>keluar();
// menu kiri bisa diciutkan jadi ikon saja; nama menu muncul saat kursor di atasnya
{const A=$('app'),T=$('tip0');let p=null;try{p=localStorage.getItem('dt33_ciut')}catch(e){}
const pas=v=>{A.classList.toggle('kecil',v);$('ciut').setAttribute('aria-expanded',!v);T.hidden=true};pas(p?p==='1':innerWidth<1180);
$('ciut').onclick=()=>{const v=!A.classList.contains('kecil');pas(v);try{localStorage.setItem('dt33_ciut',v?'1':'0')}catch(e){}};
const tip=e=>{const a=e.target.closest('nav a,#out,#cb0,#us0');if(!a||!A.classList.contains('kecil')||innerWidth<861)return T.hidden=true;const r=a.getBoundingClientRect();T.textContent=a.id==='cb0'?'Cabang: '+$('cbn').textContent:a.id==='us0'?$('un').textContent:a.querySelector('span').textContent;T.style.left=r.right+12+'px';T.style.top=r.top+r.height/2+'px';T.hidden=false};
const s=document.querySelector('aside');s.addEventListener('mouseover',tip);s.addEventListener('focusin',tip);s.addEventListener('mouseleave',()=>T.hidden=true);s.addEventListener('focusout',()=>T.hidden=true)}
async function buka(){
  const a=await api('/rest/v1/laporan_akses?select=peran,cabang'),ak=a.ok?(await a.json())[0]:null;
  if(!a.ok)throw Error('Gagal membaca hak akses. Coba lagi.');
  if(!ak){save(null);throw Error('Akun ini tidak aktif atau belum diberi akses. Hubungi admin.')}
  $('ti').textContent='';
  if(ak.peran==='cs1'||ak.peran==='cs2'){await CRM.mulai(ak);$('lg').hidden=true;$('app').hidden=false;document.title='KlinKlin CS';idle();return}
  const r=await api('/rest/v1/laporan_data?select=cabang,isi,diperbarui');if(!r.ok)throw Error('Gagal mengambil data. Coba lagi.');
  const rows=await r.json();$('lg').hidden=true;$('app').hidden=false;document.title='Laporan Customer';idle();
  $('nu').hidden=ak.peran!=='pemilik';if(ak.peran==='pemilik')try{await CRM.mulai(ak)}catch(e){$('ban').hidden=false;$('ban').textContent='Menu CS 2 gagal dimuat. Muat ulang halaman.'}$('ti').textContent='Data Customer';
  if(rows.length&&rows.every(x=>x.isi.v>=2)){if(rows[0].isi.v<3){$('ban').hidden=false;$('ban').innerHTML='Email, asal order, dan catatan aktif setelah file data terbaru diunggah.'+(ak.peran==='pemilik'?' <a href="#unggah">Unggah sekarang</a>':'')}tampil(gabung(rows))}
  else{$('sub').textContent='Belum ada data.';if(ak.peran==='pemilik'){$('ti').textContent='Unggah Data';$('p-unggah').hidden=false}}}
function gabung(rows){rows.sort((a,b)=>CABANG.indexOf(a.cabang)-CABANG.indexOf(b.cabang));
  const D={cab:[],sv:rows[0].isi.sv,versi:rows[0].isi.versi,v:rows[0].isi.v,C:new Map(),R:[],W:[],S:[],B:[],since:[]};
  rows.forEach(({cabang,isi},b)=>{D.cab.push(cabang);D.since.push(isi.sejak);
    for(const c of isi.c)D.C.set(c[0],{a:c[0],n:c[1],nm:c[2],wa:c[3],al:c[4],ty:c[5],fv:c[6],tg:c[7],b});
    for(const x of isi.r)D.R.push(x);for(const x of isi.w)D.W.push([b,...x]);for(const x of isi.s)D.S.push([b,...x]);for(const x of isi.b)D.B.push([b,...x])});return D}
$('ub').onclick=async()=>{const f=$('uf').files[0],m=$('ue');if(!f){m.textContent='Pilih filenya dulu.';return}
  $('ub').disabled=true;m.textContent='Membaca file...';
  try{let j;try{j=JSON.parse(await f.text())}catch(e){throw Error('File tidak bisa dibaca.')}
    if(j.jenis==='laporan-klinklin'||j.jenis==='laporan-klinklin-2')throw Error('Ini file versi lama. Pakai file Data-Laporan-KlinKlin.json yang terbaru.');
    if(j.jenis!=='laporan-klinklin-3'||!Array.isArray(j.data)||!j.data.length||!Array.isArray(j.order)||!j.order.length||!j.data.every(x=>CABANG.includes(x.cabang)&&x.isi&&x.isi.v===3))throw Error('Isi file tidak sesuai.');
    const versi='v'+Date.now(),kirim=async(p,o)=>{for(let k=0;;k++){let r;try{r=await api(p,o)}catch(e){if(!(e instanceof TypeError)||k>2)throw e;await new Promise(z=>setTimeout(z,1500));continue}
      if(r.ok)return;if(r.status<500||k>2)throw Error('Gagal mengunggah (kode '+r.status+'). Data lama tidak berubah, silakan coba lagi.');await new Promise(z=>setTimeout(z,1500))}};
    // detail order dulu (versi baru), ringkasan terakhir, baru hapus versi lama
    for(let i=0;i<j.order.length;i+=1500){m.textContent='Mengunggah '+Math.round(i/j.order.length*100)+'%';idle();
      await kirim('/rest/v1/laporan_order',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(j.order.slice(i,i+1500).map(([cabang,nid,aid,tanggal,nama,wa,alamat,pesanan,nominal,email,sumber,kunci])=>({versi,cabang,nid,aid,tanggal,nama,wa,alamat,pesanan,nominal,email,sumber,kunci})))})}
    m.textContent='Menyelesaikan...';const now=new Date().toISOString();
    await kirim('/rest/v1/laporan_data?on_conflict=cabang',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(j.data.map(x=>({cabang:x.cabang,isi:{...x.isi,versi},diperbarui:now})))});
    m.textContent='Memperbarui daftar CS 2...';{const r=await api('/rest/v1/rpc/crm_segarkan',{method:'POST',body:'{}'});if(!r.ok)throw Error('Data order sudah masuk, tetapi daftar CS 2 gagal diperbarui. Unggah sekali lagi.')}
    await api('/rest/v1/laporan_order?versi=neq.'+versi,{method:'DELETE',headers:{Prefer:'return=minimal'}}).catch(()=>{});location.hash='data';location.reload()}
  catch(e){m.textContent=e instanceof TypeError?'Koneksi terputus. Data lama tidak berubah, silakan coba lagi.':e.message;$('ub').disabled=false}};
function tampil(D){
const E=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),N=n=>n.toLocaleString('id-ID'),
J=n=>n>=1e9?'Rp'+(n/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M':n>=1e6?'Rp'+(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' jt':'Rp'+N(n),
BL='Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' '),T=D.sv.indexOf('Tidak tercatat'),TG=s=>{s=s.replace(/-/g,'');return +s.slice(6)+' '+BL[s.slice(4,6)-1]+' '+s.slice(0,4)};
$('cab').innerHTML='<option value="">Semua cabang</option>'+D.cab.map((c,i)=>`<option value="${i}">${c}</option>`).join('');
$('yr').innerHTML='<option value="">Semua tahun</option>'+[6,5,4,3,2,1,0].map(y=>`<option value="${y}">${2020+y}</option>`).join('');
const lim=[30,30],L={a:[],n:[]};
// kelompok: {k:kunci, m:mode, c:data customer, o:order, t:nominal, al:jumlah alamat}
let mode='a';
function agg(cb,yr,ty){const a=new Map(),n=new Map();
  for(const[id,y,o,t]of D.R){const c=D.C.get(id);if(cb!==''&&c.b!=cb||yr!==''&&y!=yr||ty!==''&&c.ty!=ty)continue;
    let v=a.get(id);if(!v)a.set(id,v={k:id,m:'a',c,o:0,t:0,al:1});v.o+=o;v.t+=t}
  for(const v of a.values()){let g=n.get(v.c.n);if(!g)n.set(v.c.n,g={k:v.c.n,m:'n',c:v.c,o:0,t:0,al:0,mx:0,tg:''});g.o+=v.o;g.t+=v.t;g.al++;if(v.o>g.mx){g.mx=v.o;g.c=v.c}if(v.c.tg>g.tg)g.tg=v.c.tg}
  return{a:[...a.values()],n:[...n.values()]}}
function wa(cb,yr,ty){const s=new Set();for(const[b,w,y,t]of D.W)if(!(cb!==''&&b!=cb||yr!==''&&y!=yr||ty!==''&&t!=ty))s.add(w);return s.size}
function svc(cb,yr,ty){const c=D.sv.map(()=>0);let b=0;const ok=r=>!(cb!==''&&r[0]!=cb||yr!==''&&r[1]!=yr||ty!==''&&r[2]!=ty);for(const r of D.S)if(ok(r))c[r[3]]+=r[4];for(const r of D.B)if(ok(r))b+=r[3];return[c.map((v,i)=>[i,v]).filter(x=>x[1]&&x[0]!=T).sort((a,b)=>b[1]-a[1]),b,c[T]]}
const lk=v=>`<button class="lk" data-k="${v.m}${v.k}">${E(v.c.nm)}</button>`,byO=(a,b)=>b.o-a.o||b.t-a.t,byT=(a,b)=>b.t-a.t||b.o-a.o;
function tbl(id,a,k){$(id).innerHTML='<thead><tr><th>#</th><th>Customer</th><th class="n">'+(k?'Total nominal':'Order')+'</th><th class="n">'+(k?'Order':'Total nominal')+'</th></tr></thead><tbody>'+(a.map((v,i)=>{const x=v.c;return`<tr class="d" data-k="${v.m}${v.k}"><td>${i+1}</td><td>${lk(v)}${x.ty?'<span class="tag">Perusahaan / kontrak</span>':''}<small>${v.m=='a'?E(x.al||'Alamat tidak tercatat'):v.al>1?`<b>${N(v.al)} alamat berbeda</b>, bisa jadi bukan orang yang sama`:E(x.al||'Alamat tidak tercatat')}</small><small>${v.m=='a'?(x.wa||'Tanpa nomor WA')+' · ':''}${D.cab[x.b]} · Terakhir ${TG(v.tg||x.tg)}</small></td><td class="n"><b>${k?'Rp'+N(v.t):N(v.o)}</b></td><td class="n">${k?N(v.o):'Rp'+N(v.t)}</td></tr>`}).join('')||'<tr><td colspan="4">Tidak ada data</td></tr>')+'</tbody>'}
function tops(){const q=$('q').value.trim().toLowerCase(),d=q.replace(/\D/g,'').replace(/^(62|0)/,'');let a=L[mode];
  if(q){const ok=v=>v.c.nm.toLowerCase().includes(q)||d.length>3&&v.c.wa.includes(d);if(mode=='a')a=a.filter(ok);else{const s=new Set(L.a.filter(ok).map(v=>v.c.n));a=a.filter(v=>s.has(v.k))}}
  tbl('t0',[...a].sort(byO).slice(0,lim[0]),0);tbl('t1',[...a].sort(byT).slice(0,lim[1]),1);document.querySelectorAll('[data-m]').forEach(b=>b.hidden=lim[b.dataset.m]>=a.length)}
function bars(id,r,mx,cl){$(id).innerHTML=r.map(([i,l,v,t])=>`<div class="b ${cl?'c':''} ${cl&&$('cab').value===String(i)?'on':''}" ${cl?`data-c="${i}" tabindex="0" role="button"`:''} title="${l}: ${t}"><span>${l}</span><i style="width:${v/mx*100}%"></i><span>${t}</span></div>`).join('')||'Tidak ada data'}
const lagi=a=>{const p=a.filter(v=>v.o>1).length;return[N(p),a.length?Math.round(p/a.length*100):0]};
function draw(){const c=$('cab').value,y=$('yr').value,t=$('ty').value;Object.assign(L,agg(c,y,t));lim[0]=lim[1]=30;
  const o=L.a.reduce((s,v)=>s+v.o,0),r=L.a.reduce((s,v)=>s+v.t,0),pa=lagi(L.a),pn=lagi(L.n);
  $('k').innerHTML=[[N(wa(c,y,t)),'customer berbeda (nomor WA)'],[N(o),'order selesai'],[J(r),'total nominal'],[pa[0],`pesan lagi, nama + alamat sama (${pa[1]}%)`],[pn[0],`pesan lagi, nama sama (${pn[1]}%)`]].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
  const per=D.cab.map((n,i)=>({i,n,a:agg(String(i),y,t).a,w:wa(String(i),y,t),s:svc(String(i),y,t)})).sort((a,b)=>b.w-a.w);
  $('sum').innerHTML='<thead><tr><th>Cabang</th><th class="n">Customer</th><th class="n">Order</th><th class="n">Nominal</th><th>3 layanan teratas</th><th>Paling sering pesan</th><th>Nominal terbesar</th></tr></thead><tbody>'+per.map(x=>{const z=x.a;if(!z.length)return`<tr><td>${x.n}</td><td colspan="6"><small>Tidak ada data di filter ini</small></td></tr>`;
    const f=z.reduce((a,b)=>byO(a,b)>0?b:a),g=z.reduce((a,b)=>byT(a,b)>0?b:a);return`<tr class="c ${c===String(x.i)?'on':''}" data-c="${x.i}" tabindex="0"><td><b>${x.n}</b><small>Sejak ${TG(D.since[x.i]+'01').slice(2)}</small></td><td class="n">${N(x.w)}</td><td class="n">${N(z.reduce((s,v)=>s+v.o,0))}</td><td class="n">${J(z.reduce((s,v)=>s+v.t,0))}</td><td><span class="cl">${x.s[0].slice(0,3).map(q=>D.sv[q[0]]).join(', ')||'-'}</span></td><td>${lk(f)}<small>${N(f.o)} order</small></td><td>${lk(g)}<small>${J(g.t)}</small></td></tr>`}).join('')+'</tbody>';
  const[s,b,u]=svc(c,y,t);$('ss').textContent='Jumlah order yang memuat layanan itu. Satu order bisa berisi beberapa layanan.'+(u?` ${N(u)} order tidak mencatat layanan.`:'');
  bars('bs',s.map(([i,v])=>[i,D.sv[i],v,N(v)+' ('+Math.round(v/b*100)+'%)']),s.length?s[0][1]:1,0);tops()}
// ---- salin & pemberitahuan ----
let tt;const kabar=s=>{$('to').textContent=s;$('to').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('to').classList.remove('on'),1800)};
async function salin(s){try{await navigator.clipboard.writeText(s)}catch(e){const t=document.createElement('textarea');t.value=s;($('dg').open?$('dg'):document.body).append(t);t.select();const ok=document.execCommand('copy');t.remove();if(!ok)return kabar('Gagal menyalin')}kabar('Disalin: '+s)}
const SV='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/></svg>',cp=(s,c='')=>`<button type="button" class="cp ${c}" data-s="${E(s)}" title="Klik untuk menyalin">${E(s)}${SV}</button>`,
SB={Ads:'Ads',Organik:'Organik',Lama:'Lama',Baru:'Baru'},sb=s=>SB[s]?`<span class="sb ${s}">${SB[s]}</span>`:'-';
// ---- semua data, 20 per halaman ----
const pager=(h,maks)=>{const p=[...new Set([1,h-1,h,h+1,maks])].filter(x=>x>0&&x<=maks);let o=`<button data-h="${h-1}" ${h<2?'disabled':''}>Sebelumnya</button>`,z=0;for(const x of p){if(x-z>1)o+='<span class="j">...</span>';o+=`<button class="${x===h?'':'j'}" data-h="${x}" ${x===h?'aria-current="page"':''}>${N(x)}</button>`;z=x}return o+`<button data-h="${h+1}" ${h>=maks?'disabled':''}>Berikutnya</button>`};
let hal=1,maks=1,rq=0,DR=[];
async function muat(h=1){const me=++rq;hal=h;$('dw').classList.add('ld');
  try{const c=$('cab').value,y=$('yr').value,s=$('ds').value,r=await api('/rest/v1/rpc/laporan_cari',{method:'POST',body:JSON.stringify({p_versi:D.versi,p_cabang:c===''?null:D.cab[c],p_tahun:y===''?null:2020+ +y,p_sumber:s==='*'?null:s,p_cari:$('dq').value.trim()||null,p_catatan:$('dn2').value==='1',p_urut:$('du').value,p_hal:h})});
    if(!r.ok)throw Error('Gagal mengambil data. Coba lagi.');const j=await r.json();if(me!==rq)return;
    maks=Math.max(1,Math.ceil(j.total/20));if(h>maks)return muat(maks);DR=j.baris;const a=(h-1)*20;
    $('db').innerHTML=DR.map((x,i)=>`<tr><td>${N(a+i+1)}</td><td data-l="Tanggal">${TG(x.tanggal)}</td><td data-l="Customer"><div><button class="lk" data-k="a${x.aid}">${E(x.nama)}</button><small>${E(x.cabang)}</small></div></td><td data-l="Layanan"><span class="cl" title="${E(x.pesanan)}">${E(x.pesanan||'Tidak tercatat')}</span></td><td class="n" data-l="Nominal">${x.nominal?'Rp'+N(x.nominal):'-'}</td><td data-l="Nomor WA">${x.wa?cp(x.wa):'-'}</td><td data-l="Alamat"${x.alamat?'':' class="x"'}><span class="cl" title="${E(x.alamat)}">${E(x.alamat||'-')}</span></td><td data-l="Email"${x.email?'':' class="x"'}>${x.email?cp(x.email,'em'):'-'}</td><td data-l="Asal">${sb(x.sumber)}</td><td data-l="Catatan">${x.kunci?`<button class="nt ${x.catatan?'':'e'}" data-n="a${x.aid}"><span class="cl">${x.catatan?E(x.catatan):'+ Tambah'}</span></button>`:'-'}</td></tr>`).join('')||'<tr><td></td><td colspan="9">Tidak ada data yang cocok.</td></tr>';
    $('dc').textContent=j.total?`${N(a+1)}-${N(a+DR.length)} dari ${N(j.total)} order, total ${J(+j.nominal)}`:'0 order';
    $('dp').innerHTML=pager(h,maks);$('dh').max=maks;$('dh').placeholder='1-'+maks}
  catch(e){if(me===rq){$('db').innerHTML=`<tr><td></td><td colspan="9">${E(e instanceof TypeError?'Koneksi terputus. Coba lagi.':e.message)}</td></tr>`;$('dc').textContent='';$('dp').innerHTML=`<button data-h="${h}">Coba lagi</button>`}}
  if(me===rq)$('dw').classList.remove('ld')}
const buka1=h=>{$('dw').scrollTop=0;if(innerWidth<861)$('p-data').scrollIntoView();muat(h)};
$('dp').onclick=e=>{const b=e.target.closest('[data-h]');if(b)buka1(+b.dataset.h)};
$('dg2').onsubmit=e=>{e.preventDefault();const h=Math.min(maks,Math.max(1,Math.round(+$('dh').value)||1));$('dh').value='';buka1(h)};
let dt;$('dq').oninput=()=>{clearTimeout(dt);dt=setTimeout(()=>buka1(1),450)};['ds','dn2','du'].forEach(i=>$(i).onchange=()=>buka1(1));
// ---- customer aktif / pasif ----
// satu orang = satu nomor WA (tanpa WA: nama + alamat). tg = order terakhir
const OT=new Map();for(const[id,,o,t]of D.R){const v=OT.get(id)||[0,0];v[0]+=o;v[1]+=t;OT.set(id,v)}
const AKHIR=[...D.C.values()].reduce((m,x)=>x.tg>m?x.tg:m,''),TW=new Map();for(const x of D.C.values())if(!x.wa&&x.tg>(TW.get(x.n)||''))TW.set(x.n,x.tg);
const PO=new Map();let PL=[],ph=1,pmx=1,pq=0;
function orang(cb,ty){const m=new Map();for(const x of D.C.values()){if(cb!==''&&x.b!=cb||ty!==''&&x.ty!=ty)continue;const k=x.wa||'a'+x.a;let v=m.get(k);if(!v)m.set(k,v={c:x,ids:[],o:0,t:0,tg:'',nid:new Set,cb:new Set});const[o,t]=OT.get(x.a)||[0,0];v.ids.push(x.a);v.o+=o;v.t+=t;v.nid.add(x.n);v.cb.add(x.b);if(x.tg>v.tg){v.tg=x.tg;v.c=x}}return[...m.values()]}
function batas(){if($('pm').value==='s')return $('py').value+$('pb').value+'01';const n=+$('pn').value,y=+AKHIR.slice(0,4),m=+AKHIR.slice(4,6)-1-n,t=new Date(Date.UTC(y,m,1)),mx=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(mx,+AKHIR.slice(6)));return t.toISOString().slice(0,10).replace(/-/g,'')}
const lama=s=>{const a=Date.UTC(+s.slice(0,4),s.slice(4,6)-1,+s.slice(6)),b=Date.UTC(+AKHIR.slice(0,4),AKHIR.slice(4,6)-1,+AKHIR.slice(6)),d=Math.round((b-a)/864e5),n=Math.floor(d/30.44);return d<31?d+' hari lalu':n<12?n+' bulan lalu':Math.floor(n/12)+' th'+(n%12?' '+n%12+' bln':'')+' lalu'},cekdulu=(v,B)=>v.tg<B&&!!v.c.wa&&[...v.nid].some(n=>(TW.get(n)||'')>=B),pc=(a,b)=>b?(a/b*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'0%';
function pasif(){const B=batas(),cb=$('cab').value,ty=$('ty').value,all=orang(cb,ty),ps=all.filter(v=>v.tg<B),ak=all.length-ps.length;
  $('pl1').hidden=$('pm').value==='s';$('pl2').hidden=$('pm').value!=='s';
  $('pd').innerHTML=`Pasif = tidak ada order sejak <b>${TG(B)}</b> sampai ${TG(AKHIR)}.`;
  $('pk').innerHTML=[[N(all.length),'total customer'],[N(ak),`aktif (${pc(ak,all.length)})`],[N(ps.length),`pasif (${pc(ps.length,all.length)})`],[N(ps.filter(v=>v.o>1).length),'pasif yang dulu pesan lebih dari sekali']].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
  $('pz').innerHTML=D.cab.map((n,i)=>{const a=orang(String(i),ty),k=a.filter(v=>v.tg>=B).length;return{n,i,a:a.length,k}}).filter(x=>x.a).sort((a,b)=>b.a-a.a).map(x=>`<div class="zb ${cb===String(x.i)?'on':''}" data-c="${x.i}" tabindex="0" role="button" title="${x.n}: ${N(x.k)} aktif, ${N(x.a-x.k)} pasif"><p><b>${x.n}</b><span>${N(x.k)} aktif (${pc(x.k,x.a)}) · ${N(x.a-x.k)} pasif</span></p><div class="st">${x.k?`<i style="flex:${x.k}"></i>`:''}${x.a-x.k?`<i class="z" style="flex:${x.a-x.k}"></i>`:''}</div></div>`).join('');
  const q=$('pq').value.trim().toLowerCase(),d=q.replace(/\D/g,'').replace(/^(62|0)/,''),mn=+$('po').value,u=$('pu').value,s=$('ps').value;
  PL=all.filter(v=>(v.tg<B)===(s==='0')&&v.o>=mn&&(!q||v.ids.some(i=>D.C.get(i).nm.toLowerCase().includes(q))||d.length>3&&v.c.wa.includes(d)));
  PL.sort(u==='t'?byT:u==='o'?byO:u==='b'?(a,b)=>a.tg<b.tg?1:a.tg>b.tg?-1:b.t-a.t:(a,b)=>a.tg>b.tg?1:a.tg<b.tg?-1:b.t-a.t);daftar(1)}
async function daftar(h){const B=batas(),me=++pq;pmx=Math.max(1,Math.ceil(PL.length/20));ph=Math.min(pmx,Math.max(1,h));const a=(ph-1)*20,L20=PL.slice(a,a+20);PO.clear();L20.forEach(v=>PO.set(v.c.a,v));
  $('pr').innerHTML=L20.map((v,i)=>`<tr><td>${N(a+i+1)}</td><td data-l="Customer"><div><button class="lk" data-k="p${v.c.a}">${E(v.c.nm)}</button>${cekdulu(v,B)?'<span class="ck" title="Ada order lebih baru dengan nama sama di cabang ini, tetapi tanpa nomor WA">Cek dulu</span>':''}<small>${[...v.cb].map(b=>D.cab[b]).join(', ')}${v.c.fv>=0?' · '+D.sv[v.c.fv]:''}</small></div></td><td data-l="Terakhir pesan"><div>${TG(v.tg)}<small>${lama(v.tg)}</small></div></td><td class="n" data-l="Order">${N(v.o)}</td><td class="n" data-l="Total nominal">Rp${N(v.t)}</td><td data-l="Nomor WA">${v.c.wa?cp(v.c.wa):'-'}</td><td data-l="Catatan" data-i="${v.c.a}">${D.v>=3?`<button class="nt e" data-n="p${v.c.a}">+ Tambah</button>`:'-'}</td></tr>`).join('')||'<tr><td></td><td colspan="6">Tidak ada customer yang cocok.</td></tr>';
  $('pc').textContent=PL.length?`${N(a+1)}-${N(a+L20.length)} dari ${N(PL.length)} customer ${$('ps').value==='0'?'pasif':'aktif'}`:'0 customer';$('pp').innerHTML=pager(ph,pmx);$('ph').max=pmx;$('ph').placeholder='1-'+pmx;$('pw2').scrollTop=0;
  if(D.v<3||!L20.length)return;
  try{const r=await api('/rest/v1/rpc/laporan_catatan_aid',{method:'POST',body:JSON.stringify({p_versi:D.versi,p_aid:L20.flatMap(v=>v.ids)})});if(!r.ok||me!==pq)return;const n=new Map((await r.json()).map(x=>[x.aid,x.isi]));if(me!==pq)return;
    for(const v of L20){const s=[...new Set([v.c.a,...v.ids].map(i=>n.get(i)).filter(Boolean))].join(' / ');if(s){const b=$('pr').querySelector(`[data-i="${v.c.a}"] .nt`);b.className='nt';b.innerHTML=`<span class="cl">${E(s)}</span>`}}}catch(e){}}
$('pb').innerHTML='Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ').map((b,i)=>`<option value="${String(i+1).padStart(2,'0')}">${b}</option>`).join('');
{let o='';for(let y=+AKHIR.slice(0,4);y>=2020;y--)o+=`<option>${y}</option>`;$('py').innerHTML=o}
['pm','pn','pb','py','ps','po','pu'].forEach(i=>$(i).onchange=()=>pasif());let pqt;$('pq').oninput=()=>{clearTimeout(pqt);pqt=setTimeout(pasif,250)};
const ke=h=>{daftar(h);if(innerWidth<861)$('pw2').scrollIntoView()};
$('pp').onclick=e=>{const b=e.target.closest('[data-h]');if(b)ke(+b.dataset.h)};$('pg2').onsubmit=e=>{e.preventDefault();const h=Math.round(+$('ph').value)||1;$('ph').value='';ke(h)};
function infoAktif(){const B=batas(),a=orang($('cab').value,''),k=a.filter(v=>v.tg>=B).length;$('da').innerHTML=`<b>${N(k)} customer aktif</b> (${pc(k,a.length)}) dan ${N(a.length-k)} pasif dari ${N(a.length)} customer${$('cab').value===''?'':' di '+D.cab[$('cab').value]}, dihitung dari order sejak ${TG(B)}. <a href="#pasif">Lihat customer pasif</a>`}
// ---- pop up detail + catatan ----
let req=0,cat=null;
async function detail(key,fokus){const m=key[0],id=+key.slice(1),y=m=='p'?'':$('yr').value,me=++req;let v=m=='p'?PO.get(id):L[m].find(x=>x.k===id);if(!v&&m=='a'&&D.C.has(id))v={c:D.C.get(id),al:1};if(!v)return;
  cat=null;$('dn').textContent=v.c.nm;$('di').innerHTML='';$('nf').hidden=$('nx').hidden=true;$('nm').textContent='';$('dl').textContent='Memuat pesanan...';if(!$('dg').open)$('dg').showModal();$('dg').scrollTop=0;
  try{const rows=[];for(let of=0;;of+=1000){const r=await api(`/rest/v1/laporan_order?select=tanggal,cabang,nama,wa,alamat,pesanan,nominal,aid,email,sumber,kunci&versi=eq.${encodeURIComponent(D.versi)}&${m=='p'?`aid=in.(${v.ids.join()})`:`${m}id=eq.${id}`}${y!==''?`&tanggal=gte.${2020+ +y}-01-01&tanggal=lte.${2020+ +y}-12-31`:''}&order=tanggal.desc,id.desc&limit=1000&offset=${of}`);
      if(!r.ok)throw Error('Gagal mengambil pesanan. Coba lagi.');const j=await r.json();rows.push(...j);if(j.length<1000)break}
    if(me!==req)return;
    const ty=$('p-data').hidden&&m!='p'?$('ty').value:'',a=m=='n'&&ty!==''?rows.filter(x=>D.C.get(x.aid)?.ty==ty):rows,un=k=>[...new Set(a.map(x=>x[k]).filter(Boolean))],al=un('alamat'),w=un('wa'),em=un('email'),ku=m=='p'?[a.find(x=>x.aid===id)?.kunci].filter(Boolean):un('kunci'),multi=m=='n'?v.al>1:al.length>1,beda=x=>x.nama.toLowerCase()!==v.c.nm.toLowerCase(),lebih=(z,n)=>z.length>n?` dan ${N(z.length-n)} lainnya`:'';
    $('di').innerHTML=`<dl class="kv"><dt>Total</dt><dd><b>${N(a.length)} order, Rp${N(a.reduce((s,x)=>s+x.nominal,0))}</b>${y!==''?' (tahun '+(2020+ +y)+')':''}</dd><dt>Cabang</dt><dd>${D.cab[v.c.b]}</dd><dt>Nomor WA</dt><dd>${w.slice(0,3).map(s=>cp(s)).join(' &nbsp; ')+lebih(w,3)||'Tidak tercatat'}</dd><dt>Email</dt><dd>${em.slice(0,3).map(s=>cp(s,'em')).join(' &nbsp; ')+lebih(em,3)||'Tidak tercatat'}</dd><dt>Alamat</dt><dd>${m=='n'&&v.al>1?N(v.al)+' alamat berbeda, bisa jadi bukan orang yang sama':E(v.c.al||'Tidak tercatat')}</dd></dl>`;
    $('dl').innerHTML=a.map(x=>`<div class="or"><b>${TG(x.tanggal)}</b><span>${E(x.pesanan||'Layanan tidak tercatat')}<small>${E([SB[x.sumber]?'Asal: '+SB[x.sumber]:'',beda(x)?x.nama:'',multi?x.alamat||'Alamat tidak tercatat':''].filter(Boolean).join(' · '))}</small></span><b>${x.nominal?'Rp'+N(x.nominal):'Tanpa nominal'}</b></div>`).join('')||'Tidak ada pesanan di filter ini.';
    if(ku.length===1){const r=await api('/rest/v1/laporan_catatan?select=isi,diperbarui,oleh&kunci=eq.'+encodeURIComponent(ku[0]));if(me!==req)return;if(!r.ok)throw Error('Catatan gagal dimuat. Tutup lalu coba lagi.');const n=(await r.json())[0];
      cat={kunci:ku[0],cabang:a[0].cabang,nama:v.c.nm,wa:v.c.wa,alamat:v.c.al,asli:n?n.isi:''};$('nt').value=cat.asli;$('nf').hidden=false;if(n)$('nm').textContent='Terakhir disimpan '+TG(n.diperbarui.slice(0,10));if(fokus)$('nt').focus()}
    else if(ku.length>1){$('nx').hidden=false;$('nx').textContent='Nama ini berisi beberapa customer. Untuk memberi catatan, buka lewat Semua Data atau pilihan Nama + alamat.'}}
  catch(e){if(me===req){const s=e instanceof TypeError?'Koneksi terputus. Tutup lalu coba lagi.':e.message;if($('di').innerHTML){$('nx').hidden=false;$('nx').textContent=s}else $('dl').textContent=s}}}
$('nf').onsubmit=async e=>{e.preventDefault();if(!cat)return;const c=cat,isi=$('nt').value.trim(),{asli,...k}=c;$('ns').disabled=true;$('nm').textContent='Menyimpan...';
  try{const r=isi?await api('/rest/v1/laporan_catatan?on_conflict=kunci',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({...k,isi})}):await api('/rest/v1/laporan_catatan?kunci=eq.'+encodeURIComponent(c.kunci),{method:'DELETE',headers:{Prefer:'return=minimal'}});
    if(!r.ok)throw Error('Gagal menyimpan (kode '+r.status+'). Coba lagi.');c.asli=isi;if(cat===c)$('nm').textContent=isi?'Tersimpan':'Catatan dihapus';if(!$('p-data').hidden)muat(hal);if(!$('p-pasif').hidden)daftar(ph)}
  catch(x){if(cat===c)$('nm').textContent=x instanceof TypeError?'Koneksi terputus, belum tersimpan.':x.message}$('ns').disabled=false};
const tutup=()=>{if(cat&&$('nt').value.trim()!==cat.asli&&!confirm('Catatan belum disimpan. Tutup saja?'))return;cat=null;req++;$('dg').close()};
$('dx').onclick=tutup;$('dg').onclick=e=>{if(e.target===$('dg'))tutup()};$('dg').oncancel=e=>{e.preventDefault();tutup()};
// ---- menu ----
const HL={ringkasan:'Ringkasan',data:'Semua Data',pasif:'Customer Pasif',customer:'Peringkat Customer',info:'Penjelasan',unggah:'Unggah Data',...(CRM.siap()?CRM.MENU:{})};
function rute(){let h=location.hash.slice(1);if(!HL[h]||h==='unggah'&&$('nu').hidden)h='ringkasan';for(const k in HL)$('p-'+k).hidden=k!==h;$('ti').textContent=HL[h];ikon(h);document.querySelectorAll('nav a').forEach(a=>a.dataset.p===h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  const cr=CRM.siap()&&h in CRM.MENU;$('gf').hidden=cr||h==='info'||h==='unggah';cr?CRM.buka(h):CRM.lepas();$('lty').hidden=h==='data';$('lyr').hidden=h==='pasif';if(h==='data'){muat(hal);infoAktif()}if(h==='pasif')pasif();scrollTo(0,0)}
$('sub').textContent='Order selesai sampai '+TG(AKHIR)+'. Data rahasia, jangan disebarkan.';
document.querySelectorAll('.f select').forEach(e=>e.onchange=()=>{draw();hal=1;if(!$('p-data').hidden){buka1(1);infoAktif()}if(!$('p-pasif').hidden)pasif()});let qt;$('q').oninput=()=>{clearTimeout(qt);qt=setTimeout(()=>{lim[0]=lim[1]=30;tops()},200)};
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{lim[b.dataset.m]+=50;tops()});
$('mo').onclick=e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.b;lim[0]=lim[1]=30;$('mo').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));tops()};
$('app').addEventListener('click',e=>{const s=e.target.closest('[data-s]');if(s)return salin(s.dataset.s);const n=e.target.closest('[data-n]');if(n)return detail(n.dataset.n,1);const k=e.target.closest('[data-k]');if(k)return detail(k.dataset.k);const x=e.target.closest('[data-c]');if(x)pilih(x)});
$('di').onclick=e=>{const s=e.target.closest('[data-s]');if(s)salin(s.dataset.s)};
$('app').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-c]'))pilih(e.target)});
const pilih=x=>{$('cab').value=$('cab').value===x.dataset.c?'':x.dataset.c;hal=1;draw();if(!$('p-pasif').hidden)pasif()};
addEventListener('hashchange',rute);draw();rute();
}
(async()=>{try{$('er').textContent=sessionStorage.getItem('dt33m')||'';sessionStorage.removeItem('dt33m');const s=JSON.parse(sessionStorage.getItem('dt33'));if(s&&s.x>Date.now()+6e4){tok=s;await buka()}else save(null)}catch(e){save(null);$('er').textContent=e.message}})();
