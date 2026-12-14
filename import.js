"use strict";
// Die Datei bleibt im Browser. Nur die Datenspalten des Blatts Zutaten werden eingelesen.
const formatError=msg=>{throw new Error(msg)};
const textDecoder=new TextDecoder('utf-8');
const numberDE=v=>{
  const s=String(v??'').trim().replace(/\s|€/g,"");
  if(!s)return NaN;
  if(/^\d{1,3}(\.\d{3})+,\d+$/.test(s))return Number(s.replaceAll('.','').replace(',','.'));
  if(!/^\d+([.,]\d+)?$/.test(s))return NaN;
  return Number(s.replace(',','.'));
};
function priceDay(v,mac=false){
 const s=String(v??'').trim();
 let iso=s;
 if(/^\d{5}(?:\.0*)?$/.test(s))iso=new Date((Number(s)-(mac?24107:25569))*86400000).toISOString().slice(0,10);
 else if(/^\d{4}-\d{2}-\d{2}T/.test(s))iso=s.slice(0,10);
 else if(/^\d{1,2}[./]\d{1,2}[./]\d{4}$/.test(s)){
   let [d,m,y]=s.split(/[./]/); iso=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
 }
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return "";
 let time=Date.parse(iso+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===iso?iso:''
}
function csvMatrix(text){
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const first=text.split('\n')[0],sep=first.includes(';')?';':first.includes('\t')?'\t':',';
 let rows=[],row=[],cell='',quote=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++}else quote=!quote}
  else if(!quote&&(c===sep||c==='\n')){
    row.push(cell);cell='';if(c==='\n'){rows.push(row);row=[]}
  }else cell+=c;
 }
 if(quote)formatError('CSV mit unvollständigem Textfeld.');
 if(row.length||cell)rows.push([...row,cell]);return rows;
}
// Minimaler, schreibgeschützter ZIP-Leser für unverschlüsselte XLSX-Dateien.
function xlsxArchive(data){
 const bytes=new Uint8Array(data),view=new DataView(data);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 let p=bytes.length-22;
 while(p>=Math.max(0,bytes.length-65558)&&u32(p)!==0x06054b50)p--;
 if(p<0||u32(p)!==0x06054b50)formatError('Keine lesbare XLSX-Datei.');
 const n=u16(p+10),entries=new Map();
 if(n>2000)formatError('Zu viele Einträge in der Excel-Datei.');
 p=u32(p+16);
 for(let i=0;i<n;i++){
   if(u32(p)!==0x02014b50)formatError('Excel-Datei unvollständig.');
   let l=u16(p+28),path=textDecoder.decode(bytes.slice(p+46,p+46+l));
   entries.set(path,{offset:u32(p+42),len:u32(p+20),size:u32(p+24),type:u16(p+10),crc:u32(p+16)});
   p+=46+l+u16(p+30)+u16(p+32);
 }
 const lut=Array.from({length:256},(_,j)=>{for(let k=0;k<8;k++)j=(j&1)?(0xedb88320^(j>>>1)):j>>>1;return j>>>0});
 return async(path,optional=false)=>{
   const e=entries.get(path);
   if(!e){if(optional)return null;formatError('In der Excel-Datei fehlt ein benötigter Bestandteil.')}
   const o=e.offset, start=o+30+u16(o+26)+u16(o+28);
   if(u32(o)!==0x04034b50||e.size>16000000||start+e.len>bytes.length)formatError('Ungültiger oder zu großer Excel-Inhalt.');
   let raw=bytes.slice(start,start+e.len);
   if(e.type===8){
     let dec;try{dec=new DecompressionStream('deflate-raw')}catch{formatError('Dieser Browser unterstützt kein XLSX. Bitte die CSV-Datei wählen.')}
     const reader=new Blob([raw]).stream().pipeThrough(dec).getReader();raw=new Uint8Array(e.size);let used=0;
     for(;;){let x=await reader.read();if(x.done)break;if(used+x.value.length>e.size){await reader.cancel();formatError('Fehler beim Entpacken.')}raw.set(x.value,used);used+=x.value.length}
     if(used!==e.size)formatError('Unvollständige Excel-Daten.');
   }else if(e.type!==0)formatError('Bitte eine unverschlüsselte Excel-Datei oder CSV wählen.');
   let crc=-1;for(const b of raw)crc=(crc>>>8)^lut[(crc^b)&255];
   if(((crc^-1)>>>0)!==e.crc)formatError('Beschädigte Excel-Datei.');
   let t=textDecoder.decode(raw);if(/<!DOCTYPE|<!ENTITY/i.test(t))formatError('Unzulässiges XML.');
   let xml=new DOMParser().parseFromString(t,'application/xml');
   if(xml.getElementsByTagName('parsererror').length)formatError('Fehler beim Lesen der Tabelle.');
   return xml;
 }
}
const tags=(node,name)=>Array.from(node?.getElementsByTagNameNS('*',name)||[]);
const content=node=>tags(node,'t').map(t=>t.textContent).join('');
async function excelRows(data){
 let get=xlsxArchive(data),book=await get('xl/workbook.xml'),refs=await get('xl/_rels/workbook.xml.rels');
 const sheet=tags(book,'sheet').find(n=>n.getAttribute('name')==='Zutaten');
 if(!sheet)formatError('Das Tabellenblatt „Zutaten“ fehlt. Bitte die FoodCost-Vorlage benutzen.');
 const rel=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
 const file=tags(refs,'Relationship').find(t=>t.getAttribute('Id')===rel)?.getAttribute('Target')||'';
 const path=file.startsWith('/')?file.substring(1):'xl/'+file.replace(/^\.\//,'');
 if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))formatError('Tabellenblatt nicht lesbar.');
 const mac=['1','true'].includes(tags(book,'workbookPr')[0]?.getAttribute('date1904'));
 const strings=tags(await get('xl/sharedStrings.xml',true),'si').map(content);
 const xml=await get(path),rows=[];
 for(const raw of tags(xml,'row')){
   let no=Number(raw.getAttribute('r'));if(no>10000)formatError('Tabelle zu groß. Bitte Leerzeilen entfernen.');
   let row=[];
   for(const c of tags(raw,'c')){
     let key=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];if(!key||key.length>2)continue;
     let j=0;for(let ch of key)j=j*26+ch.charCodeAt(0)-64;
     let val=tags(c,'v')[0]?.textContent??'',t=c.getAttribute('t');
     if(t==='s')val=strings[Number(val)]??'';
     if(t==='inlineStr')val=content(c);
     row[j-1]=val;
   }
   if(no>0)rows[no-1]=row;
 }
 return readMatrix(rows,mac);
}
function readMatrix(matrix,mac=false){
 const aliases={name:['zutat','name','artikelbezeichnung'],supplier:['lieferant','supplier'],supplierNo:['artikel-nr.','supplierno','artikelnummer'],baseUnit:['einheit','baseunit','basiseinheit'],packCount:['anzahl','packcount'],packSize:['inhalt je','packsize','packungsinhalt'],packUnit:['packunit','gebindeeinheit'],packPrice:['gebinde netto','packprice','preis'],priceDate:['preisstand','pricedate'],category:['warengruppe','category'],basis:['preisbasis','basis'],partial:['anbruch netto','partial']};
 const h=matrix.findIndex(r=>r?.some(x=>aliases.name.includes(String(x).trim().toLowerCase())));
 if(h<0||h>15)formatError('Kopfzeile fehlt. Bitte die FoodCost-Vorlage verwenden.');
 const columns=matrix[h].map(x=>String(x).trim().toLowerCase());
 const idx={};for(const [k,n] of Object.entries(aliases)){
   idx[k]=columns.findIndex(x=>n.includes(x));
   if(idx[k]<0&&!['packUnit','basis','category','partial'].includes(k))formatError('Spalte fehlt: '+n[0]);
 }
 let data=[],errors=[];
 for(let j=h+1;j<matrix.length;j++){
  const row=matrix[j];if(!row)continue;
  const get=k=>String(row[idx[k]]??'').trim();
  if(!['name','supplier','supplierNo','packCount','packSize','packPrice','priceDate'].some(k=>get(k)))continue;
  let name=get('name'),supplier=get('supplier'),supplierNo=get('supplierNo'),baseUnit=normBase(get('baseUnit')),packCount=numberDE(get('packCount')),packSize=numberDE(get('packSize')),packUnit=normPack(get('packUnit')||baseUnit),packPrice=numberDE(get('packPrice')),date=priceDay(get('priceDate'),mac),partial=get('partial')?numberDE(get('partial')):null;
  let basePrice=calcBase(packCount,packSize,packUnit,packPrice,baseUnit);
  let error=(!name||!supplier||!supplierNo)?'Zutat, Lieferant oder Artikelnummer fehlt':!date?'Preisdatum fehlt oder ist ungültig':date>today()?'Preisdatum liegt in der Zukunft':!baseUnit||!packUnit?'Einheit fehlt':![packCount,packSize,packPrice,basePrice].every(n=>Number.isFinite(n)&&n>0)?'Preis, Inhalt oder Einheiten prüfen':partial!==null&&!(partial>0&&Number.isFinite(partial))?'Anbruchpreis prüfen':'';
  if(error)errors.push('Zeile '+(j+1)+' · '+name+' · '+error);
  else data.push({name,supplier,supplierNo,baseUnit,packCount,packSize,packUnit,packPrice,date,basePrice,category:get('category'),basis:get('basis'),partial,number:j+1});
 }
 if(errors.length)formatError(errors.slice(0,5).join('\n')+(errors.length>5?'\nWeitere Fehler: '+(errors.length-5):'')+'\nEs wurde nichts importiert.');
 if(!data.length)formatError('Keine Artikel gefunden.');
 return data;
}
async function loadPrices(file){
 if(file.size>10000000)formatError('Bitte eine Datei unter 10 MB wählen.');
 if(/\.xlsx$/i.test(file.name))return await excelRows(await file.arrayBuffer());
 if(!/\.csv$/i.test(file.name))formatError('Bitte XLSX oder CSV wählen.');
 let s=await file.text();if(s.includes('\uFFFD'))formatError('CSV bitte mit UTF-8-Kodierung speichern.');
 return readMatrix(csvMatrix(s));
}
