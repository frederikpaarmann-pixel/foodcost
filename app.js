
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
const dlabel=s=>{try{return new Intl.DateTimeFormat("de-DE").format(new Date(s+"T12:00:00"))}catch{return s}};
const ulabel=u=>({kg:"kg",g:"g",l:"l",ml:"ml",piece:"Stk.",portion:"Port."}[u]||u);
const blabel=u=>u==="piece"?"Stück":u==="l"?"Liter":"kg";

const startersA=[
["a1","Schweineschnitzel","Beispiel-Lieferant","10001","kg",1,1,"kg",8.9,100],
["a2","Weizenmehl","Beispiel-Lieferant","10002","kg",1,1,"kg",0.9,100],
["a3","Ei","Beispiel-Lieferant","10003","piece",30,1,"piece",7.5,100],
["a4","Paniermehl","Beispiel-Lieferant","10004","kg",1,5,"kg",7.45,100],
["a5","Frittieröl","Beispiel-Lieferant","10005","l",1,10,"l",24,100],
["a6","Pommes TK","Beispiel-Lieferant","10006","kg",1,5,"kg",8,100],
["a7","Blattsalat","Beispiel-Lieferant","10007","kg",1,1,"kg",3.5,90],
["a8","Tomaten","Beispiel-Lieferant","10008","kg",1,1,"kg",3,95],
["a9","Gurke","Beispiel-Lieferant","10009","kg",1,1,"kg",1.8,95],
["a10","Salatdressing","Beispiel-Lieferant","10010","l",1,1,"l",2.5,100],
["a11","Zitrone","Beispiel-Lieferant","10011","piece",1,1,"piece",0.35,100]
];
function toBase(q,u){q=+q||0;return u==="g"||u==="ml"?q/1000:q}
function calcBase(pc,ps,pu,price,bu){
  if(bu==="kg"&&!["kg","g"].includes(pu))return 0;
  if(bu==="l"&&!["l","ml"].includes(pu))return 0;
  if(bu==="piece"&&pu!=="piece")return 0;
  const total=(+pc||0)*toBase(ps,pu);return total>0?(+price||0)/total:0
}
const articles=startersA.map(x=>({id:x[0],name:x[1],supplier:x[2],supplierNo:x[3],baseUnit:x[4],packCount:x[5],packSize:x[6],packUnit:x[7],yieldPct:x[9],prices:[{id:uid("p"),date:today(),packPrice:x[8],basePrice:calcBase(x[5],x[6],x[7],x[8],x[4]),note:"Beispieldaten"}],createdAt:now(),updatedAt:now()}));
const recipes=[
{id:"r1",name:"Beilagensalat",type:"sub",yieldQty:1,yieldUnit:"portion",salePrice:0,target:28,version:1,note:"Beispiel-Unterrezept",ingredients:[
{id:uid("i"),kind:"article",refId:"a7",qty:70,unit:"g"},{id:uid("i"),kind:"article",refId:"a8",qty:40,unit:"g"},{id:uid("i"),kind:"article",refId:"a9",qty:40,unit:"g"},{id:uid("i"),kind:"article",refId:"a10",qty:40,unit:"ml"}],createdAt:now(),updatedAt:now()},
{id:"r2",name:"Schnitzel mit Pommes & Salat",type:"dish",yieldQty:1,yieldUnit:"portion",salePrice:18.9,target:28,version:1,note:"Beispielgericht",ingredients:[
{id:uid("i"),kind:"article",refId:"a1",qty:180,unit:"g"},{id:uid("i"),kind:"article",refId:"a2",qty:20,unit:"g"},{id:uid("i"),kind:"article",refId:"a3",qty:.4,unit:"piece"},{id:uid("i"),kind:"article",refId:"a4",qty:40,unit:"g"},{id:uid("i"),kind:"article",refId:"a5",qty:25,unit:"ml"},{id:uid("i"),kind:"article",refId:"a6",qty:200,unit:"g"},{id:uid("i"),kind:"sub",refId:"r1",qty:1,unit:"portion"},{id:uid("i"),kind:"article",refId:"a11",qty:.125,unit:"piece"}],createdAt:now(),updatedAt:now()}
];
const defaults={settings:{targetCost:28,vat:19},articles,recipes,snapshots:[],versions:[]};
let state=(()=>{try{let r=localStorage.getItem(KEY);return r?Object.assign(clone(defaults),JSON.parse(r)):clone(defaults)}catch{return clone(defaults)}})();
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const A=id=>state.articles.find(x=>x.id===id), R=id=>state.recipes.find(x=>x.id===id);
const latest=a=>a?.prices?.length?[...a.prices].sort((x,y)=>y.date.localeCompare(x.date))[0]:null;
const prev=a=>a?.prices?.length>1?[...a.prices].sort((x,y)=>y.date.localeCompare(x.date))[1]:null;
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
  renderDash();renderArticles();renderRecipes();renderChanges();renderSnaps();
  $("targetCost").value=state.settings.targetCost;$("vat").value=state.settings.vat;
}
function renderDash(){
  $("dashArticles").textContent=state.articles.length;$("dashRecipes").textContent=state.recipes.filter(r=>r.type==="dish").length;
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
  if(!arr.length)arr=[["Aktuell kein dringender Handlungsbedarf","Kritische Kosten und Preisänderungen erscheinen hier.","OK","ok"]];
  $("attention").innerHTML=arr.slice(0,8).map(x=>`<div class="attention"><div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div><i class="badge ${x[3]}">${x[2]}</i></div>`).join("");
}
function renderArticles(){
  let q=$("articleSearch")?.value?.toLowerCase()||"",f=$("articleFilter")?.value||"";
  let list=state.articles.filter(a=>(!q||`${a.name} ${a.supplier} ${a.supplierNo}`.toLowerCase().includes(q))&&(!f||a.baseUnit===f)).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  $("articleList").innerHTML=list.length?list.map(a=>{
    let p=latest(a),p2=prev(a),c=p&&p2&&p2.basePrice?((p.basePrice-p2.basePrice)/p2.basePrice*100):null;
    return `<article class="item card"><div class="top"><div><b>${esc(a.name)}</b><span class="sub">${esc(a.supplier||"Kein Lieferant")} · ${esc(a.supplierNo||"ohne Art.-Nr.")}</span></div><div class="price"><strong>${money(eff(a))}</strong><span class="sub">je 1 ${blabel(a.baseUnit)}</span></div></div><div class="pills"><span class="pill">${money(p?.packPrice||0)} / Gebinde</span><span class="pill">Ausbeute ${pct(a.yieldPct)}</span><span class="pill">${p?dlabel(p.date):"–"}</span>${c!==null?`<span class="pill ${c>0?"bad":"good"}">${c>0?"+":""}${nfmt(c,1)} %</span>`:""}</div><div class="itemactions"><button data-ad="${a.id}">Details</button><button data-ap="${a.id}">Preis aktualisieren</button></div></article>`
  }).join(""):`<div class="empty card"><b>Keine Artikel</b>Filter ändern oder Artikel anlegen.</div>`;
}
function renderRecipes(){
  let q=$("recipeSearch")?.value?.toLowerCase()||"",f=$("recipeFilter")?.value||"";
  let list=state.recipes.filter(r=>(!q||r.name.toLowerCase().includes(q))&&(!f||r.type===f)).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  $("recipeList").innerHTML=list.length?list.map(r=>{
    let c=unitCost(r),rr=rate(r),t=+r.target||state.settings.targetCost,d=changeVsSnap(r);
    return `<article class="item card"><div class="top"><div><b>${esc(r.name)}</b><span class="sub">${r.type==="sub"?"Unterrezept":"Gericht"} · Version ${r.version||1} · ${nfmt(r.yieldQty)} ${ulabel(r.yieldUnit)}</span></div><div class="price"><strong>${money(c)}</strong><span class="sub">je ${ulabel(r.yieldUnit)}</span></div></div><div class="pills">${rr!==null?`<span class="pill ${rr>t?"bad":"good"}">WE ${pct(rr)}</span>`:""}${r.type==="dish"?`<span class="pill">VK ${money(r.salePrice)}</span>`:""}<span class="pill">${r.ingredients.length} Bestandteile</span>${d!==null&&Math.abs(d)>.01?`<span class="pill ${d>0?"bad":"good"}">${d>0?"+":""}${nfmt(d,1)} % seit Freigabe</span>`:""}</div><div class="itemactions"><button data-rd="${r.id}">Öffnen</button><button data-dup="${r.id}">Duplizieren</button></div></article>`
  }).join(""):`<div class="empty card"><b>Keine Rezepte</b>Lege ein Gericht oder Unterrezept an.</div>`;
}
function renderChanges(){
  let ch=state.articles.map(a=>({a,p:latest(a),o:prev(a)})).filter(x=>x.p&&x.o&&Math.abs(x.p.basePrice-x.o.basePrice)>.000001);
  $("up").textContent=ch.filter(x=>x.p.basePrice>x.o.basePrice).length;$("down").textContent=ch.filter(x=>x.p.basePrice<x.o.basePrice).length;
  $("affected").textContent=state.recipes.filter(r=>ch.some(x=>usesArticle(r,x.a.id))).length;
  $("changeList").innerHTML=ch.length?ch.map(x=>{let d=(x.p.basePrice-x.o.basePrice)/x.o.basePrice*100,rs=state.recipes.filter(r=>usesArticle(r,x.a.id));return `<article class="item card"><div class="top"><div><b>${esc(x.a.name)}</b><span class="sub">${money(x.o.basePrice)} → ${money(x.p.basePrice)} / ${blabel(x.a.baseUnit)}</span></div><div class="price"><strong class="${d>0?"bad":"good"}">${d>0?"+":""}${nfmt(d,1)} %</strong><span class="sub">${dlabel(x.p.date)}</span></div></div><div class="pills"><span class="pill">${rs.length} Rezepte betroffen</span>${rs.slice(0,4).map(r=>`<span class="pill">${esc(r.name)}</span>`).join("")}</div></article>`}).join(""):`<div class="empty card"><b>Noch keine Preisänderungen</b>Aktualisiere einen Artikelpreis, um Vergleiche zu sehen.</div>`;
}
function renderSnaps(){
  let list=[...state.snapshots].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  $("snapshotList").innerHTML=list.length?list.map(s=>{let r=R(s.recipeId),d=r&&s.unitCost?((unitCost(r)-s.unitCost)/s.unitCost*100):null;return `<article class="item card"><div class="top"><div><b>${esc(s.recipeName)}</b><span class="sub">${new Date(s.createdAt).toLocaleString("de-DE")} · Version ${s.recipeVersion}</span></div><div class="price"><strong>${money(s.unitCost)}</strong><span class="sub">freigegeben</span></div></div><div class="pills">${d!==null?`<span class="pill ${d>0?"bad":"good"}">aktuell ${d>0?"+":""}${nfmt(d,1)} %</span>`:""}<span class="pill">${s.articlePrices.length} Preise fixiert</span></div><div class="itemactions"><button data-sd="${s.id}">Öffnen</button><button data-del-s="${s.id}">Löschen</button></div></article>`}).join(""):`<div class="empty card"><b>Noch keine Freigabe</b>Öffne ein Rezept und gib die Kalkulation frei.</div>`;
}

