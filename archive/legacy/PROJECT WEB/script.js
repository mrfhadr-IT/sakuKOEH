const $=s=>document.querySelector(s),rp=n=>"Rp "+Math.round(n).toLocaleString("id-ID"),k=n=>n>=1e6?(n/1e6).toFixed(1).replace(".0","")+"jt":Math.round(n/1000)+"k";
const esc=s=>String(s).replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]));
const MN=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],MF=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],DN=["Min","Sen","Sel","Rab","Kam","Jum","Sab"],DAY=864e5;
const pad=n=>String(n).padStart(2,"0"),iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());

// ===== Tanggal real time (dihitung ulang otomatis saat hari berganti) =====
const DF=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
let NOW,TY,TM,TD,TODAY,DIM,SISA_HARI,MKEY;
function setDate(){NOW=new Date();TY=NOW.getFullYear();TM=NOW.getMonth();TD=NOW.getDate();TODAY=iso(NOW);
 DIM=new Date(TY,TM+1,0).getDate();SISA_HARI=DIM-TD;MKEY=TY+"-"+pad(TM+1)}
setDate();

// ===== Data (kosong, diisi sendiri oleh pengguna) =====
const cats=[
 {id:"makan",n:"Makan",s:"Kantin & Kost",ic:"🍴",b:0,c:"#c97a00"},
 {id:"jajan",n:"Jajan & Kafe",s:"Kopi & Cemilan",ic:"☕",b:0,c:"#e09900"},
 {id:"kuliah",n:"Kuliah",s:"Fotokopi & Modul",ic:"📘",b:0,c:"#4f7ba3"},
 {id:"transport",n:"Transport",s:"KRL & Ojol",ic:"🚆",b:0,c:"#1fa982"},
 {id:"belanja",n:"Belanja",s:"Skincare & Kos",ic:"🛍",b:0,c:"#5b7a99"}
];
const incCats=[
 {id:"kiriman",n:"Kiriman ortu",ic:"💵"},
 {id:"gaji",n:"Gaji / part-time",ic:"💼"},
 {id:"beasiswa",n:"Beasiswa",ic:"🎓"},
 {id:"lain",n:"Lainnya",ic:"➕"}
];
let S={name:"Nama",warn:75,theme:"auto",alok:0},tx=[],targets=[];
const KEY="dompetku.v1";
function load(){try{const d=JSON.parse(localStorage.getItem(KEY)||"null");if(d){Object.assign(S,d.S||{});tx=d.tx||[];targets=d.targets||[];cats.forEach(c=>c.b=+(d.b&&d.b[c.id])||0)}}catch(e){}}
function save(){try{localStorage.setItem(KEY,JSON.stringify({S,tx,targets,b:Object.fromEntries(cats.map(c=>[c.id,c.b]))}))}catch(e){}}

// ===== Rumus perhitungan =====
// type "in" = pemasukan; selain itu (termasuk data lama tanpa type) = pengeluaran
const isIn=x=>x.type==="in";
const sum=a=>a.reduce((s,x)=>s+x.a,0);
const mtx=()=>tx.filter(x=>!isIn(x)&&x.d.startsWith(MKEY));      // pengeluaran bulan ini
const mitx=()=>tx.filter(x=>isIn(x)&&x.d.startsWith(MKEY));      // pemasukan bulan ini
const incomeMonth=()=>sum(mitx());
const alokTotal=()=>S.alok+incomeMonth();                         // total dana = uang saku + pemasukan
const spent=id=>sum(mtx().filter(x=>x.c===id));
const total=()=>sum(mtx());
const pctOf=(a,b)=>b>0?Math.round(a/b*100):0;
const ratio=c=>c.b>0?spent(c.id)/c.b:0;
const dmap=()=>{const m={};tx.filter(x=>!isIn(x)).forEach(x=>m[x.d]=(m[x.d]||0)+x.a);return m};
const monthTotal=o=>{const d=new Date(TY,TM+o,1),key=d.getFullYear()+"-"+pad(d.getMonth()+1);return sum(tx.filter(x=>!isIn(x)&&x.d.startsWith(key)))};
const fmtMonth=v=>{if(!v)return"";const [y,m]=v.split("-");return MN[+m-1]+" "+y};
const fmtDate=v=>{const [y,m,d]=v.split("-").map(Number),diff=Math.round((new Date(TY,TM,TD)-new Date(y,m-1,d))/DAY);return diff===0?"Hari ini":diff===1?"Kemarin":d+" "+MN[m-1]+(y!==TY?" "+y:"")};
const sorted=()=>[...tx].sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0));
const catOf=x=>(isIn(x)?incCats:cats).find(c=>c.id===x.c)||{ic:"•",n:"Lainnya"};

