// Halaman ini TIDAK memuat data customer. Data diambil dari Supabase setelah login dan dibatasi RLS.
'use strict';
const URL_='https://wxettidiaevslxpbwekp.supabase.co',KEY='sb_publishable_tHCHb-TCFOgIRsn4-W32IQ_705ww-No';
const $=i=>document.getElementById(i),CABANG=['Surabaya','Malang','Denpasar','Makassar','Balikpapan','Kediri','Gresik','Bojonegoro','Tabanan','Samarinda','Gianyar'];
let tok=null,timer;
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
    if(!r.ok)throw Error(r.status===429?'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.':j.error_code==='email_not_confirmed'?'Email akun ini belum dikonfirmasi.':r.status<500?'Email atau password salah.':'Server sedang bermasalah. Coba lagi.');
    $('pw').value='';save({t:j.access_token,x:Date.now()+j.expires_in*1e3});await buka()}
  catch(x){$('er').textContent=x instanceof TypeError?'Tidak bisa terhubung. Periksa internet.':x.message}
  $('go').disabled=false};
$('out').onclick=()=>keluar();
async function buka(){
  const a=await api('/rest/v1/laporan_akses?select=peran,cabang'),ak=a.ok?(await a.json())[0]:null;
  if(!a.ok)throw Error('Gagal membaca hak akses. Coba lagi.');
  if(!ak){save(null);throw Error('Akun ini belum diberi akses ke laporan.')}
  const r=await api('/rest/v1/laporan_data?select=cabang,isi,diperbarui');if(!r.ok)throw Error('Gagal mengambil data. Coba lagi.');
  const rows=await r.json();$('lg').hidden=true;$('app').hidden=false;document.title='Laporan Customer';idle();
  $('up').hidden=ak.peran!=='pemilik';
  const siap=rows.length&&rows.every(x=>x.isi.v===2);
  if(siap){$('sub').textContent='Order selesai sampai 29 Desember 2026. Berisi data pribadi customer, jangan disebarkan.';if(!$('up').hidden)$('rp').after($('up'));$('rp').hidden=false;tampil(gabung(rows))}
  else $('sub').textContent='Belum ada data.'}
function gabung(rows){rows.sort((a,b)=>CABANG.indexOf(a.cabang)-CABANG.indexOf(b.cabang));
  const D={cab:[],sv:rows[0].isi.sv,versi:rows[0].isi.versi,C:new Map(),R:[],W:[],S:[],B:[],since:[]};
  rows.forEach(({cabang,isi},b)=>{D.cab.push(cabang);D.since.push(isi.sejak);
    for(const c of isi.c)D.C.set(c[0],{a:c[0],n:c[1],nm:c[2],wa:c[3],al:c[4],ty:c[5],fv:c[6],tg:c[7],b});
    for(const x of isi.r)D.R.push(x);for(const x of isi.w)D.W.push([b,...x]);for(const x of isi.s)D.S.push([b,...x]);for(const x of isi.b)D.B.push([b,...x])});return D}
$('ub').onclick=async()=>{const f=$('uf').files[0],m=$('ue');if(!f){m.textContent='Pilih filenya dulu.';return}
  $('ub').disabled=true;m.textContent='Membaca file...';
  try{let j;try{j=JSON.parse(await f.text())}catch(e){throw Error('File tidak bisa dibaca.')}
    if(j.jenis==='laporan-klinklin')throw Error('Ini file versi lama. Pakai file Data-Laporan-KlinKlin.json yang terbaru.');
    if(j.jenis!=='laporan-klinklin-2'||!Array.isArray(j.data)||!j.data.length||!Array.isArray(j.order)||!j.order.length||!j.data.every(x=>CABANG.includes(x.cabang)&&x.isi&&x.isi.v===2))throw Error('Isi file tidak sesuai.');
    const versi='v'+Date.now(),kirim=async(p,o)=>{for(let k=0;;k++){let r;try{r=await api(p,o)}catch(e){if(!(e instanceof TypeError)||k>2)throw e;await new Promise(z=>setTimeout(z,1500));continue}
      if(r.ok)return;if(r.status<500||k>2)throw Error('Gagal mengunggah (kode '+r.status+'). Data lama tidak berubah, silakan coba lagi.');await new Promise(z=>setTimeout(z,1500))}};
    // detail order dulu (versi baru), ringkasan terakhir, baru hapus versi lama
    for(let i=0;i<j.order.length;i+=1500){m.textContent='Mengunggah '+Math.round(i/j.order.length*100)+'%';idle();
      await kirim('/rest/v1/laporan_order',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(j.order.slice(i,i+1500).map(([cabang,nid,aid,tanggal,nama,wa,alamat,pesanan,nominal])=>({versi,cabang,nid,aid,tanggal,nama,wa,alamat,pesanan,nominal})))})}
    m.textContent='Menyelesaikan...';const now=new Date().toISOString();
    await kirim('/rest/v1/laporan_data?on_conflict=cabang',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(j.data.map(x=>({cabang:x.cabang,isi:{...x.isi,versi},diperbarui:now})))});
    await api('/rest/v1/laporan_order?versi=neq.'+versi,{method:'DELETE',headers:{Prefer:'return=minimal'}}).catch(()=>{});location.reload()}
  catch(e){m.textContent=e instanceof TypeError?'Koneksi terputus. Data lama tidak berubah, silakan coba lagi.':e.message;$('ub').disabled=false}};