$("articleSearch").oninput=renderArticles;$("articleFilter").onchange=renderArticles;$("recipeSearch").oninput=renderRecipes;$("recipeFilter").onchange=renderRecipes;
$("quickArticle").onclick=$("addArticle").onclick=()=>openArticle();
$("quickRecipe").onclick=$("addRecipe").onclick=()=>openRecipe();
$("quickImport").onclick=$("csvImport").onclick=()=>$("csvFile").click();

function openArticle(a=null){
  $("articleDlgTitle").textContent=a?"Artikel bearbeiten":"Artikel anlegen";$("articleId").value=a?.id||"";$("articleName").value=a?.name||"";$("supplier").value=a?.supplier||"";$("supplierNo").value=a?.supplierNo||"";$("baseUnit").value=a?.baseUnit||"kg";$("packCount").value=a?.packCount||1;$("packSize").value=a?.packSize||1;$("packUnit").value=a?.packUnit||"kg";$("packPrice").value=latest(a)?.packPrice||"";$("priceDate").value=latest(a)?.date||today();$("yieldPct").value=a?.yieldPct||100;previewBase();$("articleDlg").showModal()
}
["packCount","packSize","packUnit","packPrice","baseUnit"].forEach(id=>$(id).oninput=previewBase);
function previewBase(){let b=calcBase($("packCount").value,$("packSize").value,$("packUnit").value,$("packPrice").value,$("baseUnit").value);$("basePreview").textContent=b?`${money(b)} / 1 ${blabel($("baseUnit").value)}`:"Einheiten prüfen"}
$("articleForm").onsubmit=e=>{e.preventDefault();let id=$("articleId").value,bu=$("baseUnit").value,pc=+$("packCount").value,ps=+$("packSize").value,pu=$("packUnit").value,pp=+$("packPrice").value,bp=calcBase(pc,ps,pu,pp,bu);if(!bp)return toast("Gebinde und Basiseinheit passen nicht");let vals={name:$("articleName").value.trim(),supplier:$("supplier").value.trim(),supplierNo:$("supplierNo").value.trim(),baseUnit:bu,packCount:pc,packSize:ps,packUnit:pu,yieldPct:+$("yieldPct").value||100,updatedAt:now()};if(id){let a=A(id),old=latest(a);Object.assign(a,vals);if(!old||old.packPrice!==pp||old.date!==$("priceDate").value)a.prices.push({id:uid("p"),date:$("priceDate").value,packPrice:pp,basePrice:bp,note:"Artikel bearbeitet"})}else state.articles.push({id:uid("a"),...vals,prices:[{id:uid("p"),date:$("priceDate").value,packPrice:pp,basePrice:bp,note:"Erstpreis"}],createdAt:now()});save();$("articleDlg").close();render();toast("Artikel gespeichert")};