function render(){
 const AL=alokTotal(),used=total(),sisa=AL-used,pct=pctOf(used,AL);
 $("#bulan").textContent=MF[TM]+" "+TY;$("#rentang").textContent="1 – "+DIM+" "+MN[TM];
 $("#hariKe").textContent="Hari ke-"+TD+" dari "+DIM;$("#sisaHari").textContent=SISA_HARI+" hari tersisa";
 $("#sisa").textContent=rp(sisa);$("#alok").textContent=rp(AL);$("#pg").style.width=Math.min(pct,100)+"%";
 $("#pct").textContent=pct+"% terpakai";$("#saku").textContent=rp(AL);
 const per=Math.max(sisa,0)/Math.max(1,SISA_HARI);
 $("#harian").innerHTML=rp(per)+" <small style='font-weight:500;font-size:11px'>/ hari</small>";
 const st=$("#status");
 if(AL===0){st.className="tag warn";st.textContent="ATUR DULU"}
 else{st.className="tag"+(pct>=90?" bad":pct>=75?" warn":"");st.textContent=pct>=90?"KRITIS":pct>=75?"WASPADA":"AMAN"}
 $("#saran").textContent=AL===0?"Isi uang saku di Pengaturan atau catat pemasukan.":sisa>0?"Hemat "+rp(Math.floor(per*.12/1000)*1000)+"/hari untuk amankan target kosan":"Saldo habis. Tahan pengeluaran sampai akhir bulan.";

 // peringatan kategori terdekat batas
 const hot=[...cats].sort((a,b)=>ratio(b)-ratio(a))[0],hp=pctOf(spent(hot.id),hot.b),A=$("#alert");
 if(hot.b>0&&hp>=S.warn){
  A.style.display="flex";
  A.innerHTML=`<div style="flex:1;min-width:200px"><b>${hot.n} sudah ${hp}% dari batas bulanan${hp>=100?" — terlampaui!":"!"}</b><br><span class="note" style="color:inherit">Masih ada ${SISA_HARI} hari lagi, prioritaskan pos lain sebelum menambah di ${hot.n.toLowerCase()}.</span></div><div class="mini"><div style="display:flex;justify-content:space-between"><span>${rp(spent(hot.id))}</span><b>${rp(hot.b)}</b></div><div class="bar"><i style="width:${Math.min(hp,100)}%;background:var(--warn)"></i></div><b style="color:var(--warnink)">${hp}% terpakai</b></div>`;
 }else{A.style.display="none";A.innerHTML=""}

 $("#npos").textContent=cats.length+" pos aktif";
 $("#cats").innerHTML=cats.map(c=>{const s=spent(c.id),p=pctOf(s,c.b);return`<button class="cat${c.b>0&&c.id===hot.id&&hp>=S.warn?" sel":""}" data-c="${c.id}"><div class="top2"><span style="font-size:18px">${c.ic}</span><span style="background:${c.c}22;color:${c.c}">${p}%</span></div><b>${c.n}</b><small>${c.s}</small><div class="bar"><i style="width:${Math.min(p,100)}%;background:${p>=100?"var(--bad)":c.c}"></i></div><div class="n"><span>${k(s)}</span><span class="note">${k(c.b)}</span></div></button>`}).join("");

 // tren 7 hari terakhir (pengeluaran)
 const dm=dmap(),wk=[...Array(7)].map((_,i)=>new Date(TY,TM,TD-6+i)),vals=wk.map(d=>dm[iso(d)]||0),mx=Math.max(...vals),avg=vals.reduce((a,b)=>a+b,0)/7,mi=mx>0?vals.indexOf(mx):-1,H=170,M1=mx||1;
 $("#rata").textContent="Rata-rata pengeluaran kamu 7 hari terakhir berada di "+rp(avg);
 $("#chart").innerHTML=vals.map((v,i)=>{const h=v?Math.max(4,v/M1*H*.9):2;return`<div class="c${i===mi?" max":""}" style="--h:${h}px"><em>${v?k(v):""}</em><i style="height:${h}px"></i></div>`}).join("")+`<div class="avg" style="bottom:${avg/M1*H*.9}px"></div>`;
 $("#lbl").innerHTML=wk.map((d,i)=>`<span class="${i===mi?"max":""}">${DN[d.getDay()]} (${d.getDate()})</span>`).join("");

 // target menabung
 $("#tgts").innerHTML=targets.length?targets.map(t=>{const p=pctOf(t.v,t.t);return`<div class="tgt"><div class="r"><b>${esc(t.n)}</b><span class="tag" style="background:var(--line);color:var(--ink)">${p}%</span></div>${t.d?`<span class="note">Target: ${fmtMonth(t.d)}</span>`:`<span class="note">Kurang ${rp(t.t-t.v)} lagi!</span>`}<div class="bar"><i style="width:${Math.min(p,100)}%;background:var(--pri)"></i></div><div class="r"><b>${rp(t.v)}</b><span class="note">${rp(t.t)}</span></div></div>`}).join(""):'<p class="note">Belum ada target. Tambahkan di menu Target Menabung.</p>';

 // transaksi terbaru (pengeluaran & pemasukan)
 const recent=sorted().slice(0,5);
 $("#txs").innerHTML=(recent.length?recent.map(x=>{const c=catOf(x),inn=isIn(x);return`<div class="tx"><div class="ic">${inn?"↙":c.ic}</div><div><b>${esc(x.n)}</b><small>${inn?"Pemasukan · "+c.n+" · ":""}${fmtDate(x.d)}</small></div><span class="${inn?"in":"out"}">${inn?"+":"-"}${rp(x.a)}</span><button class="x" data-del="${x.id}" aria-label="Hapus">×</button></div>`}).join(""):'<p class="note">Belum ada transaksi tercatat.</p>')+(S.alok>0?`<div class="tx"><div class="ic">↙</div><div><b>Uang Saku Bulanan</b><small>1 ${MN[TM]}</small></div><span class="in">+${rp(S.alok)}</span></div>`:"");
 $("#cnt").textContent=tx.length+" transaksi tercatat";
 renderLap();renderTrx();renderBud();save();
}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}