function tampil(D){
const E=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),N=n=>n.toLocaleString('id-ID'),
J=n=>n>=1e9?'Rp'+(n/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M':n>=1e6?'Rp'+(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' jt':'Rp'+N(n),
BL='Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' '),T=D.sv.indexOf('Tidak tercatat'),TG=s=>{s=s.replace(/-/g,'');return +s.slice(6)+' '+BL[s.slice(4,6)-1]+' '+s.slice(0,4)};
$('cab').innerHTML='<option value="">Semua cabang</option>'+D.cab.map((c,i)=>`<option value="${i}">${c}</option>`).join('');
$('yr').innerHTML='<option value="">Semua tahun</option>'+[6,5,4,3,2,1,0].map(y=>`<option value="${y}">${2020+y}</option>`).join('');
const lim=[15,15],mode=['a','a','a'],L={a:[],n:[]};
// kelompok: {k:kunci, m:mode, c:data customer, o:order, t:nominal, al:jumlah alamat}
function agg(cb,yr,ty){const a=new Map(),n=new Map();
  for(const[id,y,o,t]of D.R){const c=D.C.get(id);if(cb!==''&&c.b!=cb||yr!==''&&y!=yr||ty!==''&&c.ty!=ty)continue;
    let v=a.get(id);if(!v)a.set(id,v={k:id,m:'a',c,o:0,t:0,al:1});v.o+=o;v.t+=t}
  for(const v of a.values()){let g=n.get(v.c.n);if(!g)n.set(v.c.n,g={k:v.c.n,m:'n',c:v.c,o:0,t:0,al:0,mx:0,tg:''});g.o+=v.o;g.t+=v.t;g.al++;if(v.o>g.mx){g.mx=v.o;g.c=v.c}if(v.c.tg>g.tg)g.tg=v.c.tg}
  return{a:[...a.values()],n:[...n.values()]}}
function wa(cb,yr,ty){const s=new Set();for(const[b,w,y,t]of D.W)if(!(cb!==''&&b!=cb||yr!==''&&y!=yr||ty!==''&&t!=ty))s.add(w);return s.size}
function svc(cb,yr,ty){const c=D.sv.map(()=>0);let b=0;const ok=r=>!(cb!==''&&r[0]!=cb||yr!==''&&r[1]!=yr||ty!==''&&r[2]!=ty);for(const r of D.S)if(ok(r))c[r[3]]+=r[4];for(const r of D.B)if(ok(r))b+=r[3];return[c.map((v,i)=>[i,v]).filter(x=>x[1]&&x[0]!=T).sort((a,b)=>b[1]-a[1]),b,c[T]]}
const lk=v=>`<button class="lk" data-k="${v.m}${v.k}">${E(v.c.nm)}</button>`,byO=(a,b)=>b.o-a.o||b.t-a.t,byT=(a,b)=>b.t-a.t||b.o-a.o;
function tbl(id,a,k){$(id).innerHTML='<thead><tr><th>#</th><th>Customer</th><th class="n">'+(k?'Total nominal':'Order')+'</th><th class="n">'+(k?'Order':'Total nominal')+'</th></tr></thead><tbody>'+(a.map((v,i)=>{const x=v.c;return`<tr class="d" data-k="${v.m}${v.k}"><td>${i+1}</td><td>${lk(v)}${x.ty?'<span class="tag">Perusahaan / kontrak</span>':''}<small>${v.m=='a'?E(x.al||'Alamat tidak tercatat'):v.al>1?`<b>${N(v.al)} alamat berbeda</b>, bisa jadi bukan orang yang sama`:E(x.al||'Alamat tidak tercatat')}</small><small>${v.m=='a'?(x.wa||'Tanpa nomor WA')+' · ':''}${D.cab[x.b]} · Terakhir ${TG(v.tg||x.tg)}</small></td><td class="n"><b>${k?'Rp'+N(v.t):N(v.o)}</b></td><td class="n">${k?N(v.o):'Rp'+N(v.t)}</td></tr>`}).join('')||'<tr><td colspan="4">Tidak ada data</td></tr>')+'</tbody>'}
function tops(){tbl('t0',[...L[mode[0]]].sort(byO).slice(0,lim[0]),0);tbl('t1',[...L[mode[1]]].sort(byT).slice(0,lim[1]),1);document.querySelectorAll('[data-m]').forEach(b=>b.hidden=lim[b.dataset.m]>=L[mode[b.dataset.m]].length)}
function find(){const q=$('q').value.trim().toLowerCase(),d=q.replace(/\D/g,'').replace(/^(62|0)/,'');if(q.length<3){$('tq').innerHTML='';return}
  let hit=L.a.filter(v=>v.c.nm.toLowerCase().includes(q)||d.length>2&&v.c.wa.includes(d));if(mode[2]=='n'){const s=new Set(hit.map(v=>v.c.n));hit=L.n.filter(v=>s.has(v.k))}
  tbl('tq',hit.sort(byO).slice(0,50),0)}
function bars(id,r,mx,cl){$(id).innerHTML=r.map(([i,l,v,t])=>`<div class="b ${cl?'c':''} ${cl&&$('cab').value===String(i)?'on':''}" ${cl?`data-c="${i}" tabindex="0" role="button"`:''} title="${l}: ${t}"><span>${l}</span><i style="width:${v/mx*100}%"></i><span>${t}</span></div>`).join('')||'Tidak ada data'}
const lagi=a=>{const p=a.filter(v=>v.o>1).length;return[N(p),a.length?Math.round(p/a.length*100):0]};
function draw(){const c=$('cab').value,y=$('yr').value,t=$('ty').value;Object.assign(L,agg(c,y,t));lim[0]=lim[1]=15;
  const o=L.a.reduce((s,v)=>s+v.o,0),r=L.a.reduce((s,v)=>s+v.t,0),pa=lagi(L.a),pn=lagi(L.n);
  $('k').innerHTML=[[N(wa(c,y,t)),'customer berbeda (nomor WA)'],[N(o),'order selesai'],[J(r),'total nominal'],[pa[0],`pesan lagi, nama + alamat sama (${pa[1]}%)`],[pn[0],`pesan lagi, nama sama (${pn[1]}%)`]].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
  const per=D.cab.map((n,i)=>({i,n,a:agg(String(i),y,t).a,w:wa(String(i),y,t),s:svc(String(i),y,t)})).sort((a,b)=>b.w-a.w);
  $('sum').innerHTML='<thead><tr><th>Cabang</th><th class="n">Customer</th><th class="n">Order</th><th class="n">Nominal</th><th>3 layanan teratas</th><th>Paling sering pesan</th><th>Nominal terbesar</th></tr></thead><tbody>'+per.map(x=>{const z=x.a;if(!z.length)return`<tr><td>${x.n}</td><td colspan="6"><small>Tidak ada data di filter ini</small></td></tr>`;
    const f=z.reduce((a,b)=>byO(a,b)>0?b:a),g=z.reduce((a,b)=>byT(a,b)>0?b:a);return`<tr class="c ${c===String(x.i)?'on':''}" data-c="${x.i}" tabindex="0"><td><b>${x.n}</b><small>Data sejak ${TG(D.since[x.i]+'01').slice(2)}</small></td><td class="n">${N(x.w)}</td><td class="n">${N(z.reduce((s,v)=>s+v.o,0))}</td><td class="n">${J(z.reduce((s,v)=>s+v.t,0))}</td><td>${x.s[0].slice(0,3).map(q=>D.sv[q[0]]).join(', ')||'-'}</td><td>${lk(f)}<small>${N(f.o)} order</small></td><td>${lk(g)}<small>${J(g.t)}</small></td></tr>`}).join('')+'</tbody>';
  bars('bc',per.filter(x=>x.w).map(x=>[x.i,x.n,x.w,N(x.w)]),per[0].w||1,1);
  const[s,b,u]=svc(c,y,t);$('ss').textContent='Jumlah order yang memuat layanan itu. Satu order bisa berisi beberapa layanan.'+(u?` ${N(u)} order tidak mencatat layanan.`:'');
  bars('bs',s.map(([i,v])=>[i,D.sv[i],v,N(v)+' ('+Math.round(v/b*100)+'%)']),s.length?s[0][1]:1,0);tops();find()}
let req=0;
async function detail(key){const m=key[0],id=+key.slice(1),y=$('yr').value,me=++req;let v=L[m].find(x=>x.k===id);if(!v&&m=='a')v={c:D.C.get(id),al:1};if(!v)return;
  $('dn').textContent=v.c.nm;$('di').textContent='';$('dl').textContent='Memuat pesanan...';if(!$('dg').open)$('dg').showModal();$('dl').parentNode.scrollTop=0;
  try{const rows=[];for(let of=0;;of+=1000){const r=await api(`/rest/v1/laporan_order?select=tanggal,nama,wa,alamat,pesanan,nominal,aid&versi=eq.${encodeURIComponent(D.versi)}&${m}id=eq.${id}${y!==''?`&tanggal=gte.${2020+ +y}-01-01&tanggal=lte.${2020+ +y}-12-31`:''}&order=tanggal.desc,id.desc&limit=1000&offset=${of}`);
      if(!r.ok)throw Error('Gagal mengambil pesanan. Coba lagi.');const j=await r.json();rows.push(...j);if(j.length<1000)break}
    if(me!==req)return;
    const ty=$('ty').value,a=m=='n'&&ty!==''?rows.filter(x=>D.C.get(x.aid)?.ty==ty):rows,al=new Set(a.map(x=>x.alamat).filter(Boolean)),w=[...new Set(a.map(x=>x.wa).filter(Boolean))],multi=m=='n'?v.al>1:al.size>1;
    $('di').innerHTML=`<b>${N(a.length)} order</b> · <b>Rp${N(a.reduce((s,x)=>s+x.nominal,0))}</b> · ${D.cab[v.c.b]}${y!==''?' · Tahun '+(2020+ +y):''}<br>WA: ${w.length?E(w.slice(0,3).join(', '))+(w.length>3?` dan ${w.length-3} lainnya`:''):'tidak tercatat'}${m=='n'&&v.al>1?`<br>Nama ini ada di ${N(v.al)} alamat berbeda, bisa jadi bukan orang yang sama.`:multi?'':`<br>${E(v.c.al||'Alamat tidak tercatat')}`}`;
    $('dl').innerHTML=a.map(x=>`<div class="or"><b>${TG(x.tanggal)}</b><span>${E(x.pesanan||'Layanan tidak tercatat')}${multi||x.nama.toLowerCase()!==v.c.nm.toLowerCase()?`<small>${E([x.nama.toLowerCase()!==v.c.nm.toLowerCase()?x.nama:'',multi?x.alamat||'Alamat tidak tercatat':''].filter(Boolean).join(' · '))}</small>`:''}</span><b>${x.nominal?'Rp'+N(x.nominal):'Tanpa nominal'}</b></div>`).join('')||'Tidak ada pesanan di filter ini.'}
  catch(e){if(me===req)$('dl').textContent=e instanceof TypeError?'Koneksi terputus. Tutup lalu coba lagi.':e.message}}
$('dx').onclick=()=>$('dg').close();$('dg').onclick=e=>{if(e.target===$('dg'))$('dg').close()};
document.querySelectorAll('.f select').forEach(e=>e.onchange=draw);$('q').oninput=find;
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{lim[b.dataset.m]+=35;tops()});
document.querySelectorAll('.tabs').forEach(g=>g.onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+g.dataset.t;mode[i]=b.dataset.b;if(i<2)lim[i]=15;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));i<2?tops():find()});
$('rp').addEventListener('click',e=>{const k=e.target.closest('[data-k]');if(k)return detail(k.dataset.k);const x=e.target.closest('[data-c]');if(x)pilih(x)});
$('rp').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-c]'))pilih(e.target)});
const pilih=x=>{$('cab').value=$('cab').value===x.dataset.c?'':x.dataset.c;draw()};
draw();
}
(async()=>{try{$('er').textContent=sessionStorage.getItem('dt33m')||'';sessionStorage.removeItem('dt33m');const s=JSON.parse(sessionStorage.getItem('dt33'));if(s&&s.x>Date.now()+6e4){tok=s;await buka()}else save(null)}catch(e){save(null);$('er').textContent=e.message}})();