$("articleList").onclick=e=>{let d=e.target.closest("[data-ad]"),p=e.target.closest("[data-ap]");if(d)showArticle(d.dataset.ad);if(p)openPrice(p.dataset.ap)};
function showArticle(id){let a=A(id),p=latest(a),rs=state.recipes.filter(r=>usesArticle(r,id));$("detailKind").textContent="ARTIKEL";$("detailTitle").textContent=a.name;$("detailBody").innerHTML=`<div class="detailgrid"><div class="box"><span>Grundpreis</span><b>${money(p.basePrice)} / ${blabel(a.baseUnit)}</b></div><div class="box"><span>Nach Ausbeute</span><b>${money(eff(a))} / ${blabel(a.baseUnit)}</b></div><div class="box"><span>Lieferant</span><b>${esc(a.supplier||"–")}</b></div><div class="box"><span>Artikelnummer</span><b>${esc(a.supplierNo||"–")}</b></div></div><small>PREISHISTORIE</small>${[...a.prices].sort((x,y)=>y.date.localeCompare(x.date)).map(x=>`<div class="component"><div><b>${dlabel(x.date)}</b><span>${esc(x.note||"")}</span></div><strong>${money(x.basePrice)} / ${blabel(a.baseUnit)}</strong></div>`).join("")}<div class="pills">${rs.map(r=>`<span class="pill">${esc(r.name)}</span>`).join("")||'<span class="pill">noch nicht verwendet</span>'}</div><div class="actions"><button class="secondary" id="editA">Bearbeiten</button><button class="primary" id="updA">Preis aktualisieren</button></div>`;$("editA").onclick=()=>{$("detailDlg").close();openArticle(a)};$("updA").onclick=()=>{$("detailDlg").close();openPrice(id)};$("detailDlg").showModal()}
function openPrice(id){let a=A(id);$("priceArticleId").value=id;$("priceTitle").textContent=a.name;$("newPackPrice").value=latest(a).packPrice;$("newPriceDate").value=today();$("newPriceNote").value="";previewNew();$("priceDlg").showModal()}
$("newPackPrice").oninput=previewNew;
function previewNew(){let a=A($("priceArticleId").value);if(!a)return;let b=calcBase(a.packCount,a.packSize,a.packUnit,$("newPackPrice").value,a.baseUnit);$("newBasePreview").textContent=`${money(b)} / 1 ${blabel(a.baseUnit)}`}
$("priceForm").onsubmit=e=>{e.preventDefault();let a=A($("priceArticleId").value),pp=+$("newPackPrice").value,bp=calcBase(a.packCount,a.packSize,a.packUnit,pp,a.baseUnit);a.prices.push({id:uid("p"),date:$("newPriceDate").value,packPrice:pp,basePrice:bp,note:$("newPriceNote").value.trim()||"Preisaktualisierung"});a.updatedAt=now();save();$("priceDlg").close();render();toast("Preis aktualisiert")};