// ===== Form catat pengeluaran / pemasukan =====
const dlg=$("#dlg"),F={type:"out"};
function setType(t){F.type=t;
 document.querySelectorAll("#ftype button").forEach(b=>b.classList.toggle("on",b.dataset.t===t));
 $("#f-cat").innerHTML=(t==="in"?incCats:cats).map(c=>`<option value="${c.id}">${c.ic} ${c.n}</option>`).join("");
 $("#f-title").textContent=t==="in"?"Catat pemasukan":"Catat pengeluaran";
 $("#f-name").placeholder=t==="in"?"mis. Kiriman bulanan":"mis. Nasi goreng";
 $("#f-catl").textContent=t==="in"?"Sumber":"Kategori"}
document.querySelectorAll("#ftype button").forEach(b=>b.onclick=()=>setType(b.dataset.t));
function openForm(cat,type){setType(type||"out");$("#f-name").value="";$("#f-amt").value="";$("#f-date").value=TODAY;$("#f-date").max=TODAY;if(cat)$("#f-cat").value=cat;dlg.showModal();$("#f-name").focus()}
document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>openForm(null,"out"));
document.querySelectorAll("[data-add-in]").forEach(b=>b.onclick=()=>openForm(null,"in"));
$("#cancel").onclick=()=>dlg.close();
$("#save").onclick=()=>{const n=$("#f-name").value.trim(),a=+$("#f-amt").value,d=$("#f-date").value||TODAY;
 if(!n||!(a>0)){toast("Isi keterangan dan jumlah dulu");return}
 if(d>TODAY){toast("Tanggal tidak boleh di masa depan");return}
 tx.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),type:F.type,n,c:$("#f-cat").value,a,d,ts:Date.now()});
 dlg.close();render();toast(F.type==="in"?"Pemasukan disimpan":"Pengeluaran disimpan")};
document.addEventListener("click",e=>{const d=e.target.closest("[data-del]");if(d){tx=tx.filter(x=>x.id!==d.dataset.del);render();toast("Transaksi dihapus")}});
$("#cats").onclick=e=>{const c=e.target.closest("[data-c]");if(c)openForm(c.dataset.c,"out")};

