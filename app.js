
const KEY="foodcost-pro-v1";
const $=id=>document.getElementById(id), qsa=s=>[...document.querySelectorAll(s)];
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=p=>`${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
const today=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const now=()=>new Date().toISOString();
const money=n=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(+n||0);
const nfmt=(n,d=2)=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:d}).format(+n||0);
const pct=n=>`${nfmt(n,1)} %`;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const dlabel=s=>{try{return new Intl.DateTimeFormat("de-DE").format(new Date(s+"T12:00:00"))}catch{return "–"}};
const ulabel=u=>({kg:"kg",g:"g",l:"l",ml:"ml",piece:"Stk.",portion:"Port."}[u]||"–");
const blabel=u=>u==="piece"?"Stück":u==="l"?"Liter":"kg";


function toBase(q,u){q=+q||0;return u==="g"||u==="ml"?q/1000:q}
function calcBase(pc,ps,pu,price,bu){
  if(bu==="kg"&&!["kg","g"].includes(pu))return 0;
  if(bu==="l"&&!["l","ml"].includes(pu))return 0;
  if(bu==="piece"&&pu!=="piece")return 0;
  const total=(+pc||0)*toBase(ps,pu);return total>0?(+price||0)/total:0
}
const defaults={settings:{targetCost:28,vat:19},articles:[],recipes:[],snapshots:[],versions:[]};
let state=clone(defaults);
let storageOK=true,stored=null;
try{
 stored=localStorage.getItem(KEY);
 if(stored){
  let x=JSON.parse(stored);
  if(!Array.isArray(x.articles)||!Array.isArray(x.recipes))throw Error();
  state=Object.assign(clone(defaults),x)
 }
}catch{storageOK=false;alert('Die bisherigen Daten sind nicht lesbar. Bitte den Browser-Speicher erhalten und vor Änderungen das Backup prüfen.')}
function save(){
 if(!storageOK||stored!==localStorage.getItem(KEY)){alert('Stand im Browser geändert oder nicht lesbar. Bitte neu laden.');throw Error('Stand geändert')}
 try{const js=JSON.stringify(state);localStorage.setItem(KEY,js);stored=js}
 catch(e){alert('Speichern fehlgeschlagen. Die letzte gespeicherte Fassung bleibt bestehen.');state=stored?JSON.parse(stored):clone(defaults);throw e}
}
const A=id=>state.articles.find(x=>x.id===id), R=id=>state.recipes.find(x=>x.id===id);
const latest=a=>dateSort(a)[0]??null;
const prev=a=>dateSort(a)[1]??null;
const eff=a=>{let p=latest(a);return p?(+p.basePrice||0)/Math.max(.01,(+a.yieldPct||100)/100):0}
const aCost=(id,q,u)=>{let a=A(id);return a?toBase(q,u)*eff(a):0}
function rCost(r,stack=[]){
  if(!r||stack.includes(r.id))return 0;
  return (r.ingredients||[]).reduce((s,i)=>{
    if(i.kind==="article")return s+aCost(i.refId,i.qty,i.unit);
    let sub=R(i.refId);if(!sub)return s;
    let qty=+i.qty||0;if(sub.yieldUnit==="kg"&&i.unit==="g")qty/=1000;if(sub.yieldUnit==="l"&&i.unit==="ml")qty/=1000;
    return s+rCost(sub,[...stack,r.id])/Math.max(.000001,+sub.yieldQty||1)*qty
  },0)
}
const unitCost=r=>rCost(r)/Math.max(.000001,+r.yieldQty||1);
const rate=r=>{if(r.type!=="dish"||!+r.salePrice)return null;let net=+r.salePrice/(1+(+state.settings.vat||0)/100);return unitCost(r)/net*100}
const recPrice=r=>unitCost(r)/((+r.target||+state.settings.targetCost||28)/100)*(1+(+state.settings.vat||0)/100);
function usesArticle(r,aid,seen=[]){
  if(!r||seen.includes(r.id))return false;
  return (r.ingredients||[]).some(i=>i.kind==="article"?i.refId===aid:usesArticle(R(i.refId),aid,[...seen,r.id]))
}
function collectArticles(r,seen=[]){
  if(!r||seen.includes(r.id))return[];
  return [...new Set((r.ingredients||[]).flatMap(i=>i.kind==="article"?[i.refId]:collectArticles(R(i.refId),[...seen,r.id])))]
}
const lastSnap=id=>[...state.snapshots].filter(s=>s.recipeId===id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]||null;
const changeVsSnap=r=>{let s=lastSnap(r.id);return s&&s.unitCost?((unitCost(r)-s.unitCost)/s.unitCost*100):null};

function toast(t){$("toast").textContent=t;$("toast").classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>$("toast").classList.remove("show"),1800)}
function nav(id){qsa(".page").forEach(x=>x.classList.toggle("active",x.id===id));qsa(".nav").forEach(x=>x.classList.toggle("active",x.dataset.nav===id));window.scrollTo(0,0);render()}
qsa("[data-nav]").forEach(b=>b.onclick=()=>nav(b.dataset.nav));
qsa("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());

function render(){
  updateFilters();renderImportStatus();renderDash();renderArticles();renderRecipes();renderChanges();renderSnaps();
  $("targetCost").value=state.settings.targetCost;$("vat").value=state.settings.vat;
}
function renderDash(){
  $("dashArticles").textContent=active().length;$("dashRecipes").textContent=state.recipes.filter(r=>r.type==="dish").length;
  $("dashSubs").textContent=state.recipes.filter(r=>r.type==="sub").length;$("dashSnaps").textContent=state.snapshots.length;
  let crit=state.recipes.filter(r=>r.type==="dish"&&rate(r)!==null&&rate(r)>(+r.target||state.settings.targetCost)).length;
  let changed=state.recipes.filter(r=>{let c=changeVsSnap(r);return c!==null&&Math.abs(c)>.01}).length;
  $("dashCritical").textContent=crit;$("dashChanged").textContent=changed;
  let arr=[];
  state.recipes.filter(r=>r.type==="dish").forEach(r=>{
    let rr=rate(r),t=+r.target||state.settings.targetCost,c=changeVsSnap(r);
    if(rr!==null&&rr>t)arr.push([r.name,`Wareneinsatz ${pct(rr)} · Ziel ${pct(t)}`,"Prüfen",""]);
    if(c!==null&&c>5)arr.push([r.name,`Kosten seit Freigabe +${nfmt(c,1)} %`,"Preis",""])
  });
  if(!arr.length&&!state.recipes.some(r=>archiveRefs(r).length))arr=[["Aktuell kein dringender Handlungsbedarf","Kritische Kosten und Preisänderungen erscheinen hier.","OK","ok"]];
  $("attention").innerHTML=arr.slice(0,8).map(x=>`<div class="attention"><div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div><i class="badge ${x[3]}">${x[2]}</i></div>`).join("");
}
const precise=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:4}).format(n);
function primaryUnit(u){return u==='piece'?'Stück':u}
function packLabel(a){return nfmt(a.packCount,4)+' × '+nfmt(a.packSize,4)+' '+ulabel(a.packUnit)}

const clean=t=>String(t??'').toLowerCase().replace(/ä/g,'a').replace(/ö/g,'o').replace(/ü/g,'u').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ae/g,'a').replace(/ue/g,'u').replace(/oe/g,'o');
function matches(a,q){
 const short=clean(a.name);
 let keys=short+' '+clean(a.supplier)+' '+clean(a.supplierNo);
 if(short.includes('rinderhackfleisch'))keys+=' hackfleisch rind rinderhack rindfleisch';
 if(/spaghetti|jerelli|fusilli|lasagne|penne|tortellini/.test(short))keys+=' nudeln pasta';
 if(short.includes('spatzle'))keys+=' spaetzle spatzle';
 if(short.includes('mohren')||short.includes('karott'))keys+=' mohren karotten';
 return clean(q).split(/\s+/).every(w=>!w||keys.includes(w));
}
const active=()=>state.articles.filter(a=>!a.archived);
const dateSort=a=>[...(a?.prices||[])].reverse().sort((x,y)=>y.date.localeCompare(x.date));
function archiveRefs(r){return collectArticles(r).map(A).filter(a=>a?.archived)}
function updateFilters(){
 let all=state.articles.filter(a=>!!a.archived===$('showArchive').checked);
 for(const [field,key,title] of [['categoryFilter','category','Alle Warengruppen'],['supplierFilter','supplier','Alle Lieferanten']]){
   const el=$(field),val=el.value;
   const opts=[...new Set(all.map(a=>a[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'))
   el.innerHTML='<option value="">'+title+'</option>'+opts.map(s=>'<option>'+esc(s)+'</option>').join('');
   el.value=opts.includes(val)?val:'';
 }
}
let limit=36;
function renderArticles(){
 const q=$('articleSearch').value,unit=$('articleFilter').value,cat=$('categoryFilter').value,sup=$('supplierFilter').value,arch=$('showArchive').checked;
 let list=state.articles.filter(a=>!!a.archived===arch&&matches(a,q)&&(!unit||a.baseUnit===unit)&&(!cat||cat===a.category)&&(!sup||sup===a.supplier));
 const sort=$('orderBy').value;
 list.sort((a,b)=>(sort==='price'?a.baseUnit.localeCompare(b.baseUnit)||eff(a)-eff(b):sort==='new'?latest(b).date.localeCompare(latest(a).date):0)||a.name.localeCompare(b.name,"de")||a.supplier.localeCompare(b.supplier,"de"));
 $('found').textContent=list.length+' Treffer'+(arch?' im Archiv':'');
 $('more').hidden=list.length<=limit;$('more').textContent='Weitere anzeigen ('+Math.max(0,list.length-limit)+')';
 $('articleList').innerHTML=list.slice(0,limit).map(a=>{
   let p=latest(a),u=primaryUnit(a.baseUnit),cost=eff(a),small=a.baseUnit==='piece'?'':money(cost/10)+' / 100 '+(a.baseUnit==='l'?'ml':'g');
   let costTitle=a.yieldPct<100?'nach Ausbeute':'netto';
   return `<article class="item card">
     <div class="top"><div><b>${esc(a.name)}</b><span class="sub">${esc(a.supplier||'Eigener Artikel')} · ${esc(a.supplierNo||'ohne Nummer')}</span></div><div class="price"><strong>${precise(cost)}</strong><span class="sub">${costTitle} / ${u}</span></div></div>
     <div class="pills"><span class="pill">${dlabel(p.date)}</span><span class="pill">${esc(packLabel(a))} für ${precise(p.packPrice)}</span>${small?'<span class="pill">'+small+'</span>':''}${a.yieldPct<100?'<span class="pill">'+pct(a.yieldPct)+' Ausbeute</span>':''}</div>
     ${a.archived?'<div class="warn">'+esc(a.archiveReason||'Archiviert')+'</div>':''}
     <div class="itemactions"><button data-ad="${a.id}">Details</button>${arch?'<button data-archive="'+a.id+'">Wieder aktivieren</button>':'<button data-ap="'+a.id+'">Preis ändern</button>'}</div>
   </article>`
 }).join('')||'<div class="empty card"><b>Keine Treffer</b>Suche oder Filter ändern.</div>';
}
function changeArchive(id){
 let a=A(id);if(!a)return;
 if(a.archived&&a.supplierNo&&active().some(x=>ident(x)===ident(a)))return alert('Diese Nummer ist schon aktiv. Bitte den aktiven Artikel prüfen.');
 a.archived=!a.archived;a.archiveReason=a.archived?'Manuell archiviert':'';
 save();$('detailDlg').close();render();toast(a.archived?'Ins Archiv verschoben':'Wieder aktiviert')
}
function articleDetails(id){
 const a=A(id),p=latest(a),u=primaryUnit(a.baseUnit),rs=state.recipes.filter(r=>usesArticle(r,id));
 $('detailKind').textContent=a.category||'ARTIKEL';$('detailTitle').textContent=a.name;
 let cells=[['Grundpreis netto',precise(p.basePrice)+' / '+u],['Bei '+pct(a.yieldPct)+' Ausbeute',precise(eff(a))+' / '+u],['Lieferant',a.supplier||'–'],['Artikelnummer',a.supplierNo||'–'],['Gebinde',packLabel(a)],['Nettopreis',precise(p.packPrice)]];
 if(a.partial){cells.push(['Anbruch je Packung',precise(a.partial)],['Anbruch je '+u,precise(a.partial/toBase(a.packSize,a.packUnit))])}
 $('detailBody').innerHTML='<div class="detailgrid">'+cells.map(([k,v])=>'<div class="box"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>').join('')+'</div><p class="hint">'+esc(a.basis||'')+'</p>'+
 '<small>PREISVERLAUF</small>'+dateSort(a).map(x=>'<div class="component"><div><b>'+dlabel(x.date)+'</b><span>'+esc(x.note||'')+'</span></div><strong>'+precise(x.basePrice)+' / '+u+'</strong></div>').join('')+
 '<div class="pills">'+rs.map(r=>'<span class="pill">'+esc(r.name)+'</span>').join('')+'</div><div class="actions"><button class="secondary" id="editA">Bearbeiten</button><button class="primary" id="updA">Preis ändern</button></div><button class="secondary wide" id="archToggle">'+(a.archived?'Wieder aktivieren':'Archivieren')+'</button>';
 $('editA').onclick=()=>{$('detailDlg').close();openArticle(a)};
 $('updA').onclick=()=>{$('detailDlg').close();openPrice(id)};
 $('archToggle').onclick=()=>changeArchive(id);$('detailDlg').showModal()
}
function renderImportStatus(){
 let last=state.lastImport;
 $('lastRun').textContent=last?'Import vom '+dlabel(last.at)+' mit '+last.rows+' Artikeln. '+last.added+' neu, '+last.changed+' aktualisiert, '+last.same+' unverändert, '+last.skipped+' übersprungen und '+last.archived+' archiviert.':'Preise und Rezepte bleiben in diesem Browser. Sichere ein Backup vor dem Wechsel des Geräts.';
 $('goImport').hidden=active().length>0;
 $('archiveCount').textContent=state.articles.filter(a=>a.archived).length;
 $('archAdvice').innerHTML=disclosure('Rezepte mit archivierten Zutaten prüfen',state.recipes.filter(r=>archiveRefs(r).length).map(r=>r.name+' · '+archiveRefs(r).map(a=>a.name).join(', ')),true);
}

function renderRecipes(){
  let q=$("recipeSearch")?.value?.toLowerCase()||"",f=$("recipeFilter")?.value||"";
  let list=state.recipes.filter(r=>(!q||r.name.toLowerCase().includes(q))&&(!f||r.type===f)).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  $("recipeList").innerHTML=list.length?list.map(r=>{
    let c=unitCost(r),rr=rate(r),t=+r.target||state.settings.targetCost,d=changeVsSnap(r);
    return `<article class="item card"><div class="top"><div><b>${esc(r.name)}</b><span class="sub">${r.type==="sub"?"Unterrezept":"Gericht"} · Version ${esc(r.version||1)} · ${nfmt(r.yieldQty)} ${ulabel(r.yieldUnit)}</span></div><div class="price"><strong>${money(c)}</strong><span class="sub">je ${ulabel(r.yieldUnit)}</span></div></div><div class="pills">${rr!==null?`<span class="pill ${rr>t?"bad":"good"}">WE ${pct(rr)}</span>`:""}${r.type==="dish"?`<span class="pill">VK ${money(r.salePrice)}</span>`:""}<span class="pill">${r.ingredients.length} Bestandteile</span>${archiveRefs(r).length?'<span class="pill bad">Archivierte Zutat prüfen</span>':""}${d!==null&&Math.abs(d)>.01?`<span class="pill ${d>0?"bad":"good"}">${d>0?"+":""}${nfmt(d,1)} % seit Freigabe</span>`:""}</div><div class="itemactions"><button data-rd="${r.id}">Öffnen</button><button data-dup="${r.id}">Duplizieren</button></div></article>`
  }).join(""):`<div class="empty card"><b>Keine Rezepte</b>Lege ein Gericht oder Unterrezept an.</div>`;
}
function renderChanges(){
  let ch=active().map(a=>({a,p:latest(a),o:prev(a)})).filter(x=>x.p&&x.o&&Math.abs(x.p.basePrice-x.o.basePrice)>.000001);
  $("up").textContent=ch.filter(x=>x.p.basePrice>x.o.basePrice).length;$("down").textContent=ch.filter(x=>x.p.basePrice<x.o.basePrice).length;
  $("affected").textContent=state.recipes.filter(r=>ch.some(x=>usesArticle(r,x.a.id))).length;
  $("changeList").innerHTML=ch.length?ch.map(x=>{let d=(x.p.basePrice-x.o.basePrice)/x.o.basePrice*100,rs=state.recipes.filter(r=>usesArticle(r,x.a.id));return `<article class="item card"><div class="top"><div><b>${esc(x.a.name)}</b><span class="sub">${precise(x.o.basePrice)} → ${precise(x.p.basePrice)} / ${blabel(x.a.baseUnit)}</span></div><div class="price"><strong class="${d>0?"bad":"good"}">${d>0?"+":""}${nfmt(d,1)} %</strong><span class="sub">${dlabel(x.p.date)}</span></div></div><div class="pills"><span class="pill">${rs.length} Rezepte betroffen</span>${rs.slice(0,4).map(r=>`<span class="pill">${esc(r.name)}</span>`).join("")}</div></article>`}).join(""):`<div class="empty card"><b>Noch keine Preisänderungen</b>Aktualisiere einen Artikelpreis, um Vergleiche zu sehen.</div>`;
}
function renderSnaps(){
  let list=[...state.snapshots].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  $("snapshotList").innerHTML=list.length?list.map(s=>{let r=R(s.recipeId),d=r&&s.unitCost?((unitCost(r)-s.unitCost)/s.unitCost*100):null;return `<article class="item card"><div class="top"><div><b>${esc(s.recipeName)}</b><span class="sub">${new Date(s.createdAt).toLocaleString("de-DE")} · Version ${esc(s.recipeVersion)}</span></div><div class="price"><strong>${money(s.unitCost)}</strong><span class="sub">freigegeben</span></div></div><div class="pills">${d!==null?`<span class="pill ${d>0?"bad":"good"}">aktuell ${d>0?"+":""}${nfmt(d,1)} %</span>`:""}<span class="pill">${s.articlePrices.length} Preise fixiert</span></div><div class="itemactions"><button data-sd="${s.id}">Öffnen</button><button data-del-s="${s.id}">Löschen</button></div></article>`}).join(""):`<div class="empty card"><b>Noch keine Freigabe</b>Öffne ein Rezept und gib die Kalkulation frei.</div>`;
}

$("articleSearch").oninput=()=>{limit=36;renderArticles()};
for(const k of ["articleFilter","categoryFilter","supplierFilter","orderBy","showArchive"])$(k).onchange=()=>{limit=36;if(k==="showArchive")updateFilters();renderArticles()};
$("more").onclick=()=>{limit+=36;renderArticles()};$("recipeSearch").oninput=renderRecipes;$("recipeFilter").onchange=renderRecipes;
$("quickArticle").onclick=$("addArticle").onclick=()=>openArticle();
$("quickRecipe").onclick=$("addRecipe").onclick=()=>openRecipe();
$("firstImport").onclick=$("quickImport").onclick=$("csvImport").onclick=()=>$("csvFile").click();

function openArticle(a=null){$("baseUnit").disabled=!!a;
  $("articleDlgTitle").textContent=a?"Artikel bearbeiten":"Artikel anlegen";$("articleId").value=a?.id||"";$("articleName").value=a?.name||"";$("supplier").value=a?.supplier||"";$("supplierNo").value=a?.supplierNo||"";$("baseUnit").value=a?.baseUnit||"kg";$("packCount").value=a?.packCount||1;$("packSize").value=a?.packSize||1;$("packUnit").value=a?.packUnit||"kg";$("packPrice").value=latest(a)?.packPrice||"";$("priceDate").value=latest(a)?.date||today();$("yieldPct").value=a?.yieldPct||100;previewBase();$("articleDlg").showModal()
}
["packCount","packSize","packUnit","packPrice","baseUnit"].forEach(id=>$(id).oninput=previewBase);
$("baseUnit").onchange=()=>{$("packUnit").value=$("baseUnit").value;previewBase()};
function previewBase(){let b=calcBase($("packCount").value,$("packSize").value,$("packUnit").value,$("packPrice").value,$("baseUnit").value);$("basePreview").textContent=b?`${precise(b)} / 1 ${blabel($("baseUnit").value)}`:"Einheiten prüfen"}
$("articleForm").onsubmit=e=>{
 e.preventDefault();const id=$("articleId").value, a=id?A(id):null, bu=$("baseUnit").value,pc=+$("packCount").value,ps=+$("packSize").value,pu=$("packUnit").value,pp=+$("packPrice").value,bp=calcBase(pc,ps,pu,pp,bu),date=$("priceDate").value;
 if(!Number.isFinite(bp)||bp<=0)return alert("Gebinde und Einheit prüfen.");
 if(date>today()||(a&&date<latest(a).date))return alert("Bitte ein aktuelles Preisdatum eintragen.");
 const vals={name:$("articleName").value.trim(),supplier:$("supplier").value.trim(),supplierNo:$("supplierNo").value.trim(),baseUnit:bu,packCount:pc,packSize:ps,packUnit:pu,yieldPct:+$("yieldPct").value||100,updatedAt:now()};
 if(!vals.name)return alert("Bezeichnung fehlt.");
 if(vals.supplierNo&&active().some(x=>x.id!==id&&ident(x)===ident(vals)))return alert("Diese Artikelnummer ist beim Lieferanten schon vorhanden.");
 const price={id:uid("p"),date,packPrice:pp,basePrice:bp,note:"Manueller Preis",...packInfo(vals)};
 if(a){
   const old=latest(a);
   if(a.packSize!==ps||a.packUnit!==pu||a.packCount!==pc){a.partial=null;a.basis="Manuelles Gebinde"}
   if(old.date!==date||!samePrice(old,price)){a.prices.push(price);a.partial=null}
   Object.assign(a,vals);
 }else state.articles.push({id:uid("a"),...vals,prices:[price],createdAt:now()});
 save();$("articleDlg").close();render();toast("Artikel gespeichert");
};
$("articleList").onclick=e=>{let b=e.target.closest("button");if(!b)return;let d=b.dataset;if(d.ad)articleDetails(d.ad);else if(d.ap)openPrice(d.ap);else if(d.archive)changeArchive(d.archive)};
function openPrice(id){
 let a=A(id);$("priceArticleId").value=id;$("priceTitle").textContent=a.name;$("newPackPrice").value=latest(a).packPrice;$("updatePack").textContent="Preis für "+packLabel(a);$("newPriceDate").value=today();$("newPriceNote").value="";previewNew();$("priceDlg").showModal()
}
$("newPackPrice").oninput=previewNew;
function previewNew(){let a=A($("priceArticleId").value);if(!a)return;let b=calcBase(a.packCount,a.packSize,a.packUnit,$("newPackPrice").value,a.baseUnit);$("newBasePreview").textContent=precise(b)+" / "+blabel(a.baseUnit)}
$("priceForm").onsubmit=e=>{
 e.preventDefault();let a=A($("priceArticleId").value),pp=+$("newPackPrice").value,bp=calcBase(a.packCount,a.packSize,a.packUnit,pp,a.baseUnit),date=$("newPriceDate").value;
 if(!(Number.isFinite(bp)&&bp>0)||date>today()||date<latest(a).date)return alert("Preis und Datum prüfen.");
 if(latest(a).date!==date||latest(a).packPrice!==pp){
   a.prices.push({id:uid("p"),date,packPrice:pp,basePrice:bp,note:$("newPriceNote").value.trim()||"Preis aktualisiert",...packInfo(a)});a.partial=null;a.updatedAt=now();save()
 }
 $("priceDlg").close();render();toast("Preis gespeichert")
};
let draft=[];
function selectComponents(kind,current,q=''){
 const arr=kind==='article'?state.articles.filter(a=>(!a.archived&&matches(a,q))||a.id===current):state.recipes.filter(r=>r.type==='sub'&&r.id!==$('recipeId').value);
 const opts=arr.sort((a,b)=>a.name.localeCompare(b.name,'de')||String(a.supplier).localeCompare(String(b.supplier),'de'));
 return '<option value="">Bitte auswählen</option>'+opts.map(a=>{
    let txt=kind==='article'?(a.archived?'Archiv · ':'')+a.name+' · '+(a.supplier||'Eigener Artikel')+' · '+precise(eff(a))+'/'+primaryUnit(a.baseUnit):a.name+' · '+precise(unitCost(a))+'/'+ulabel(a.yieldUnit);
    return '<option value="'+a.id+'" '+(a.id===current?'selected':'')+'>'+esc(txt)+'</option>'
 }).join('')
}
function allowedUnits(u){return u==='kg'?['g','kg']:u==='l'?['ml','l']:u==='piece'?['piece']:['portion']}
function unitsFor(i){return i.refId?allowedUnits(i.kind==='article'?A(i.refId)?.baseUnit:R(i.refId)?.yieldUnit):[]}
function syncDraft(){
 qsa('.ingredient').forEach((row,i)=>{
  let d=draft[i];d.kind=row.querySelector('.ikind').value;d.refId=row.querySelector('.iref').value;d.qty=+row.querySelector('.iqty').value||0;d.unit=row.querySelector('.iunit').value
 })
}
const blankItem=()=>({id:uid('i'),kind:'article',refId:'',qty:0,unit:''});
function renderDraft(){
 $('ingredients').innerHTML=draft.map((d,i)=>{
   let units=unitsFor(d);if(!d.unit)d.unit=units[0]||'';
   return `<div class="ingredient" data-i="${i}"><label class="ty">Typ<select class="ikind"><option value="article" ${d.kind==='article'?'selected':''}>Artikel</option><option value="sub" ${d.kind==='sub'?'selected':''}>Unterrezept</option></select></label><button type="button" class="remove" aria-label="Bestandteil entfernen">×</button>
    ${d.kind==='article'?'<label class="is">Suche<input type="search" class="iseek" placeholder="Zutat oder Lieferant"></label>':''}
    <label class="ir">Bestandteil<select class="iref" required>${selectComponents(d.kind,d.refId)}</select></label>
    <label class="iq">Menge<input class="iqty" type="number" inputmode="decimal" min="0.001" step="any" required value="${Number(d.qty)||''}"></label>
    <label class="iu">Einheit<select class="iunit" required>${units.map(u=>'<option value="'+u+'" '+(u===d.unit?'selected':'')+'>'+ulabel(u)+'</option>').join('')}</select></label>
    <div class="linecost"></div></div>`
 }).join('');
 previewRecipe()
}
function openRecipe(r=null){
 $('recipeDlgTitle').textContent=r?'Rezept bearbeiten':'Rezept anlegen';$('recipeId').value=r?.id||'';$('recipeName').value=r?.name||'';$('recipeType').value=r?.type||'dish';$('yieldQty').value=r?.yieldQty||1;$('yieldUnit').value=r?.yieldUnit||'portion';$('salePrice').value=r?.salePrice||'';$('recipeTarget').value=r?.target||state.settings.targetCost;$('recipeNote').value=r?.note||'';
 draft=clone(r?.ingredients||[]);if(!draft.length)draft.push(blankItem());dishFields();renderDraft();$('recipeDlg').showModal()
}
function dishFields(){qsa('.dishfields').forEach(el=>el.style.display=$('recipeType').value==='dish'?'':'none')}
$('recipeType').onchange=()=>{dishFields();previewRecipe()};
$('addIngredient').onclick=()=>{syncDraft();draft.push(blankItem());renderDraft();qsa('.ingredient').at(-1).scrollIntoView({block:'center'})};
$('ingredients').onchange=e=>{
 const row=e.target.closest('.ingredient');if(!row)return;
 let d=draft[Number(row.dataset.i)],k=e.target.className,previous=d.unit;syncDraft();
 if(k==='ikind'){d.refId='';d.qty=0;d.unit='';renderDraft();return}
 if(k==='iref'){
    let units=unitsFor(d);if(previous&&!units.includes(previous))d.qty=0;
    d.unit=units.includes(previous)?previous:units[0]||'';
    row.querySelector('.iqty').value=d.qty||'';
    row.querySelector('.iunit').innerHTML=units.map(u=>'<option value="'+u+'" '+(u===d.unit?'selected':'')+'>'+ulabel(u)+'</option>').join('');
 }
 previewRecipe()
};
$('ingredients').oninput=e=>{
 const row=e.target.closest('.ingredient');
 if(e.target.classList.contains('iseek')){
   let d=draft[Number(row.dataset.i)],sel=row.querySelector('.iref');
   sel.innerHTML=selectComponents(d.kind,d.refId,e.target.value);
   return
 }
 if(e.target.classList.contains('iqty'))previewRecipe()
};
$('ingredients').onclick=e=>{let b=e.target.closest('.remove');if(!b)return;syncDraft();draft.splice(+b.closest('.ingredient').dataset.i,1);renderDraft()};
['yieldQty','yieldUnit','salePrice','recipeTarget'].forEach(id=>$(id).oninput=previewRecipe);
function draftCost(){
 syncDraft();let tot=0;
 qsa('.ingredient').forEach((row,i)=>{
  let d=draft[i],a=d.kind==='article'?A(d.refId):R(d.refId),valid=a&&unitsFor(d).includes(d.unit);
  let u=d.kind==='article'?a?.baseUnit:a?.yieldUnit,rate=valid?(d.kind==='article'?eff(a):unitCost(a)):0;
  let c=rate*toBase(d.qty,d.unit);tot+=c;
  row.querySelector('.linecost').innerHTML=valid?'<span>'+(a.archived?'Archiv · ':'')+precise(rate)+' / '+esc(ulabel(u))+'</span><b>'+money(c)+'</b>':'<span>Bestandteil auswählen</span>';
 });return tot
}
function validateRecipe(){
 if(!draft.length||draft.some(d=>!d.refId||d.qty<=0||!unitsFor(d).includes(d.unit)))return 'Bitte jede Zutat und Menge auswählen.';
 if(!$('recipeName').value.trim())return 'Rezeptname fehlt.';
 const id=$('recipeId').value,prior=R(id);
 const referenced=state.recipes.some(r=>r.ingredients.some(d=>d.kind==='sub'&&d.refId===id));
 if(prior&&referenced&&(prior.yieldUnit!==$('yieldUnit').value||$('recipeType').value!=='sub'))return 'Dieses Unterrezept wird verwendet. Einheit und Typ beibehalten oder eine Kopie anlegen.';
 function cycle(r,seen){return !r||seen.includes(r.id)||r.ingredients.some(i=>i.kind==='sub'&&cycle(R(i.refId),[...seen,r.id]))}
 if(draft.some(i=>i.kind==='sub'&&cycle(R(i.refId),[id])))return 'Ein Unterrezept verweist auf sich selbst.';
 return ''
}

function previewRecipe(){let total=draftCost(),u=total/Math.max(.000001,+$("yieldQty").value||1),net=(+$("salePrice").value||0)/(1+(+state.settings.vat||0)/100),rr=$("recipeType").value==="dish"&&net?u/net*100:null,rec=$("recipeType").value==="dish"?u/((+$("recipeTarget").value||state.settings.targetCost)/100)*(1+(+state.settings.vat||0)/100):null;$("totalPreview").textContent=money(total);$("unitPreview").textContent=money(u);$("ratePreview").textContent=rr===null?"–":pct(rr);$("recommendPreview").textContent=rec===null?"–":money(rec)}
$("recipeForm").onsubmit=e=>{e.preventDefault();syncDraft();let problem=validateRecipe();if(problem)return alert(problem);let id=$("recipeId").value,vals={name:$("recipeName").value.trim(),type:$("recipeType").value,yieldQty:+$("yieldQty").value||1,yieldUnit:$("yieldUnit").value,salePrice:+$("salePrice").value||0,target:+$("recipeTarget").value||state.settings.targetCost,ingredients:clone(draft),note:$("recipeNote").value.trim(),updatedAt:now()};if(id){let r=R(id);state.versions.push({id:uid("v"),recipeId:id,version:r.version||1,data:clone(r),savedAt:now()});Object.assign(r,vals,{version:(r.version||1)+1})}else state.recipes.push({id:uid("r"),...vals,version:1,createdAt:now()});save();$("recipeDlg").close();render();toast("Rezept gespeichert")};

$("recipeList").onclick=e=>{let d=e.target.closest("[data-rd]"),u=e.target.closest("[data-dup]");if(d)showRecipe(d.dataset.rd);if(u)duplicate(u.dataset.dup)};
function duplicate(id){let r=clone(R(id));r.id=uid("r");r.name+=" – Kopie";r.version=1;r.createdAt=r.updatedAt=now();r.ingredients=r.ingredients.map(i=>({...i,id:uid("i")}));state.recipes.push(r);save();render();toast("Rezept dupliziert")}
function showRecipe(id){let r=R(id),c=unitCost(r),rr=rate(r),s=lastSnap(id),d=s&&s.unitCost?((c-s.unitCost)/s.unitCost*100):null;$("detailKind").textContent=r.type==="sub"?"UNTERREZEPT":"GERICHT";$("detailTitle").textContent=r.name;$("detailBody").innerHTML=`<div class="detailgrid"><div class="box"><span>Gesamtkosten</span><b>${money(rCost(r))}</b></div><div class="box"><span>Kosten je ${ulabel(r.yieldUnit)}</span><b>${money(c)}</b></div>${r.type==="dish"?`<div class="box"><span>Wareneinsatz</span><b>${rr===null?"–":pct(rr)}</b></div><div class="box"><span>Empf. Brutto-VK</span><b>${money(recPrice(r))}</b></div>`:""}</div>${s?`<div class="banner"><span>Letzte Freigabe ${new Date(s.createdAt).toLocaleString("de-DE")}</span><b>${money(s.unitCost)} → ${money(c)} ${d!==null?`(${d>0?"+":""}${nfmt(d,1)} %)`:""}</b></div>`:""}${archiveRefs(r).length?'<p class="warn">Archivierte Zutaten prüfen. Wähle beim Bearbeiten die aktuelle Zutat und prüfe Menge und Einheit.</p>':""}<small>BESTANDTEILE</small>${r.ingredients.map(i=>{let cc=i.kind==="article"?aCost(i.refId,i.qty,i.unit):(()=>{let sr=R(i.refId),q=+i.qty||0;if(sr?.yieldUnit==="kg"&&i.unit==="g")q/=1000;if(sr?.yieldUnit==="l"&&i.unit==="ml")q/=1000;return sr?unitCost(sr)*q:0})();return `<div class="component"><div><b>${esc(i.kind==="article"?(A(i.refId)?.archived?"Archiv · ":"")+A(i.refId)?.name:R(i.refId)?.name)}</b><span>${nfmt(i.qty,3)} ${ulabel(i.unit)} · ${i.kind==="sub"?"Unterrezept":"Artikel"}</span></div><strong>${money(cc)}</strong></div>`}).join("")}<div class="actions"><button class="secondary" id="editR">Bearbeiten</button><button class="primary" id="snapR">Kalkulation freigeben</button></div><div class="actions"><button class="secondary" id="qtyR">Menge hochrechnen</button><button class="secondary" id="dupR">Duplizieren</button></div>`;$("editR").onclick=()=>{$("detailDlg").close();openRecipe(r)};$("snapR").onclick=()=>release(id);$("dupR").onclick=()=>{$("detailDlg").close();duplicate(id)};$("qtyR").onclick=()=>quantity(r);$("detailDlg").showModal()}
function release(id){let r=R(id),used=collectArticles(r);if(archiveRefs(r).length)return alert("Bitte vor der Freigabe die archivierten Zutaten im Rezept ersetzen oder reaktivieren.");state.snapshots.push({id:uid("s"),recipeId:id,recipeName:r.name,recipeVersion:r.version||1,createdAt:now(),unitCost:unitCost(r),totalCost:rCost(r),salePrice:r.salePrice||0,foodCostRate:rate(r),recipeData:clone(r),articlePrices:used.map(aid=>{let a=A(aid),p=latest(a);return{articleId:aid,articleName:a.name,baseUnit:a.baseUnit,basePrice:p.basePrice,priceDate:p.date}})});save();$("detailDlg").close();render();toast("Kalkulation freigegeben")}
function quantity(r){let wanted=prompt(`Gewünschte Menge in ${ulabel(r.yieldUnit)}:`,r.type==="dish"?"10":String(r.yieldQty*2));if(!wanted)return;let amount=numberDE(wanted);if(!(amount>0))return alert("Bitte eine positive Menge eingeben.");let f=amount/Math.max(.000001,+r.yieldQty||1);let lines=r.ingredients.map(i=>`${i.kind==="article"?(A(i.refId)?.archived?"Archiv · ":"")+A(i.refId)?.name:R(i.refId)?.name}: ${nfmt(i.qty*f,3)} ${ulabel(i.unit)}`).join("\n");alert(`${r.name}\n\nWareneinsatz: ${money(rCost(r)*f)}\n\n${lines}`)}

$("snapshotList").onclick=e=>{let d=e.target.closest("[data-sd]"),x=e.target.closest("[data-del-s]");if(d)showSnap(d.dataset.sd);if(x&&confirm("Snapshot löschen?")){state.snapshots=state.snapshots.filter(s=>s.id!==x.dataset.delS);save();render()}};
function showSnap(id){let s=state.snapshots.find(x=>x.id===id),r=R(s.recipeId),cur=r?unitCost(r):null,d=cur!==null&&s.unitCost?((cur-s.unitCost)/s.unitCost*100):null;$("snapTitle").textContent=s.recipeName;$("snapBody").innerHTML=`<div class="banner"><span>Freigegeben ${new Date(s.createdAt).toLocaleString("de-DE")}</span><b>${money(s.unitCost)} je ${ulabel(s.recipeData.yieldUnit)}</b></div><div class="detailgrid"><div class="box"><span>Version</span><b>${esc(s.recipeVersion)}</b></div><div class="box"><span>Wareneinsatz damals</span><b>${s.foodCostRate===null?"–":pct(s.foodCostRate)}</b></div><div class="box"><span>VK damals</span><b>${money(s.salePrice)}</b></div><div class="box"><span>Aktuelle Abweichung</span><b>${d===null?"–":`${d>0?"+":""}${nfmt(d,1)} %`}</b></div></div><small>FIXIERTE ARTIKELPREISE</small>${s.articlePrices.map(p=>`<div class="component"><div><b>${esc(p.articleName)}</b><span>${dlabel(p.priceDate)}</span></div><strong>${precise(p.basePrice)} / ${blabel(p.baseUnit)}</strong></div>`).join("")}`;$("snapshotDlg").showModal()}

$("saveSettings").onclick=()=>{state.settings.targetCost=+$("targetCost").value||28;state.settings.vat=+$("vat").value||0;save();render();toast("Einstellungen gespeichert")};


function normBase(x){x=String(x).toLowerCase().trim();if(["kg","kilogramm"].includes(x))return"kg";if(["l","liter"].includes(x))return"l";if(["piece","stück","st","stk"].includes(x))return"piece";return""}
function normPack(x){x=String(x).toLowerCase().trim();if(["kg","g","l","ml"].includes(x))return x;if(["piece","stück","st","stk"].includes(x))return"piece";return""}

// Derselbe Artikel wird über Lieferant und Nummer gefunden. Alte Rezeptverweise bleiben bestehen.
const ident=a=>JSON.stringify([String(a.supplier||'').trim().normalize('NFC').toLowerCase(),String(a.supplierNo||'').trim()]);
const samePrice=(p,d)=>p&&Math.abs(p.basePrice-d.basePrice)<1e-9&&Math.abs(p.packPrice-d.packPrice)<1e-9;
const packInfo=a=>({packCount:a.packCount,packSize:a.packSize,packUnit:a.packUnit,baseUnit:a.baseUnit});
function buildPlan(lines,hideOld,replaceSame){
 const incoming=new Map(),copy=clone(state),newArticles=copy.articles,details=[],skip=[],conflicts=[],moved=[],affected=new Set();
 let added=0,changed=0,same=0,units=0,earlier=0;
 for(const d of lines){
   const key=ident(d),prior=incoming.get(key);
   if(prior&&prior.date===d.date&&(!samePrice(prior,d)||prior.baseUnit!==d.baseUnit||prior.packSize!==d.packSize||prior.packCount!==d.packCount||prior.packUnit!==d.packUnit||prior.partial!==d.partial))formatError('Widersprüchliche Zeilen '+prior.number+' und '+d.number+' für '+d.name+'.');
   if(!prior||prior.date<d.date)incoming.set(key,d)
 }
 function archive(a,why){
   a.archived=true;a.archiveReason=why;moved.push(a.name+' · '+why);
   for(const r of state.recipes)if(usesArticle(r,a.id))affected.add(r.name);
 }
 const index=new Map()
 for(const a of newArticles){
   if(a.archived||!a.supplierNo)continue;
   const k=ident(a);
   if(index.has(k)&&incoming.has(k))formatError('Doppelter Artikel im Bestand: '+a.name+'. Bitte einen der beiden Artikel archivieren.');
   index.set(k,a)
 }
 for(const [key,d] of incoming){
   let a=index.get(key),p=a?latest(a):null;
   if(p&&p.date>d.date){earlier++;skip.push(d.name+' · neuerer Preis vom '+dlabel(p.date));continue}
   const diff=a&&a.baseUnit!==d.baseUnit;
   const priceMatch=a&&samePrice(p,d)&&!diff&&a.packUnit===d.packUnit&&a.packCount===d.packCount&&a.packSize===d.packSize;
   if(p&&p.date===d.date&&!priceMatch){
     conflicts.push(d.name+' · '+d.supplier+' · '+precise(p.basePrice)+' / '+blabel(a.baseUnit)+' → '+precise(d.basePrice)+' / '+blabel(d.baseUnit));
     if(!replaceSame)continue
   }
   if(diff){
     archive(a,'Einheit von '+blabel(a.baseUnit)+' auf '+blabel(d.baseUnit)+' geändert');
     units++;a=null;p=null;
   }
   let price={id:uid('p'),date:d.date,basePrice:d.basePrice,packPrice:d.packPrice,note:'Dateiimport',...packInfo(d)};
   if(!a){
     a={id:uid('a'),yieldPct:100,createdAt:now(),prices:[],updatedAt:now()};
     newArticles.push(a);added++;details.push(d.name+' · '+d.supplier+' · '+precise(d.basePrice)+' / '+blabel(d.baseUnit));
   }else if(priceMatch&&p.date===d.date&&a.name===d.name&&a.partial===d.partial&&a.category===d.category&&a.basis===d.basis){same++; continue}
   else {
     changed++;
     if(!priceMatch)details.push(d.name+' · '+d.supplier+' · '+precise(p?.basePrice)+' → '+precise(d.basePrice)+' / '+blabel(d.baseUnit));
   }
   if(!priceMatch||p?.date!==d.date)a.prices.push(price);
   Object.assign(a,{...packInfo(d),name:d.name,supplier:d.supplier,supplierNo:d.supplierNo,category:d.category||a.category||'',basis:d.basis,partial:d.partial,updatedAt:now(),imported:true});
 }
 if(hideOld){
  for(const a of newArticles){
    if(a.archived||incoming.has(ident(a)))continue;
    const v1=a.supplier==='Transgourmet'&&a.prices?.length&&a.prices.every(p=>p.note==='CSV-Import'&&p.date==='2026-06-17');
    const demo=a.supplier==='Beispiel-Lieferant'&&a.prices?.length===1&&a.prices[0].note==='Beispieldaten';
    if(v1||demo)archive(a,demo?'Beispielartikel':'Juni-Import, nicht in der neuen Liste')
  }
 }
 copy.lastImport={at:today(),rows:incoming.size,added,changed,same,skipped:earlier+(replaceSame?0:conflicts.length),archived:moved.length};
 return {copy,added,changed,same,earlier,details,moved,affected:[...affected],skip,conflicts,units,total:incoming.size,duplicates:lines.length-incoming.size,active:newArticles.filter(a=>!a.archived).length}
}
let pendingRows=null,plan=null,initialState='';
function disclosure(title,arr,warning=false){
 return !arr.length?'':'<details class="fold'+(warning?' warn':'')+'"><summary>'+esc(title)+' ('+arr.length+')</summary><div>'+arr.map(v=>'<p>'+esc(v)+'</p>').join('')+'</div></details>'
}
function previewPlan(){
 plan=buildPlan(pendingRows,$('hideLegacy').checked,$('sameDay').checked);
 let p=plan;
 $('sameDayBox').hidden=!p.conflicts.length;
 $('counts').innerHTML='<div class="detailgrid">'+[[p.total,'Artikel in der Datei'],[p.active,'Aktiv nach Import'],[p.added,'Neu angelegt'],[p.changed,'Aktualisiert'],[p.same,'Unverändert'],[p.copy.lastImport.skipped,'Übersprungen']].map(([n,l])=>'<div class="box"><span>'+l+'</span><b>'+n+'</b></div>').join('')+'</div>';
 $('importNotes').innerHTML=(p.units?'<p class="warn">'+p.units+' Einheiten ändern sich. Alte Artikel bleiben für vorhandene Rezepte im Archiv. Prüfe dort die Mengen.</p>':'')+(p.duplicates?'<p>'+p.duplicates+' doppelte oder ältere Dateizeilen zusammengefasst.</p>':'')+disclosure('Rezepte mit archivierten Zutaten prüfen',p.affected,true)+disclosure('Abweichender Preis am gleichen Tag',p.conflicts,true)+disclosure('Aktuellerer Preis vorhanden',p.skip)+disclosure('Ins Archiv',p.moved)+disclosure('Neue und geänderte Preise',p.details);
 $('applyImport').disabled=!(p.added+p.changed+p.moved.length)
}
$('hideLegacy').onchange=$('sameDay').onchange=previewPlan;
$('csvFile').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 try{
  if(!storageOK||localStorage.getItem(KEY)!==stored)formatError('Bitte zuerst neu laden und den Datenbestand prüfen.');initialState=stored;pendingRows=await loadPrices(file);
  $('sameDay').checked=false;
  $('hideLegacy').checked=pendingRows.length>100&&pendingRows.some(d=>d.category)&&pendingRows.some(d=>d.supplier==='Transgourmet');
  $('importName').textContent=file.name;
  previewPlan();$('importDlg').showModal();$('importDlg').querySelector('.modal').scrollTop=0;
 }catch(error){plan=null;alert('Import gestoppt.\n'+error.message)}
}
$('applyImport').onclick=()=>{
 if(!plan)return;
 if(localStorage.getItem(KEY)!==initialState)return alert('Der Datenbestand hat sich geändert. Bitte neu laden.');
 try{localStorage.setItem(KEY,JSON.stringify(plan.copy))}catch{return alert('Speicher voll. Der bisherige Stand bleibt erhalten.')}
 stored=localStorage.getItem(KEY);state=plan.copy;let result=plan.copy.lastImport;pendingRows=plan=null;$('importDlg').close();
 $('articleSearch').value=$('articleFilter').value=$('categoryFilter').value=$('supplierFilter').value='';$('showArchive').checked=false;
 nav('articles');toast(result.added+' neu, '+result.changed+' aktualisiert, '+result.archived+' archiviert');
}
$('previewBackup').onclick=()=>$('backupExport').click();
function restoreData(x){
 if(!x||!Array.isArray(x.articles)||!Array.isArray(x.recipes)||!x.settings||!Array.isArray(x.snapshots)||!Array.isArray(x.versions))throw Error('Backup unvollständig');
 const ids=new Set(),validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]+$/.test(s);
 for(let a of [...x.articles,...x.recipes,...x.snapshots]){
   if(!validId(a.id)||ids.has(a.id))throw Error('Ungültige oder doppelte Kennung');ids.add(a.id)
 }
 for(let a of x.articles){
   if(typeof a.name!=='string'||!['kg','l','piece'].includes(a.baseUnit)||!Array.isArray(a.prices)||!a.prices.length||a.prices.some(p=>!priceDay(p.date)||typeof p.date!=='string'||!Number.isFinite(p.basePrice)))throw Error('Fehler im Artikelstamm')
 }
 for(let r of x.recipes)if(typeof r.name!=='string'||!['kg','l','portion','piece'].includes(r.yieldUnit)||!Array.isArray(r.ingredients)||r.ingredients.some(i=>!validId(i.refId)||!ids.has(i.refId)||!Number.isFinite(i.qty)||!['g','kg','ml','l','piece','portion'].includes(i.unit)))throw Error('Rezeptverweis fehlt');
 for(let s of x.snapshots)if(!s.recipeData||!Array.isArray(s.articlePrices)||s.articlePrices.some(p=>!['kg','l','piece'].includes(p.baseUnit)))throw Error('Ungültige Freigabe')
 if(localStorage.getItem(KEY)!==stored)throw Error('Stand im Browser geändert. Bitte neu laden.');
 if(!confirm('Den aktuellen Bestand durch das gewählte Backup ersetzen?'))return;
 localStorage.setItem(KEY,JSON.stringify(x));stored=localStorage.getItem(KEY);storageOK=true;state=x;nav('dashboard');toast('Backup geladen')
}

function download(content,name,type){let b=new Blob([content],{type}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500)}
$("csvTemplate").onclick=()=>download("\uFEFFname;supplier;supplierNo;baseUnit;packCount;packSize;packUnit;packPrice;priceDate;category;basis;partial\r\n","FoodCost_Vorlage.csv","text/csv;charset=utf-8");
$("backupExport").onclick=()=>download(storageOK?JSON.stringify(state,null,2):(stored||""),"FoodCost_Backup_"+today()+".json","application/json");
$("backupImport").onclick=()=>$("backupFile").click();
$("backupFile").onchange=async e=>{let f=e.target.files?.[0];e.target.value="";if(!f)return;try{restoreData(JSON.parse(await f.text()))}catch(err){alert("Backup nicht geladen. "+err.message)}};
$("reset").onclick=()=>{if(confirm("Alle Daten auf diesem Gerät löschen?")&&confirm("Hast du ein externes Backup? Diesen Schritt kannst du sonst nicht rückgängig machen.")){state=clone(defaults);save();nav("dashboard")}};

if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{}));
render();