let draft=[];
function refOptions(kind,current){let list=kind==="article"?state.articles:state.recipes.filter(r=>r.type==="sub"&&r.id!==$("recipeId").value);return list.sort((a,b)=>a.name.localeCompare(b.name,"de")).map(x=>`<option value="${x.id}" ${x.id===current?"selected":""}>${esc(x.name)}</option>`).join("")}
function unitsFor(i){if(i.kind==="article"){let a=A(i.refId);return a?.baseUnit==="kg"?["g","kg"]:a?.baseUnit==="l"?["ml","l"]:["piece"]}let r=R(i.refId);return r?.yieldUnit==="kg"?["g","kg"]:r?.yieldUnit==="l"?["ml","l"]:r?.yieldUnit==="piece"?["piece"]:["portion"]}
function syncDraft(){qsa(".ingredient").forEach((row,i)=>{let d=draft[i];d.kind=row.querySelector(".ikind").value;d.refId=row.querySelector(".iref").value;d.qty=+row.querySelector(".iqty").value||0;d.unit=row.querySelector(".iunit").value})}
function renderDraft(){let el=$("ingredients");el.innerHTML=draft.map((i,idx)=>{if(!i.refId)i.refId=i.kind==="sub"?state.recipes.find(r=>r.type==="sub")?.id:state.articles[0]?.id;if(!i.unit)i.unit=unitsFor(i)[0];return `<div class="ingredient" data-i="${idx}"><label>Typ<select class="ikind"><option value="article" ${i.kind==="article"?"selected":""}>Artikel</option><option value="sub" ${i.kind==="sub"?"selected":""}>Unterrezept</option></select></label><label>Bestandteil<select class="iref">${refOptions(i.kind,i.refId)}</select></label><label>Menge<input class="iqty" type="number" min="0" step=".001" value="${i.qty||0}"></label><label>Einheit<select class="iunit">${unitsFor(i).map(u=>`<option value="${u}" ${u===i.unit?"selected":""}>${ulabel(u)}</option>`).join("")}</select></label><button type="button" class="remove">✕</button></div>`}).join("");previewRecipe()}
function openRecipe(r=null){$("recipeDlgTitle").textContent=r?"Rezept bearbeiten":"Rezept anlegen";$("recipeId").value=r?.id||"";$("recipeName").value=r?.name||"";$("recipeType").value=r?.type||"dish";$("yieldQty").value=r?.yieldQty||1;$("yieldUnit").value=r?.yieldUnit||"portion";$("salePrice").value=r?.salePrice||"";$("recipeTarget").value=r?.target||state.settings.targetCost;$("recipeNote").value=r?.note||"";draft=clone(r?.ingredients||[]);if(!draft.length&&state.articles.length)draft=[{id:uid("i"),kind:"article",refId:state.articles[0].id,qty:100,unit:state.articles[0].baseUnit==="kg"?"g":state.articles[0].baseUnit==="l"?"ml":"piece"}];dishFields();renderDraft();$("recipeDlg").showModal()}
function dishFields(){qsa(".dishfields").forEach(x=>x.style.display=$("recipeType").value==="dish"?"":"none")}
$("recipeType").onchange=()=>{dishFields();previewRecipe()};$("addIngredient").onclick=()=>{syncDraft();draft.push({id:uid("i"),kind:"article",refId:state.articles[0]?.id,qty:0,unit:"g"});renderDraft()};
$("ingredients").onchange=e=>{let row=e.target.closest(".ingredient");if(!row)return;syncDraft();let d=draft[+row.dataset.i];if(e.target.classList.contains("ikind")){d.kind=e.target.value;d.refId=d.kind==="article"?state.articles[0]?.id:state.recipes.find(r=>r.type==="sub"&&r.id!==$("recipeId").value)?.id;d.unit=unitsFor(d)[0];renderDraft()}else if(e.target.classList.contains("iref")){d.refId=e.target.value;d.unit=unitsFor(d)[0];renderDraft()}else previewRecipe()};
$("ingredients").oninput=()=>{syncDraft();previewRecipe()};$("ingredients").onclick=e=>{let b=e.target.closest(".remove");if(b){syncDraft();draft.splice(+b.closest(".ingredient").dataset.i,1);renderDraft()}};
["yieldQty","yieldUnit","salePrice","recipeTarget"].forEach(id=>$(id).oninput=previewRecipe);
function draftCost(){syncDraft();return draft.reduce((s,i)=>{if(i.kind==="article")return s+aCost(i.refId,i.qty,i.unit);let r=R(i.refId);if(!r)return s;let q=+i.qty||0;if(r.yieldUnit==="kg"&&i.unit==="g")q/=1000;if(r.yieldUnit==="l"&&i.unit==="ml")q/=1000;return s+unitCost(r)*q},0)}
function previewRecipe(){let total=draftCost(),u=total/Math.max(.000001,+$("yieldQty").value||1),net=(+$("salePrice").value||0)/(1+(+state.settings.vat||0)/100),rr=$("recipeType").value==="dish"&&net?u/net*100:null,rec=$("recipeType").value==="dish"?u/((+$("recipeTarget").value||state.settings.targetCost)/100)*(1+(+state.settings.vat||0)/100):null;$("totalPreview").textContent=money(total);$("unitPreview").textContent=money(u);$("ratePreview").textContent=rr===null?"–":pct(rr);$("recommendPreview").textContent=rec===null?"–":money(rec)}
$("recipeForm").onsubmit=e=>{e.preventDefault();syncDraft();let id=$("recipeId").value,vals={name:$("recipeName").value.trim(),type:$("recipeType").value,yieldQty:+$("yieldQty").value||1,yieldUnit:$("yieldUnit").value,salePrice:+$("salePrice").value||0,target:+$("recipeTarget").value||state.settings.targetCost,ingredients:clone(draft),note:$("recipeNote").value.trim(),updatedAt:now()};if(id){let r=R(id);state.versions.push({id:uid("v"),recipeId:id,version:r.version||1,data:clone(r),savedAt:now()});Object.assign(r,vals,{version:(r.version||1)+1})}else state.recipes.push({id:uid("r"),...vals,version:1,createdAt:now()});save();$("recipeDlg").close();render();toast("Rezept gespeichert")};