// ===== Grafik =====
function series(m,o){let lb=[],v=[],title;const dm=dmap(),f=d=>d.getDate()+" "+MN[d.getMonth()];
 if(m==="week"){const mon=new Date(TY,TM,TD-((NOW.getDay()+6)%7)+o*7),end=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+6);lb=["Sen","Sel","Rab","Kam","Jum","Sab","Min"];v=lb.map((_,i)=>dm[iso(new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i))]||0);title=f(mon)+" – "+f(end)+" "+end.getFullYear()}
 else if(m==="month"){const s=new Date(TY,TM+o,1),n=new Date(s.getFullYear(),s.getMonth()+1,0).getDate();for(let i=1;i<=n;i++){lb.push(i);v.push(dm[iso(new Date(s.getFullYear(),s.getMonth(),i))]||0)}title=MN[s.getMonth()]+" "+s.getFullYear()}
 else{const y=TY+o;lb=MN;v=MN.map((_,mo)=>sum(tx.filter(x=>!isIn(x)&&x.d.startsWith(y+"-"+pad(mo+1)))));title="Tahun "+y}
 return{lb,v,title}}
function draw(c,l,lb,v,H){const mx0=Math.max(...v,0),mx=mx0||1,nz=v.filter(x=>x),av=nz.reduce((a,b)=>a+b,0)/Math.max(1,nz.length),mi=mx0>0?v.indexOf(mx0):-1,dense=lb.length>12,step=dense?5:1;
 c.style.gap=l.style.gap=dense?"3px":"10px";
 c.innerHTML=v.map((x,i)=>{const h=x?Math.max(4,x/mx*H*.9):0;return`<div class="c${i===mi?" max":""}" style="--h:${h}px" title="${lb[i]}: ${rp(x)}"><em>${dense||!x?"":k(x)}</em><i style="height:${h}px"></i></div>`}).join("")+`<div class="avg" style="bottom:${av/mx*H*.9}px"></div>`;
 l.innerHTML=lb.map((x,i)=>`<span class="${i===mi?"max":""}">${i%step===0||i===mi?x:""}</span>`).join("")}
const M={mode:"week",off:0},LIM={week:-104,month:-24,year:-5},cd=$("#cdlg");
function renderM(){const s=series(M.mode,M.off),t=sum(s.v.map(a=>({a}))),nz=s.v.filter(x=>x).length||1,mx=Math.max(...s.v,0);
 $("#mt").textContent=s.title;
 $("#mstats").innerHTML=`<div><small>Total</small><b>${rp(t)}</b></div><div><small>Rata-rata per ${M.mode==="year"?"bulan":"hari"}</small><b>${rp(t/nz)}</b></div><div><small>Tertinggi${mx>0?" ("+s.lb[s.v.indexOf(mx)]+")":""}</small><b>${rp(mx)}</b></div>`;
 draw($("#mchart"),$("#mlbl"),s.lb,s.v,260);
 $("#mnext").disabled=M.off>=0;$("#mprev").disabled=M.off<=LIM[M.mode];
 document.querySelectorAll("#mtabs button").forEach(b=>b.classList.toggle("on",b.dataset.m===M.mode))}
const openM=()=>{cd.showModal();renderM()};
$("#open-chart").onclick=openM;$("#chart").onclick=openM;$("#cclose").onclick=()=>cd.close();
document.querySelectorAll("#mtabs button").forEach(b=>b.onclick=()=>{M.mode=b.dataset.m;M.off=0;renderM()});
$("#mprev").onclick=()=>{M.off--;renderM()};$("#mnext").onclick=()=>{M.off++;renderM()};
$("#mchart").onclick=e=>{const c=e.target.closest(".c");if(c)toast(c.title)};

// ===== Laporan =====
function renderLap(){const s=series("month",0),t=total(),AL=alokTotal(),offs=[-5,-4,-3,-2,-1,0],ms=offs.map(monthTotal);
 $("#lstats").innerHTML=`<div><small>Total pemasukan</small><b>${rp(AL)}</b></div><div><small>Total pengeluaran</small><b>${rp(t)}</b></div><div><small>Sisa</small><b>${rp(AL-t)}</b></div><div><small>Rata-rata pengeluaran per hari</small><b>${rp(t/TD)}</b></div>`;
 $("#lmon").textContent=s.title;draw($("#lc"),$("#ll"),s.lb,s.v,170);
 $("#lcat").innerHTML=[...cats].sort((a,b)=>spent(b.id)-spent(a.id)).map(c=>{const x=spent(c.id),p=pctOf(x,t);return`<div class="kr"><div class="r"><span>${c.ic} ${c.n}</span><b>${rp(x)} · ${p}%</b></div><div class="bar"><i style="width:${p}%;background:${c.c}"></i></div></div>`}).join("");
 const inc=mitx(),rows=[...(S.alok>0?[{ic:"💵",n:"Uang saku bulanan",x:S.alok}]:[]),...incCats.map(c=>({ic:c.ic,n:c.n,x:sum(inc.filter(t=>t.c===c.id))})).filter(r=>r.x>0)];
 $("#lin").innerHTML=rows.length?rows.map(r=>{const p=pctOf(r.x,AL);return`<div class="kr"><div class="r"><span>${r.ic} ${r.n}</span><b>${rp(r.x)} · ${p}%</b></div><div class="bar"><i style="width:${p}%;background:var(--pri)"></i></div></div>`}).join(""):'<p class="note">Belum ada pemasukan bulan ini.</p>';
 draw($("#lc2"),$("#ll2"),offs.map(o=>MN[new Date(TY,TM+o,1).getMonth()]),ms,170)}
