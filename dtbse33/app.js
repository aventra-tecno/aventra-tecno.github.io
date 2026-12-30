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
  if(rows.length){$('sub').textContent='Order selesai sampai 29 Desember 2026. Berisi data pribadi customer, jangan disebarkan.';if(!$('up').hidden)$('rp').after($('up'));$('rp').hidden=false;tampil(gabung(rows))}
  else $('sub').textContent='Belum ada data.'}
function gabung(rows){rows.sort((a,b)=>CABANG.indexOf(a.cabang)-CABANG.indexOf(b.cabang));
  const D={cab:[],sv:rows[0].isi.sv,C:[],R:[],S:[],B:[],since:[]},ix=new Map();
  rows.forEach(({cabang,isi},b)=>{D.cab.push(cabang);D.since.push(isi.sejak);
    for(const[g,...c]of isi.c)if(!ix.has(g)){ix.set(g,D.C.length);D.C.push(c)}
    for(const[g,...x]of isi.r)D.R.push([ix.get(g),b,...x]);for(const x of isi.s)D.S.push([b,...x]);for(const x of isi.b)D.B.push([b,...x])});return D}
$('ub').onclick=async()=>{const f=$('uf').files[0],m=$('ue');if(!f){m.textContent='Pilih filenya dulu.';return}
  $('ub').disabled=true;m.textContent='Mengunggah...';
  try{let j;try{j=JSON.parse(await f.text())}catch(e){throw Error('File tidak bisa dibaca.')}
    if(j.jenis!=='laporan-klinklin'||!Array.isArray(j.data)||!j.data.length||!j.data.every(x=>CABANG.includes(x.cabang)&&x.isi&&['sv','c','r','s','b'].every(k=>Array.isArray(x.isi[k]))))throw Error('Isi file tidak sesuai.');
    const now=new Date().toISOString(),r=await api('/rest/v1/laporan_data?on_conflict=cabang',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(j.data.map(x=>({cabang:x.cabang,isi:x.isi,diperbarui:now})))});
    if(!r.ok)throw Error('Gagal mengunggah (kode '+r.status+').');location.reload()}
  catch(e){m.textContent=e.message;$('ub').disabled=false}};