$("recipeList").onclick=e=>{let d=e.target.closest("[data-rd]"),u=e.target.closest("[data-dup]");if(d)showRecipe(d.dataset.rd);if(u)duplicate(u.dataset.dup)};
function duplicate(id){let r=clone(R(id));r.id=uid("r");r.name+=" – Kopie";r.version=1;r.createdAt=r.updatedAt=now();r.ingredients=r.ingredients.map(i=>({...i,id:uid("i")}));state.recipes.push(r);save();render();toast("Rezept dupliziert")}
function showRecipe(id){let r=R(id),c=unitCost(r),rr=rate(r),s=lastSnap(id),d=s&&s.unitCost?((c-s.unitCost)/s.unitCost*100):null;$("detailKind").textContent=r.type==="sub"?"UNTERREZEPT":"GERICHT";$("detailTitle").textContent=r.name;$("detailBody").innerHTML=`<div class="detailgrid"><div class="box"><span>Gesamtkosten</span><b>${money(rCost(r))}</b></div><div class="box"><span>Kosten je ${ulabel(r.yieldUnit)}</span><b>${money(c)}</b></div>${r.type==="dish"?`<div class="box"><span>Wareneinsatz</span><b>${rr===null?"–":pct(rr)}</b></div><div class="box"><span>Empf. Brutto-VK</span><b>${money(recPrice(r))}</b></div>`:""}</div>${s?`<div class="banner"><span>Letzte Freigabe ${new Date(s.createdAt).toLocaleString("de-DE")}</span><b>${money(s.unitCost)} → ${money(c)} ${d!==null?`(${d>0?"+":""}${nfmt(d,1)} %)`:""}</b></div>`:""}<small>BESTANDTEILE</small>${r.ingredients.map(i=>{let cc=i.kind==="article"?aCost(i.refId,i.qty,i.unit):(()=>{let sr=R(i.refId),q=+i.qty||0;if(sr?.yieldUnit==="kg"&&i.unit==="g")q/=1000;if(sr?.yieldUnit==="l"&&i.unit==="ml")q/=1000;return sr?unitCost(sr)*q:0})();return `<div class="component"><div><b>${esc(i.kind==="article"?A(i.refId)?.name:R(i.refId)?.name)}</b><span>${nfmt(i.qty,3)} ${ulabel(i.unit)} · ${i.kind==="sub"?"Unterrezept":"Artikel"}</span></div><strong>${money(cc)}</strong></div>`}).join("")}<div class="actions"><button class="secondary" id="editR">Bearbeiten</button><button class="primary" id="snapR">Kalkulation freigeben</button></div><div class="actions"><button class="secondary" id="qtyR">Menge hochrechnen</button><button class="secondary" id="dupR">Duplizieren</button></div>`;$("editR").onclick=()=>{$("detailDlg").close();openRecipe(r)};$("snapR").onclick=()=>release(id);$("dupR").onclick=()=>{$("detailDlg").close();duplicate(id)};$("qtyR").onclick=()=>quantity(r);$("detailDlg").showModal()}
function release(id){let r=R(id),used=collectArticles(r);state.snapshots.push({id:uid("s"),recipeId:id,recipeName:r.name,recipeVersion:r.version||1,createdAt:now(),unitCost:unitCost(r),totalCost:rCost(r),salePrice:r.salePrice||0,foodCostRate:rate(r),recipeData:clone(r),articlePrices:used.map(aid=>{let a=A(aid),p=latest(a);return{articleId:aid,articleName:a.name,baseUnit:a.baseUnit,basePrice:p.basePrice,priceDate:p.date}})});save();$("detailDlg").close();render();toast("Kalkulation freigegeben")}
function quantity(r){let wanted=prompt(`Gewünschte Menge in ${ulabel(r.yieldUnit)}:`,r.type==="dish"?"10":String(r.yieldQty*2));if(!wanted)return;let f=(+wanted||0)/Math.max(.000001,+r.yieldQty||1);let lines=r.ingredients.map(i=>`${i.kind==="article"?A(i.refId)?.name:R(i.refId)?.name}: ${nfmt(i.qty*f,3)} ${ulabel(i.unit)}`).join("\n");alert(`${r.name}\n\nWareneinsatz: ${money(rCost(r)*f)}\n\n${lines}`)}