$("#exp").onclick=()=>toast("Contoh: ekspor PDF/Excel belum aktif");

// ===== Halaman Transaksi =====
$("#tc").innerHTML='<option value="">Semua transaksi</option>'+cats.map(c=>`<option value="${c.id}">${c.ic} ${c.n}</option>`).join("")+'<option value="in">💰 Semua pemasukan</option>';
$("#tq").oninput=$("#tc").onchange=()=>renderTrx();
function renderTrx(){const q=$("#tq").value.toLowerCase(),f=$("#tc").value,r=sorted().filter(x=>(!q||x.n.toLowerCase().includes(q))&&(!f||(f==="in"?isIn(x):(!isIn(x)&&x.c===f)))),o=sum(r.filter(x=>!isIn(x))),i=sum(r.filter(isIn));
 $("#tsum").textContent=r.length+" transaksi · keluar "+rp(o)+" · masuk "+rp(i);
 $("#tlist").innerHTML=r.length?r.map(x=>{const c=catOf(x),inn=isIn(x);return`<div class="tx"><div class="ic">${inn?"↙":c.ic}</div><div><b>${esc(x.n)}</b><small>${inn?"Pemasukan · ":""}${c.n} · ${fmtDate(x.d)}</small></div><span class="${inn?"in":"out"}">${inn?"+":"-"}${rp(x.a)}</span><button class="x" data-del="${x.id}" aria-label="Hapus">×</button></div>`}).join(""):'<p class="note">Belum ada transaksi.</p>'}

// ===== Budget =====
function renderBud(){const sb=cats.reduce((s,c)=>s+c.b,0),AL=alokTotal(),fr=AL-sb;
 $("#bstats").innerHTML=`<div><small>Total dana bulan ini</small><b>${rp(AL)}</b></div><div><small>Total budget</small><b>${rp(sb)}</b></div><div><small>Belum dialokasikan</small><b style="color:${fr<0?"var(--bad)":"inherit"}">${rp(fr)}</b>${fr<0?"<small>Budget melebihi dana</small>":""}</div><div><small>Terpakai</small><b>${rp(total())}</b></div>`;
 $("#blist").innerHTML=cats.map((c,i)=>{const s=spent(c.id),p=pctOf(s,c.b);return`<div class="br"><div>${c.ic} <b>${c.n}</b><br><small class="note">${c.s}</small></div><div><div class="bar"><i style="width:${Math.min(p,100)}%;background:${p>=100?"var(--bad)":c.c}"></i></div><small class="note">${rp(s)} terpakai · ${c.b>0?(s>c.b?"lebih "+rp(s-c.b):"sisa "+rp(c.b-s))+" ("+p+"%)":"batas belum diatur"}</small></div><input type="number" min="0" step="50000" value="${c.b||""}" placeholder="Batas (Rp)" data-bi="${i}" aria-label="Batas ${c.n}"></div>`}).join("")}
$("#blist").onchange=e=>{const i=e.target.dataset.bi;if(i!==undefined){cats[i].b=Math.max(0,+e.target.value||0);render();toast("Budget diperbarui")}};