function tampil(D){

const E=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),N=n=>n.toLocaleString('id-ID'),
J=n=>n>=1e9?'Rp'+(n/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M':n>=1e6?'Rp'+(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' jt':'Rp'+N(n),
BL='Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' '),T=D.sv.indexOf('Tidak tercatat');
$('cab').innerHTML='<option value="">Semua cabang</option>'+D.cab.map((c,i)=>`<option value="${i}">${c}</option>`).join('');
$('yr').innerHTML='<option value="">Semua tahun</option>'+[6,5,4,3,2,1,0].map(y=>`<option value="${y}">${2020+y}</option>`).join('');
let lim=[15,15],L=[];
function agg(cb,yr,ty){const m=new Map();for(const[c,b,y,o,t]of D.R){if(cb!==''&&b!=cb||yr!==''&&y!=yr||ty!==''&&D.C[c][3]!=ty)continue;const v=m.get(c)||[c,0,0,new Set];v[1]+=o;v[2]+=t;v[3].add(b);m.set(c,v)}return[...m.values()]}
function svc(cb,yr,ty){const c=D.sv.map(()=>0);let b=0;const ok=r=>!(cb!==''&&r[0]!=cb||yr!==''&&r[1]!=yr||ty!==''&&r[2]!=ty);for(const r of D.S)if(ok(r))c[r[3]]+=r[4];for(const r of D.B)if(ok(r))b+=r[3];return[c.map((v,i)=>[i,v]).filter(x=>x[1]&&x[0]!=T).sort((a,b)=>b[1]-a[1]),b,c[T]]}
const nm=c=>{const x=D.C[c];return E(x[0])+(x[2]>4?`<span class="tag">+${x[2]-1} nama lain</span>`:'')+(x[3]?'<span class="tag">Perusahaan / kontrak</span>':'')};
function tbl(id,a,k){$(id).innerHTML='<thead><tr><th>#</th><th>Customer</th><th class="n">'+(k?'Total nominal':'Order')+'</th><th class="n">'+(k?'Order':'Total nominal')+'</th></tr></thead><tbody>'+(a.map((v,i)=>{const x=D.C[v[0]],d=x[5];return`<tr><td>${i+1}</td><td>${nm(v[0])}<small>${x[1]||'Tanpa nomor WA'} · ${[...v[3]].map(b=>D.cab[b]).join(', ')}</small><small>${x[4]>=0?'Paling sering: '+D.sv[x[4]]+' · ':''}Terakhir ${+d.slice(6)} ${BL[d.slice(4,6)-1]} ${d.slice(0,4)}</small></td><td class="n"><b>${k?'Rp'+N(v[2]):N(v[1])}</b></td><td class="n">${k?N(v[1]):'Rp'+N(v[2])}</td></tr>`}).join('')||'<tr><td colspan="4">Tidak ada data</td></tr>')+'</tbody>'}
function tops(){tbl('t0',[...L].sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,lim[0]),0);tbl('t1',[...L].sort((a,b)=>b[2]-a[2]||b[1]-a[1]).slice(0,lim[1]),1);document.querySelectorAll('[data-m]').forEach(b=>b.hidden=lim[b.dataset.m]>=L.length)}
function find(){const q=$('q').value.trim().toLowerCase(),d=q.replace(/\D/g,'').replace(/^(62|0)/,'');if(q.length<3){$('tq').innerHTML='';return}
tbl('tq',L.filter(v=>D.C[v[0]][0].toLowerCase().includes(q)||d.length>2&&D.C[v[0]][1].includes(d)).sort((a,b)=>b[1]-a[1]).slice(0,50),0)}
function bars(id,r,mx,cl){$(id).innerHTML=r.map(([i,l,v,t])=>`<div class="b ${cl?'c':''} ${cl&&$('cab').value===String(i)?'on':''}" ${cl?`data-c="${i}" tabindex="0" role="button"`:''} title="${l}: ${t}"><span>${l}</span><i style="width:${v/mx*100}%"></i><span>${t}</span></div>`).join('')||'Tidak ada data'}
function draw(){const c=$('cab').value,y=$('yr').value,t=$('ty').value;L=agg(c,y,t);lim=[15,15];
const o=L.reduce((s,v)=>s+v[1],0),r=L.reduce((s,v)=>s+v[2],0),p=L.filter(v=>v[1]>1).length;
$('k').innerHTML=[[N(L.length),'customer berbeda'],[N(o),'order selesai'],[J(r),'total nominal'],[L.length?Math.round(p/L.length*100)+'%':'-','customer pesan lebih dari sekali']].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
const per=D.cab.map((n,i)=>({i,n,a:agg(String(i),y,t),s:svc(String(i),y,t)})).sort((a,b)=>b.a.length-a.a.length);
$('sum').innerHTML='<thead><tr><th>Cabang</th><th class="n">Customer</th><th class="n">Order</th><th class="n">Nominal</th><th>3 layanan teratas</th><th>Paling sering pesan</th><th>Nominal terbesar</th></tr></thead><tbody>'+per.map(x=>{const z=x.a;if(!z.length)return`<tr><td>${x.n}</td><td colspan="6"><small>Tidak ada data di filter ini</small></td></tr>`;
const f=z.reduce((a,b)=>b[1]>a[1]||b[1]==a[1]&&b[2]>a[2]?b:a),g=z.reduce((a,b)=>b[2]>a[2]?b:a),s=D.since[x.i];return`<tr class="c ${c===String(x.i)?'on':''}" data-c="${x.i}" tabindex="0"><td><b>${x.n}</b><small>Data sejak ${BL[s.slice(4)-1]} ${s.slice(0,4)}</small></td><td class="n">${N(z.length)}</td><td class="n">${N(z.reduce((s,v)=>s+v[1],0))}</td><td class="n">${J(z.reduce((s,v)=>s+v[2],0))}</td><td>${x.s[0].slice(0,3).map(q=>D.sv[q[0]]).join(', ')||'-'}</td><td>${E(D.C[f[0]][0])}<small>${N(f[1])} order</small></td><td>${E(D.C[g[0]][0])}<small>${J(g[2])}</small></td></tr>`}).join('')+'</tbody>';
bars('bc',per.filter(x=>x.a.length).map(x=>[x.i,x.n,x.a.length,N(x.a.length)]),per[0].a.length||1,1);
const[s,b,u]=svc(c,y,t);$('ss').textContent='Jumlah order yang memuat layanan itu. Satu order bisa berisi beberapa layanan.'+(u?` ${N(u)} order tidak mencatat layanan.`:'');
bars('bs',s.map(([i,v])=>[i,D.sv[i],v,N(v)+' ('+Math.round(v/b*100)+'%)']),s.length?s[0][1]:1,0);tops();find()}
document.querySelectorAll('.f select').forEach(e=>e.onchange=draw);$('q').oninput=find;
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{lim[b.dataset.m]+=35;tops()});
const pick=e=>{const x=e.target.closest('[data-c]');if(x&&(e.type=='click'||e.key=='Enter')){$('cab').value=$('cab').value===x.dataset.c?'':x.dataset.c;draw()}};$('rp').onclick=pick;$('rp').onkeydown=pick;draw();

}
(async()=>{try{$('er').textContent=sessionStorage.getItem('dt33m')||'';sessionStorage.removeItem('dt33m');const s=JSON.parse(sessionStorage.getItem('dt33'));if(s&&s.x>Date.now()+6e4){tok=s;await buka()}else save(null)}catch(e){save(null);$('er').textContent=e.message}})();