$("snapshotList").onclick=e=>{let d=e.target.closest("[data-sd]"),x=e.target.closest("[data-del-s]");if(d)showSnap(d.dataset.sd);if(x&&confirm("Snapshot löschen?")){state.snapshots=state.snapshots.filter(s=>s.id!==x.dataset.delS);save();render()}};
function showSnap(id){let s=state.snapshots.find(x=>x.id===id),r=R(s.recipeId),cur=r?unitCost(r):null,d=cur!==null&&s.unitCost?((cur-s.unitCost)/s.unitCost*100):null;$("snapTitle").textContent=s.recipeName;$("snapBody").innerHTML=`<div class="banner"><span>Freigegeben ${new Date(s.createdAt).toLocaleString("de-DE")}</span><b>${money(s.unitCost)} je ${ulabel(s.recipeData.yieldUnit)}</b></div><div class="detailgrid"><div class="box"><span>Version</span><b>${s.recipeVersion}</b></div><div class="box"><span>Wareneinsatz damals</span><b>${s.foodCostRate===null?"–":pct(s.foodCostRate)}</b></div><div class="box"><span>VK damals</span><b>${money(s.salePrice)}</b></div><div class="box"><span>Aktuelle Abweichung</span><b>${d===null?"–":`${d>0?"+":""}${nfmt(d,1)} %`}</b></div></div><small>FIXIERTE ARTIKELPREISE</small>${s.articlePrices.map(p=>`<div class="component"><div><b>${esc(p.articleName)}</b><span>${dlabel(p.priceDate)}</span></div><strong>${money(p.basePrice)} / ${blabel(p.baseUnit)}</strong></div>`).join("")}`;$("snapshotDlg").showModal()}