// ===== Target menabung =====
const mleft=d=>{if(!d)return 0;const [y,m]=d.split("-").map(Number);return(y-TY)*12+(m-1-TM)};
function renderTgt(){$("#glist").innerHTML=targets.map((t,i)=>{const p=pctOf(t.v,t.t),l=mleft(t.d),s=t.t-t.v;
 return`<div class="card"><div style="display:flex;justify-content:space-between"><b>${esc(t.n)}</b><button class="x" data-gd="${i}" aria-label="Hapus target" style="border:0;background:none;color:var(--mute);font-size:18px">×</button></div><span class="note">${t.d?"Tenggat "+fmtMonth(t.d):"Tanpa tenggat"}</span><div class="big2">${p}%</div><div class="bar"><i style="width:${Math.min(p,100)}%;background:var(--pri)"></i></div><div style="display:flex;justify-content:space-between;font-size:12px"><b>${rp(t.v)}</b><span class="note">${rp(t.t)}</span></div><p class="note" style="margin:8px 0">${s<=0?"Target tercapai 🎉":t.d?(l>0?"Sisihkan "+rp(s/l)+"/bulan ("+l+" bulan lagi)":"Tenggat sudah lewat"):"Kurang "+rp(s)}</p>${s>0?`<div class="flt"><input type="number" min="1" step="10000" placeholder="Setor (Rp)" data-gi="${i}" aria-label="Jumlah setoran"><button class="btn" data-gs="${i}">Setor</button></div>`:""}</div>`}).join("")||'<p class="note">Belum ada target. Tambahkan satu di atas.</p>'}
$("#glist").onclick=e=>{const s=e.target.closest("[data-gs]"),d=e.target.closest("[data-gd]");
 if(s){const i=+s.dataset.gs,a=+$(`[data-gi="${i}"]`).value;if(!(a>0)){toast("Isi jumlah setoran dulu");return}targets[i].v=Math.min(targets[i].t,targets[i].v+a);render();renderTgt();toast("Setoran "+rp(a)+" tersimpan")}
 if(d){targets.splice(+d.dataset.gd,1);render();renderTgt();toast("Target dihapus")}};
$("#gadd").onclick=()=>{const n=$("#gn").value.trim(),a=+$("#gt").value,d=$("#gd").value;if(!n||!(a>0)){toast("Isi nama dan jumlah target dulu");return}
 targets.push({n,d,v:0,t:a});$("#gn").value=$("#gt").value=$("#gd").value="";render();renderTgt();toast("Target ditambahkan")};

// ===== Pengaturan =====
function applyTheme(){S.theme==="auto"?document.documentElement.removeAttribute("data-theme"):document.documentElement.dataset.theme=S.theme}
function applyProfile(){$("#uN").textContent=S.name;$("#uI").textContent=(S.name[0]||"N").toUpperCase()}
function renderSet(){$("#sn").value=S.name;$("#sa").value=S.alok||"";$("#sw").value=S.warn;$("#swv").textContent=S.warn;$("#st").value=S.theme}
$("#sw").oninput=e=>$("#swv").textContent=e.target.value;
$("#ssave").onclick=()=>{S.name=$("#sn").value.trim()||"Nama";S.alok=Math.max(0,+$("#sa").value||0);S.warn=+$("#sw").value;S.theme=$("#st").value;applyProfile();applyTheme();render();toast("Pengaturan disimpan")};
$("#sreset").onclick=()=>{tx=[];render();toast("Semua transaksi dihapus")};

// ===== Navigasi =====
const R={lap:renderLap,trx:renderTrx,bud:renderBud,tgt:renderTgt,set:renderSet};
document.querySelectorAll("aside a:not([data-v])").forEach(a=>a.onclick=e=>e.preventDefault());
document.querySelectorAll("[data-v]").forEach(a=>a.onclick=e=>{e.preventDefault();document.querySelectorAll("aside a").forEach(x=>x.classList.toggle("on",x===a));document.querySelectorAll("main>[id^='v-']").forEach(s=>s.hidden=s.id!=="v-"+a.dataset.v);if(R[a.dataset.v])R[a.dataset.v]();scrollTo(0,0)});

// ===== Mulai =====
load();setType("out");applyTheme();applyProfile();render();

// ===== Jam & tanggal real time =====
function tick(){const n=new Date();
 $("#jam").textContent=DF[n.getDay()]+", "+n.getDate()+" "+MF[n.getMonth()]+" "+n.getFullYear()+" · "+pad(n.getHours())+":"+pad(n.getMinutes())+":"+pad(n.getSeconds());
 if(iso(n)!==TODAY){ // hari/bulan/tahun berganti: hitung ulang semuanya
  setDate();render();renderTgt();if(!$("#v-set").hidden)renderSet();toast("Tanggal diperbarui otomatis")}}
tick();setInterval(tick,1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)tick()});