$("saveSettings").onclick=()=>{state.settings.targetCost=+$("targetCost").value||28;state.settings.vat=+$("vat").value||0;save();render();toast("Einstellungen gespeichert")};

function parseCsv(txt){let first=txt.split(/\r?\n/)[0]||"",sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?";":",";function row(line){let o=[],c="",q=false;for(let i=0;i<line.length;i++){let ch=line[i];if(ch=='"'){if(q&&line[i+1]=='"'){c+='"';i++}else q=!q}else if(ch===sep&&!q){o.push(c);c=""}else c+=ch}o.push(c);return o}let lines=txt.replace(/\r/g,"").split("\n").filter(x=>x.trim()),h=row(lines[0]).map(x=>x.trim());return lines.slice(1).map(l=>{let v=row(l),o={};h.forEach((x,i)=>o[x]=v[i]??"");return o})}
function normBase(x){x=String(x).toLowerCase().trim();if(["kg","kilogramm"].includes(x))return"kg";if(["l","liter"].includes(x))return"l";if(["piece","stück","st","stk"].includes(x))return"piece";return""}
function normPack(x){x=String(x).toLowerCase().trim();if(["kg","g","l","ml"].includes(x))return x;if(["piece","stück","st","stk"].includes(x))return"piece";return""}
$("csvFile").onchange=async e=>{let f=e.target.files?.[0];if(!f)return;try{let rows=parseCsv(await f.text()),add=0,upd=0,skip=0;for(let r of rows){let name=(r.name||r.artikelbezeichnung||"").trim(),sup=(r.supplier||r.lieferant||"").trim(),no=(r.supplierNo||r.artikelnummer||"").trim(),bu=normBase(r.baseUnit||r.basiseinheit||""),pc=+String(r.packCount||r.anzahl||1).replace(",","."),ps=+String(r.packSize||r.packungsinhalt||1).replace(",","."),pu=normPack(r.packUnit||r.gebindeeinheit||bu),pp=+String(r.packPrice||r.preis||0).replace(",","."),pd=(r.priceDate||r.preisstand||today()).slice(0,10),bp=calcBase(pc,ps,pu,pp,bu);if(!name||!bp){skip++;continue}let a=state.articles.find(x=>no&&x.supplierNo===no&&x.supplier.toLowerCase()===sup.toLowerCase());if(a){Object.assign(a,{name,supplier:sup,baseUnit:bu,packCount:pc,packSize:ps,packUnit:pu,updatedAt:now()});let p=latest(a);if(!p||p.packPrice!==pp||p.date!==pd)a.prices.push({id:uid("p"),date:pd,packPrice:pp,basePrice:bp,note:"CSV-Import"});upd++}else{state.articles.push({id:uid("a"),name,supplier:sup,supplierNo:no,baseUnit:bu,packCount:pc,packSize:ps,packUnit:pu,yieldPct:100,prices:[{id:uid("p"),date:pd,packPrice:pp,basePrice:bp,note:"CSV-Import"}],createdAt:now(),updatedAt:now()});add++}}save();render();toast(`${add} neu · ${upd} aktualisiert · ${skip} übersprungen`)}catch{alert("CSV konnte nicht verarbeitet werden.")}e.target.value=""};
function download(content,name,type){let b=new Blob([content],{type}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500)}
$("csvTemplate").onclick=()=>download("name;supplier;supplierNo;baseUnit;packCount;packSize;packUnit;packPrice;priceDate\nSchweineschnitzel;Transgourmet;123456;kg;1;5;kg;44,50;2026-09-06\nEi;Transgourmet;654321;piece;30;1;piece;7,50;2026-09-06\n","foodcost-artikel-import.csv","text/csv;charset=utf-8");
$("backupExport").onclick=()=>download(JSON.stringify(state,null,2),`foodcost-backup-${today()}.json`,"application/json");
$("backupImport").onclick=()=>$("backupFile").click();$("backupFile").onchange=async e=>{try{let x=JSON.parse(await e.target.files[0].text());if(!Array.isArray(x.articles)||!Array.isArray(x.recipes))throw 0;if(confirm("Aktuelle Daten durch Backup ersetzen?")){state=x;save();render();toast("Backup importiert")}}catch{alert("Ungültiges Backup.")}e.target.value=""};
$("reset").onclick=()=>{if(confirm("Alle eigenen Daten löschen und Beispieldaten wiederherstellen?")&&confirm("Das kann ohne Backup nicht rückgängig gemacht werden.")){state=clone(defaults);save();render();nav("dashboard")}};

if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(r=>r.update()).catch(()=>{}));
render();
