/* FX EdgeFinder Companion — standalone, offline-data-first browser application. */
'use strict';
(() => {
const BUILD_VERSION='5.6.46';
window.FX_COMPANION_VERSION=BUILD_VERSION;
const D=FXD, C=Object.keys(D.CURRENCIES), $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const state={db:null,records:[],assets:new Map(),route:'home',id:null,tab:'overview',currency:'USD',macroTab:'global',filter:'all',query:'',dirty:false,revision:0,saveTimer:null,saveChain:Promise.resolve(),saving:false,record:null,expanded:new Set(),imageUrls:new Map(),settings:{minRR:2,maxRisk:1,defaultRisk:0.5,accountCurrency:'CHF'},toastTimer:null};
function currencyData(m,c){
  if(!m) return {};
  if(!m.currencies || typeof m.currencies!=='object') m.currencies={};
  if(!m.currencies[c] || typeof m.currencies[c]!=='object') m.currencies[c]={};
  const d=m.currencies[c];
  if(d.realTenor===undefined||d.realTenor===null) d.realTenor='EdgeFinder: Leitzins − CPI YoY';
  if(!d.pricingMethod) d.pricingMethod='';
  if(!d.pricingNextMethod) d.pricingNextMethod=d.pricingMethod||'';
  if(!d.pricing3mMethod) d.pricing3mMethod=d.pricingMethod||'';
  if(!d.pricing12mMethod) d.pricing12mMethod=d.pricingMethod||'';
  if(d.pricingChangeHorizon===undefined || d.pricingChangeHorizon===null) d.pricingChangeHorizon='12M';
  if(d.pricingChangeCustomHorizon===undefined && !['12M','3M',''].includes(String(d.pricingChangeHorizon).trim())) d.pricingChangeCustomHorizon=String(d.pricingChangeHorizon);
  return d;
}

const analyticsFilters={pair:'',direction:'',from:'',to:'',confidence:'',riskRegime:'',longCurrency:'',shortCurrency:'',edgefinder:'',rates:'',narrative:'',risk:''};
const FX_PAIRS=['EURUSD','GBPUSD','AUDUSD','NZDUSD','USDCAD','USDJPY','CADJPY','EURGBP','EURAUD','EURNZD','EURCAD','EURJPY','AUDCAD','NZDCAD','GBPAUD','GBPNZD','GBPCAD','GBPJPY','AUDNZD','AUDJPY','NZDJPY','USDCHF','EURCHF','GBPCHF','AUDCHF','NZDCHF','CADCHF','CHFJPY'];
const PAIR_MACRO_GROUPS=()=>D.pairMacroGroups;
const pairCheckKey=(groupId,itemId)=>groupId+'__'+itemId;
const pairCheckTotals=p=>{const checks=p?.checks||{};let done=0,total=0;for(const g of PAIR_MACRO_GROUPS())for(const item of g.items){total++;if(checks[pairCheckKey(g.id,item.id)]==='done')done++}return {done,total,missing:total-done}};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=esc;
const uid=()=>globalThis.crypto?.randomUUID?.()||'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const now=()=>new Date().toISOString();
const localDate=(d=new Date())=>{const x=new Date(d);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-')};
const localDateTime=(d=new Date())=>{const x=new Date(d);return localDate(x)+'T'+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0')};
const dateFmt=d=>{if(!d)return '–';const v=new Date(d);return Number.isNaN(v.getTime())?String(d):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric'}).format(v)};
const dateTimeFmt=d=>{if(!d)return '–';const v=new Date(d);return Number.isNaN(v.getTime())?String(d):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(v)};
const fmt=(v,n=2)=>Number.isFinite(Number(v))&&v!==''&&v!==null&&v!==undefined?new Intl.NumberFormat('de-CH',{minimumFractionDigits:n,maximumFractionDigits:n}).format(Number(v)):'–';
const num=x=>x===''||x===null||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);
const signed=(x,n=2)=>x==null?'–':(x>0?'+':'')+fmt(x,n);
const get=(o,p,def='')=>{let v=o;for(const k of p.split('.')){if(v==null)return def;v=v[k]}return v===undefined||v===null?def:v};
const set=(o,p,value)=>{const parts=p.split('.');let v=o;for(let i=0;i<parts.length-1;i++){if(!v[parts[i]]||typeof v[parts[i]]!=='object')v[parts[i]]={};v=v[parts[i]]}v[parts.at(-1)]=value};
const safeUrl=x=>{try{const u=new URL(String(x));return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const sourceLink=(key,label)=>{const s=D.S[key];return s?`<a class="source-link" href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${esc(label||s.name)} ↗</a>`:''};
const sourceLinks=keys=>`<div class="source-links">${[...new Set(keys||[])].map(k=>sourceLink(k)).join('')}</div>`;
const badge=(text,tone='neutral')=>`<span class="pill ${tone}">${esc(text)}</span>`;
const panel=(content,cls='')=>`<div class="card ${cls}">${content}</div>`;
const empty=(title,description,action='',label='')=>`<div class="empty-state"><div class="empty-icon">⌁</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${action?`<button class="button button-primary" data-action="${action}">${esc(label||'Erstellen')} ↗</button>`:''}</div>`;
const options=(values,selected='',empty=false)=>`${empty?'<option value="">Bitte wählen</option>':''}${values.map(x=>`<option value="${attr(x)}" ${String(selected)===String(x)?'selected':''}>${esc(x)}</option>`).join('')}`;
const statusTone=s=>s==='Offen'?'blue':s==='Bereit'?'good':s==='Geschlossen'?'good':s==='Verworfen'?'bad':s==='Watchlist'?'warn':'neutral';
const field=(id,label,type='text',placeholder='',choices=null,hint='',span='',value='',extra='')=>`<div class="field ${span}"><label for="${attr(id)}">${esc(label)}</label>${type==='textarea'?`<textarea id="${attr(id)}" data-bind="${attr(id)}" placeholder="${attr(placeholder)}" rows="3" ${extra}>${esc(value)}</textarea>`:type==='select'?`<select id="${attr(id)}" data-bind="${attr(id)}" ${extra}>${options(choices||[],value,true)}</select>`:`<input id="${attr(id)}" data-bind="${attr(id)}" type="${attr(type)}" ${type==='number'?'step="any" inputmode="decimal"':''} value="${attr(value)}" placeholder="${attr(placeholder)}" ${extra}>`}${hint?`<span class="hint">${esc(hint)}</span>`:''}</div>`;
const fieldsHtml=(defs,doc,prefix='fields.')=>`<div class="form-grid">${defs.map(f=>field(prefix+f.id,f.label,f.type,f.placeholder,f.options,f.hint,'',get(doc,prefix+f.id))).join('')}</div>`;
const textField=(id,label,value='',placeholder='',span='')=>field(id,label,'text',placeholder,null,'',span,value);
const boxField=(id,label,value='',placeholder='',span='')=>field(id,label,'textarea',placeholder,null,'',span,value);
const sectionHeader=(title,subtitle='',action='')=>`<div class="card-header"><div><h2>${esc(title)}</h2>${subtitle?`<p>${esc(subtitle)}</p>`:''}</div>${action}</div>`;
const pageHead=(eyebrow,title,subtitle,actions='')=>`<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="page-head-actions">${actions}</div></div>`;
const btn=(action,label,kind='outline',extra='')=>`<button type="button" class="button button-${kind}" data-action="${action}" ${extra}>${label}</button>`;
const progress=(done,total)=>`<div class="progress-inline"><div class="progress-track"><div class="progress-fill" style="width:${total?Math.round(done/total*100):0}%"></div></div><div class="progress-caption"><span>${done}/${total} geprüft</span><span>${total?Math.round(done/total*100):0}%</span></div></div>`;
function checklistStats(doc,groups=D.tradeGroups){let done=0,total=0,na=0;for(const g of groups)for(const i of g.items){let s=doc.checklist?.[i.id];if(s==='done')done++;else if(s==='na')na++;else total++;}return {done,total:done+total,na,all:done+total+na,missing:total};}
function sourceResourceList(keys){return sourceLinks(keys)}
function toast(message,type='success'){const el=$('#toast');el.textContent=message;el.className='toast show '+type;clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),3600)}
function modal(title,body,actions='',cardClass=''){const host=$('#modal');host.innerHTML=`<div class="modal-card${cardClass?' '+attr(cardClass):''}" role="dialog" aria-modal="true" aria-label="${attr(title)}"><h2>${esc(title)}</h2>${body}<div class="modal-actions">${actions||btn('close-modal','Schliessen')}</div></div>`;host.querySelector('button,input,select,textarea')?.focus()}
function closeModal(){const host=$('#modal');host.innerHTML='';state.modalHandler=null;state.pendingAction=null}
function confirmAction(title,description,callback,label='Bestätigen',danger=false){state.pendingAction=callback;modal(title,`<p>${esc(description)}</p>`,`${btn('close-modal','Abbrechen')}${btn('confirm-modal',esc(label),danger?'danger':'primary')}`)}
function markDirty(){state.dirty=true;state.revision++;$('#save-status').textContent='Ungespeicherte Änderungen';clearTimeout(state.saveTimer);state.saveTimer=setTimeout(()=>saveNow(),450)}
function updateRecord(rec){rec.updatedAt=now();markDirty()}
function put(store,value){return new Promise((resolve,reject)=>{const tx=state.db.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
function del(store,id){return new Promise((resolve,reject)=>{const tx=state.db.transaction(store,'readwrite');tx.objectStore(store).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
function all(store){return new Promise((resolve,reject)=>{const tx=state.db.transaction(store,'readonly');const req=tx.objectStore(store).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function persistRecordsAndSettings(records,settings){
 return new Promise((resolve,reject)=>{
  const tx=state.db.transaction(['meta','records'],'readwrite');
  tx.oncomplete=resolve;
  tx.onabort=()=>reject(tx.error||new Error('Speichervorgang abgebrochen.'));
  try{
   tx.objectStore('meta').put({key:'settings',value:settings});
   const store=tx.objectStore('records');
   for(const record of records)store.put(record);
  }catch(error){tx.abort();reject(error)}
 });
}
function saveNow(){clearTimeout(state.saveTimer);if(!state.dirty)return state.saveChain;const revision=state.revision;const snapshot=state.records.map(clone);const settings=clone(state.settings);state.dirty=false;state.saving=true;$('#save-status').textContent='Speichert …';state.saveChain=state.saveChain.catch(()=>{}).then(async()=>{await persistRecordsAndSettings(snapshot,settings)}).then(()=>{if(!state.dirty&&state.revision===revision){$('#save-status').textContent='Alles gespeichert';state.saving=false}else{state.saving=false;$('#save-status').textContent='Änderungen ausstehend';if(state.dirty)saveNow()}}).catch(e=>{state.dirty=true;state.saving=false;$('#save-status').textContent='Speichern fehlgeschlagen';toast('Speichern fehlgeschlagen: '+e.message,'error');throw e});return state.saveChain}
async function flush(){if(state.dirty)await saveNow();else await state.saveChain}
function openDB(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(new Error('Dieser Browser unterstützt keine lokale IndexedDB.'));return}const req=indexedDB.open('fx-trade-desk',1);req.onupgradeneeded=()=>{const db=req.result;for(const store of ['records','assets'])if(!db.objectStoreNames.contains(store))db.createObjectStore(store,{keyPath:'id'});if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Schliesse andere geöffnete Tabs dieser App und lade die Seite neu.'))})}
function defaultRecord(kind){const date=localDate();return kind==='macro'?{id:uid(),kind:'macro',title:'Morgenanalyse '+date,date,createdAt:now(),updatedAt:now(),fields:{},checklist:{},checkNotes:{},currencies:{},pairs:fxPairDefaults(),events:[],images:[],notes:'',conclusion:'',reviewed:false}:{id:uid(),kind:'trade',title:'Neue Trade-Idee',pair:'',direction:'Long',status:'Idee',grade:'Unbewertet',decision:'Offen',createdAt:now(),updatedAt:now(),macroId:'',macroSnapshot:null,fields:{riskPercent:String(state.settings.defaultRisk),horizon:'2–5 Handelstage'},checklist:{},checkNotes:{},factors:{},factorNotes:{},images:[],events:[],journal:[],notes:'',exitPrice:'',closedAt:'',realizedR:'',realizedPnl:'',approvalAt:'',approvalNotes:''}}
function current(){return state.records.find(r=>r.id===state.id)||null}
function findRecord(id){return state.records.find(r=>r.id===id)}
function macroRecords(){return state.records.filter(r=>r.kind==='macro').sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)))}
function tradeRecords(){return state.records.filter(r=>r.kind==='trade').sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))}
function isJournalTrade(t){return t?.kind==='trade'&&['Geschlossen','Verworfen'].includes(t.status)}
function tradeListRecords(journal=false){return tradeRecords().filter(t=>isJournalTrade(t)===journal)}
function listRecords(kind){if(kind==='macro')return macroRecords();const trades=tradeListRecords(kind==='journal');return kind==='ideas'?trades.filter(t=>t.status!=='Offen'):kind==='open'?trades.filter(t=>t.status==='Offen'):trades}
function filteredListRecords(kind){const macro=kind==='macro';return listRecords(kind).filter(r=>(state.filter==='all'||(macro?(state.filter==='reviewed'?r.reviewed:!r.reviewed):r.status===state.filter))&&(!state.query||[r.title,r.pair,r.direction,r.notes].join(' ').toLowerCase().includes(state.query.toLowerCase())))}
function create(kind){const rec=defaultRecord(kind);if(kind==='macro'){seedYieldHistory(rec);seedMeetingHistory(rec)}state.records.unshift(rec);markDirty();navigate(kind==='trade'?'trade':'macro',rec.id)}
// An explicit new record: never advance source timestamps or overwrite yesterday.
function rekeyCopiedEvents(copy){const ids=new Map();copy.events=(copy.events||[]).map(e=>{const id=uid();ids.set(e.id,id);return {...e,id}});if(copy.kind==='macro')for(const p of copy.pairs||[])if(ids.has(p.catalystEventId))p.catalystEventId=ids.get(p.catalystEventId);if(copy.kind==='trade'&&ids.has(copy.catalystEventId))copy.catalystEventId=ids.get(copy.catalystEventId);}
function dailyMacroCopy(source,date){
 if(source?.kind!=='macro')throw new Error('Bitte eine Morgenanalyse auswählen.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Bitte ein gültiges Analyse-Datum eingeben.');
 const copy=clone(source);
 // A new day needs an explicit regime assessment.
 if(copy.fields)delete copy.fields.riskRegime;
 copy.id=uid();copy.title='Morgenanalyse '+date;copy.date=date;
 copy.createdAt=now();copy.updatedAt=copy.createdAt;copy.reviewed=false;
 copy.carriedFrom={id:source.id,title:source.title,date:source.date,copiedAt:copy.createdAt};
 // Capture all eight currencies once, before the new record is displayed or saved.
 // Missing current probabilities must not inherit an older comparison value.
 copy.currencies=copy.currencies||{};
 for(const code of C){
  const prior=source.currencies?.[code]||{},target=copy.currencies[code]||(copy.currencies[code]={});
  if(state.settings.pricingImports?.[code]?.[prior.bankRateAsOf]?.prob)continue;
  if(target.probPreviousDay)delete target.probPreviousDay;
  for(const [comparison,current] of [['probHikeChange','probHike'],['probHoldChange','probHold'],['probCutChange','probCut']])target[comparison]=prior[current]??'';
 }

 copy.images=[]; // Original screenshots stay with the original analysis.
 rekeyCopiedEvents(copy);
 copy.checklist=Object.fromEntries(Object.keys(copy.checklist||{}).map(k=>[k,'todo']));
 for(const p of pairList(copy)){
  const keys=['direction','status','confidence','edge','rates','driver','technical','repriceOverrideValue','repriceOverrideReason'];
  if(p.reviewBasis)p.lastPairReview={basis:p.reviewBasis,status:p.status};
  p.previousReview={date:source.date,...Object.fromEntries(keys.map(k=>[k,p[k]??'']))};
  for(const k of keys)p[k]='';
  p.status='Ungeprüft';p.technical='Noch nicht geprüft';delete p.reviewBasis;delete p.reviewedBasisAt;
  p.checks=Object.fromEntries(Object.keys(p.checks||{}).map(k=>[k,'todo']));
 }
 seedYieldHistory(copy);
 seedMeetingHistory(copy);
 return copy;
}
function dailyMacroModal(){
 const source=current();if(source?.kind!=='macro')return;
 modal('Neue Tagesanalyse',`<p>Ausgangsbasis: <strong>${esc(source.title)}</strong> (${esc(dateFmt(source.date))}).</p><div class="field"><label for="daily-analysis-date">Datum der neuen Analyse</label><input id="daily-analysis-date" type="date" value="${attr(localDate())}" required></div><p>Währungswerte, Quellen, Datenstände, Notizen und Ereignisse werden als Ausgangspunkt übernommen. Importierte Sitzungswahrscheinlichkeiten behalten ihren Vergleichsstand. Bei manuell gepflegten Währungen dienen die aktuellen Prozentwerte der Ausgangsanalyse als Vergleich. Die Wochenvergleiche der Renditen und des Pricings werden nicht verschoben.</p><p>Häkchen und Paarbewertungen beginnen ungeprüft. Bisherige Paarbewertungen und manuelle Repricing-Overrides bleiben als Referenz sichtbar; Overrides sind in der neuen Analyse nicht aktiv.</p><p>Die Originalanalyse samt Screenshots bleibt erhalten. Screenshots werden nicht dupliziert.</p><p id="daily-analysis-error" role="alert"></p>`,btn('close-modal','Abbrechen')+btn('daily-analysis-create','Tagesanalyse erstellen','primary'));
}
function createDailyMacro(){
 const source=current();if(source?.kind!=='macro'||!$('#daily-analysis-date'))return;
 let copy;try{copy=dailyMacroCopy(source,$('#daily-analysis-date').value)}catch(e){$('#daily-analysis-error').textContent=e.message;return}
 state.records.unshift(copy);markDirty();closeModal();
 pairScreen.query='';pairScreen.filter='Alle';state.pairId=copy.pairs[0]?.id||'';
 navigate('macro',copy.id);toast('Neue Tagesanalyse erstellt. Übernommene Angaben bitte neu prüfen.');
}
function dailyMacroNotice(m){
 if(!m.carriedFrom)return '';
 return `<div class="form-note daily-analysis-note"><div><strong>Aus ${esc(m.carriedFrom.title||dateFmt(m.carriedFrom.date))} übernommen</strong><p>Werte, Notizen und Termine starteten mit dem bisherigen Datenstand. Bitte für diesen Tag aktualisieren; das Analyse-Datum erneuert keine Quelldaten. Screenshots bleiben in der Originalanalyse.</p></div>${findRecord(m.carriedFrom.id)?btn('daily-analysis-source','Originalanalyse öffnen','ghost'):''}</div>`;
}
function previousPairReview(m,p){
 const old=p.previousReview;if(!old)return '';
 const rows=[['Bias',old.direction],['Confidence',old.confidence],['Status',old.status],['EdgeFinder',old.edge],['Rates',old.rates],['Market Driver',old.driver],['Technischer Blick',old.technical],['Repricing-Override (bp)',old.repriceOverrideValue],['Override-Begründung',old.repriceOverrideReason]];
 return pairDetailHtml(m.id,p.id,'previous-review','Vorherige Paarbewertung · '+dateFmt(old.date),`<p class="text-small">Referenz aus der Ausgangsanalyse. Diese Bewertung und der bisherige Override sind für den neuen Tag nicht aktiv.</p><dl class="pair-decision-facts">${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v===0?0:v||'Nicht erfasst')}</dd></div>`).join('')}</dl>`);
}
const newsBridge={
 targets:()=>macroRecords().filter(m=>Array.isArray(m.pairs)&&m.pairs.length).map(m=>({id:m.id,title:m.title,date:m.date,pairs:m.pairs.map(p=>({id:p.id,pair:p.pair}))})),
 save:async(mid,pid,item,note)=>{const m=findRecord(mid);const added=window.FXNews.attach(m,pid,item,note);if(added)updateRecord(m);await flush();return added;},
 open:(mid,pid)=>{if(!findRecord(mid))return;state.pairId=pid;navigate('macro',mid,'pairs');}
};
function navigate(route,id=null,tab=null){const old=state.route+state.id;state.route=route;state.id=id;state.tab=tab||(route==='trade'?'overview':route==='macro'?'overview':'');state.expanded.clear();if(old!==route+id){state.query='';state.filter='all'}try{if(id&&['trade','macro'].includes(route))history.replaceState(null,'','#/'+route+'/'+id);else if(location.hash)history.replaceState(null,'',location.pathname+location.search)}catch{}render();window.scrollTo({top:0,behavior:'instant'});closeMenu()}
function closeMenu(){$('#sidebar').classList.remove('open');$('#mobile-shade').classList.remove('open')}
function render(){rememberPairDetails();rememberCurrencyDetails();const rec=current();state.record=rec;const route=state.route;const names={home:'Heute',open:'Offene Trades',research:'ChatGPT Makroanalyse',macros:'Marktanalysen',trades:'Ideen',journal:'Journal',analytics:'Auswertung',news:'News & Market Driver',sources:'EdgeFinder & Quellen',settings:'Backup & Einstellungen',macro:'Morgenanalyse',trade:isJournalTrade(rec)?'Journal':'Trade-Idee'};$('#breadcrumbs').innerHTML=`Workspace <span>/</span> ${esc(names[route]||'Übersicht')}${rec?' <span>/</span> '+esc(rec.title):''}`;const market=['macros','macro','news','sources','research'].includes(route);
 const trading=['trades','trade','open','journal'].includes(route);
 const group=market?'macros':trading?'trades':route;
 $$('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.nav===group));
 let html='';switch(route){case'home':html=renderHome();break;case'macros':html=renderList('macro');break;case'open':html=renderList('open');break;case'trades':html=renderList('ideas');break;case'journal':html=renderList('journal');break;case'news':html=window.FXNews?.render()||empty('News nicht verfügbar','Bitte die Seite neu laden.');break;case'analytics':html=window.FXAnalytics.render(state.records,analyticsFilters);break;case'macro':html=rec?.kind==='macro'?renderMacro(rec):renderHome();break;case'trade':html=rec?.kind==='trade'?renderTrade(rec):renderHome();break;case'research':html=(state.researchTrade||state.researchMacro?btn('research-back',state.researchTrade?'← Zum Trade':'← Zur Paaranalyse'):'')+'<div id="macro-research"></div>';break;case'sources':html='<div id="edge-data"></div>'+renderSources();break;case'settings':html=renderSettings();break;default:html=renderHome()}const links=market?[['macros','Morgenanalysen'],['news','News'],['sources','EdgeFinder & Quellen'],['research','ChatGPT Makroanalyse']]:trading?[['trades','Ideen'],['open','Offen'],['journal','Journal']]:[];
 const active=route==='trade'?(isJournalTrade(rec)?'journal':rec?.status==='Offen'?'open':'trades'):route==='macro'?'macros':route;
 const subnav=links.length?'<nav class="inline-actions workspace-tabs" aria-label="Unterbereiche">'+links.map(([id,label])=>`<button type="button" data-nav="${id}" class="button button-${id===active?'primary':'outline'}" ${id===active?'aria-current="page"':''}>${label}</button>`).join('')+'</nav>':'';
 $('#view').innerHTML=subnav+html;
 if(route==='sources')window.FXEdgeFinder?.draw();
 if(route==='research')window.FXMacroResearch?.open(state.researchPair,findRecord(state.researchMacro));
 syncCurrencyNavHeight();refreshImageSources();if(route==='news')window.FXNews?.mount(newsBridge);}
function currentWeekAnalysis(){
 const latest=latestAnalysis();
 const today=localDate(),sunday=shiftYieldDate(today,-new Date(today+'T12:00:00Z').getUTCDay());
 return macroRecords().find(m=>m.date===sunday)||latest;
}
function latestAnalysis(){return macroRecords().find(m=>m.date<=localDate())}
function spreadAtReview(legs){
 if(!legs||legs.some(d=>!d||ratesInputIssue(d,'','yield2','Rendite')))return null;
 return Math.round((qualityNumber(legs[0].yield2).value-qualityNumber(legs[1].yield2).value)*1000)/10;
}
// Compare saved analyses independently of the user's last manual review.
function analysisReference(m){
 if(!validYieldDate(m?.date))return null;
 return macroRecords().find(old=>old.id!==m.id&&validYieldDate(old.date)&&old.date<m.date)||null;
}
function analysisChanges(m,p,old,scores){
 const pair=p.pair,base=pair.slice(0,3),quote=pair.slice(3);
 const changes=[],skipped=[];
 function snapshot(doc){
  const a=doc.currencies?.[base]||{},b=doc.currencies?.[quote]||{};
  const record=doc.pairs?.find(x=>x?.pair===pair)||{};
  const values=ratesMatrixValues(a,b,record,{base,quote,a,b,events:doc.events||[]});
  return {a,b,record,values,carry:pairCarry(doc,pair)?.bp,score:scores.get(doc.date+'|'+pair)};
 }
 const prev=snapshot(old),now=snapshot(m);
 function metric(label,x,y,reason='',unit=' bp'){
  if(!Number.isFinite(x)||!Number.isFinite(y)){
   if(Number.isFinite(x)!==Number.isFinite(y))skipped.push(label+' · Wert fehlt am '+dateFmt(Number.isFinite(x)?m.date:old.date));
   return;
  }
  if(reason){skipped.push(label+' · '+reason);return}
  const before=roundedWeek(x),after=roundedWeek(y);
  if(before===after)return;
  const flip=before*after<0;
  const show=v=>unit?signed(v,1):signed(v,0);
  changes.push({label,text:show(before)+' → '+show(after)+unit,flip});
 }
 function note(label,x,y){
  if(qualityPresent(x)&&qualityPresent(y)&&String(x).trim()!==String(y).trim())
   changes.push({label,text:x+' → '+y,flip:false});
 }
 const r1=prev.values.repriceResult,r2=now.values.repriceResult;
 const changed=key=>['a','b'].some(k=>prev[k][key]!==now[k][key]);
 const horizon=comparableRepriceHorizon(r1.horizon);
 const reason=!horizon||horizon!==comparableRepriceHorizon(r2.horizon)?'Horizont gewechselt oder unklar':
  r1.source!==r2.source?'Manuelle und automatische Werte':
  changed('pricingChangeMeeting')?'Sitzung gewechselt oder unklar':'';
 metric('Relatives Repricing',r1.value,r2.value,reason);
 metric('2Y-Differential',prev.values.spread,now.values.spread);
 metric('EdgeFinder-Score',prev.score,now.score,'','');
 metric('Carry',prev.carry,now.carry);
 metric('3M Pricing',prev.values.diff3,now.values.diff3);
 metric('12M Pricing',prev.values.diff12,now.values.diff12);
 metric('Real Yield',prev.values.realDiff,now.values.realDiff,changed('realTenor')?'Referenz geändert':'');
 note(base+' Zentralbankton',prev.a.tone,now.a.tone);
 note(quote+' Zentralbankton',prev.b.tone,now.b.tone);
 note('EdgeFinder-Bild',prev.record.edge,now.record.edge);
 note('Bias',prev.record.direction,now.record.direction);
 return {changes:changes.sort((a,b)=>Number(b.flip)-Number(a.flip)),skipped};
}
function analysisChangeList(changes){
 return '<ul class="analysis-changes">'+changes.map(x=>'<li><span>'+esc(x.label)+'</span><strong>'+esc(x.text)+'</strong>'+(x.flip?badge('Vorzeichenwechsel','warn'):'')+'</li>').join('')+'</ul>';
}
function analysisComparison(m,pairs,home=false){
 const old=analysisReference(m);
 if(!old)return home?'':'<p class="text-small">Keine Analyse eines früheren Tages zum Vergleich vorhanden.</p>';
 if(!pairs.length)return '';
 const scores=window.FXEdgeFinder?.scoresForDays?.([old.date,m.date])||new Map();
 const rows=pairs.map(p=>({p,...analysisChanges(m,p,old,scores)}));
 const changed=rows.filter(x=>x.changes.length);
 const title='Seit der letzten Analyse · '+dateFmt(old.date)+' → '+dateFmt(m.date);
 if(home){
  const entries=changed.map(({p,changes})=>'<div>'+btn('desk-pair',esc(p.pair),'ghost','data-pair-id="'+attr(p.id)+'"')+analysisChangeList(changes.slice(0,2))+
   (changes.length>2?'<small>+'+(changes.length-2)+' weitere Änderungen</small>':'')+'</div>').join('');
  return '<details class="card card-pad analysis-summary"><summary>'+title+' · '+changed.length+' von '+pairs.length+' beobachteten Paaren geändert</summary>'+
   '<p class="text-small">Nur vergleichbare Werte. Öffne das Paar für alle Änderungen und Hinweise.</p>'+entries+'</details>';
 }
 const {p,changes,skipped}=rows[0];
 const body=(changes.length?analysisChangeList(changes):'<p>Keine Änderung bei vergleichbaren Werten.</p>')+
  (skipped.length?'<p class="text-small">Nicht verglichen · '+skipped.map(esc).join(' / ')+'</p>':'')+
  '<p class="text-small">Base minus Quote. 3M und 12M sind rollierende Horizonte. EdgeFinder vergleicht den letzten gespeicherten Score je Analysetag in Zürcher Zeit.</p>';
 const first=changes[0];
 return pairDetailHtml(m.id,p.id,'analysis-delta',title,body,first?esc(first.label+' '+first.text)+(changes.length>1?' · +'+(changes.length-1)+' weitere':''):skipped.length?'Vergleich eingeschränkt':'Keine vergleichbare Änderung');
}
function reviewChanges(m,p){
 const basis=p.reviewBasis||p.lastPairReview?.basis;
 if(!basis)return [];
 let before;try{before=JSON.parse(basis)}catch{return ['Frühere Vergleichswerte nicht lesbar']}
 if(!Array.isArray(before)||before.length!==2||before.some(x=>!x||typeof x!=='object'))return ['Frühere Vergleichswerte unvollständig'];
 const after=JSON.parse(pairBasis(m,p));
 const changes=[],codes=[p.pair.slice(0,3),p.pair.slice(3)];
 const prior=spreadAtReview(before),current=spreadAtReview(after);
 if(prior!==null&&current!==null&&prior!==current)changes.push('Renditespread '+signed(prior,1)+' → '+signed(current,1)+' bp');
 const labels={yield2:'Rendite (%)',bankRate:'Leitzins (%)',pricing3m:'Pricing 3M (bp)',pricing12m:'Pricing 12M (bp)',probHike:'Hike (%)',probHold:'Hold (%)',probCut:'Cut (%)',nextMeetingDate:'Nächste Sitzung',tone:'Zentralbankton'};
 after.forEach((leg,i)=>{
  for(const key of new Set([...Object.keys(before[i]),...Object.keys(leg)])){
   if(JSON.stringify(before[i][key])===JSON.stringify(leg[key]))continue;
   const format=v=>v==null||v===''?'offen':typeof v==='object'?JSON.stringify(v):String(v);
   changes.push(codes[i]+' '+(labels[key]||key)+' '+format(before[i][key])+' → '+format(leg[key]));
  }
 });
 return changes;
}
function pnlCurrency(trade){
 return trade.realizedPnlCurrency || state.settings.accountCurrency;
}
function tradeMoneyFields(trade){
 const currency=pnlCurrency(trade);
 let html=field('realizedPnl','Realisierter P/L ('+currency+')','number','Optional',null,'','',trade.realizedPnl);
 if(currency!=='CHF')html+=field('realizedChf','Realisierter P/L in CHF','number','Optional',null,'CHF-Gegenwert gemäss Abrechnung.','',trade.realizedChf);
 if(trade.status==='Offen')html+=field('openChf','Offener P/L in CHF','number','Optional',null,'Aktuellen Stand der Position vom Broker übernehmen.','',trade.openChf);
 return html;
}
function renderTradeBalance(){
 const closed=tradeRecords().filter(t=>t.status==='Geschlossen');
 const open=tradeRecords().filter(t=>t.status==='Offen');
 const amounts=(trades,read)=>trades.map(read).filter(v=>v!=null && String(v).trim()!=='').map(num).filter(v=>v!==null);
 const booked=amounts(closed,t=>pnlCurrency(t)==='CHF'?t.realizedPnl:t.realizedChf);
 const floating=amounts(open,t=>t.openChf);
 const multiples=amounts(closed,t=>t.realizedR);
 const total=[...booked,...floating];
 const sum=values=>values.reduce((a,b)=>a+b,0);
 const money=values=>values.length?signed(sum(values))+' CHF':'–';
 const coverage=(values,count)=>values.length+' von '+count+' erfasst';
 const positions=closed.length+open.length;
 return '<section aria-label="Tradebilanz"><h2>Tradebilanz</h2><div class="stats-grid">'+
  stat(total.length<positions?'Zwischensumme in CHF':'Gesamt in CHF',money(total),coverage(total,positions))+
  stat('Geschlossene Trades',money(booked),coverage(booked,closed.length))+
  stat('Offene Trades',money(floating),coverage(floating,open.length)+' · manuell gepflegt')+
  stat('Realisierte R',multiples.length?signed(sum(multiples))+' R':'–',coverage(multiples,closed.length))+'</div></section>'+(window.FXAnalytics?.homeEquity(closed)||'');
}
// Read-only freshness checks for the analysis shown on Home. No automatic backfill.
function deskQuality(m,today,edgeRows,backup,activePairs=[]){
 const weekday=day=>{
  while([0,6].includes(new Date(day+'T12:00:00Z').getUTCDay()))day=shiftYieldDate(day,-1);
  return day;
 };
 const session=weekday(today),close=weekday(shiftYieldDate(today,-1));
 const week=shiftYieldDate(today,-7);
 const numeric=v=>qualityPresent(v)&&['number','string'].includes(typeof v)&&Number.isFinite(Number(String(v).replace(',','.')));
 function stamp(raw){
  if(validYieldDate(raw))return raw;
  if(typeof raw!=='string'||!validYieldDate(raw.slice(0,10))||!qualityDate(raw))return '';
  return localDate(raw);
 }
 function check(day,limit,exists=true,problem=''){
  if(!exists)return {tone:'bad',label:'Fehlt',day:''};
  if(!validYieldDate(day))return {tone:'warn',label:'Ohne Datum',day:''};
  if(day>today)return {tone:'bad',label:'Datum prüfen',day};
  if(problem)return {tone:'warn',label:problem,day};
  if(day<limit)return {tone:'warn',label:'Veraltet',day};
  return {tone:'good',label:'Aktuell',day};
 }
 const columns=[
  ['rates','RateProbability'],['weekly','Wochenvergleich'],['yield','2Y-Schluss'],['real','Real Yield'],['tone','Zentralbank-Ton']
 ];
 const currencies=C.map(code=>{
  const d=m?.currencies?.[code]||{},day=stamp(d.bankRateAsOf);
  const missing=[['pricingNext','Sitzung'],['pricing3m','3M'],['pricing12m','12M']].filter(([field])=>!numeric(d[field]));
  const mixed=['pricingNext','pricing3m','pricing12m'].some(field=>stamp(d[field+'AsOf'])!==day);
  const probs=[d.probHike,d.probHold,d.probCut];
  const splitOk=probs.every(p=>numeric(p)&&Number(p)>=0&&Number(p)<=100)&&Math.abs(probs.reduce((s,p)=>s+Number(p),0)-100)<0.01;
  const issue=missing.length?missing.map(x=>x[1]).join(' / ')+' fehlt':
   mixed?'Stände prüfen':!validYieldDate(d.nextMeetingDate)||d.nextMeetingDate<today?'Sitzung prüfen':!splitOk?'Hike/Hold/Cut prüfen':'';
  const weeklyProblem=d.pricingChangeSource==='RateProbability'&&
   (!validYieldDate(day)||d.pricingChangeAsOf!==day||!validYieldDate(d.pricingChangeHistoricalAsOf)||
    d.pricingChangeHistoricalAsOf>shiftYieldDate(day,-7)||d.pricingChangeHistoricalAsOf<shiftYieldDate(day,-10))?'Basis prüfen':'';
  return {code,
   rates:check(day,session,numeric(d.bankRate),issue),
   weekly:{...check(stamp(d.pricingChangeAsOf),session,numeric(d.pricingChange),weeklyProblem),
    fallback:numeric(d.pricingChange)&&validYieldDate(d.pricingChangePreviousMeeting)&&d.pricingChangePreviousMeeting<d.pricingChangeMeeting},
   yield:check(d.yieldCloseDate,close,numeric(d.yield2)),
   real:check(d.realHistoryDay,week,numeric(d.real)),
   tone:check(d.toneCheckedDay,week,qualityPresent(d.tone))};
 });
 const carryCount=C.reduce((count,a)=>count+C.filter(b=>a!==b&&Number.isFinite(m?.carry?.values?.[a+b])).length,0);
 const carry=check(m?.carry?.day,session,carryCount>0,carryCount<56?'Unvollständig':'');
 const scores=new Map(edgeRows.filter(x=>FX_PAIRS.includes(x?.symbol)).map(x=>[x.symbol,x]));
 const tracked=[...new Set(activePairs.filter(pair=>FX_PAIRS.includes(pair)))];
 const scope=tracked.length?tracked:[...scores.keys()];
 const edges=scope.map(pair=>{
  const row=scores.get(pair);
  return {pair,...check(stamp(row?.captured_at),session,numeric(row?.total_score))};
 });
 const edgeIssues=edges.filter(x=>x.tone!=='good');
 const edge=check(edges.map(x=>x.day).sort()[0],session,edges.length>0,edgeIssues.length?'Prüfen':'');
 if(edgeIssues.length)edge.tone=edgeIssues.some(x=>x.tone==='bad')?'bad':'warn';
 const macro=check(m?.fields?.marketSummaryDay,week,qualityPresent(m?.fields?.marketSummary));
 return {session,close,columns,currencies,carry,carryCount,edge,edgeIssues,tracked:tracked.length,edges,macro,
  backup:check(stamp(backup),week,qualityPresent(backup))};
}
function dataQualityPanel(m,pairs){
 let backup;
 try{backup=localStorage.getItem('fxdesk-last-backup')}catch{}
 const q=deskQuality(m,localDate(),window.FXEdgeFinder?.latest?.()||[],backup,pairs);
 const shown=d=>d.day?dateFmt(d.day):'–';
 const jump=(key,code='')=>'data-action="quality-open" data-quality="'+key+'" data-code="'+code+'"';
 const cell=(label,detail,tone,action)=>'<button type="button" class="dq-link dq-'+tone+'" '+action+'><span>'+esc(label)+'</span><strong>'+esc(detail)+' ↗</strong></button>';
 const tiles=!m?[]:q.columns.map(([key,label])=>{
  const pending=q.currencies.filter(r=>r[key].tone!=='good');
  const tone=pending.some(r=>r[key].tone==='bad')?'bad':pending.length?'warn':'good';
  return cell(label,pending.length?pending.length+' von 8 prüfen':'8 von 8 aktuell',tone,jump(key,pending[0]?.code||C[0]));
 });
 const stat=(label,d,action)=>cell(label,d.label+(d.day?' · '+shown(d):''),d.tone,action);
 const edgeLabel='EdgeFinder · '+(q.tracked?'aktive':'importierte')+' Paare';
 const edgeDetail=q.edges.length?(q.edges.length-q.edgeIssues.length)+' von '+q.edges.length+' aktuell':'Kein Import';
 const extras=[...(m?[stat('Carry · '+q.carryCount+'/56',q.carry,jump('rates',C[0]))]:[]),
  cell(edgeLabel,edgeDetail,q.edge.tone,'data-nav="sources"'),m?stat('Marktüberblick',q.macro,jump('overview')):cell('Marktüberblick','Neue Analyse','warn','data-action="new-macro"'),
  stat('Backup-Export',q.backup,'data-action="export"')];
 const rows=(m?q.currencies:[]).map(row=>'<tr><th scope="row">'+row.code+'</th>'+q.columns.map(([key,label])=>{
  const d=row[key];
  return '<td><button type="button" class="dq-status dq-'+d.tone+'" '+jump(key,row.code)+' aria-label="'+attr(row.code+' '+label+' · '+d.label+' '+shown(d))+'">'+esc(d.label)+(d.fallback?'<small>Ersatztermin</small>':'')+(d.day?'<small>'+shown(d)+'</small>':'')+'</button></td>';
 }).join('')+'</tr>').join('');
 const notes=q.edgeIssues.map(x=>x.pair+' · '+x.label+(x.day?' '+shown(x):'')).join(' / ');
 return '<section class="card card-pad dq-panel"><div class="dq-head"><h2>Datenqualität</h2><span class="text-small">'+
  (m?'Analyse vom '+esc(dateFmt(m.date)):'Noch keine Marktanalyse')+'</span></div><div class="dq-grid">'+tiles.concat(extras).join('')+'</div>'+
  '<details><summary>'+(m?'Alle Währungen und Prüfkriterien':'Prüfkriterien')+'</summary>'+(m?'<div class="dq-scroll"><table><thead><tr><th>Währung</th>'+
  q.columns.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>':'')+
  (notes?'<p class="text-small">EdgeFinder · '+esc(notes)+'</p>':'')+
  '<p class="text-small">Für den Wochenvergleich braucht es einen gespeicherten Zinspfad von vor 7 bis 10 Tagen. Ein Ersatztermin ist der letzte verfügbare Termin eines kürzeren Vorwochenpfads.</p>'+
  '<p class="text-small">Rates, Wochenvergleich, Carry und EdgeFinder ab '+dateFmt(q.session)+', 2Y-Schluss ab '+dateFmt(q.close)+'. Samstag und Sonntag werden übersprungen. Feiertage sind nicht berücksichtigt.</p>'+
  '<p class="text-small">Real Yield, Zentralbank-Ton, Marktüberblick und Backup-Export werden nach mehr als sieben Kalendertagen zur Prüfung markiert. EdgeFinder prüft aktive Paare, sonst alle importierten Paare. Die Prüfung bewertet Datenstand und Vollständigkeit. Sie bestätigt keine Übereinstimmung mit Livekursen.</p></details></section>';
}
function openQualityCheck(key,code){
 const m=latestAnalysis();
 if(!m){navigate('macros');return}
 if(key==='overview'){navigate('macro',m.id,'overview')}
 else{
  if(!C.includes(code))return;
  state.currency=code;
  currencyDetailStates.set(m.id+':'+code+':'+(['yield','real'].includes(key)?'C':'A'),true);
  navigate('macro',m.id,'currencies');
 }
 const query={rates:'[data-action="read-rates-import"]',overview:'[data-bind="fields.marketSummary"]',
  yield:'#yield-close-value',weekly:'[data-bind="currencies.'+code+'.pricingChange"]',
  real:'[data-bind="currencies.'+code+'.real"]',tone:'[data-bind="currencies.'+code+'.tone"]'}[key];
 const target=$(query);
 target?.scrollIntoView?.({block:'center'});
 target?.focus?.({preventScroll:true});
}
// Time windows measure proximity only. Calendar inputs without an offset are browser-local.
function eventTiming(at,clock){
 const date=qualityDate(at);
 if(!date)return null;
 const left=date.start-clock,hour=3600000;
 if(date.end<clock){
  if(date.dayOnly||localDate(date.start)!==localDate(clock))return null;
  const minutes=Math.floor(-left/60000),h=Math.floor(minutes/60),min=minutes%60;
  const label=minutes?'Vor '+(h?h+' Std. ':'')+(min?min+' Min.':''):'Gerade eben';
  return {...date,band:'past',label,near:false};
 }
 if(date.dayOnly)return {...date,band:'unknown',label:'Uhrzeit offen',near:left<=48*hour};
 const minutes=Math.ceil(left/60000),h=Math.floor(minutes/60),min=minutes%60;
 const band=left<=6*hour?'six':left<=24*hour?'day':left<=48*hour?'two':'later';
 return {...date,band,near:band!=='later',label:!minutes?'Jetzt':band==='later'?'Später':'In '+(h?h+' Std. ':'')+(min?min+' Min.':'')};
}
function eventTargets(m,trades){
 const targets=trades.filter(t=>['Offen','Watchlist'].includes(t.status)).map(t=>({pair:t.pair,trade:t}));
 for(const p of m?.pairs||[]){
  if(!p||!(p.status==='Watchlist'||p.status==='Ungeprüft'&&p.previousReview?.status==='Watchlist'))continue;
  if(!targets.some(x=>x.pair===p.pair))targets.push({pair:p.pair,watch:p});
 }
 return targets;
}
function calendarRisks(m,targets,clock){
 const groups=new Map();
 const common=(m?.events||[]).filter(Boolean);
 const normalized=s=>String(s||'').trim().replace(/\s+/g,' ').toUpperCase();
 for(const target of targets){
  const {pair,trade}=target;
  if(typeof pair!=='string'||pair.length!==6)continue;
  const base=pair.slice(0,3),quote=pair.slice(3);
  if(!C.includes(base)||!C.includes(quote)||base===quote)continue;
  const events=common.slice();
  for(const e of trade?.events||[]){
   if(!e)continue;
   // Prefer the current source over a copied catalyst, including edits and deletions.
   if(e.sourceMacro&&e.sourceEvent){
    if(e.sourceMacro===m?.id)continue;
    const linked=findRecord(e.sourceMacro);
    if(linked?.kind==='macro'){
     const current=linked.events?.find(x=>x?.id===e.sourceEvent);
     if(!current)continue;
     // Daily copies have new IDs. A rescheduled event on the same day supersedes the old copy.
     const original=qualityDate(current.at);
     if(original&&common.some(x=>{
      const date=qualityDate(x.at);
      return date&&date.day===original.day&&normalized(x.currency)===normalized(current.currency)&&normalized(x.title)===normalized(current.title);
     }))continue;
     events.push(current);
     continue;
    }
   }
   events.push(e);
  }
  const relevant=events.filter(e=>e.impact==='High'&&eventCurrenciesMatch(e,base,quote));
  for(const code of [base,quote]){
   const at=m?.currencies?.[code]?.nextMeetingDate;
   if(!validYieldDate(at))continue;
   if(!relevant.some(e=>{
    const date=qualityDate(e.at);
    return date&&normalized(e.currency)===code&&localDate(date.start)===at&&importantRateDecision(e.title);
   }))
    relevant.push({currency:code,title:D.CURRENCIES[code].bank+' · Zinsentscheid',at});
  }
  for(const e of relevant){
   const timing=eventTiming(e.at,clock);
   if(!timing)continue;
   const currency=normalized(e.currency)||'GLOBAL',title=String(e.title||'High-Impact-Termin').trim();
   const key=JSON.stringify([currency,normalized(title),timing.start,timing.dayOnly]);
   if(!groups.has(key))groups.set(key,{currency,title,timing,targets:new Set()});
   groups.get(key).targets.add(target);
  }
 }
 return [...groups.values()].sort((a,b)=>a.timing.start-b.timing.start);
}
function eventRiskRow(group,home){
 const {currency,title,timing}=group,targets=[...group.targets];
 const stamp=timing.dayOnly?dateFmt(new Date(timing.start)):dateTimeFmt(timing.raw);
 const open=targets.filter(x=>x.trade?.status==='Offen');
 const exposure=[];
 if(home&&open.length>1){
  exposure.push(open.length+' offene Trades');
  for(const code of C.filter(c=>currency.includes(c))){
   for(const side of ['Long','Short']){
    const count=open.filter(({trade})=>window.FXAnalytics?.exposure?.(trade)?.[side.toLowerCase()+'Currency']===code).length;
    if(count)exposure.push(count+' × '+code+' '+side);
   }
  }
 }
 const links=home?targets.map(({trade,watch,pair})=>trade?
  '<button type="button" class="pair-screen-open" data-open="'+attr(trade.id)+'">'+esc([pair,trade.direction,trade.status].filter(Boolean).join(' · '))+'</button>':
  btn('desk-pair',esc(pair)+' · Watchlist','ghost','data-pair-id="'+attr(watch.id)+'"')).join(''):'';
 return `<li class="event-risk-row"><div><span class="event-clock event-${timing.band}">${esc(timing.label.trim())}</span> <strong>${esc(currency+' · '+title)}</strong> · ${esc(stamp)}</div>
 ${exposure.length?'<strong>'+esc(exposure.join(' · '))+'</strong>':''}${links?'<div class="event-targets">'+links+'</div>':''}</li>`;
}
function eventRiskHtml(m,trade=null,clock=Date.now()){
 if(trade&&!['Idee','Watchlist','Bereit','Offen'].includes(trade.status))return '';
 const targets=trade?[{pair:trade.pair,trade}]:eventTargets(m,tradeListRecords());
 if(!targets.length||trade&&!trade.pair)return '';
 const all=calendarRisks(m,targets,clock);
 const future=all.filter(x=>x.timing.band!=='past');
 const rows=trade?future.slice(0,3):future.filter(x=>x.timing.near);
 const past=all.filter(x=>x.timing.band==='past').reverse();
 if(!rows.length&&!past.length&&!trade)return '';
 const list=items=>'<ul>'+items.map(x=>eventRiskRow(x,!trade)).join('')+'</ul>';
 return '<section class="card card-pad event-risk"><h3>Event-Risiko'+(trade?' · '+esc(trade.pair):'')+'</h3>'+
  (rows.length?'<h4>'+(trade?'Nächste High-Impact-Termine':'Nächste 48 Stunden')+'</h4>'+list(rows):trade?'<p>Keine weiteren passenden High-Impact-Termine gespeichert.</p>':'')+
  (past.length?'<h4>Heute · vergangene Termine</h4>'+list(past):'')+
  '<p class="text-small">Gespeicherte Termine in lokaler Zeit. Die Farben zeigen die Zeit bis zum Termin · bis 6, 24 oder 48 Stunden.</p></section>';
}
function refreshEventRisk(){
 const host=$('#event-risk');
 if(!host)return;
 const t=state.route==='trade'?current():null;
 const html=eventRiskHtml(latestAnalysis(),t);
 if(html!==host.innerHTML)host.innerHTML=html;
}
function renderHome(){
 const m=latestAnalysis(),trades=tradeListRecords(),open=trades.filter(t=>t.status==='Offen');
 const card=(title,body)=>panel('<div class="card-pad">'+sectionHeader(title)+body+'</div>');
 const rows=items=>items.map(recordRow).join('');
 const linked=new Set(trades.map(t=>t.pair));
 const watch=(m?.pairs||[]).filter(p=>p&&(['Kandidat','Watchlist','Bereit für Trade-Idee'].includes(p.status)||linked.has(p.pair)||(p.status==='Ungeprüft'&&['Kandidat','Watchlist','Bereit für Trade-Idee'].includes(p.lastPairReview?.status||p.previousReview?.status))));
 const reviews=watch.map(p=>({p,changes:reviewChanges(m,p)})).filter(x=>x.changes.length);
 const pairs=[...new Set([...linked,...watch.map(p=>p.pair)])].filter(Boolean);
 const calendar=[...(m?.events||[])];
 for(const [code,data] of Object.entries(m?.currencies||{})){
  if(!D.CURRENCIES[code]||!qualityDate(data?.nextMeetingDate))continue;
  const title=D.CURRENCIES[code].bank+' · Zinsentscheid';
  const alreadyListed=calendar.some(e=>e?.currency===code&&String(e.at).slice(0,10)===data.nextMeetingDate&&/zins|sitzung|meeting|rate decision/i.test(e.title||''));
  if(!alreadyListed)calendar.push({at:data.nextMeetingDate,currency:code,title});
 }
 const events=calendar.filter(e=>e&&qualityDate(e.at)?.end>=Date.now()&&(!pairs.length||pairs.some(pair=>eventCurrenciesMatch(e,pair.slice(0,3),pair.slice(3))))).sort((a,b)=>qualityDate(a.at).start-qualityDate(b.at).start);
 const actions=m?btn('week-open','Aktuelle Wochenanalyse öffnen','primary')+btn('desk-pairs','Paar-Screener öffnen'):'';
 return pageHead('Workspace','Heute',dateFmt(localDate()),actions)+dataQualityPanel(m,pairs)+'<div id="event-risk">'+eventRiskHtml(m)+'</div>'+(m?analysisComparison(m,watch,true):'')+renderTradeBalance()+'<div class="panel-grid"><div class="list-stack">'+
 card('Erneut prüfen',reviews.map(({p,changes})=>btn('desk-pair',esc(p.pair)+' · '+esc(changes[0])+(changes.length>1?' · Weitere Änderungen':''),'outline',`data-pair-id="${attr(p.id)}"`)).join(' ')||'<p>Keine erfasste Änderung bei deinen beobachteten Paaren.</p>')+
 card('Wochenanalyse',m?recordRow(m):btn('new-macro','Morgenanalyse starten','primary'))+
 card('Nächste Termine',events.length?'<ul>'+events.map(e=>'<li>'+esc(e.currency||'Global')+' · '+esc(e.title||'Termin')+' · '+esc(qualityDate(e.at).dayOnly?dateFmt(e.at):dateTimeFmt(e.at))+'</li>').join('')+'</ul>':'<p>Keine anstehenden Termine für die aktuelle Auswahl erfasst.</p>')+
 '</div><div class="list-stack">'+card('Offene Trades',(window.FXAnalytics?.homeRisk?.(open,state.settings.accountCurrency)||'')+(open.map(t=>recordRow(t)+thesisCheckHtml(t,m,true)).join('')||'<p>Keine offenen Positionen.</p>'))+
 card('Aktive Ideen',rows(trades.filter(t=>t.status!=='Offen').slice(0,5))||'<p>Keine aktiven Ideen.</p>')+'</div></div>';
}
function stat(label,value,foot){return `<div class="card stat-card"><div class="stat-label">${esc(label)}</div><div class="stat-value numeric-value">${esc(value)}</div><div class="stat-foot">${esc(foot)}</div></div>`}
function recordRow(r){const macro=r.kind==='macro',s=macro?null:checklistStats(r,D.tradeGroups),name=macro?dateFmt(r.date):r.pair||'Paar offen';return `<button class="record-row" data-open="${attr(r.id)}"><div class="record-main"><div class="record-symbol">${macro?'◷':r.direction==='Short'?'↘':'↗'}</div><div style="min-width:0"><div class="record-title">${esc(r.title)}</div><div class="record-sub">${esc(name)} · ${macro?'Morgenanalyse':r.direction+' · '+r.status} · ${dateFmt(r.updatedAt)}</div></div></div><div class="record-meta">${macro?badge(r.reviewed?'Abgeschlossen':'Entwurf',r.reviewed?'good':'neutral'):badge(r.status,statusTone(r.status))}<span class="record-date muted text-small">${dateFmt(r.date||r.createdAt)}</span>${macro?'':progress(s.done,s.total)}<span class="muted">›</span></div></button>`}
function openPositionRow(t){
 const risk=num(t.fields?.riskPercent);
 const label=risk>0?fmt(risk)+' %':'nicht erfasst';
 const row=window.FXAnalytics?.positionRisk?.(t,state.settings.accountCurrency);
 const remaining=row?.remaining==null?'unbekannt':fmt(row.remaining)+' %';
 const stop=row?.assumed?' · ursprünglicher SL angenommen':row?.wider?' · SL ausgeweitet':'';
 return '<div>'+recordRow(t)+'<p class="text-small">Geplantes Risiko: '+label+' · Rest ab Entry: '+remaining+stop+'</p></div>';
}
function renderList(kind){
 const macro=kind==='macro',journal=kind==='journal',items=listRecords(kind),filtered=filteredListRecords(kind);
 const statuses=macro?['all','draft','reviewed']:['all',...D.status.filter(s=>['Geschlossen','Verworfen'].includes(s)===journal&&(kind==='open'?s==='Offen':kind==='ideas'?s!=='Offen':true))];
 const title=macro?'Marktanalysen':journal?'Journal':kind==='open'?'Offene Trades':'Trade-Ideen';
 const description=kind==='open'?'Laufende Positionen.':kind==='ideas'?'Ideen, Watchlist und vorbereitete Trades.':macro?'Öffne deine Wochenanalyse, um Rates und Marktbild zu aktualisieren.':journal?'Geschlossene Trades und verworfene Ideen mit allen Analysen, Screenshots und Notizen. Ein aktiver Status verschiebt den Eintrag zurück zu Trade-Ideen.':'Aktive Ideen und laufende Positionen. Geschlossene und verworfene Einträge erscheinen automatisch im Journal.';
 const actions=macro?(latestAnalysis()?btn('week-open','Aktuelle Wochenanalyse öffnen','primary'):'')+btn('new-macro','+ Neue Marktanalyse')+(latestAnalysis()?btn('desk-rates','Währungen & Rates')+btn('desk-pairs','Paar-Screener'):''):'';
 return pageHead('WORKSPACE',title,description,actions)+(kind==='open' && items.length ? window.FXAnalytics?.openExposure(items,state.settings.accountCurrency)||'' : '')+`<div class="toolbar"><div class="field search"><label for="list-search">Suche</label><input id="list-search" data-list-search placeholder="${macro?'Datum, Titel oder Notiz':'Paar, Titel oder Notiz'}" value="${attr(state.query)}"></div><div class="field"><label for="list-filter">Status</label><select id="list-filter" data-list-filter>${options(statuses,state.filter).replace('>all<','>Alle<').replace('>draft<','>Entwurf<').replace('>reviewed<','>Abgeschlossen<')}</select></div></div><div id="list-results" class="list-stack">${filtered.length?filtered.map(kind==='open'?openPositionRow:recordRow).join(''):empty(items.length?'Keine Treffer':journal?'Noch keine Journal-Einträge':'Noch keine Einträge',items.length?'Passe deine Suche oder den Statusfilter an.':journal?'Sobald du einen Trade schliesst oder eine Idee verwirfst, erscheint der Eintrag hier.':'Starte mit deiner nächsten Analyse.',journal?'go-trades':macro?'new-macro':'new-trade',journal?'Zu den Trade-Ideen':macro?'Analyse erstellen':'Trade-Idee erstellen')}</div>`;
}

function renderMacro(m){const tabs=[['overview','Überblick'],['currencies','Währungen & Rates'],['pairs','FX Paar-Makro-Checkliste'],['events','Catalysts'],['screenshots','Screenshots']];const body=state.tab==='currencies'?renderCurrencies(m):state.tab==='pairs'?renderPairShortlist(m):state.tab==='events'?renderEvents(m):state.tab==='screenshots'?renderImages(m):renderMacroOverview(m);return renderDetailHead(m,'MORGENANALYSE','Macro-Snapshot · '+dateFmt(m.date))+dailyMacroNotice(m)+renderTabs(tabs)+body}
function renderDetailHead(r,eyebrow,subtitle){return `<div class="detail-banner"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(r.title)}</h1><div class="detail-meta">${esc(subtitle)} · Zuletzt geändert ${dateTimeFmt(r.updatedAt)} ${r.kind==='trade'?badge(r.status,statusTone(r.status)):badge(r.reviewed?'Abgeschlossen':'Entwurf',r.reviewed?'good':'neutral')}</div></div><div class="detail-actions">${r.kind==='trade'?btn(isJournalTrade(r)?'go-journal':'go-trades',isJournalTrade(r)?'Zum Journal':'Zu den Trade-Ideen','ghost'):''}${r.kind==='macro'?btn('daily-analysis','Neue Tagesanalyse','primary'):''}${btn('duplicate','Duplizieren')}${btn('print','Drucken')}${btn('delete-record','Löschen','ghost')}</div></div>`}
function renderTabs(tabs){return `<div class="tabs" role="tablist" aria-label="Bereiche">${tabs.map(([id,label])=>`<button role="tab" aria-selected="${state.tab===id}" class="tab ${state.tab===id?'active':''}" data-tab="${id}">${esc(label)}</button>`).join('')}</div>`}
function macroPairStats(m){const pairs=pairList(m);let done=0,total=0,ready=0,watch=0;for(const p of pairs){const s=pairCheckTotals(p);done+=s.done;total+=s.total;if(p.status==='Bereit für Trade-Idee')ready++;if(p.status==='Watchlist')watch++}return {pairs:pairs.length,done,total,ready,watch,missing:total-done}}
function renderMacroOverview(m){const stats=macroPairStats(m);return `<div class="review-strip"><div class="review-cell"><div class="label">Analyse-Datum</div><div class="value">${dateFmt(m.date)}</div></div><div class="review-cell"><div class="label">FX-Paare</div><div class="value">${stats.pairs} vorbereitet</div></div><div class="review-cell"><div class="label">Kandidaten</div><div class="value">${pairList(m).filter(p=>p.status==='Kandidat').length}</div></div><div class="review-cell"><div class="label">Bereit / Watchlist</div><div class="value">${stats.ready} / ${stats.watch}</div></div></div><div class="panel-grid"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Überblick erfassen','Der tägliche Snapshot trennt Währungs-Rohdaten von paarbezogener Makro-Validierung.')}<div class="form-grid">${field('date','Analyse-Datum','date','',null,'','',m.date)}${textField('title','Titel',m.title,'Morgenanalyse …','')}${field('fields.asOf','Datenstand / Uhrzeit','datetime-local','',null,'Alle Uhrzeiten in Europe/Zurich interpretieren.','',get(m,'fields.asOf'))}${field('fields.horizon','Analyse-Horizont','select','',['2–5 Handelstage','1–3 Wochen','Beides'],'','',get(m,'fields.horizon'))}${marketRegimeField(m)}</div>${boxField('fields.marketSummary','Globaler Markt-Überblick / Haupttreiber',get(m,'fields.marketSummary'),'Nur das allgemeine Umfeld: z. B. US-Rates dominieren, Risk-Off wegen Geopolitik, Öl-Schock. Die paarbezogene Bewertung machst du in der FX Paar-Makro-Checkliste.')}<div class="inline-actions"><span class="text-small">Marktüberblick geprüft · <span id="market-checked-day">${esc(validYieldDate(m.fields?.marketSummaryDay)?dateFmt(m.fields.marketSummaryDay):'–')}</span></span>${btn('confirm-market','Überblick für heute bestätigen','outline')}</div>${boxField('fields.overnight','Wichtige Overnight-Entwicklungen',get(m,'fields.overnight'),'Fakten, Veröffentlichungsdatum, Quelle, EdgeFinder-Überschneidung und Interpretation getrennt halten')}</div>`)}${panel(`<div class="card-pad">${sectionHeader('Dein neuer Morgenprozess','Einmal Rohdaten erfassen, dann alle '+stats.pairs+' Paare vergleichen.')}<div class="callout-list">${[['1','EdgeFinder Baseline','Score, Bias, Real Yield Proxy, COT/Retail und relevante Score-Komponenten pro Währung übernehmen.'],['2','Währungen & Rates','Zentralbank, Markpricing, 2Y jetzt, 2Y vor 1W und 2Y vor 2W einmal pro Währung erfassen.'],['3','FX Paar-Makro-Checkliste','Alle '+stats.pairs+' Paare prüfen: Event Risk, Zentralbanken, Rates, Real Yield, Driver, Risk, Intermarket, Positioning und neue Daten.'],['4','Trade-Idee / Journal','Nur die besten Paare als Trade-Idee übernehmen und Entry, Screenshots, Risiko und Review dokumentieren.']].map(x=>`<div class="callout-item"><div class="callout-number">${x[0]}</div><div><strong>${x[1]}</strong><p>${x[2]}</p></div></div>`).join('')}</div><div class="inline-actions mt-24">${btn('macro-currencies','Währungen & Rates','primary')}${btn('macro-pairs','FX Paar-Checkliste öffnen')}</div></div>`)}</div><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Analyse-Fortschritt')}${progress(stats.done,stats.total)}<p class="text-small mt-16">Die alte Tages-Makro-Checkliste wurde entfernt. Makro wird jetzt direkt pro FX-Paar geprüft, damit du keine Zentralbank-/Rates-Texte in ein globales Feld quetschen musst.</p>${btn('macro-pairs','FX Paar-Makro öffnen','outline')}</div>`)}${panel(`<div class="card-pad">${sectionHeader('Schnellzugriff auf Quellen')}${sourceLinks(['calendar','reuters','fedwatch','treasury','fredreal','cftc'])}<p class="text-small mt-16">Die Links öffnen die Originalquellen. Es werden keine Kurse oder News automatisch geladen.</p></div>`)}${panel(`<div class="card-pad">${sectionHeader('Snapshot abschliessen')}<p class="text-small">Ein abgeschlossener Snapshot bleibt bearbeitbar. Beim Übernehmen in einen Trade wird eine separate Kopie eingefroren.</p>${btn('toggle-review',m.reviewed?'Analyse wieder öffnen':'Als abgeschlossen markieren',m.reviewed?'outline':'primary')}</div>`)}</div></div>`}
// Read-only summary of the existing currency fields; never supplies saved defaults.
function currencySummaryHtml(m,c){
  const d=m.currencies?.[c]||{},cur=D.CURRENCIES[c];
  const rate=qualityNumber(d.bankRate,c,'Leitzins');
  const rateText=rate.issue?'Nicht erfasst':new Intl.NumberFormat('de-CH',{minimumFractionDigits:2,maximumFractionDigits:6}).format(rate.value)+' %';
  const value=v=>qualityPresent(v)?String(v):'Nicht erfasst';
  const metric=(label,html)=>`<div class="currency-summary-item"><dt>${esc(label)}</dt><dd>${html}</dd></div>`;
  return `<div class="currency-summary-identity"><h2>${esc(c)} <span>${esc(cur.name)}</span></h2><p>${esc(cur.bank)}</p></div><dl class="currency-summary-metrics">`
    +metric('Währungs-Bias',badge(value(d.bias),String(d.bias||'').includes('Bullish')?'good':String(d.bias||'').includes('Bearish')?'bad':'neutral'))
    +metric('Confidence',esc(value(d.confidence)))
    +metric('Aktueller Leitzins',esc(rateText))
    +metric('Nächste Sitzung',esc(qualityPresent(d.nextMeetingDate)?dateFmt(d.nextMeetingDate):'Nicht erfasst'))
    +metric('Analyse-Datenstand',esc(qualityPresent(d.asOf)?dateTimeFmt(d.asOf):'Nicht erfasst'))
    +'</dl>';
}
function refreshCurrencySummary(doc,key){
  if(state.route!=='macro'||state.tab!=='currencies')return;
  if(!['bias','confidence','bankRate','nextMeetingDate','asOf'].some(field=>key==='currencies.'+state.currency+'.'+field))return;
  const summary=$('#currency-summary');
  if(summary)summary.innerHTML=currencySummaryHtml(doc,state.currency);
}
function meetingSeries(c,meeting){
 return state.settings.meetingHistory?.[c]?.[meeting]||{};
}
function applyMeetingStand(d,meeting,series,through){
 const date=Object.keys(series).filter(day=>day<=through).sort().pop();
 if(!date)return false;
 const point=series[date];
 Object.assign(d,{nextMeetingDate:meeting,pricingNext:String(point.bp),meetingPricingDay:date,
  pricingNextAsOf:date,pricingNextSource:point.source,pricingNextMethod:point.method,meetingHistoryDate:meeting});
 return true;
}
function seedMeetingHistory(m){
 for(const c of C){
  const history=state.settings.meetingHistory?.[c];
  if(!history && !m.currencies?.[c]?.meetingHistoryDate)continue;
  const d=currencyData(m,c);
  const scheduled=d.nextMeetingDate;
  const candidates=scheduled && scheduled>=m.date?[scheduled]:Object.keys(history||{}).filter(k=>k>=m.date).sort();
  if(candidates.some(k=>applyMeetingStand(d,k,history?.[k]||{},m.date)))continue;
  if(d.meetingHistoryDate){
   for(const k of ['pricingNext','meetingPricingDay','pricingNextAsOf','meetingHistoryDate'])delete d[k];
  }
 }
}
function mergedMeetingHistory(...sources){
 const result={};
 for(const source of sources)for(const c of C){
  for(const [meeting,series] of Object.entries(source?.[c]||{})){
   if(!validYieldDate(meeting))continue;
   for(const [day,point] of Object.entries(series||{})){
    if(!validYieldDate(day)||day>meeting||!Number.isFinite(point?.bp))continue;
    const currency=result[c]??={};
    (currency[meeting]??={})[day]={bp:point.bp,source:String(point.source||''),method:String(point.method||'')};
   }
  }
 }
 return result;
}
function meetingHistoryList(c){
 const rows=[];
 for(const meeting of Object.keys(state.settings.meetingHistory?.[c]||{}).sort().reverse()){
  const series=meetingSeries(c,meeting);
  for(const day of Object.keys(series).sort().reverse()){
   rows.push('<tr><td>'+esc(dateFmt(day))+'</td><td>'+esc(dateFmt(meeting))+'</td><td>'+esc(String(series[day].bp))+'</td><td>'+btn('remove-meeting-point','Löschen','outline','data-meeting="'+esc(meeting)+'" data-day="'+esc(day)+'"')+'</td></tr>');
  }
 }
 return rows.length?'<details><summary>Gespeicherte Pricing-Stände ('+rows.length+')</summary><table><thead><tr><th>Datenstand</th><th>Sitzung</th><th>bp</th><th></th></tr></thead><tbody>'+rows.join('')+'</tbody></table></details>':'';
}
function meetingObservation(m,code){
 const d=m.currencies?.[code];
 if(!d || !qualityDate(d.nextMeetingDate) || !String(d.pricingNext??'').trim())return null;
 const bp=num(d.pricingNext);
 const date=String(d.meetingPricingDay || d.pricingNextAsOf || (!m.carriedFrom && m.date) || '').slice(0,10);
 if(bp===null || !qualityDate(date) || (!d.meetingHistoryDate && date>m.date) || d.nextMeetingDate<date)return null;
 return {bp,date,meeting:d.nextMeetingDate,source:d.pricingNextSource||'',method:d.pricingNextMethod||''};
}
function meetingWeek(m,code){
 const current=meetingObservation(m,code);
 if(!current || (current.date!==m.date && m.currencies?.[code]?.meetingHistoryDate!==current.meeting))return {message:'Aktuellen Datenstand für diese Analyse bestätigen.'};
 const day=86400000,target=Date.parse(current.date)-7*day;
 let previous=null;
 for(const prior of state.records){
  if(prior.kind!=='macro' || prior.currencies?.[code]?.meetingHistoryDate || prior.date>=m.date)continue;
  const obs=meetingObservation(prior,code);
  if(!obs || obs.date!==prior.date || obs.meeting!==current.meeting || ['source','method'].some(k=>obs[k]&&current[k]&&obs[k]!==current[k]))continue;
  const time=Date.parse(obs.date);
  if(time>target || time<target-3*day)continue;
  if(!previous || obs.date>previous.date || (obs.date===previous.date && prior.date>previous.analysisDate))previous={...obs,analysisDate:prior.date};
 }
 for(const [date,point] of Object.entries(meetingSeries(code,current.meeting))){
  const time=Date.parse(date);
  if(time>target || time<target-3*day || (previous && previous.date>date))continue;
  if(['source','method'].some(k=>point[k]&&current[k]&&point[k]!==current[k]))continue;
  previous={...point,date,meeting:current.meeting};
 }
 if(!previous)return {message:'Kein vergleichbarer Stand für dieselbe Sitzung vor 7 bis 10 Tagen.'};
 return {delta:current.bp-previous.bp,previous,current};
}
let ratesPreview=null;
// Validate the extension payload before any part of a currency is committed.
function ratesRowError(r){
 if(r.code==='USD'&&r.rateField!=='midpoint')return 'Fed-Midpoint fehlt. Bitte Add-on 2.2.3 verwenden.';
 if(!validRatesRow(r))return 'Ungültiges Datum, Zins oder Wahrscheinlichkeit.';
 const dates=r.meetings;
 if(!r.decisions)return 'Sitzungsdaten fehlen. Bitte Add-on 2.2.3 verwenden.';
 if(!Array.isArray(dates)||dates[0]!==r.meeting||dates.some((d,i)=>
  !validYieldDate(d)||(i>0&&dates[i-1]>=d)||!Number.isFinite(r.decisions?.[d]?.bp))){
  return 'Sitzungspfad fehlt, ist doppelt oder ungeordnet.';
 }
 if(r.decisions[r.meeting].bp!==r.next)return 'Abweichendes Pricing der nächsten Sitzung.';
 for(const [day,point] of Object.entries(r.decisions)){
  if(!dates.includes(day) || (point.prob!==undefined && (!Number.isFinite(point.prob)||point.prob<0||point.prob>100||typeof point.cut!=='boolean')))return 'Ungültige Sitzungsdaten.';
 }
 const first=r.decisions[r.meeting];
 if(first.prob!==undefined&&Math.abs(r.next)<=r.step){
  const expected=[first.cut?0:first.prob,100-first.prob,first.cut?first.prob:0];
  if([r.hike,r.hold,r.cut].some((v,i)=>v!==expected[i]))return 'Wahrscheinlichkeiten passen nicht zur Sitzung.';
 }else if([r.hike,r.hold,r.cut].some(v=>v!==null))return 'Nicht belegte Wahrscheinlichkeiten.';
 if(!r.implied||Object.entries(r.implied).some(([d,v])=>!dates.includes(d)||!Number.isFinite(v)))return 'Ungültiger impliziter Zinspfad.';
 const exact=pricingMeeting({...r,quarterApproxDays:0},'3M');
 const gap=(Date.parse(r.meeting)-Date.parse(pricingCutoff(r.day,3)))/86400000;
 if(r.quarterApproxDays && (exact||gap!==r.quarterApproxDays||gap>14||gap<1))return 'Ungültige 3M-Näherung.';
 for(const [h,key] of [['3M','quarter'],['12M','year']]){
  const date=pricingMeeting(r,h);
  if((date?r.decisions[date].bp:null)!==r[key])return h+' passt nicht zum Sitzungspfad.';
 }
 return '';
}
function validRatesRow(r){
 return C.includes(r.code) && validYieldDate(r.day) && validYieldDate(r.meeting) &&
  r.day<=localDate() && r.meeting>=r.day &&
  (r.year===null || Number.isFinite(r.year)) && (r.quarter===null || Number.isFinite(r.quarter)) && ['rate','next','step'].every(k=>Number.isFinite(r[k])) &&
  r.step>0 && ([r.hike,r.hold,r.cut].every(n=>n===null) || [r.hike,r.hold,r.cut].every(n=>Number.isFinite(n)&&n>=0&&n<=100) && Math.abs(r.hike+r.hold+r.cut-100)<0.01);
}
function pricingCutoff(day,months){
 const target=new Date(day+'T00:00:00Z'),n=target.getUTCDate();
 target.setUTCDate(1);
 target.setUTCMonth(target.getUTCMonth()+months);
 target.setUTCDate(Math.min(n,new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate()));
 return target.toISOString().slice(0,10);
}
function pricingMeeting(row,horizon){
 if(!Array.isArray(row.meetings))return null;
 const normalized=comparableRepriceHorizon(horizon).toLowerCase();
 let meeting=normalized.replace(/^date:/,'');
 if(normalized==='3m'||normalized==='12m'){
  const cutoff=pricingCutoff(row.day,normalized==='3m'?3:12);
  meeting=row.meetings.filter(d=>validYieldDate(d)&&d<=cutoff).sort().pop();
 }
 if(!meeting && normalized==='3m' && row.quarterApproxDays>0)return row.meeting;
 return meeting;
}
function quarterNote(days,meeting){
 return Number.isInteger(days)&&days>0&&days<=14&&validYieldDate(meeting)?'3M-Näherung · '+dateFmt(meeting)+' · '+days+' Tage nach dem 3M-Stichtag':'';
}
// Subtract the two JSON decimal levels before converting percentage points to bp.
// Direct floating-point subtraction can move an exact half-tenth below its boundary.
function levelDifferenceBp(current,prior){
 const parts=value=>{
  const [mantissa,exp='0']=String(value).toLowerCase().split('e');
  const decimals=(mantissa.split('.')[1]||'').length;
  return {digits:BigInt(mantissa.replace('.','')),power:Number(exp)-decimals};
 };
 const a=parts(current),b=parts(prior),power=Math.min(a.power,b.power);
 const scaled=x=>x.digits*10n**BigInt(x.power-power);
 return Number(String(scaled(a)-scaled(b))+'e'+(power+2));
}
const weeklyFormatter=new Intl.NumberFormat('en-US',{useGrouping:false,maximumFractionDigits:1});
function roundedWeek(raw){return Number(weeklyFormatter.format(raw))||0}
function weekExplanation(current,previous,day,date,previousMeeting){
 if(!Number.isFinite(current)||!Number.isFinite(previous)||![day,date,previousMeeting].every(validYieldDate))return '';
 const bp=v=>(v>0?'+':'')+String(Number(v.toFixed(8)))+' bp';
 return 'Aktuell '+bp(current)+' ('+dateFmt(date)+') · Lokal vom '+dateFmt(day)+' '+bp(previous)+' ('+dateFmt(previousMeeting)+'). Beide Werte beziehen sich auf den Referenzzins des Imports. Die Website kann einen anderen Vorwochenstand verwenden.';
}
function weekInfo(date,previousMeeting,day,current,previous){
 const text=weekExplanation(current,previous,day,date,previousMeeting);
 return weeklyFallbackTip(date,previousMeeting,text)||(text?' <span class="text-small" tabindex="0" title="'+attr(text)+'" aria-label="'+attr(text)+'">ⓘ</span>':'');
}
function weeklyPreviewCell(row,horizon){
 const week=row.week;
 if(!week){
  const date=pricingMeeting(row,horizon);
  if(!date)return esc('Kein Sitzungstermin ('+(horizon||'Horizont offen')+')');
  if(!Number.isFinite(row.implied?.[date]))return 'Aktueller Kurvenwert fehlt';
  return 'Kein passender lokaler Vorwochenwert';
 }
 const current=levelDifferenceBp(week.live,row.rate),previous=levelDifferenceBp(week.past,row.rate);
 // The source rounds levels to 0.001 percentage points and pricing to 0.1 bp.
 const reported=row.decisions[week.date]?.bp;
 const warning=Number.isFinite(reported)&&Math.abs(current-reported)>0.100000001?
  '<strong class="pricing-negative">Prüfen · Zinspfad und ausgewiesenes Pricing weichen ab</strong>':'';
 const info=weekInfo(week.date,week.previousMeeting,week.day,current,previous);
 const bp=v=>(v>0?'+':'')+String(Number(v.toFixed(6)));
 return '<strong>'+week.delta.toFixed(1)+' bp</strong><small>'+esc(horizon+' · '+dateFmt(week.date)+' seit '+dateFmt(week.day))+'</small>'+info+
  '<small class="week-calculation">'+esc(bp(current)+' − ('+bp(previous)+') bp')+'</small>'+warning;
}
function weeklyCurveImport(row,horizon){
 const date=pricingMeeting(row,horizon),live=row.implied?.[date];
 if(!Number.isFinite(live))return null;
 const history=state.settings.pricingImports?.[row.code]||{};
 const target=shiftYieldDate(row.day,-7),earliest=shiftYieldDate(target,-3);
 function compare(day,previousMeeting,past){
  // Both rates are percentages. Keep source precision until the final bp delta.
  const rawDelta=levelDifferenceBp(live,past);
  if(!Number.isFinite(rawDelta))return null;
  const delta=roundedWeek(rawDelta);
  return {date,horizon,delta,rawDelta,day,live,past,previousMeeting};
 }
 let fallback=null;
 for(const day of Object.keys(history).sort().reverse()){
  if(day>target||day<earliest||!validYieldDate(day))continue;
  const {path,meetingDates}=history[day]||{};
  if(!path)continue;
  if(Number.isFinite(path[date]))return compare(day,date,path[date]);
  // Prefer an exact match anywhere in the existing window. Never fill an internal gap.
  if(fallback||(Array.isArray(meetingDates)&&meetingDates.some(d=>validYieldDate(d)&&d>=date))||
     Object.keys(path).some(d=>validYieldDate(d)&&d>=date))continue;
  const last=Object.keys(path).filter(d=>validYieldDate(d)&&d>=day&&Number.isFinite(path[d])).sort().pop();
  if(last&&last<date)fallback=compare(day,last,path[last]);
 }
 return fallback;
}
function weeklyFallbackTip(meeting,previousMeeting,extra=''){
 if(!validYieldDate(previousMeeting)||!validYieldDate(meeting)||previousMeeting>=meeting)return '';
 const note='Ersatzwert für die Vorwoche · Der Zinspfad endete früher. Verwendete Sitzung '+dateFmt(previousMeeting)+' statt '+dateFmt(meeting)+'.'+(extra?' '+extra:'');
 return ' <span class="text-small" tabindex="0" title="'+attr(note)+'" aria-label="'+attr(note)+'">ⓘ</span>';
}
const pricingWindows=[['next','Nächste Sitzung'],['quarter','3 Monate'],['year','12 Monate']];
function applyReportedProbability(row){
 const source=row.decisions?.[row.meeting];
 if(Number.isFinite(source?.prob)&&source.prob>=0&&source.prob<=100&&typeof source.cut==='boolean'){
  row.hike=source.cut?0:source.prob;
  row.cut=source.cut?source.prob:0;
  row.hold=100-source.prob;
  if(Math.abs(row.next)>row.step&&source.prob<100){
   row.hold=null;
   if(source.cut)row.hike=null;else row.cut=null;
  }
 }else if(Math.abs(row.next)>=row.step){
  row.hike=row.hold=row.cut=null;
 }
}
function pricingProbabilityNote(bp,step){
 return Math.abs(bp)>step?signed(bp,1)+' bp eingepreist · mehr als ein Standardschritt':'Keine eindeutige Aufteilung';
}
function cleanDecisions(raw){
 const result={};
 for(const [date,p] of Object.entries(raw||{})){
  if(!validYieldDate(date)||!Number.isFinite(p?.bp))continue;
  result[date]={bp:p.bp};
  if(Number.isFinite(p.prob)&&p.prob>=0&&p.prob<=100&&typeof p.cut==='boolean')Object.assign(result[date],{prob:p.prob,cut:p.cut});
 }
 return result;
}
function probabilityPoint(row){
 if(!validYieldDate(row?.meeting)||!Number.isFinite(row.step)||row.step<=0)return null;
 const {meeting,step,hike,hold,cut}=row;
 if(![hike,hold,cut].every(v=>Number.isFinite(v)&&v>=0&&v<=100))return null;
 return {meeting,step,hike,hold,cut};
}
function probabilityHistory(c,through){
 const days=state.settings.pricingImports?.[c]||{};
 const dates=Object.keys(days).filter(day=>day<=through).sort().reverse();
 const day=dates[0],point=days[day]?.prob;
 if(!point)return null;
 function comparison(min,max){
  const date=dates.find(d=>d<=shiftYieldDate(day,-min)&&d>=shiftYieldDate(day,-max)&&days[d].prob);
  const old=days[date]?.prob;
  if(!old)return {reason:'Vergleichsstand fehlt'};
  if(old.meeting!==point.meeting)return {date,reason:'Sitzungswechsel'};
  if(old.step!==point.step)return {date,reason:'Andere Schrittgrösse'};
  return {date,old};
 }
 return {day,point,prior:comparison(1,4),week:comparison(7,10)};
}
function probabilityView(m,c){
 return probabilityHistory(c,[m.date,m.currencies?.[c]?.bankRateAsOf||''].sort().pop());
}
function probabilityTable(m,c){
 const h=probabilityView(m,c);
 if(!h&&m.currencies?.[c]?.probabilityNotice)return '<p>'+esc(m.currencies[c].probabilityNotice)+'</p>';
 if(!h)return '<p>Der nächste bestätigte Rates-Import liefert den ersten Wahrscheinlichkeitsstand.</p>';
 function cell(label,ref,key){
  const delta=ref.old?Number((h.point[key]-ref.old[key]).toFixed(1)):null;
  return '<td><span class="pricing-mobile-label">'+label+'</span>'+(ref.old?ref.old[key]+' % <small>Δ '+signed(delta||0,1)+' pp</small>':ref.reason)+(ref.date?'<small>'+dateFmt(ref.date)+'</small>':'')+'</td>';
 }
 const rows=['hike','hold','cut'].map(key=>'<tr><th scope="row">'+({hike:'Hike',hold:'Hold',cut:'Cut'})[key]+'</th><td><span class="pricing-mobile-label">Aktuell</span>'+h.point[key]+' %</td>'+cell('Letzter Stand',h.prior,key)+cell('Vorwoche',h.week,key)+'</tr>').join('');
 return '<section class="pricing-summary"><h4>Sitzungswahrscheinlichkeiten im Verlauf · '+dateFmt(h.day)+'</h4><p>Sitzung '+dateFmt(h.point.meeting)+' · Schritt '+h.point.step+' bp · Änderung in Prozentpunkten (pp)</p><table><thead><tr><th>Szenario</th><th>Aktuell</th><th>Letzter Stand</th><th>Vorwoche</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
}
function pairProbabilityHtml(m,pair,compact=false){
 const base=pair.slice(0,3),quote=pair.slice(3);
 const a=probabilityView(m,base),b=probabilityView(m,quote);
 function line(key){
  if(!a?.[key].old||!b?.[key].old||a.day!==b.day||a[key].date!==b[key].date)return 'Kein gemeinsamer Vergleichsstand';
  function shift(h){
   const old=h[key].old;
   return ((h.point.hike-old.hike)-(h.point.cut-old.cut))*h.point.step/100;
  }
  const diff=Number((shift(a)-shift(b)).toFixed(2));
  return (diff===0?'Ausgeglichen':'Für '+(diff>0?base:quote))+' · '+dateFmt(a[key].date)+' → '+dateFmt(a.day);
 }
 if(compact)return '<p><strong>Sitzungswahrscheinlichkeiten</strong> · Letzter Stand: '+line('prior')+' · Vorwoche: '+line('week')+'</p>';
 return '<section class="card"><h4>Sitzungswahrscheinlichkeiten · '+esc(pair)+'</h4><p>Veränderung der Hike-minus-Cut-Wahrscheinlichkeit, gewichtet mit der jeweiligen Zinsschrittgrösse.</p><p>Seit letztem Stand · '+line('prior')+'</p><p>Gegenüber Vorwoche · '+line('week')+'</p></section>';
}
function storePricingImport(row,horizon){
 const history=state.settings.pricingImports??={};
 const days=history[row.code]??={};
 // A confirmed import replaces the whole observation for this date.
 const snapshot=days[row.day]={completeImport:true};
 const prob=probabilityPoint(row);
 if(prob)snapshot.prob=prob;
 else delete snapshot.prob;
 snapshot.probUnavailable=!prob;
 snapshot.decisions=cleanDecisions(row.decisions);
 if(row.implied){
  snapshot.path=row.implied;
  if(Array.isArray(row.meetings))snapshot.meetingDates=[...new Set(row.meetings.filter(validYieldDate))].sort();
  else delete snapshot.meetingDates;
 }
 if(Number.isFinite(row.rate))snapshot.rate=row.rate;
 for(const [key] of pricingWindows){
  if(!Number.isFinite(row[key]))continue;
  const meeting=key==='next'?row.meeting:pricingMeeting(row,key==='quarter'?'3M':'12M');
  const point={bp:row[key],meeting:meeting||null};
  if(key==='quarter' && row.quarterApproxDays>0)point.approxDays=row.quarterApproxDays;
  snapshot[key]=point;
 }
 if(row.week && row.week.horizon===horizon && Number.isFinite(row.week.delta)){
  snapshot.selected={bp:row.week.rawDelta??row.week.delta,meeting:row.week.date,horizon,previousDay:row.week.day,previousMeeting:row.week.previousMeeting};
 }
}
function pricingImportsFrom(...sources){
 const history={};
 for(const source of sources)for(const c of C){
  for(const [day,snapshot] of Object.entries(source?.[c]||{})){
   if(!validYieldDate(day))continue;
   if(snapshot?.completeImport===true)(history[c]??={})[day]={completeImport:true};
   const prob=probabilityPoint(snapshot?.prob);
   if(snapshot?.decisions||snapshot?.probUnavailable!==undefined){
    const target=((history[c]??={})[day]??={});
    target.decisions=cleanDecisions(snapshot.decisions);target.probUnavailable=!!snapshot.probUnavailable;
    if(target.probUnavailable)delete target.prob;
   }
   if(prob){const days=history[c]??={};(days[day]??={}).prob=prob;}
   if(Array.isArray(snapshot?.meetingDates)){const days=history[c]??={};(days[day]??={}).meetingDates=[...new Set(snapshot.meetingDates.filter(validYieldDate))].sort();}
   if(snapshot?.path){const days=history[c]??={};(days[day]??={}).path=Object.fromEntries(Object.entries(snapshot.path).filter(([d,v])=>validYieldDate(d)&&Number.isFinite(v)));}
   if(Number.isFinite(snapshot?.rate)){const days=history[c]??={};(days[day]??={}).rate=snapshot.rate;}
   for(const [key] of [...pricingWindows,['selected']]){
    const p=snapshot?.[key];
    if(!Number.isFinite(p?.bp)||(p.meeting!==null&&!validYieldDate(p.meeting)))continue;
    const days=history[c]??={};
    if(key==='selected' && typeof p.horizon!=='string')continue;
    (days[day]??={})[key]={bp:p.bp,meeting:p.meeting,...(key==='quarter'&&quarterNote(p.approxDays,p.meeting)?{approxDays:p.approxDays}:{}),...(key==='selected'?{horizon:p.horizon,...(validYieldDate(p.previousDay)?{previousDay:p.previousDay}:{}),...(validYieldDate(p.previousMeeting)?{previousMeeting:p.previousMeeting}:{})}:{})};
   }
  }
 }
 return history;
}
function pricingBpHtml(value){
 if(!Number.isFinite(value))return '–';
 const rounded=Number(value.toFixed(1));
 const tone=rounded<0?'pricing-negative':rounded>0?'pricing-positive':'';
 return '<span class="'+tone+'">'+signed(rounded||0,1)+' bp</span>';
}
// Assess observed changes in bp; direction is rendered separately by each table.
function ratesMoveSize(delta,start,end,samples){
 if(!Number.isFinite(delta)||!validYieldDate(start)||!validYieldDate(end)||end<start)return '';
 const magnitude=Math.abs(Number(delta.toFixed(1)));
 const elapsed=Math.round((Date.parse(end)-Date.parse(start))/86400000);
 const sizeNames=['Neutral / klein','Beachtenswert','Gross'];
 let level=0,method;
 const moves=[];
 if(samples&&elapsed>0){
  const byDay=new Map(samples.filter(Boolean).map(p=>[p.day,p]));
  for(const p of byDay.values()){
   if(p.day>start)continue;
   const old=byDay.get(shiftYieldDate(p.day,-elapsed));
   if(!old||p.ref==null||old.ref!==p.ref||p.horizon!==old.horizon)continue;
   moves.push(Math.abs(Number((p.value-old.value).toFixed(1))));
   if(moves.length===120)break;
  }
 }
 if(moves.length>=40){
  const below=moves.filter(v=>v<magnitude).length/moves.length;
  level=magnitude===0?0:below>=0.95?2:below>=0.80?1:0;
  method='Historie · '+moves.length+' frühere Veränderungen derselben Kennzahl über '+elapsed+' Kalendertage. Beachtenswert ab 80 %, gross ab 95 % kleineren Vergleichswerten.';
 }else{
  // Scale the provisional daily attention bands by the weekdays between observations.
  const weeks=Math.floor(elapsed/7);
  let weekdays=weeks*5;
  const weekday=new Date(start+'T00:00:00Z').getUTCDay();
  for(let i=1;i<=elapsed%7;i++)if((weekday+i)%7>0&&(weekday+i)%7<6)weekdays++;
  const scale=Math.sqrt(Math.max(1,weekdays));
  level=magnitude>=5*scale?2:magnitude>=2*scale?1:0;
  method='Vorläufige Faustregel für '+Math.max(1,weekdays)+' Wochentag(e): beachtenswert ab '+(2*scale).toFixed(2)+' bp, gross ab '+(5*scale).toFixed(2)+' bp. Beschreibt die Grösse, keine Kursprognose.';
 }
 const basis=moves.length>=40?'Historie':'Faustregel';
 return '<small class="rates-size rates-size-'+level+'" title="'+esc(method)+'">'+sizeNames[level]+' · '+basis+'</small>';
}
function pricingImportTable(m,c){
 const days=state.settings.pricingImports?.[c]||{};
 const through=[m.date,m.currencies?.[c]?.bankRateAsOf||''].sort().pop();
 const dates=Object.keys(days).filter(day=>day<=through).sort().reverse();
 const day=dates[0];
 if(!day)return '';
 const previous=dates.find(d=>d<day && d>=shiftYieldDate(day,-4));
 const target=shiftYieldDate(day,-7);
 const week=dates.find(d=>d<=target && d>=shiftYieldDate(target,-3));
 function change(point,key,date){
  if(!date)return '–';
  const old=days[date][key];
  if(!old||!point.meeting||!old.meeting)return '–';
  if(key==='selected' && old.horizon!==point.horizon)return 'Horizontwechsel';
  if(old.meeting!==point.meeting)return 'Sitzungswechsel';
  const samples=dates.slice(0,500).map(d=>{
   const sample=days[d][key];
   if(!Number.isFinite(sample?.bp)||sample.horizon!==point.horizon)return null;
   return {day:d,value:sample.bp,ref:sample.meeting};
  });
  return 'Δ '+pricingBpHtml(point.bp-old.bp)+ratesMoveSize(point.bp-old.bp,date,day,samples);
 }
 const horizon=days[day].selected?.horizon??m.currencies?.[c]?.pricingChangeHorizon??'12M';
 const fields=[...pricingWindows,['selected','Erwartungsänderung ggü. Vorwoche ('+horizon+')']];
 const rows=fields.map(([key,label])=>{
  const point=days[day][key];
  const prior=days[previous]?.[key];
  const localWeek=days[week]?.[key];
  function comparison(old,date,title){
   const suffix=old && key==='selected' && old.horizon!==horizon?' ('+esc(old.horizon)+')':'';
   const delta=point && old?change(point,key,date):'';
   return '<td><span class="pricing-mobile-label">'+title+(date?' · '+dateFmt(date):'')+'</span>'+
    (old?pricingBpHtml(key==='selected'?roundedWeek(old.bp):old.bp)+suffix+weeklyFallbackTip(old.meeting,old.previousMeeting)+(old.approxDays?'<small>'+esc(quarterNote(old.approxDays,old.meeting))+'</small>':''):'–')+(delta?'<small>'+delta+'</small>':'')+'</td>';
  }
  return '<tr><th scope="row">'+esc(label)+'</th><td class="pricing-now"><span class="pricing-mobile-label">Aktuell</span>'+
   (point?pricingBpHtml(key==='selected'?roundedWeek(point.bp):point.bp)+weeklyFallbackTip(point.meeting,point.previousMeeting)+(point.approxDays?'<small>'+esc(quarterNote(point.approxDays,point.meeting))+'</small>':''):'–')+'</td>'+comparison(prior,previous,'Letzter Stand')+comparison(localWeek,week,'Vorwoche')+'</tr>';
 }).join('');
 function column(label,date){
  return '<th scope="col">'+label+(date?'<small>'+dateFmt(date)+'</small>':'')+'</th>';
 }
 return '<section class="pricing-summary"><h4>Importiertes Marktpricing · '+dateFmt(day)+'</h4><table><thead><tr>'+
  column('Kennzahl')+column('Aktuell',day)+column('Letzter Stand',previous)+column('Vorwoche',week)+
  '</tr></thead><tbody>'+rows+'</tbody></table></section>';

}
function readRatesFor(doc){
 ratesPreview=null;
 if(document.documentElement.dataset.ratesAddon!=='json-2-midpoint'){
  modal('Rates importieren','<p>Für den Fed-Midpoint brauchst du das Add-on ab Version 2.2.3. Entpacke die ZIP im Erweiterungsordner, lade die Erweiterung in Edge oder Chrome neu und aktualisiere diese Seite.</p><a href="./rates-addon.zip?v=2.2.3" download>Erweiterung herunterladen</a>');
  return;
 }
 modal('Rates importieren','<p id="rates-reading">Zinspfade werden von RateProbability geladen …</p>');
 const marker=$('#rates-reading');
 const receive=e=>{
  clearTimeout(timer);
  if(current()?.id!==doc.id || !marker.isConnected)return;
  let data;
  try{data=JSON.parse(e.detail)}catch{data={}}
  if(!Array.isArray(data?.rows)){modal('Rates importieren','<p>'+esc(data?.error||'Abruf fehlgeschlagen.')+'</p>');return}
  const valid=[];
  const columns=['Währung','Stand','Sitzung','Zins','Nächste','3M','12M','Hike / Hold / Cut (%)','Wochenvergleich (lokal)'];
  const lines=C.map(code=>{
   const matches=data.rows.filter(r=>r?.code===code);
   const row=matches[0];
   const error=matches.length!==1?(matches.length?'Doppelte Währung':'Keine Daten'):row.error||ratesRowError(row);
   if(error)return '<tr><th>'+esc(code)+'</th><td colspan="8">Übersprungen · '+esc(String(error))+'</td></tr>';
   const d=doc.currencies?.[row.code];
   const stale=['meetingPricingDay','bankRateAsOf','pricingNextAsOf','pricing3mAsOf','pricing12mAsOf','pricingChangeAsOf']
    .some(key=>row.day<String(d?.[key]||'').slice(0,10)&&validYieldDate(String(d[key]).slice(0,10)));
   if(stale)return '<tr><th>'+esc(row.code)+'</th><td colspan="8">Übersprungen · Neuerer Stand in der Analyse.</td></tr>';
   applyReportedProbability(row);
   const horizon=d?.pricingChangeHorizon??'12M';
   row.week=weeklyCurveImport(row,horizon);
   valid.push(row);
   const value=(number,note='')=>'<strong>'+esc(String(number))+'</strong>'+(note?'<small>'+esc(note)+'</small>':'');
   const horizonValue=(key,h)=>{
    if(row[key]===null)return '–';
    const note=key==='quarter'&&row.quarterApproxDays?
     quarterNote(row.quarterApproxDays,row.meeting):dateFmt(pricingMeeting(row,h));
    return value(row[key]+' bp',note);
   };
   const split=[row.hike,row.hold,row.cut];
   const probability=split.every(v=>v===null)?esc(pricingProbabilityNote(row.next,row.step)):
    value(split.map(v=>v===null?'–':Number(v.toFixed(4))).join(' / '),row.step+' bp Schritt');
   const comparison=weeklyPreviewCell(row,horizon);
   const cells=[value(row.code),esc(dateFmt(row.day)),esc(dateFmt(row.meeting)),
    value(row.rate+' %',code==='USD'?'Fed-Midpoint':''),value(row.next+' bp'),
    horizonValue('quarter','3M'),horizonValue('year','12M'),probability,comparison];
   return '<tr>'+cells.map((v,i)=>'<td data-label="'+attr(columns[i])+'">'+v+'</td>').join('')+'</tr>';
  }).join('');
  ratesPreview={id:doc.id,rows:valid,carry:currentCarry(data.carry)};
  const carry=ratesPreview.carry;
  const carryInfo=!carry||carry.day<(doc.carry?.day||'')?'Carry wird nicht aktualisiert.':('Carry · '+dateFmt(carry.day)+' · '+Object.keys(carry.values).length+' von 56 Richtungen');
  const notice='<p>'+valid.length+' von '+C.length+' Währungen · '+esc(carryInfo)+'</p>'+
   '<p>Wochenvergleich · Aktueller Zinspfad minus lokal gespeicherter Zinspfad. Der Import enthält keine «1w ago»-Kurve der Website.</p>'+
   '<p>Übersprungene Währungen bleiben unverändert. Fehlende Importwerte ersetzen beim erneuten Import den bisherigen Wert desselben Tages. Frühere Tage bleiben erhalten.</p>';
  modal('RateProbability · Vorschau',notice+'<div class="rates-preview"><table><thead><tr>'+
   columns.map(label=>'<th scope="col">'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+lines+'</tbody></table></div>',
   btn('close-modal','Abbrechen')+(valid.length?btn('apply-rates-import',valid.length+' Währungen übernehmen','primary'):''),'rates-dialog');
 };
 const timer=setTimeout(()=>{
  document.removeEventListener('tradingdesk-rates-result',receive);
  if(marker.isConnected)modal('Rates importieren','<p>Zeitüberschreitung. Prüfe deine Anmeldung bei RateProbability.</p>');
 },210000);
 document.addEventListener('tradingdesk-rates-result',receive,{once:true});
 document.dispatchEvent(new Event('tradingdesk-read-rates'));
}
function clearImportedWeek(d){
 d.pricingChange='';
 for(const field of ['Raw','AsOf','HistoricalAsOf','RefPeriod','Meeting','PreviousMeeting','CurrentBp','PreviousBp','Source','Method','Instrument'])delete d['pricingChange'+field];
}
async function saveRatesPreview(doc){
 if(!ratesPreview?.rows.length || ratesPreview.id!==doc?.id || doc.kind!=='macro')return;
 const source='RateProbability',history=state.settings.meetingHistory??={};
 if(ratesPreview.carry && ratesPreview.carry.day>=(doc.carry?.day||'')){
  doc.carry=ratesPreview.carry;
  doc.carry.importedAt=now();
 }
 for(const r of ratesPreview.rows){
  const d=currencyData(doc,r.code),currency=history[r.code]??={},series=currency[r.meeting]??={};
  if(r.week && r.week.horizon===(d.pricingChangeHorizon??'12M')){
   const w=r.week;
   Object.assign(d,{pricingChange:String(w.delta),pricingChangeRaw:w.rawDelta,pricingChangeAsOf:r.day,pricingChangeHistoricalAsOf:w.day,
    pricingChangeUnit:'bp',pricingChangeMethod:'OIS',pricingChangeInstrument:'RateProbability · Implied Rate Path',
    pricingChangeSource:source,pricingChangeRefPeriod:w.horizon+(w.previousMeeting===w.date?' · gleicher Sitzungstermin':' · letzter verfügbarer Sitzungstermin')+' (lokaler JSON-Vergleich)',
    pricingChangeMeeting:w.date,pricingChangePreviousMeeting:w.previousMeeting,pricingChangeCurrentBp:levelDifferenceBp(w.live,r.rate),pricingChangePreviousBp:levelDifferenceBp(w.past,r.rate)});
  }else if(d.pricingChangeSource===source){
   clearImportedWeek(d);
  }
  storePricingImport(r,d.pricingChangeHorizon??'12M');
  const prior=probabilityHistory(r.code,r.day)?.prior,previous=prior?.old;
  d.probPreviousDay=previous?prior.date:'';
  for(const [date,points] of Object.entries(currency)){
   if(date!==r.meeting&&points[r.day]?.source===source)delete points[r.day];
  }
  for(const [key,field] of [['hike','probHikeChange'],['hold','probHoldChange'],['cut','probCutChange']])d[field]=previous?String(previous[key]):'';
  series[r.day]={bp:r.next,source,method:'OIS'};
  applyMeetingStand(d,r.meeting,series,r.day);
  Object.assign(d,{bankRate:String(r.rate),bankRateSource:source,bankRateAsOf:r.day,
   probabilityNotice:r.hold===null?pricingProbabilityNote(r.next,r.step):'',probHike:r.hike===null?'':String(r.hike),probHold:r.hold===null?'':String(r.hold),probCut:r.cut===null?'':String(r.cut),probabilityStepBp:r.step});
  for(const [key,field] of [['quarter','pricing3m'],['year','pricing12m']]){
   const available=Number.isFinite(r[key]);
   if(!available&&qualityPresent(d[field])&&d[field+'Source']!==source)continue;
   d[field]=available?String(r[key]):'';
   d[field+'Source']=available?source:'';
   d[field+'AsOf']=available?r.day:'';
   d[field+'Method']=available?'OIS':'';
   if(field==='pricing3m')d.pricing3mNote=quarterNote(r.quarterApproxDays,r.meeting);
  }
 }
 ratesPreview=null;
 updateRecord(doc);closeModal();render();
 await flush();toast('Rates übernommen.');
}
function weeklyPricingHtml(m,c){
 const w=meetingWeek(m,c);
 const result=w.previous?signed(w.delta,1)+' bp · '+dateFmt(w.previous.date)+' ('+signed(w.previous.bp,1)+' bp) → '+dateFmt(w.current.date)+' ('+signed(w.current.bp,1)+' bp)':w.message;
 return pricingImportTable(m,c)+driverTable(m,c)+'<p class="text-small"><strong>Wochenvergleich nächste Sitzung</strong> · '+esc(result)+'</p>'+
  '<div class="field"><label for="meeting-point-day">Beobachtungsdatum</label><input id="meeting-point-day" type="date" value="'+localDate()+'"></div>'+
  btn('confirm-meeting-pricing','Pricing speichern','outline')+meetingHistoryList(c);
}
function weeklyPairText(a,b){
 if(!a?.previous || !b?.previous)return '–';
 if(a.previous.date!==b.previous.date)return 'Vergleichstage verschieden';
 return signed(a.delta-b.delta,1)+' bp · '+dateFmt(a.previous.date);
}
function shiftYieldDate(date,days){
 const stamp=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(stamp)?new Date(stamp+days*86400000).toISOString().slice(0,10):'';
}
function suggestedClose(){
 let date=shiftYieldDate(localDate(),-1);
 while([0,6].includes(new Date(date).getUTCDay()))date=shiftYieldDate(date,-1);
 return date;
}
function validYieldDate(date){
 return typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && shiftYieldDate(date,0)===date;
}
function applyYieldHistory(m,c,through){
 const history=state.settings.yieldHistory?.[c]||{};
 const latest=Object.keys(history).filter(date=>date<=through).sort().pop();
 if(!latest)return;
 const d=currencyData(m,c);
 d.yieldCloseDate=latest;
 d.yield2=String(history[latest]);
 for(const [field,days] of [['yield2Prev',7],['yield2Prev2',14]]){
  const value=history[shiftYieldDate(latest,-days)];
  d[field]=value===undefined?'':String(value);
 }
}
function seedYieldHistory(m){
 const through=shiftYieldDate(m.date,-1);
 for(const c of C){
  const d=m.currencies?.[c];
  if(d?.yieldCloseDate && d.yieldCloseDate>through){
   for(const key of ['yieldCloseDate','yield2','yield2Prev','yield2Prev2'])delete d[key];
  }
  applyYieldHistory(m,c,through);
 }
}
function storeYieldClose(m,c,date,value){
 if(!C.includes(c)||!validYieldDate(date)||date>localDate()||String(value??'').trim()===''||num(value)===null)return false;
 const history=state.settings.yieldHistory??={};
 (history[c]??={})[date]=num(value);
 // Backfills update the comparisons while preserving the close currently shown.
 const displayed=currencyData(m,c).yieldCloseDate||date;
 applyYieldHistory(m,c,date>displayed?date:displayed);
 updateRecord(m);
 return true;
}
function removeYieldClose(m,c,date){
 const history=state.settings.yieldHistory?.[c];
 if(!history || !Object.hasOwn(history,date))return;
 delete history[date];
 const d=currencyData(m,c);
 const displayed=d.yieldCloseDate;
 if(displayed){
  if(displayed===date){
   for(const field of ['yieldCloseDate','yield2','yield2Prev','yield2Prev2'])delete d[field];
  }
  applyYieldHistory(m,c,displayed);
 }
 updateRecord(m);
}
function yieldHistoryList(c){
 const history=state.settings.yieldHistory?.[c]||{};
 const days=Object.keys(history).filter(validYieldDate).sort().reverse();
 if(!days.length)return '';
 const rows=days.map(date=>'<tr><td>'+esc(dateFmt(date))+'</td><td>'+esc(String(history[date]))+' %</td><td>'+btn('remove-yield-close','Löschen','outline','data-date="'+esc(date)+'"')+'</td></tr>').join('');
 return '<details><summary>Gespeicherte Schlusswerte ('+days.length+')</summary><table><thead><tr><th>Schlussdatum</th><th>Rendite</th><th>Aktion</th></tr></thead><tbody>'+rows+'</tbody></table></details>';
}
function yieldEditor(c,d){
 const dates=d.yieldCloseDate?'<p class="text-small">Schluss '+esc(dateFmt(d.yieldCloseDate))+' · 1 Woche '+esc(dateFmt(shiftYieldDate(d.yieldCloseDate,-7)))+' · 2 Wochen '+esc(dateFmt(shiftYieldDate(d.yieldCloseDate,-14)))+'</p>':'';
 return '<div class="form-grid"><div class="field"><label for="yield-close-date">Schlussdatum</label><input type="date" id="yield-close-date" value="'+suggestedClose()+'"></div><div class="field"><label for="yield-close-value">2Y-Staatsanleiherendite (%)</label><input type="number" step="any" id="yield-close-value" placeholder="0.000"></div></div>'+btn('save-yield-close','Schlusswert speichern','outline')+dates+yieldHistoryList(c);
}
function importYieldHistory(incoming,local){
 const result={};
 for(const c of C){
  const merged={};
  for(const series of [incoming?.[c],local?.[c]])for(const [date,value] of Object.entries(series||{})){
   if(validYieldDate(date)&&typeof value==='number'&&Number.isFinite(value))merged[date]=value;
  }
  if(Object.keys(merged).length)result[c]=merged;
 }
 return result;
}
function currencyInputSections(m,c,d){return `<details class="currency-input-section card" data-currency-detail="${attr(m.id+':'+c+':A')}"${currencyDetailOpen(m.id+':'+c+':A')}><summary class="currency-section-heading" id="currency-section-A">Zinspfad</summary><div class="currency-section-body"><div class="form-grid">${currencyField(c,'bankRate','Aktueller Leitzins (%)','number','0.00','','Wert in Prozent eintragen; für deine Vergleiche denselben Referenzsatz verwenden.')}${currencyField(c,'bankDate','Letzte Zentralbankentscheidung','date')}${currencyField(c,'nextMeetingDate','Nächste Zentralbank-Sitzung','date')}${currencyField(c,'tone','Zentralbank-Ton','select','',['Hawkish','Leicht Hawkish','Neutral','Leicht Dovish','Dovish','Unklar'])}<div class="field"><span>Ton geprüft · <span id="tone-checked-day">${esc(validYieldDate(d.toneCheckedDay)?dateFmt(d.toneCheckedDay):'–')}</span></span>${btn('confirm-tone','Ton für heute bestätigen','outline')}</div>${currencyField(c,'pricingNext','Nächste Sitzung: erwartete Veränderung (bp)','number','z. B. -25')}</div><div id="meeting-week">${weeklyPricingHtml(m,c)}</div><div class="form-grid">${currencyField(c,'pricing3m','Pricing in 3 Monaten (kumulierte bp)','number','Optional')}${currencyField(c,'pricing12m','Pricing in 12 Monaten (kumulierte bp)','number','Optional')}</div><div class="currency-subsection"><h4>Erwartungsänderung gegenüber Vorwoche</h4><div class="form-grid">${changeHorizonFields(c,d)}${currencyField(c,'pricingChange','Änderung des gewählten Pricings ggü. Vorwoche (bp)','number','z. B. +12.5','','Kumulierte Erwartungsänderung in bp. Positiv = hawkisheres Pricing, negativ = dovisheres Pricing. Keine Hike-/Hold-/Cut-Wahrscheinlichkeit.')}</div></div></div></details><details class="currency-input-section card" data-currency-detail="${attr(m.id+':'+c+':B')}"${currencyDetailOpen(m.id+':'+c+':B')}><summary class="currency-section-heading" id="currency-section-B">Sitzungswahrscheinlichkeiten</summary><div class="currency-section-body"><div class="currency-subsection"><h4>Sitzungswahrscheinlichkeiten</h4><p class="currency-section-note">Aktueller und vorheriger Stand jeweils in %. Der Import vergleicht mit dem letzten vergleichbaren Stand der vier vorangegangenen Tage. Das Datum steht im Verlauf.</p><div class="currency-probabilities"><div class="currency-probability-column">${currencyField(c,'probHike','Hike aktuell (%)','number','0–100')}${currencyField(c,'probHikeChange','Hike vorher (%)','number','z. B. 75')}</div><div class="currency-probability-column">${currencyField(c,'probHold','Hold / Pause aktuell (%)','number','0–100')}${currencyField(c,'probHoldChange','Hold vorher (%)','number','z. B. 25')}</div><div class="currency-probability-column">${currencyField(c,'probCut','Cut aktuell (%)','number','0–100')}${currencyField(c,'probCutChange','Cut vorher (%)','number','z. B. 0')}</div></div></div>${probabilityTable(m,c)}</div></details><details class="currency-input-section card" data-currency-detail="${attr(m.id+':'+c+':C')}"${currencyDetailOpen(m.id+':'+c+':C')}><summary class="currency-section-heading" id="currency-section-C">2Y & Realzins</summary><div class="currency-section-body">${yieldEditor(c,d)}<div class="form-grid">${currencyField(c,'yield2','2Y-Rendite aktuell (%)','number','',null,'','','readonly')}${currencyField(c,'yield2Prev','Vor 1 Woche (%)','number','',null,'','','readonly')}${currencyField(c,'yield2Prev2','Vor 2 Wochen (%)','number','',null,'','','readonly')}${currencyField(c,'real','EdgeFinder Real Yield (%)','number','Leitzins − CPI YoY')}<div class="field"><span>Real Yield · Stand <span id="real-observation-day">${esc(d.realHistoryDay?dateFmt(d.realHistoryDay):'–')}</span></span>${btn('confirm-real-yield','Wert für heute bestätigen','outline')}</div>${currencyField(c,'realTenor','Realzins-Definition / Methode','text','EdgeFinder: Leitzins − CPI YoY')}</div></div></details><section class="currency-input-section card" aria-labelledby="currency-section-D"><div class="currency-section-heading"><span class="currency-section-letter" aria-hidden="true">D</span><h3 id="currency-section-D">Bias & Interpretation</h3></div><div class="currency-section-body"><div class="form-grid">${currencyField(c,'bias','Währungs-Bias','select','',D.bias)}${currencyField(c,'confidence','Confidence','select','',['High','Medium','Low'])}${currencyField(c,'asOf','Datenstand / Uhrzeit','datetime-local')}</div>${boxField(`currencies.${c}.notes`,'Interpretation',d.notes,'Was hat sich verändert, was ist eingepreist und was könnte den Bias ändern?')}${boxField(`currencies.${c}.source`,'Quellen / Links / Datenstand',d.source,'Originalquelle, Zeitpunkt, ggf. Datenanbieter und Kontrakt')}</div></section>`}
// Transient view state only; no changes to records or IndexedDB.
const currencyDetailStates=new Map();
function currencyDetailOpen(key){return currencyDetailStates.get(key)?' open':'';}
function rememberCurrencyDetail(el){
  const key=el?.dataset?.currencyDetail;
  if(key && el.isConnected!==false)currencyDetailStates.set(key,!!el.open);
}
function rememberCurrencyDetails(){for(const el of $$('details[data-currency-detail]'))rememberCurrencyDetail(el);}
const CURRENCY_DOCUMENTATION_FIELDS=[
  'bankRateRefType','bankRateDefinition','bankRateSource','bankRateAsOf',
  ...['pricingNext','pricing3m','pricing12m'].flatMap(prefix=>['AsOf','Source','Instrument','Method','RefPeriod','RefRate'].map(suffix=>prefix+suffix)),
  'pricingChangeAsOf','pricingChangeHistoricalAsOf','pricingChangeMethod','pricingChangeInstrument','pricingChangeRefPeriod','pricingChangeSource'
];
function currencyDocumentationStatus(d){
  const count=CURRENCY_DOCUMENTATION_FIELDS.filter(key=>qualityPresent(d[key])).length;
  return 'Datenqualität: '+(count===0?'Nicht dokumentiert':count===CURRENCY_DOCUMENTATION_FIELDS.length?'Vollständig dokumentiert':'Teilweise dokumentiert');
}
function refreshCurrencyDocumentation(doc,key){
  if(state.route!=='macro'||state.tab!=='currencies'||!key.startsWith('currencies.'+state.currency+'.'))return;
  const el=$('#currency-documentation-status');
  if(el)el.textContent=currencyDocumentationStatus(doc.currencies?.[state.currency]||{});
}
const CURRENCY_FOCUS_BRIEF={
USD:['Fed-Pricing & US-2Y','Relatives Wachstum & globale USD-Liquidität'],EUR:['€STR/OIS & deutsche 2Y-Benchmark','Energie & Eurozonen-Konjunktur'],GBP:['SONIA/OIS & UK-Gilts','Löhne, Dienstleistungen & Inflation'],JPY:['BoJ-Normalisierung & Renditedifferenzen','Carry-Unwinding & Interventionen'],AUD:['RBA-Pricing & australische 2Y','China, Industriemetalle & Risikosentiment'],NZD:['OCR/OIS & RBNZ-Pfad','China/Asien & Exportpreise'],CAD:['BoC-Pricing & US-Zinsdifferenz','Öl & US-Konjunktur'],CHF:['SNB & SARON/OIS','Inflation, Safe Haven & Interventionen']};
function currencyOverviewHtml(m,c){return C.map(x=>{const v=m.currencies?.[x]||{},bias=v.bias||'Unbewertet';return `<button type="button" class="currency-quick-row ${x===c?'active':''}" data-currency="${x}" aria-pressed="${x===c}" aria-label="${attr(x+' · '+D.CURRENCIES[x].name+' · '+bias+' · Confidence: '+(v.confidence||'Nicht erfasst'))}"><strong>${esc(x)}</strong>${badge(bias,bias.includes('Bullish')?'good':bias.includes('Bearish')?'bad':'neutral')}<span class="currency-quick-confidence">${esc(v.confidence||'–')}</span></button>`;}).join('');}
function currencyUpcomingEvents(m,c){
// Archived analyses use their own date as reference.
const reference=qualityDate(m.date),d=m.currencies?.[c]||{};if(!reference)return [];
const events=(m.events||[]).filter(e=>e&&eventCurrenciesMatch(e,c,c)).map(e=>({...e,date:qualityDate(e.at)})).filter(e=>e.date&&e.date.day>=reference.day);
const meeting=qualityDate(d.nextMeetingDate);if(meeting&&meeting.day>=reference.day&&!events.some(e=>e.date.day===meeting.day&&importantRateDecision(e.title)))events.push({title:D.CURRENCIES[c].bank+' · Sitzung',at:d.nextMeetingDate,date:meeting,currency:c,impact:''});
return events.sort((a,b)=>a.date.start-b.date.start);}
function currencyWatchHtml(m,c){const events=currencyUpcomingEvents(m,c),reference=qualityDate(m.date);return `<h3>Worauf bei ${esc(c)} achten?</h3><ul class="currency-driver-list">${CURRENCY_FOCUS_BRIEF[c].map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h4>Erfasste Termine${reference?' ab '+esc(dateFmt(m.date)):''}</h4>`+(events.length?`<ul class="currency-event-list">${events.slice(0,3).map(e=>`<li><strong>${esc(e.title||'Unbenanntes Event')}</strong><span>${esc(e.date.dayOnly?dateFmt(e.at):dateTimeFmt(e.at))} · ${esc(e.currency||'Global')}${e.impact==='High'?' · High Impact':''}</span></li>`).join('')}</ul>`:`<p class="currency-empty-note">${reference?'Keine anstehenden Termine erfasst.':'Für die Terminübersicht fehlt ein gültiges Analyse-Datum.'}</p>`)+`<button type="button" class="button button-ghost button-small" data-tab="events">${events.length>3?'Weitere Termine & Catalysts':'Catalysts öffnen'}</button><p class="currency-sidebar-note">Nur gespeicherte Termine · kein Live-Kalender</p>`;}
function currencySidebarHtml(m,c){const cur=D.CURRENCIES[c];return `<aside class="currency-sidebar" aria-label="Währungsübersicht und Recherche"><section class="currency-overview-card card"><h3>Alle Währungen im Blick</h3><div class="currency-overview-labels" aria-hidden="true"><span>Währung</span><span>Bias</span><span>Conf.</span></div><div id="currency-quick-list">${currencyOverviewHtml(m,c)}</div></section><section id="currency-watch" class="currency-watch card">${currencyWatchHtml(m,c)}</section><details class="currency-details currency-research card" data-currency-detail="${attr(m.id+':'+c+':sources')}"${currencyDetailOpen(m.id+':'+c+':sources')}><summary><span class="currency-details-copy"><strong>Quellen & Recherche</strong></span></summary><div class="currency-details-body">${sourceResourceList([cur.source,cur.rate,cur.yield,...cur.other])}<p class="currency-sidebar-note">${esc(cur.focus)}</p></div></details></aside>`;}
function refreshCurrencySidebar(doc,key){if(state.route!=='macro'||state.tab!=='currencies')return;if(key==='currencies.'+state.currency+'.bias'||key==='currencies.'+state.currency+'.confidence'){const el=$('#currency-quick-list');if(el)el.innerHTML=currencyOverviewHtml(doc,state.currency);}if(key==='currencies.'+state.currency+'.nextMeetingDate'){const el=$('#currency-watch');if(el)el.innerHTML=currencyWatchHtml(doc,state.currency);}}
function syncCurrencyNavHeight(){const nav=$('.currency-nav');if(nav)document.documentElement.style.setProperty('--fx-currency-nav-height',nav.getBoundingClientRect().height+'px');}
function renderCurrencies(m){const c=state.currency,CUR=D.CURRENCIES[c],d=currencyData(m,c);return `<section class="card card-pad">${btn('read-rates-import','Rates importieren','primary')} <a class="button button-ghost" href="./rates-addon.zip?v=2.2.3" download>Add-on 2.2.3 herunterladen</a><p class="text-small">${C.map(code=>code+' · '+(validYieldDate(m.currencies?.[code]?.bankRateAsOf)?dateFmt(m.currencies[code].bankRateAsOf):'kein Stand')).join(' / ')}</p></section><nav class="currency-tabs currency-nav" aria-label="Währung auswählen">${C.map(x=>`<button type="button" class="currency-tab ${x===c?'active':''}" data-currency="${x}" aria-pressed="${x===c}" aria-label="${attr(x+' · '+D.CURRENCIES[x].name)}">${x}</button>`).join('')}</nav><section id="currency-summary" class="currency-summary card" aria-label="Aktuelle Währungsübersicht">${currencySummaryHtml(m,c)}</section><details class="currency-details currency-pair-comparison card" data-currency-detail="${attr(m.id+':pair')}"${currencyDetailOpen(m.id+':pair')}><summary><span class="currency-details-copy"><strong>Paarvergleich</strong><span>2Y- und Realzins-Differential berechnen</span></span><span class="currency-details-action"><span class="when-closed">Rechner öffnen</span><span class="when-open">Rechner schliessen</span></span></summary><div class="currency-details-body"><p class="currency-section-note">Schnellvergleich deiner Währungsdaten. Die vollständige Bewertung bleibt in der FX Paar-Makro-Checkliste.</p><div class="form-grid">${field('fields.compareBase','Base Currency','select','',C,'','',get(m,'fields.compareBase')||'USD')}${field('fields.compareQuote','Quote Currency','select','',C,'','',get(m,'fields.compareQuote')||'JPY')}</div><div id="macro-spread">${spreadHtml(m)}</div></div></details><div class="panel-grid currency-work-layout"><div class="list-stack">${currencyInputSections(m,c,d)}</div>${currencySidebarHtml(m,c)}</div>`}
function changeHorizonChoice(value){
  const h=String(value??'').trim();
  return h==='12M'||h==='3M'?h:'custom';
}
function changeHorizonFields(c,d){
  const mode=changeHorizonChoice(d.pricingChangeHorizon);
  const custom=d.pricingChangeCustomHorizon??(mode==='custom'?d.pricingChangeHorizon:'');
  const key='currencies.'+c+'.';
  return field(key+'pricingChangeHorizonChoice','Horizont der Erwartungsänderung','select','',['12M','3M','Benutzerdefiniert'],'Standard: 12M. Für andere Horizonte ausdrücklich umstellen.','',mode==='custom'?'Benutzerdefiniert':mode)
    +(mode==='custom'?field(key+'pricingChangeCustomHorizon','Benutzerdefinierter Horizont','text','z. B. 6M oder nächster konkreter Sitzungstermin',null,'Zeitraum eindeutig angeben; ein leerer Horizont verhindert den automatischen Vergleich.','',custom):'');
}
function currencyUnitField(c,key,label,expectedUnit){
  const d=currencyData(state.record||current(),c);
  const value=d[key]===undefined||d[key]===null?expectedUnit:d[key];
  return field('currencies.'+c+'.'+key,label,'select','',[expectedUnit,'Unklar / abweichend'],'Standard: '+expectedUnit+'. Andere Quellen-Einheiten vor der Eingabe umrechnen. Diese Auswahl ändert keine gespeicherte Zahl.','',value);
}
function currencyField(c,key,label,type='text',placeholder='',choices=null,hint='',span='',extra=''){
  const doc=state.record||current();
  const d=currencyData(doc,c);
  const html=field(`currencies.${c}.${key}`,label,type,placeholder,choices,hint,span,get(d,key),extra);
  if(key!=='pricingChange')return html;
  const tip=weekInfo(d.pricingChangeMeeting,d.pricingChangePreviousMeeting,d.pricingChangeHistoricalAsOf,d.pricingChangeCurrentBp,d.pricingChangePreviousBp);
  return tip?html.replace('</label>',tip+'</label>'):html;
}
function spreadHtml(m){
  const a=get(m,'fields.compareBase')||'USD',b=get(m,'fields.compareQuote')||'JPY';
  if(a===b)return '<p class="text-small">Wähle zwei unterschiedliche Währungen.</p>';
  const x=currencyData(m,a),y=currencyData(m,b);
  const pairValue=(key,label)=>{
    const issues=[ratesInputIssue(x,a,key,label),ratesInputIssue(y,b,key,label)].filter(Boolean);
    const v=qualityNumber(x[key],a,label).value,w=qualityNumber(y[key],b,label).value;
    return {value:issues.length?null:(v-w)*100,issues};
  };
  const now=pairValue('yield2','2Y-Rendite jetzt'),week=pairValue('yield2Prev','2Y-Rendite vor 1 Woche'),two=pairValue('yield2Prev2','2Y-Rendite vor 2 Wochen');
  const spread=now.value,delta1=spread!==null&&week.value!==null?spread-week.value:null,delta2=spread!==null&&two.value!==null?spread-two.value:null;
  const realQuality=realYieldQuality(x,y,a,b),realResult=pairValue('real','EdgeFinder Real Yield');
  const real=realQuality.ok?realResult.value:null;
  const issues=[...new Set([...now.issues,...week.issues,...two.issues,...realResult.issues,...realQuality.issues])];
  const constText=delta1===null?'Für die Veränderung fehlen die 1W-Vergleichswerte.':delta1>0?'Das 2Y-Differential bewegt sich seit letzter Woche zugunsten der Base.':delta1<0?'Das 2Y-Differential bewegt sich seit letzter Woche zugunsten der Quote.':'Das 2Y-Differential ist seit letzter Woche unverändert.';
  return `<div class="metric-result triple"><div class="review-cell"><div class="label">${a} – ${b} · 2Y Spread jetzt</div><div class="value numeric-value">${spread===null?'Nicht berechnet':signed(spread,1)+' bp'}</div></div><div class="review-cell"><div class="label">Veränderung vs. vor 1 Woche</div><div class="value numeric-value">${delta1===null?'Nicht berechnet':signed(delta1,1)+' bp'}</div></div><div class="review-cell"><div class="label">Veränderung vs. vor 2 Wochen</div><div class="value numeric-value">${delta2===null?'Nicht berechnet':signed(delta2,1)+' bp'}</div></div></div><div class="form-note mt-16 no-margin">${spread===null?'Trage für beide Währungen vergleichbare 2Y-Renditen in % ein.':constText}${real!==null?' Vergleichbares Real-Yield-Differential: '+signed(real,1)+' bp'+'.':''}</div>${issues.length?`<div class="alert warn mt-16"><strong>Berechnung nicht möglich:</strong><ul>${issues.map(issue=>`<li>${esc(issue)}</li>`).join('')}</ul></div>`:''}`;
}
function fxPairDefaults(){return FX_PAIRS.map((pair,i)=>({id:'g7-'+pair,pair,order:i+1,direction:'',status:'Ungeprüft',confidence:'',edge:'',rates:'',driver:'',technical:'Noch nicht geprüft',checks:{},thesis:'',invalidation:'',notes:''}))}
// Add missing canonical pairs without rewriting existing analyses or their IDs.
// The legacy g7- ID prefix remains stable for saved references and backups.
function pairList(m){
  if(!Array.isArray(m.pairs))m.pairs=[];
  const existing=new Set(m.pairs.filter(Boolean).map(p=>String(p.pair||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,6)));
  for(const p of fxPairDefaults())if(!existing.has(p.pair)){m.pairs.push(p);existing.add(p.pair)}
  return m.pairs;
}
function pairData(m,id){return pairList(m).find(x=>x.id===id)||null}
function biasTone(v){return String(v||'').includes('Long')||String(v||'').includes('Bestätigt')?'good':String(v||'').includes('Short')||String(v||'').includes('Widerspricht')?'bad':String(v||'').includes('Nicht')?'warn':'neutral'}
function pairField(id,key,label,type='text',placeholder='',choices=null,hint='',span='',extra=''){const p=pairData(state.record,id)||{};return field(`pairs.${id}.${key}`,label,type,placeholder,choices,hint,span,get(p,key),extra)}
const pairScreenDefaults={query:'',filter:'Alle',sort:'Paar',comparison:'yield'};
const pairScreen={...pairScreenDefaults};
function stableValue(value){
 if(Array.isArray(value))return value.map(stableValue);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stableValue(value[k])]));
 return value;
}
function currencyView(m,code){
 // Defaults affect top-level fields only. Never initialise a record during a read.
 return currencyData({currencies:{[code]:{...m.currencies?.[code]}}},code);
}
function pairBasis(m,p){
 return JSON.stringify(stableValue([currencyView(m,p.pair.slice(0,3)),currencyView(m,p.pair.slice(3))]));
}
function rememberPairBasis(m,p){if(!p.reviewBasis)p.reviewBasis=p.lastPairReview?.basis||pairBasis(m,p)}
function captureExistingPairReviews(m){
 if(m?.kind!=='macro')return;
 for(const p of pairList(m))if(p.status!=='Ungeprüft'||Object.values(p.checks||{}).includes('done')||p.direction||p.confidence)rememberPairBasis(m,p);
}
function pairNeedsReview(m,p){return !!p.reviewBasis&&p.reviewBasis!==pairBasis(m,p)}
function pairReviewNotice(m,p){
 const stale=pairNeedsReview(m,p);
 return `<div class="form-note"><strong>${stale?'Grundlage seit letzter Prüfung geändert':p.reviewedBasisAt?'Datenstand bestätigt am '+esc(dateTimeFmt(p.reviewedBasisAt)):'Datenstand noch nicht ausdrücklich bestätigt'}</strong><p>${stale?'Währungswerte oder Metadaten von '+esc(p.pair.slice(0,3))+' / '+esc(p.pair.slice(3))+' wurden geändert. Bewertung und Häkchen bleiben erhalten. Bitte die Auswirkungen prüfen.':'Bestätige nach deiner Prüfung die aktuelle Währungsgrundlage. Das ändert weder Bias noch Status oder Häkchen.'}</p>${btn('pair-basis-confirm','Aktuellen Datenstand geprüft','outline',`data-pair-id="${attr(p.id)}"`)}</div>`;
}
function relevantPairEvents(m,p){return (m.events||[]).filter(e=>eventCurrenciesMatch(e,p.pair.slice(0,3),p.pair.slice(3))).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)))}
function selectedPairEvent(m,p){return relevantPairEvents(m,p).find(e=>e.id===p.catalystEventId)||null}
function pairEventPicker(m,p){
 const list=relevantPairEvents(m,p),selected=selectedPairEvent(m,p);
 return `<div class="field"><label for="pair-catalyst-${attr(p.id)}">Erfasster Catalyst für die These</label><select id="pair-catalyst-${attr(p.id)}" data-bind="pairs.${attr(p.id)}.catalystEventId"><option value="">Keine feste Auswahl</option>${p.catalystEventId&&!selected?`<option value="${attr(p.catalystEventId)}" selected>Auswahl nicht mehr verfügbar – bitte neu wählen</option>`:''}${list.map(e=>`<option value="${attr(e.id)}"${e.id===p.catalystEventId?' selected':''}>${esc(e.title)} · ${esc(dateTimeFmt(e.at))} · ${esc(e.impact)}</option>`).join('')}</select><span class="hint">Aus Catalysts dieser Analyse. Änderungen erscheinen hier direkt; freie Notizen darunter bleiben erhalten.</span></div>${selected?`<p class="text-small"><strong>Ausgewählt:</strong> ${esc(selected.title)} · ${esc(dateTimeFmt(selected.at))}${selected.plan?' · '+esc(selected.plan):''}</p>`:''}<button type="button" class="button button-ghost" data-tab="events">Catalysts bearbeiten</button>`;
}
const eventContent=e=>JSON.stringify(stableValue(Object.fromEntries(['title','at','currency','impact','forecast','actual','plan'].map(k=>[k,e?.[k]||'']))));
function tradeEventChanges(t){
 const m=findRecord(t.macroId);if(t.kind!=='trade'||m?.kind!=='macro')return [];
 return relevantPairEvents(m,{pair:t.pair}).filter(e=>!t.events?.some(x=>x.sourceMacro===m.id&&x.sourceEvent===e.id&&eventContent(x)===eventContent(e)));
}
function tradeCatalystSummary(t){const e=(t.events||[]).find(x=>x.id===t.catalystEventId);return e?`<div class="form-note"><strong>Ausgewählter Catalyst: ${esc(e.title)}</strong><p>${esc(dateTimeFmt(e.at))} · ${esc(e.currency)} · ${esc(e.impact)}${e.plan?' · '+esc(e.plan):''}</p>${tradeEventChanges(t).length?'<p>Neue oder abweichende Termine in der Originalanalyse – bitte unter Catalysts prüfen.</p>':''}${btn('trade-events','Termin prüfen / bearbeiten','ghost')}</div>`:'';}
function tradeEventSyncNotice(t){
 if(t.kind!=='trade'||!findRecord(t.macroId))return '';
 const changes=tradeEventChanges(t),m=findRecord(t.macroId);
 const missing=(t.events||[]).filter(e=>e.sourceMacro===m.id&&!m.events?.some(x=>x.id===e.sourceEvent));
 return `<div class="form-note"><strong>Termine aus der Originalanalyse</strong><p>${changes.length?changes.length+' neue oder abweichende relevante Termine.':'Die verfügbaren relevanten Termine stimmen überein.'} ${missing.length?missing.length+' übernommene Termine sind im Original nicht mehr vorhanden und bleiben hier erhalten. ':''}Übernommene Termine bleiben ein eigener Stand. Freie Termine und der Makro-Snapshot werden nicht verändert.</p>${changes.length?btn('sync-trade-events','Terminänderungen prüfen','outline'):''}${btn('open-linked-macro','Originalanalyse öffnen','ghost')}</div>`;
}
function tradeEventSyncModal(){
 const t=current();if(t?.kind!=='trade')return;
 const changes=tradeEventChanges(t);if(!changes.length){toast('Keine Terminänderungen vorhanden.');return}
 modal('Terminänderungen übernehmen',`<p>Wähle die Termine aus, die du aus der Originalanalyse übernehmen möchtest. Lokale Bearbeitungen eines ausgewählten, bereits übernommenen Termins werden ersetzt. Nicht ausgewählte und frei angelegte Termine bleiben erhalten.</p>${changes.map(e=>{const old=t.events.find(x=>x.sourceMacro===t.macroId&&x.sourceEvent===e.id);return `<div class="form-note"><label><input type="checkbox" data-event-sync="${attr(e.id)}"> ${esc(e.title)} · ${esc(dateTimeFmt(e.at))}</label><p>${old?'Bisher: '+esc(old.title)+' · '+esc(dateTimeFmt(old.at)):'Neuer Termin'}</p><p>Neu: ${esc(e.currency)} · ${esc(e.impact)} · Forecast: ${esc(e.forecast||'–')} · Ergebnis: ${esc(e.actual||'–')} · ${esc(e.plan||'')}</p></div>`}).join('')}`,btn('close-modal','Abbrechen')+btn('sync-trade-events-confirm','Ausgewählte Termine übernehmen','primary'));
}
function syncTradeEvents(){
 const t=current(),m=findRecord(t?.macroId);if(t?.kind!=='trade'||m?.kind!=='macro')return;
 const ids=new Set($$('[data-event-sync]').filter(e=>e.checked).map(e=>e.dataset.eventSync));
 if(!ids.size){toast('Bitte mindestens einen Termin auswählen.');return}
 for(const e of relevantPairEvents(m,{pair:t.pair}).filter(e=>ids.has(e.id))){
  const i=t.events.findIndex(x=>x.sourceMacro===m.id&&x.sourceEvent===e.id);
  const item={...clone(e),id:i>=0?t.events[i].id:uid(),sourceMacro:m.id,sourceEvent:e.id};
  if(i>=0)t.events[i]={...t.events[i],...item};else t.events.push(item);
 }
 invalidateApproval(t,'events');updateRecord(t);closeModal();render();toast('Ausgewählte Termine übernommen.');
}
function pairScreenData(m,p){
 const base=p.pair.slice(0,3),quote=p.pair.slice(3),a=m.currencies?.[base]||{},b=m.currencies?.[quote]||{};
 const matrix=ratesMatrixValues(a,b,p,{base,quote,a,b,events:m.events||[]});
 const ref=qualityDate(m.date);
 const event=ref?(m.events||[]).filter(e=>e&&e.impact==='High'&&eventCurrenciesMatch(e,base,quote)).map(e=>({e,date:qualityDate(e.at)})).filter(x=>x.date&&x.date.day>=ref.day).sort((x,y)=>x.date.start-y.date.start)[0]:null;
 return {p,rates:matrix.repriceResult,event,spreadDelta1:matrix.spreadDelta1,matrix};
}
function pairScreenRows(m){
 const query=pairScreen.query.toUpperCase().replace(/[^A-Z]/g,'');
 const rows=pairList(m).filter(p=>p.pair.includes(query)).filter(p=>pairScreen.filter==='Alle'||(['Watchlist','Verworfen'].includes(pairScreen.filter)?p.status===pairScreen.filter:pairScreen.filter==='Ungeprüft'?p.status==='Ungeprüft':pairScreen.filter==='Kandidaten'?p.status==='Kandidat':pairScreen.filter==='Bereit'?p.status==='Bereit für Trade-Idee':p.direction===({'Long':'Long Bias','Short':'Short Bias','Neutral':'Neutral'}[pairScreen.filter]))).map(p=>pairScreenData(m,p));
 const ranks={'Bereit für Trade-Idee':0,'Kandidat':1,'Watchlist':2,'Ungeprüft':3,'Verworfen':4};
 return rows.sort((a,b)=>{
  if(pairScreen.sort==='Repricing')return (a.rates.value===null)-(b.rates.value===null)||(Math.abs(b.rates.value)-Math.abs(a.rates.value))||a.p.pair.localeCompare(b.p.pair);
  if(pairScreen.sort==='Status')return (ranks[a.p.status]??4)-(ranks[b.p.status]??4)||a.p.pair.localeCompare(b.p.pair);
  return a.p.pair.localeCompare(b.p.pair);
 });
}
function pairScreenRates(r){return r.value===null?'Nicht berechnet':signed(r.value,1)+' bp'+(r.horizon?' · '+r.horizon:'')+(r.source==='manual'?' · manuell':'');}
function pairScreenEvent(x){return x?esc(x.e.title||'High-Impact-Ereignis')+'<small>'+esc(x.date.dayOnly?dateFmt(x.e.at):dateTimeFmt(x.e.at))+'</small>':'Kein High-Impact-Termin erfasst';}
function pairScreenTable(m){
 const rows=pairScreenRows(m),meetings=pairScreen.comparison==='meeting';
 const weeks=meetings?Object.fromEntries(C.map(c=>[c,meetingWeek(m,c)])):null;
 const changeTitle=meetings?'Nächste Sitzung · Δ 1W':'2Y Δ 1W';
 const body=rows.map(({p,rates,event,spreadDelta1})=>{
  const base=p.pair.slice(0,3),quote=p.pair.slice(3);
  const change=meetings?esc(weeklyPairText(weeks[base],weeks[quote])):pricingBpHtml(spreadDelta1);
  return `<tr class="${p.id===state.pairId?'selected':''}">
   <td data-label="Paar"><button type="button" class="pair-screen-open" data-pair-tab="${attr(p.id)}" aria-pressed="${p.id===state.pairId}">${esc(p.pair)}</button></td>
   <td data-label="EdgeFinder">${esc(p.edge||'Unbewertet')}</td>
   <td data-label="Relatives Repricing">${esc(pairScreenRates(rates))}</td>
   <td data-label="${changeTitle}">${change}</td>
   <td data-label="Carry">${pricingBpHtml(pairCarry(m,p.pair)?.bp)}</td>
   <td data-label="Bias / Confidence">${esc(p.direction||'Unbewertet')}<small>${esc(p.confidence||'Nicht erfasst')}</small></td>
   <td data-label="Status">${esc(p.status||'Ungeprüft')}${pairFactorGroups(p).conflict?'<small class="factor-flag">Faktoren widersprechen sich</small>':''}${pairNeedsReview(m,p)?'<small>Grundlage geändert · neu prüfen</small>':''}</td>
   <td data-label="High Impact">${pairScreenEvent(event)}</td></tr>`;
 }).join('');
 return `<p class="pair-screen-count" role="status">${rows.length} von ${pairList(m).length} Paaren · Auswahl: ${esc(pairData(m,state.pairId)?.pair||'–')}</p>
 <table class="pair-screen-table"><caption class="sr-only">Alle Paare im Blick</caption><thead><tr><th>Paar</th><th>EdgeFinder</th><th>Relatives Repricing</th><th>${changeTitle}</th><th>Carry</th><th>Bias / Confidence</th><th>Status</th><th>Nächster High-Impact-Termin</th></tr></thead>
 <tbody>${body||'<tr><td colspan="8">Keine Paare passen zur Auswahl. Suche oder Filter ändern.</td></tr>'}</tbody></table>`;
}
const pairHistoryMetrics=[
 ['next','Nächste Sitzung'],['quarter','3M-Pricing'],['year','12M-Pricing'],['selected','Relatives Repricing'],
 ['policy3','Erwarteter Leitzinsabstand 3M'],['policy12','Erwarteter Leitzinsabstand 12M'],
 ['yield','2Y-Renditeabstand'],['yield1','2Y-Repricing seit 1 Woche'],['yield2','2Y-Repricing seit 2 Wochen'],['real','Real-Yield-Abstand']
];
function pairRatesHistory(m,pair,fullSeries=false){
 pair=String(pair||'').toUpperCase().replace('/','');
 const base=pair.slice(0,3),quote=pair.slice(3);
 if(!m || !C.includes(base)||!C.includes(quote)||base===quote)return [];
 const a=m.currencies?.[base]||{},b=m.currencies?.[quote]||{};
 const latest=(...dates)=>dates.filter(validYieldDate).sort().pop()||'';
 const pricing=state.settings.pricingImports||{},yields=state.settings.yieldHistory||{};
 function commonDays(series,end){
  return Object.keys(series[base]||{}).filter(d=>d<=end && Object.hasOwn(series[quote]||{},d)).sort().reverse();
 }
 function periods(dates){
  if(fullSeries)return dates.slice(0,500);
  const day=dates[0];
  if(!day)return [];
  const week=shiftYieldDate(day,-7);
  return [day,dates.find(d=>d<day && d>=shiftYieldDate(day,-4)),dates.find(d=>d<=week && d>=shiftYieldDate(week,-3))];
 }
 function spread(series,day){
  const x=series[base]?.[day],y=series[quote]?.[day];
  return Number.isFinite(x)&&Number.isFinite(y)?(x-y)*100:null;
 }
 const priceEnd=[latest(m.date,a.bankRateAsOf),latest(m.date,b.bankRateAsOf)].sort()[0];
 const closeEnd=[latest(m.date,a.yieldCloseDate),latest(m.date,b.yieldCloseDate)].sort()[0];
 const priceDates=periods(commonDays(pricing,priceEnd)),yieldDates=periods(commonDays(yields,closeEnd));
 const real=state.settings.realHistory||{};
 const realEnd=[latest(m.date,a.realHistoryDay),latest(m.date,b.realHistoryDay)].sort()[0];
 const realDates=periods(commonDays(real,realEnd));
 function observe(key,day){
  if(!day)return null;
  let value,ref='';
  if(key==='real'){
   const x=real[base][day],y=real[quote][day];
   if(realYieldQuality(x,y,base,quote).issues.length)return null;
   value=(x.value-y.value)*100;ref=JSON.stringify([x.realTenor,y.realTenor]);
  }else if(key.startsWith('yield')){
   value=spread(yields,day);
   if(key!=='yield'){
    const old=spread(yields,shiftYieldDate(day,key==='yield1'?-7:-14));
    value=value!==null && old!==null?value-old:null;
   }
  }else{
   const x=pricing[base][day],y=pricing[quote][day];
   const k=key==='policy3'?'quarter':key==='policy12'?'year':key;
   const l=x[k],r=y[k];
   if(!l||!r||!Number.isFinite(l.bp)||!Number.isFinite(r.bp))return null;
   if(k==='selected' && (l.horizon!==r.horizon||l.previousDay!==r.previousDay))return null;
   value=l.bp-r.bp;
   ref=l.meeting && r.meeting?JSON.stringify([l.meeting,r.meeting,l.horizon]):null;
   if(key.startsWith('policy')){
    const rate=(observation,currency)=>Number.isFinite(observation.rate)?observation.rate:
     currency.bankRateAsOf===day?qualityNumber(currency.bankRate,'','Leitzins').value:null;
    const baseRate=rate(x,a),quoteRate=rate(y,b);
    if(!Number.isFinite(baseRate)||!Number.isFinite(quoteRate))return null;
    value+=(baseRate-quoteRate)*100;
   }
   if(key==='next'||key==='quarter'||key==='year')return {day,value,ref,baseBp:l.bp,quoteBp:r.bp,...(l.approxDays||r.approxDays?{approxNote:[[base,l],[quote,r]].filter(([,p])=>p.approxDays).map(([c,p])=>c+' '+quarterNote(p.approxDays,p.meeting)).join(' · ')}:{})};
   return {day,value,ref,horizon:k==='selected'?l.horizon:''};
  }
  return Number.isFinite(value)?{day,value,ref}:null;
 }
 return pairHistoryMetrics.map(([key,label])=>{
  const dates=key==='real'?realDates:key.startsWith('yield')?yieldDates:priceDates;
  return {label,points:dates.map(day=>observe(key,day))};
 });
}
function pairHistoryHtml(pair,rows,caption){
 if(!rows?.length)return '';
 const series=pairRatesHistory({date:localDate()},pair,true);
 const body=rows.map(({label,points})=>{
  const cells=['Aktuell','Letzter Stand','Vorwoche'].map((title,i)=>{
   const p=points[i],current=points[0];
   let delta='';
   if(i && p && current){
    if(p.ref!==current.ref || current.ref===null)delta='Vergleichsbasis verschieden oder offen';
    else{
     const n=Number((current.value-p.value).toFixed(1));
     delta='Δ '+pricingBpHtml(n)+(n?' · für '+esc(n>0?pair.slice(0,3):pair.slice(3)):'')+ratesMoveSize(n,p.day,current.day,series.find(row=>row.label===label)?.points.filter(sample=>sample?.horizon===current.horizon));
    }
   }
   return '<td'+(!i?' class="pricing-now"':'')+'><span class="pricing-mobile-label">'+title+'</span>'+
    (p?pricingBpHtml(p.value)+(p.approxNote?'<small>'+esc(p.approxNote)+'</small>':'')+'<small>'+esc(dateFmt(p.day))+'</small>':'–')+(delta?'<small>'+delta+'</small>':'')+'</td>';
  }).join('');
  return '<tr><th scope="row">'+esc(label)+(points[0]?.horizon?' · '+esc(points[0].horizon):'')+'</th>'+cells+'</tr>';
 }).join('');
 return '<details class="trade-addon-details"><summary>Rates-Verlauf · '+esc(pair)+'</summary><section class="pricing-summary"><p>'+esc(caption)+' · '+esc(pair.slice(0,3))+' minus '+esc(pair.slice(3))+' in bp</p><table><thead><tr><th>Kennzahl</th><th>Aktuell</th><th>Letzter Stand</th><th>Vorwoche</th></tr></thead><tbody>'+body+'</tbody></table></section></details>';
}
function meetingPath(snapshot){
 if(Object.keys(snapshot?.decisions||{}).length)return Object.entries(snapshot.decisions).sort(([a],[b])=>a.localeCompare(b)).map(([date,p])=>({date,bp:p.bp}));
 const dates=Object.keys(snapshot?.path||{}).filter(validYieldDate).sort();
 if(!dates.length || dates[0]!==snapshot.next?.meeting || !Number.isFinite(snapshot.next.bp))return [];
 const first=snapshot.path[dates[0]];
 return dates.map(date=>({date,bp:snapshot.next.bp+(snapshot.path[date]-first)*100}));
}
function pairMeetingPath(m,pair){
 if(!m||!pair)return null;
 const base=pair.slice(0,3),quote=pair.slice(3),history=state.settings.pricingImports||{};
 const cutoff=c=>[m.date,m.currencies?.[c]?.bankRateAsOf||''].sort().pop();
 const through=[cutoff(base),cutoff(quote)].sort()[0];
 const days=Object.keys(history[base]||{}).filter(d=>d<=through && history[quote]?.[d]?.path && history[base][d].path).sort().reverse();
 const day=days[0];
 if(!day)return null;
 const previous=days.find(d=>d<day && d>=shiftYieldDate(day,-4));
 const week=days.find(d=>d<=shiftYieldDate(day,-7) && d>=shiftYieldDate(day,-10));
 function timeline(d){
  const a=meetingPath(history[base]?.[d]),b=meetingPath(history[quote]?.[d]);
  if(!a.length||!b.length)return {};
  const end=[a.at(-1).date,b.at(-1).date].sort()[0];
  const out={};
  for(const date of [...new Set([...a,...b].map(p=>p.date))].sort()){
   if(date>end)break;
   const x=a.filter(p=>p.date<=date).at(-1),y=b.filter(p=>p.date<=date).at(-1);
   out[date]={date,banks:[x?.date===date?base:'',y?.date===date?quote:''].filter(Boolean).join(' / '),
    bp:(x?.bp??0)-(y?.bp??0),ref:[a[0].date,b[0].date,x?.date,y?.date].join('/')};
  }
  return out;
 }
 const last=timeline(previous),prior=timeline(week);
 const rows=Object.values(timeline(day)).map(p=>({...p,
  daily:last[p.date]?.ref===p.ref?p.bp-last[p.date].bp:null,
  weekly:prior[p.date]?.ref===p.ref?p.bp-prior[p.date].bp:null}));
 return rows.length?{day,previous,week,rows,insights:pairPathInsights(base,quote,history,day,previous)}:null;
}
function researchPricingHistory(m,pair){
 if(!m)return null;
 const path=pairMeetingPath(m,pair);
 const history=pairRatesHistory(m,pair);
 const rounded=n=>Number(n.toFixed(2));
 function point(p){
  if(!p)return null;
  const [baseMeeting,quoteMeeting]=p.ref?JSON.parse(p.ref):[null,null];
  return {date:p.day,base_meeting:baseMeeting,quote_meeting:quoteMeeting,
   base_bp:p.baseBp,quote_bp:p.quoteBp,pair_bp:rounded(p.value)};
 }
 function compare(current,prior){
  const observation=point(prior);
  if(!current||!prior)return {status:'missing_snapshot',observation};
  if(!current.ref||!prior.ref)return {status:'missing_meeting',observation};
  if(current.ref!==prior.ref)return {status:'meeting_changed',observation};
  return {status:'comparable',observation,base_delta_bp:rounded(current.baseBp-prior.baseBp),
   quote_delta_bp:rounded(current.quoteBp-prior.quoteBp),pair_delta_bp:rounded(current.value-prior.value)};
 }
 const metrics={};
 for(const [key,label] of pairHistoryMetrics.slice(0,3)){
  const [current,last,week]=history.find(r=>r.label===label)?.points||[];
  metrics[key]={current:point(current),since_last:compare(current,last),since_week:compare(current,week)};
 }
 const insights=path?.insights;
 return {metrics,path_context:insights?{date:path.day,comparison_date:path.previous||null,
  base:pair.slice(0,3),quote:pair.slice(3),strongest_meeting:insights.driver,
  breadth_3m_base:insights.breadth[0],breadth_3m_quote:insights.breadth[1]}:null};
}
window.FXResearchPricingHistory=researchPricingHistory;
function individualMeetings(snapshot){
 if(!snapshot)return [];
 const dates=snapshot.meetingDates||Object.keys(snapshot.path||{}).filter(validYieldDate).sort();
 const first=dates[0],initial=snapshot.next?.bp;
 if(!first||first!==snapshot.next?.meeting||!Number.isFinite(initial))return [];
 const levels=snapshot.path||{};
 return dates.map((date,i)=>{
  const previous=i?dates[i-1]:null;
  const change=(a,b)=>Number.isFinite(levels[a])&&Number.isFinite(levels[b])?(levels[a]-levels[b])*100:null;
  const direct=snapshot.decisions?.[date],prior=snapshot.decisions?.[previous];
  if(direct)return {date,previous,total:direct.bp,move:i===0?direct.bp:prior?direct.bp-prior.bp:null,reported:direct};
  const afterFirst=change(date,first);
  return {date,previous,total:i===0?initial:afterFirst===null?null:initial+afterFirst,
   move:i===0?initial:change(date,previous)};
 });
}
function meetingDrivers(code,day,week){
 const history=state.settings.pricingImports?.[code]||{};
 const prior=new Map(individualMeetings(history[week]).map(row=>[row.date,row]));
 return individualMeetings(history[day]).map(row=>{
  const old=prior.get(row.date);
  const previousMove=old&&old.previous===row.previous?old.move:null;
  const delta=Number.isFinite(previousMove)&&Number.isFinite(row.move)?Number((row.move-previousMove).toFixed(1)):null;
  return {...row,previousMove,delta};
 });
}
function driverTable(m,c){
 const history=state.settings.pricingImports?.[c]||{};
 const cutoff=[m.date,m.currencies?.[c]?.bankRateAsOf||''].sort().pop();
 const dates=Object.keys(history).filter(d=>d<=cutoff&&history[d].path).sort().reverse();
 const day=dates[0];
 if(!day)return '';
 const week=dates.find(d=>d<=shiftYieldDate(day,-7)&&d>=shiftYieldDate(day,-10));
 const rows=meetingDrivers(c,day,week);
 if(!rows.length)return '';
 const columns=['Bis zum Termin','Für diese Sitzung','Vorwoche für diese Sitzung','Änderung'];
 const max=Math.max(0,...rows.map(row=>Math.abs(row.delta||0)));
 const top=rows.filter(row=>max&&Math.abs(row.delta)===max);
 const summary=top.length?'Grösste Veränderung · '+top.map(r=>dateFmt(r.date)+' ('+signed(r.delta,1)+' bp)').join(', '):
  rows.some(r=>r.delta===0)?'Vergleichbare Sitzungen unverändert.':'Noch kein vergleichbarer Wochenstand.';
 const body=rows.map(r=>'<tr><th scope="row">'+dateFmt(r.date)+(Number.isFinite(r.reported?.prob)?'<small>Quelle · '+(r.reported.cut?'Cut ':'Hike ')+r.reported.prob+' %</small>':'')+'</th>'+[r.total,r.move,r.previousMove,r.delta].map((v,i)=>
  '<td><span class="pricing-mobile-label">'+columns[i]+'</span>'+pricingBpHtml(v)+(i===3?ratesMoveSize(v,week,day):'')+'</td>').join('')+'</tr>').join('');
 return '<details class="trade-addon-details"><summary>Welche Sitzung treibt die Veränderung?</summary><section class="pricing-summary"><h4>'+summary+'</h4><p>Stand '+dateFmt(day)+(week?' · Vorwoche '+dateFmt(week):'')+'</p><table><thead><tr><th>Sitzung</th>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></section></details>';
}
function pairPathInsights(base,quote,history,day,previous){
 const codes=[base,quote];
 const banks=codes.map(code=>meetingDrivers(code,day,previous));
 const moves=new Map();
 for(const [index,rows] of banks.entries())for(const row of rows){
  if(!moves.has(row.date))moves.set(row.date,[0,0]);
  moves.get(row.date)[index]=row.delta;
 }
 const priorBanks=codes.map(code=>individualMeetings(history[code]?.[previous]));
 const ranked=[];
 const commonEnd=banks.every(rows=>rows.length)?banks.map(rows=>rows.at(-1).date).sort()[0]:'';
 for(const [date,legs] of moves){
  if(date>commonEnd||!legs.every(Number.isFinite)||priorBanks.some(rows=>!rows.length||date>rows.at(-1).date))continue;
  if(priorBanks.some((rows,i)=>rows.some(row=>row.date===date)&&!banks[i].some(row=>row.date===date)))continue;
  ranked.push({date,legs,net:Number((legs[0]-legs[1]).toFixed(1))});
 }
 ranked.sort((a,b)=>Math.abs(b.net)-Math.abs(a.net)||a.date.localeCompare(b.date));
 const changes={};
 for(const code of C){
  const latest=history[code]?.[day]?.quarter,old=history[code]?.[previous]?.quarter;
  if(latest?.meeting&&latest.meeting===old?.meeting&&Number.isFinite(latest.bp)&&Number.isFinite(old.bp))
   changes[code]=Math.round((latest.bp-old.bp)*10);
 }
 const breadth=codes.map(code=>{
  if(!Object.hasOwn(changes,code))return null;
  const peers=Object.keys(changes).filter(peer=>peer!==code);
  return {count:peers.length,higher:peers.filter(peer=>changes[code]>changes[peer]).length,
   equal:peers.filter(peer=>changes[code]===changes[peer]).length};
 });
 const extremes=banks.map(rows=>{
  if(!rows.length||rows.some(row=>!Number.isFinite(row.total)))return null;
  const high=rows.reduce((a,b)=>a.total>=b.total?a:b);
  const low=rows.reduce((a,b)=>a.total<=b.total?a:b);
  const point=r=>({date:r.date,bp:r.total});
  return {high:point(high),low:point(low),end:point(rows.at(-1))};
 });
 return {driver:ranked[0]||null,breadth,extremes};
}
function pairInsightsHtml(pair,path){
 const info=path?.insights;
 if(!info)return '';
 const codes=[pair.slice(0,3),pair.slice(3)];
 const top=info.driver;
 const driver=!top?'Noch kein vergleichbarer Tagesstand.':!top.net?'Vergleichbare Sitzungstermine im Paar unverändert.':
  'Für '+codes[top.net>0?0:1]+' · '+dateFmt(top.date)+' · '+signed(top.net,1)+' bp im Paar ('+
  codes.map((c,i)=>c+' '+signed(top.legs[i],1)+' bp').join(', ')+').';
 const breadth=codes.map((code,i)=>{
  const b=info.breadth[i];
  if(!b?.count)return code+' · Kein vergleichbarer 3M-Stand.';
  return code+' · stärker gestiegenes Pricing gegenüber '+b.higher+' von '+b.count+' Währungen · '+b.equal+' gleich · '+(b.count-b.higher-b.equal)+' schwächer.';
 });
 const extremes=codes.map((code,i)=>{
  const e=info.extremes[i];
  if(!e)return code+' · Sitzungspfad unvollständig.';
  const point=p=>signed(p.bp,1)+' bp am '+dateFmt(p.date);
  if(Math.abs(e.high.bp-e.low.bp)<0.05)return code+' · Durchgehend '+signed(e.end.bp,1)+' bp bis '+dateFmt(e.end.date)+'.';
  return code+' · Hoch '+point(e.high)+' · Tief '+point(e.low)+' · Pfadende '+point(e.end)+'.';
 });
 return '<section class="pricing-summary"><p><strong>Grösste Veränderung je Sitzung</strong> · '+esc(driver)+ratesMoveSize(top?.net,path.previous,path.day)+'</p>'+
  '<details class="trade-addon-details"><summary>Währungsbreite und Wendepunkte</summary><p>Stand '+esc(dateFmt(path.day))+
  (path.previous?' · Vergleich '+esc(dateFmt(path.previous)):'')+'</p><h4>3M-Repricing im Währungsvergleich</h4>'+
  breadth.map(s=>'<p>'+esc(s)+'</p>').join('')+'<h4>Hoch und Tief im eingepreisten Sitzungspfad</h4>'+
  extremes.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details></section>';
}
function pairDriverText(pair,direction,path){
 if(!path?.week)return 'Für die Einordnung fehlt ein gemeinsamer Wochenvergleich.';
 const base=pair.slice(0,3),quote=pair.slice(3);
 const timeline=new Map(path.rows.map(r=>[r.date,r]));
 const banks=[base,quote].map(code=>meetingDrivers(code,path.day,path.week).map(row=>({...row,code})));
 function covered(date){
  return banks.every(rows=>{
   const latest=rows.filter(r=>r.date<=date).at(-1);
   return rows.length&&date<=rows.at(-1).date&&(!latest||Number.isFinite(latest.total)&&Number.isFinite(latest.delta));
  });
 }
 const changes=banks.flat()
  .filter(row=>Number.isFinite(row.delta)&&Number.isFinite(timeline.get(row.date)?.weekly)&&covered(row.date))
  .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.date.localeCompare(b.date));
 const first=changes[0];
 if(!first)return 'Keine vergleichbaren Sitzungstermine für beide Währungen.';
 if(!first.delta)return 'Das Pricing der vergleichbaren Einzelsitzungen ist gegenüber der Vorwoche unverändert.';
 const relative=Number(timeline.get(first.date).weekly.toFixed(1));
 const bias=direction==='Long Bias'?1:direction==='Short Bias'?-1:0;
 const assessment=!relative?'Paar neutral':bias?(relative*bias>0?'für':'gegen')+' deinen '+(bias>0?'Long':'Short'):'für '+(relative>0?base:quote);
 return first.code+' am '+dateFmt(first.date)+' ('+signed(first.delta,1)+' bp) '+(Math.abs(changes[1]?.delta)===Math.abs(first.delta)?'gehört zu den stärksten Veränderungen':'zeigt die stärkste Veränderung')+' gegenüber der Vorwoche. Bis zu diesem Termin insgesamt '+signed(relative,1)+' bp im Paar · '+assessment+'.';
}
function pairMeetingHtml(pair,path){
 if(!pair)return '';
 const base=pair.slice(0,3),quote=pair.slice(3);
 function result(value){
  if(!Number.isFinite(value))return '–';
  const n=Number(value.toFixed(1));
  return pricingBpHtml(n)+'<small>'+esc(n?'Für '+(n>0?base:quote):'Neutral')+'</small>';
 }
 const title='Sitzungspfad · '+esc(pair);
 if(!path?.rows?.length)return '<details class="trade-addon-details"><summary>'+title+'</summary><p>Für beide Währungen wird ein JSON-Import mit demselben Datenstand benötigt.</p></details>';
 const columns=['Termin','Pricing bis zum Termin','Δ letzter Stand','Δ Vorwoche'];
 const rows=path.rows.map(p=>'<tr><th scope="row">'+esc(dateFmt(p.date))+'<small>'+esc(p.banks)+'</small></th>'+
  [p.bp,p.daily,p.weekly].map((v,i)=>'<td><span class="pricing-mobile-label">'+columns[i+1]+'</span>'+result(v)+(i?ratesMoveSize(v,i===1?path.previous:path.week,path.day):'')+'</td>').join('')+'</tr>').join('');
 return pairInsightsHtml(pair,path)+'<details class="trade-addon-details"><summary>'+title+'</summary><section class="pricing-summary"><p>Stand '+esc(dateFmt(path.day))+
  ' · Kumulierte erwartete Zinsänderung: '+esc(base)+' minus '+esc(quote)+'. „Für“ zeigt, welche Währung das relative Zinspricing begünstigt.</p><table><thead><tr>'+
  columns.map((v,i)=>'<th scope="col">'+v+([path.previous,path.week][i-2]?'<small>'+esc(dateFmt([path.previous,path.week][i-2]))+'</small>':'')+'</th>').join('')+
  '</tr></thead><tbody>'+rows+'</tbody></table></section></details>';
}
function currentCarry(raw){
 if(!validYieldDate(raw?.day)||raw.day>localDate())return null;
 const values={};
 for(const base of C)for(const quote of C){
  const n=raw.values?.[base+'_'+quote];
  if(base!==quote && Number.isFinite(n))values[base+quote]=n;
 }
 return Object.keys(values).length?{day:raw.day,values}:null;
}
function pairCarry(m,pair){
 const bp=m?.carry?.values?.[pair];
 return Number.isFinite(bp)?{bp,day:m.carry.day}:null;
}
function carryHtml(point,pair,direction){
 if(!point)return '<p class="text-small">Carry aktuell · Kein gespeicherter Wert.</p>';
 const bp=point.bp,advantage=bp>0?pair.slice(0,3):pair.slice(3);
 const tradeSide=direction==='Short'?-1:direction==='Long'?1:0;
 const assessment=tradeSide && bp?(bp*tradeSide>0?'unterstützt ':'spricht gegen ')+pair+' '+direction:'';
 return '<p><strong>Carry aktuell</strong> · '+pricingBpHtml(bp)+' · '+esc(bp?'Vorteil '+advantage:'Neutral')+
  (assessment?' · '+esc(assessment):'')+'<small class="text-small"> · '+esc(dateFmt(point.day))+' · Zinsspread vor Broker-Swap</small></p>';
}
function meetingWindowEnd(start,horizon){
 if(horizon==='1–3 Wochen')return shiftYieldDate(start,21);
 if(horizon!=='2–5 Handelstage')return null;
 let day=start,weekdays=0;
 while(weekdays<5){
  day=shiftYieldDate(day,1);
  if(![0,6].includes(new Date(day+'T12:00:00Z').getUTCDay()))weekdays++;
 }
 return day;
}
function tradeMeetingScenarios(t){
 const entry=t.ratesEntry;
 const historical=entry||t.analyticsEntry||['Offen','Geschlossen'].includes(t.status);
 const source=historical?entry?.source:tradeRatesSource(t);
 const pair=(historical?entry?.pair:t.pair)||'',direction=historical?entry?.direction:t.direction;
 if(!source||!C.includes(pair.slice(0,3))||!C.includes(pair.slice(3))||!['Long','Short'].includes(direction))return '';
 const start=historical?entry.planDay:localDate(),horizon=historical?entry.planHorizon:t.fields?.horizon;
 if(!validYieldDate(start))return '';
 const end=meetingWindowEnd(start,horizon);
 const sides=[pair.slice(0,3),pair.slice(3)];
 function scenarios(code,index){
  const d=source.currencies?.[code],date=d?.nextMeetingDate;
  const title='<strong>'+esc(D.CURRENCIES[code].bank)+' · '+esc(code)+'</strong>';
  if(!validYieldDate(date))return '<p>'+title+' · Sitzungstermin fehlt.</p>';
  const label=title+' · '+dateFmt(date);
  if(date<start)return '<p>'+label+' · Termin liegt vor dem Zeitraum. Nächster Termin fehlt.</p>';
  if(end&&date>end)return '<p>'+label+' · Nach dem geplanten Haltezeitraum.</p>';
  const bp=num(d.pricingNext),step=num(d.probabilityStepBp);
  if(bp===null||!(step>0)||d.meetingHistoryDate!==date)return '<p>'+label+' · Vergleichbares Sitzungspricing oder Zinsschritt fehlt.</p>';
  const sign=(direction==='Long'?1:-1)*(index===0?1:-1);
  const rows=[[-step,'Senkung'],[0,'Halten'],[step,'Erhöhung']].map(([move,name])=>{
   const delta=Number((move-bp).toFixed(2)),impact=delta*sign;
   const verdict=Math.abs(delta)<=step/10?'Nahe am Pricing':impact>0?'Stützt '+direction:'Spricht gegen '+direction;
   return '<div class="mini-row"><span>'+name+' ('+signed(move,1)+' bp)</span><strong>Δ '+signed(delta,1)+' bp · '+verdict+'</strong></div>';
  }).join('');
  return '<p>'+label+' · Eingepreist '+signed(bp,1)+' bp'+(validYieldDate(d.pricingNextAsOf)?' · Stand '+dateFmt(d.pricingNextAsOf):'')+'</p><div class="mini-table">'+rows+'</div>';
 }
 const period=end?dateFmt(start)+' bis '+dateFmt(end)+(horizon==='2–5 Handelstage'?' (Mo–Fr, ohne Feiertagskorrektur)':''):'Ab '+dateFmt(start)+' · Ende offen';
 return '<section class="card card-pad"><h3>Zentralbanksitzung im geplanten Haltezeitraum</h3><p>'+period+' · '+esc(pair)+' '+direction+'</p>'+sides.map(scenarios).join('')+'<small>Szenarien zum Zinsentscheid allein. Δ = möglicher Schritt minus eingepreiste Änderung. Bis zu einem Zehntel des Zinsschritts gilt als nahe am Pricing.</small></section>';
}
function tradeCarryHtml(t){
 if(t.ratesEntry){
  const e=t.ratesEntry,old=e.carry;
  let latest=old;
  let stamp=e.at||'';
  if(t.status==='Offen')for(const m of state.records.filter(r=>r.kind==='macro')){
   const point=pairCarry(m,e.pair);
   if(point&&(!latest||point.day>latest.day||(point.day===latest.day&&m.carry.importedAt>stamp))){latest=point;stamp=m.carry.importedAt||'';}
  }
  return carryHtml(latest,e.pair,e.direction)+(old&&latest&&old.bp*latest.bp<0?'<strong>Carry-Vorzeichenwechsel seit Einstieg · '+dateFmt(old.day)+' → '+dateFmt(latest.day)+'</strong>':'');
 }
 if(t.analyticsEntry||['Offen','Geschlossen'].includes(t.status))return '';
 return carryHtml(pairCarry(tradeRatesSource(t),t.pair),t.pair,t.direction);
}
function tradeRatesSource(t){
 return findRecord(t.macroId)||t.macroSnapshot;
}
function captureRatesEntry(t){
 if(t.ratesEntry||t.analyticsEntry||t.closedAt||num(t.realizedR)!==null||t.status==='Offen'||t.status==='Geschlossen')return;
 const m=tradeRatesSource(t),pair=t.pair||'';
 const currencies={};
 for(const c of [pair.slice(0,3),pair.slice(3)])if(m?.currencies?.[c])currencies[c]=clone(m.currencies[c]);
 t.ratesEntry={management:thesisText(t),at:now(),planDay:localDate(),planHorizon:t.fields?.horizon||'',pair,direction:t.direction,carry:pairCarry(m,pair),rows:pairRatesHistory(m,pair),meetingPath:pairMeetingPath(m,pair),source:m?{id:m.id,date:m.date,currencies,
  pairs:clone((m.pairs||[]).filter(p=>p.pair===pair))}:null};
}
function tradePricingSinceEntryHtml(t){
 if(t.status!=='Offen')return '';
 const entry=t.ratesEntry,heading='<h3>Seit deinem Einstieg</h3>';
 if(!entry?.rows?.length||!['Long','Short'].includes(entry.direction)){
  return '<section class="card card-pad">'+heading+'<p>Kein vergleichbarer Pricing-Stand beim Einstieg gespeichert.</p></section>';
 }
 const pair=entry.pair,opened=entry.planDay||localDate(entry.at);
 const current=pairRatesHistory({date:localDate()},pair);
 const series=pairRatesHistory({date:localDate()},pair,true);
 function pointCell(title,p){
  return '<td><span class="pricing-mobile-label">'+title+'</span>'+
   (Number.isFinite(p?.value)?pricingBpHtml(p.value)+'<small>'+dateFmt(p.day)+'</small>':'–')+'</td>';
 }
 function attribution(old,p,field){
  const base=pair.slice(0,3),quote=pair.slice(3);
  function entryValue(code,saved){
   if(Number.isFinite(saved))return saved;
   const d=entry.source?.currencies?.[code];
   if(d?.[field+'AsOf']!==old.day||d[field+'Source']!=='RateProbability')return null;
   return num(d[field]);
  }
  const a=entryValue(base,old.baseBp),b=entryValue(quote,old.quoteBp);
  if(a===null||b===null||Math.abs(a-b-old.value)>1e-7)return '<small>Einzelwerte beim Einstieg fehlen.</small>';
  const x=Number((p.baseBp-a).toFixed(1)),y=Number((p.quoteBp-b).toFixed(1));
  let explanation;
  if(!x&&!y)explanation='Beide unverändert.';
  else if(!x||!y)explanation='Bewegung kam vom '+esc(x?base:quote)+'.';
  else if(Math.sign(x)!==Math.sign(y))explanation='Beide Bewegungen verstärken sich im Zinsabstand.';
  else if(x===y)explanation='Beide Bewegungen gleichen sich im Zinsabstand aus.';
  else explanation='Bewegungen wirken im Zinsabstand gegeneinander. Mehr Gewicht hat '+esc(Math.abs(x)>Math.abs(y)?base:quote)+'.';
  return '<details><summary>Beiträge je Währung</summary><small>'+esc(base)+' '+signed(x||0,1)+' bp · '+esc(quote)+' '+signed(y||0,1)+' bp</small><small>'+explanation+'</small></details>';
 }
 function comparison(old,p,key,label){
  if(!Number.isFinite(old?.value))return 'Einstiegsstand fehlt';
  if(!Number.isFinite(p?.value)||p.day<opened||p.day<old.day)return 'Kein aktueller gemeinsamer Stand';
  if(key==='selected'&&old.horizon!==p.horizon)return 'Horizont gewechselt';
  if(!key.startsWith('yield')){
   if(!old.ref||!p.ref)return key==='real'?'Vergleichsbasis fehlt':'Sitzungstermin fehlt';
   if(old.ref!==p.ref)return key==='real'?'Laufzeit gewechselt':'Terminwechsel';
  }
  const delta=Number((p.value-old.value).toFixed(1));
  const field={quarter:'pricing3m',year:'pricing12m'}[key];
  const size=ratesMoveSize(delta,old.day,p.day,series.find(row=>row.label===label)?.points.filter(sample=>sample?.horizon===p.horizon));
  const details=size+(field?attribution(old,p,field):'');
  if(delta===0)return '0.0 bp · unverändert'+details;
  const supports=(delta>0)===(entry.direction==='Long');
  return '<strong class="'+(supports?'pricing-positive':'pricing-negative')+'">'+signed(delta,1)+' bp · '+(supports?'für':'gegen')+' deinen '+entry.direction+'</strong>'+details;
 }
 const rows=pairHistoryMetrics.map(([key,label])=>{
  const old=entry.rows.find(row=>row.label===label)?.points?.[0];
  const p=current.find(row=>row.label===label)?.points?.[0];
  const title=key==='selected'?'Relatives Repricing ggü. Vorwoche':label;
  const horizon=key==='selected'&&(p?.horizon||old?.horizon);
  return '<tr><th scope="row">'+title+(horizon?' · '+esc(horizon):'')+'</th>'+pointCell('Beim Einstieg',old)+pointCell('Letzter Stand',p)+
   '<td><span class="pricing-mobile-label">Seit Einstieg</span>'+comparison(old,p,key,label)+'</td></tr>';
 }).join('');
 return '<section class="card card-pad pricing-summary">'+heading+'<p>'+esc(pair)+' '+entry.direction+' · '+esc(pair.slice(0,3))+' minus '+esc(pair.slice(3))+' · Einstieg '+dateFmt(opened)+'</p><table><thead><tr><th>Kennzahl</th><th>Beim Einstieg</th><th>Letzter Stand</th><th>Seit Einstieg</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
}
function tradeRatesHistoryHtml(t){
 if(t.ratesEntry)return pairHistoryHtml(t.ratesEntry.pair,t.ratesEntry.rows,'Trade eröffnet am '+dateTimeFmt(t.ratesEntry.at))+(t.ratesEntry.meetingPath?pairMeetingHtml(t.ratesEntry.pair,t.ratesEntry.meetingPath):'');
 if(t.analyticsEntry||['Offen','Geschlossen'].includes(t.status))return '<p class="text-small">Kein Rates-Verlauf beim Einstieg gespeichert.</p>';
 return pairHistoryHtml(t.pair||'',pairRatesHistory(tradeRatesSource(t),t.pair||''),'Gespeicherte Beobachtungen')+pairMeetingHtml(t.pair,pairMeetingPath(tradeRatesSource(t),t.pair));
}
function storeRealObservation(c,day,d){
 const series=(state.settings.realHistory??={})[c]??={};
 const value=qualityNumber(d.real,c,'Real Yield').value;
 if(Number.isFinite(value))series[day]={value,realTenor:String(d.realTenor||'')};
 else delete series[day];
 d.realHistoryDay=Number.isFinite(value)?day:'';
}
function mergeRealObservations(...sources){
 const result={};
 for(const source of sources)for(const c of C)for(const [day,p] of Object.entries(source?.[c]||{})){
  if(validYieldDate(day)&&Number.isFinite(p?.value))(result[c]??={})[day]={value:p.value,realTenor:String(p.realTenor||'')};
 }
 return result;
}
function pairScreenSummary(m,p){
 const groups=pairFactorGroups(p);
 const {event}=pairScreenData(m,p),changes=reviewChanges(m,p);
 const spread=spreadAtReview([m.currencies?.[p.pair.slice(0,3)],m.currencies?.[p.pair.slice(3)]]);
 const snapshot=window.FXEdgeFinder?.snapshot(p.pair);
 const edge=[p.edge,snapshot?.total_score!=null?'Import '+snapshot.total_score+' · '+dateTimeFmt(snapshot.captured_at):''].filter(Boolean).join(' · ');
 const reports=window.FXMacroResearch?.summaries(p.pair)||[];
 const history=reports.length?pairDetailHtml(m.id,p.id,'reports','Gespeicherte Makroberichte',reports.map(r=>'<p><strong>'+esc(dateTimeFmt(r.as_of))+' · '+esc(r.decision)+'</strong><br>'+esc(r.summary)+'</p>').join('')):'';
 const path=pairMeetingPath(m,p.pair);
 const facts=[['EdgeFinder-Bias',edge],['Renditespread (Base − Quote)',spread===null?'Nicht berechnet':signed(spread,1)+' bp'],['These',p.thesis],['Invalidierung',p.invalidation]];
 return `<button type="button" class="button button-ghost" data-pair-screen-back>← Zum Paar-Screener</button><h2>${esc(p.pair)} · Entscheidung</h2><dl>${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value||'Offen')}</dd></div>`).join('')}</dl><p>Nächster High-Impact-Termin ab Analyse-Datum · ${pairScreenEvent(event)}</p>${factorSummary(groups,!groups.bias)}${analysisComparison(m,[p])}<p><strong>Seit deiner letzten Prüfung</strong> · ${esc(changes[0]||((p.reviewBasis||p.lastPairReview?.basis)?'Keine Änderung':'Kein Vergleichsstand erfasst'))}</p>${changes.length>1?pairDetailHtml(m.id,p.id,'changes','Alle Änderungen','<ul>'+changes.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ul>'):''}<div class="inline-actions">${btn('pair-watch',p.status==='Watchlist'?'Auf der Watchlist':'Auf Watchlist','outline',p.status==='Watchlist'?'disabled':'')}${btn('create-trade-from-pair','Trade-Idee erstellen','primary')}${btn('pair-research','Zweitmeinung einholen')}</div>${pricingStand(m,p.pair)}${carryHtml(pairCarry(m,p.pair),p.pair,p.direction==='Long Bias'?'Long':p.direction==='Short Bias'?'Short':'')}${pairProbabilityHtml(m,p.pair)}${pairHistoryHtml(p.pair,pairRatesHistory(m,p.pair),"Gespeicherte Beobachtungen")}<p><strong>Sitzungstreiber</strong> · ${esc(pairDriverText(p.pair,p.direction,path))}</p>${pairMeetingHtml(p.pair,path)}${history}`;
}
// Selection belongs to this view only. Never write it into the analysis or trade.
const compareSelections=new Map();
function comparisonChoices(m){
 const valid=new Set(m.pairs.map(p=>p.pair));
 return (compareSelections.get(m.id)||['','','']).map(code=>valid.has(code)?code:'');
}
function chooseComparison(m,index,code){
 const choices=comparisonChoices(m);
 if(!Number.isInteger(index)||index<0||index>=choices.length)return;
 if(code&&(!m.pairs.some(p=>p.pair===code)||choices.some((c,i)=>i!==index&&c===code)))return;
 choices[index]=code;
 compareSelections.set(m.id,choices);
}
function comparisonOverlap(columns){
 const legs=new Map();
 for(const {p} of columns){
  const direction={'Long Bias':'Long','Short Bias':'Short'}[p.direction];
  if(!direction)continue;
  const {longCurrency,shortCurrency}=window.FXAnalytics.exposure({pair:p.pair,direction});
  for(const [currency,side] of [[longCurrency,'Long'],[shortCurrency,'Short']]){
   if(!C.includes(currency))continue;
   if(!legs.has(currency))legs.set(currency,[]);
   legs.get(currency).push({side,pair:p.pair});
  }
 }
 return [...legs].filter(([,items])=>items.length>1).map(([currency,items])=>{
  const same=items.every(x=>x.side===items[0].side);
  return '<p class="compare-overlap"><strong>'+currency+' · '+(same?'mehrfach '+items[0].side:'gegenläufig')+'</strong> · '+
   items.map(x=>esc(x.pair)+' '+x.side).join(' · ')+'</p>';
 }).join('');
}
function comparisonTable(m,selected){
 if(selected.length<2)return '<p class="text-small">Wähle mindestens zwei verschiedene Paare aus.</p>';
 const columns=selected.map(p=>{
  const base=p.pair.slice(0,3),quote=p.pair.slice(3);
  const data=pairScreenData(m,p);
  return {...data,base,quote,a:m.currencies?.[base]||{},b:m.currencies?.[quote]||{}};
 });
 const row=(label,cell)=>'<tr><th scope="row">'+label+'</th>'+columns.map(x=>'<td>'+cell(x)+'</td>').join('')+'</tr>';
 const metric=(label,key)=>row(label,x=>pricingBpHtml(x.matrix[key]));
 const fact=key=>({p})=>esc(p[key]||'–');
 const overlap=comparisonOverlap(columns);
 return `<p class="text-small">Analyse vom ${esc(dateFmt(m.date))} · Werte in bp, Base minus Quote, auch bei Short. Carry vor Broker-Swap${m.carry?.day?' vom '+esc(dateFmt(m.carry.day)):''}. Ein Strich bedeutet fehlende oder nicht vergleichbare Daten.</p>
 ${overlap?'<div class="compare-alert">'+overlap+'<small>Aus dem gewählten Bias, ohne Positionsgrössen.</small></div>':''}
 <div class="compare-scroll" tabindex="0" role="region" aria-label="Paarvergleich">
 <table class="compare-table"><thead><tr><th scope="col">Kennzahl</th>${columns.map(({p})=>`<th scope="col"><button class="pair-screen-open" type="button" data-pair-tab="${attr(p.id)}" aria-label="${attr(p.pair)} öffnen">${esc(p.pair)} ↗</button></th>`).join('')}</tr></thead>
 <tbody>
 ${row('Bias · Confidence',({p})=>esc([p.direction,p.confidence].filter(Boolean).join(' · ')||'–'))}
 ${row('Status',({p})=>esc(p.status||'Ungeprüft')+(pairNeedsReview(m,p)?'<small>Neu prüfen</small>':''))}
 ${row('EdgeFinder',fact('edge'))}
 ${row('Relatives Repricing',x=>esc(pairScreenRates(x.rates)))}
 ${metric('2Y Δ 1W','spreadDelta1')}
 ${row('Carry',({p})=>pricingBpHtml(pairCarry(m,p.pair)?.bp))}
 ${row('3M Pricing',({matrix,a,b,base,quote})=>pricingBpHtml(matrix.diff3)+
   [[base,a],[quote,b]].filter(([,d])=>d.pricing3mNote).map(([code,d])=>'<small>'+esc(code+' · '+d.pricing3mNote)+'</small>').join(''))}
 ${metric('12M Pricing','diff12')}
 ${metric('2Y-Differential','spread')}
 ${metric('Real Yield','realDiff')}
 ${row('Zentralbank-Ton',({base,quote,a,b})=>esc(base+' · '+(a.tone||'–'))+'<br>'+esc(quote+' · '+(b.tone||'–')))}
 ${row('Nächster High-Impact-Termin',x=>pairScreenEvent(x.event))}
 ${row('Technisches Setup',fact('technical'))}
 ${row('These',fact('thesis'))}
 ${row('Invalidierung',fact('invalidation'))}
 </tbody></table></div>`;
}
function comparisonBody(m){
 const choices=comparisonChoices(m);
 const pairs=[...m.pairs].sort((a,b)=>a.pair.localeCompare(b.pair));
 const selected=choices.map(code=>pairs.find(p=>p.pair===code)).filter(Boolean);
 const controls=choices.map((code,i)=>`<label>Paar ${i+1}${i===2?' (optional)':''}<select id="compare-slot-${i}" data-compare-slot="${i}"><option value="">Paar wählen</option>${pairs.map(p=>`<option value="${attr(p.pair)}"${code===p.pair?' selected':choices.includes(p.pair)?' disabled':''}>${esc(p.pair)}</option>`).join('')}</select></label>`).join('');
 return '<div class="compare-controls">'+controls+'<button type="button" class="button button-ghost" data-compare-clear>Auswahl leeren</button></div><div aria-live="polite">'+comparisonTable(m,selected)+'</div>';
}
function refreshComparison(m,focus){
 const host=$('#pair-comparison');
 if(!host)return;
 host.innerHTML=comparisonBody(m);
 if(focus!==undefined)$('#compare-slot-'+focus)?.focus({preventScroll:true});
}
function refreshPairResults(m=current()){
 if(m?.kind!=='macro')return;
 const table=$('#pair-screen-results');
 if(table)table.innerHTML=pairScreenTable(m);
}
function resetPairScreen(){
 Object.assign(pairScreen,pairScreenDefaults);
 for(const [key,value] of Object.entries(pairScreen)){
  const input=$('#pair-screen-'+(key==='query'?'search':key));
  if(input)input.value=value;
 }
 refreshPairResults();
 $('#pair-screen-search')?.focus({preventScroll:true});
}
function refreshPairScreen(){
 const m=current();
 if(m?.kind!=='macro')return;
 refreshComparison(m);
 refreshPairResults(m);
 const summary=$('#pair-screen-summary');const p=pairData(m,state.pairId);if(summary&&p)summary.innerHTML=pairScreenSummary(m,p);const decision=$('#pair-decision-summary');if(decision&&p)decision.innerHTML=pairDecisionHtml(m,p);}
function wrapPairScreen(content){
 return window.FXDeskViews?.makePairScreenCollapsible(content)??content;
}
function renderPairShortlist(m){
 const pairs=pairList(m);state.pairId=pairs.some(p=>p.id===state.pairId)?state.pairId:pairs[0]?.id;
 const stats=macroPairStats(m),p=pairData(m,state.pairId);
 return `<div class="review-strip pair-review-strip">${[['Paare',stats.pairs],['Kandidaten',pairList(m).filter(p=>p.status==='Kandidat').length],['Watchlist',stats.watch],['Bereit',stats.ready]].map(([k,v])=>`<div class="review-cell"><div class="label">${k}</div><div class="value">${v}</div></div>`).join('')}</div>
 ${pairDetailHtml(m.id,'screener','compare','Paarvergleich','<div id="pair-comparison">'+comparisonBody(m)+'</div>','2 bis 3 Paare')}
 ${wrapPairScreen(`<section class="card pair-screen"><div class="screen-heading"><p>Bias und Status sind deine Bewertungen.</p><button type="button" class="button button-ghost button-small" data-screen-reset>Ansicht zurücksetzen</button></div><div class="pair-screen-controls"><label>Paar suchen<input type="search" id="pair-screen-search" placeholder="z. B. CHF oder EURUSD" value="${attr(pairScreen.query)}"></label><label>Filter<select id="pair-screen-filter">${['Alle','Ungeprüft','Kandidaten','Watchlist','Long','Short','Neutral','Bereit','Verworfen'].map(x=>`<option${x===pairScreen.filter?' selected':''}>${x}</option>`).join('')}</select></label><label>Sortierung<select id="pair-screen-sort">${[['Paar','Paar A–Z'],['Repricing','Absolutes Repricing (bp)'],['Status','Status: Bereit zuerst']].map(([v,t])=>`<option value="${v}"${v===pairScreen.sort?' selected':''}>${t}</option>`).join('')}</select></label><label>Wochenvergleich<select id="pair-screen-comparison"><option value="yield">2Y-Differential</option><option value="meeting"${pairScreen.comparison==='meeting'?' selected':''}>Nächste Sitzung</option></select></label></div><p class="pair-screen-note">Base minus Quote · Carry vor Broker-Swap${m.carry?.day?' vom '+esc(dateFmt(m.carry.day)):''} · Termine ab ${esc(dateFmt(m.date))}. Bei Sortierung nach Repricing zählt der Betrag. Fehlende Werte stehen dann zuletzt.</p><div id="pair-screen-results">${pairScreenTable(m)}</div></section>`)}<label class="pair-navigator">Direkt zur Paaranalyse<select id="pair-screen-select">${pairs.map(x=>`<option value="${attr(x.id)}"${x.id===state.pairId?' selected':''}>${esc(x.pair)}</option>`).join('')}</select></label><section id="pair-screen-summary" class="card pair-screen-summary" tabindex="-1">${p?pairScreenSummary(m,p):''}</section>${p?renderSelectedPair(m,p.id):''}`;
}

function pairDirectionalFactor(direction,value,longValue,shortValue){
 if(!['Long Bias','Short Bias'].includes(direction))return 'Unbewertet';
 if(value==='Widerspricht')return 'Widerspricht';
 if(![longValue,shortValue].includes(value))return 'Unbewertet';
 return value===(direction==='Long Bias'?longValue:shortValue)?'Bestätigt':'Widerspricht';
}
// Only explicit assessments count. Missing or neutral inputs never vote for a side.
function factorGroups(items){
 const names=rating=>items.filter(([,value])=>value===rating).map(([name])=>name);
 const pro=names('Bestätigt'),contra=names('Widerspricht');
 const open=items.filter(([,v])=>!v||v==='Unbewertet'||v==='Nicht verfügbar').map(([name])=>name);
 return {pro,contra,open,conflict:pro.length>0&&contra.length>0};
}
function pairFactorGroups(p){
 const bias=['Long Bias','Short Bias'].includes(p.direction);
 // Without a thesis, compare only absolute Long/Short assessments.
 const direction=bias?p.direction:'Long Bias';
 const edge=['Gemischt','Neutral/unklar'].includes(p.edge)?'Neutral':
  pairDirectionalFactor(direction,p.edge,'Base stärker','Quote stärker');
 const rates=p.rates==='Neutral'?'Neutral':!bias&&p.rates==='Widerspricht'?'Unbewertet':
  pairDirectionalFactor(direction,p.rates,'Bestätigt Long','Bestätigt Short');
 const items=[['EdgeFinder',edge],['Rates',rates]];
 if(bias)items.push(['Market Driver',({'Ja':'Bestätigt','Nein':'Widerspricht','Teilweise':'Neutral'})[p.driver]]);
 return {...factorGroups(items),bias};
}
function factorSummary(groups,absolute=false){
 const {pro,contra,open,conflict}=groups;
 const line=(title,values)=>values.length?'<div><strong>'+title+'</strong> · '+esc(values.join(', '))+'</div>':'';
 const missing=line('Offen oder nicht verfügbar',open);
 if(!conflict)return missing?'<div class="text-small factor-pending">'+missing+'</div>':'';
 return '<div class="factor-conflict"><strong>Widerspruch zwischen Faktoren</strong>'+
  line(absolute?'Long':'Bestätigt die Richtung',pro)+line(absolute?'Short':'Widerspricht der Richtung',contra)+missing+'</div>';
}
function tradeFactorSummary(t){
 const labels={edgefinder:'EdgeFinder',rates:'Rates',narrative:'Market Driver',risk:'Risk / Positioning'};
 return factorSummary(factorGroups(D.FACTORS.map(f=>[labels[f.id]||f.title,tradeFactorValue(t,f.id)])));
}
function momentumDifference(values){
 const {reprice,spreadDelta1,repriceResult}=values;
 if(!Number.isFinite(reprice)||!Number.isFinite(spreadDelta1)||roundedWeek(reprice)*roundedWeek(spreadDelta1)>=0)return '';
 const label=repriceResult.source==='manual'?'Repricing (manuell)':'Repricing';
 return '<p class="momentum-difference"><strong>Gegenläufige Zinsbewegungen</strong> · '+label+' '+signed(reprice,1)+' bp · 2Y Δ 1W '+signed(spreadDelta1,1)+' bp</p>';
}
function pairOpenPoints(p){const points=[];
 if(!['Long Bias','Short Bias'].includes(p.direction))points.push('Noch keine Long-/Short-These ausgewählt.');
 if(!String(p.thesis||'').trim())points.push('Begründung der These fehlt.');
 if(!String(p.invalidation||'').trim())points.push('Invalidierung fehlt.');
 if(pairDirectionalFactor(p.direction,p.edge,'Base stärker','Quote stärker')==='Widerspricht')points.push('EdgeFinder widerspricht dem Bias.');
 if(pairDirectionalFactor(p.direction,p.rates,'Bestätigt Long','Bestätigt Short')==='Widerspricht')points.push('Rates widersprechen dem Bias.');
 if(p.driver==='Nein')points.push('Market Driver passt nicht.');
 if(p.technical!=='Setup vorhanden')points.push('Technisches Setup noch offen.');
 return points;
}
function pairDecisionHtml(m,p){const points=pairOpenPoints(p);if(pairNeedsReview(m,p))points.unshift('Währungsgrundlage geändert – erneut prüfen.');return panel(`<div class="card-pad">${sectionHeader(p.pair+' · Entscheidung')}<dl class="pair-decision-facts">${[['Bias',p.direction],['Confidence',p.confidence],['Status',p.status],['EdgeFinder',p.edge],['Rates-Bild',p.rates],['Market Driver',p.driver],['Technischer Blick',p.technical]].map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'Offen')}</dd></div>`).join('')}</dl><h3>Offene kritische Punkte</h3>${points.length?`<ul class="pair-open-points">${points.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="text-small">Keine Hinweise aus den obigen Angaben. Deine Schlussbewertung bleibt massgebend.</p>'}${p.counterThesis?`<p class="text-small"><strong>Gegenargumente:</strong> ${esc(p.counterThesis)}</p>`:''}<p class="text-small">Status und Confidence sind deine manuelle Einschätzung.</p></div>`);}
function pairTradeRecord(m,p){
 const pair=String(p.pair||'').toUpperCase();
 if(!C.includes(pair.slice(0,3))||!C.includes(pair.slice(3))||pair.slice(0,3)===pair.slice(3))throw new Error('Bitte zuerst ein gültiges Währungspaar auswählen.');
 if(!['Long Bias','Short Bias'].includes(p.direction))throw new Error('Bitte vor der Übernahme einen Long- oder Short-Bias auswählen.');
 const t=defaultRecord('trade');t.pair=pair;t.direction=p.direction==='Short Bias'?'Short':'Long';t.title=pair+' · '+t.direction;t.status='Idee';t.grade='Unbewertet';
 applyMacro(t,m);
 const catalyst=selectedPairEvent(m,p)||pairScreenData(m,p).event?.e;
 if(String(p.nextEvent||'').trim())t.fields.nextEvent=p.nextEvent;
 t.fields.thesis=p.thesis||'';t.fields.confidence=p.confidence||'';t.fields.catalyst=p.nextEvent||get(m,'fields.marketSummary')||'';t.fields.fundamentalInvalidation=p.invalidation||'';
 t.notes=[p.notes,p.counterThesis?'Gegenargumente: '+p.counterThesis:'',p.nextEvent?'Nächstes wichtiges Ereignis: '+p.nextEvent:''].filter(Boolean).join('\n\n');
 t.factors.edgefinder=pairDirectionalFactor(p.direction,p.edge,'Base stärker','Quote stärker');t.factors.rates=pairDirectionalFactor(p.direction,p.rates,'Bestätigt Long','Bestätigt Short');
 t.events=t.events.filter(e=>!e.sourceMacro||eventCurrenciesMatch(e,pair.slice(0,3),pair.slice(3)));
 t.catalystEventId=catalyst?t.events.find(e=>e.sourceMacro===m.id&&e.sourceEvent===catalyst.id)?.id||'':'';
 t.sourcePairId=p.id;
 for(const g of PAIR_MACRO_GROUPS()){const items=g.items.filter(item=>D.tradeCheckIds.has(item.id));for(const item of items){const key=pairCheckKey(g.id,item.id);t.checklist[item.id]=p.checks?.[key]==='done'?'done':'';}if(p['note_'+g.id]&&items.length)t.checkNotes[items[0].id]=[t.checkNotes[items[0].id],p['note_'+g.id]].filter(Boolean).join('\n');}
 return t;
}
function renderSelectedPair(m,id){const editKey=JSON.stringify([m.id,id,'edit']);const p=pairData(m,id);if(!p)return '';const pair=String(p.pair||'').toUpperCase(),base=pair.slice(0,3),quote=pair.slice(3,6),valid=C.includes(base)&&C.includes(quote)&&base!==quote;return `<div class="panel-grid wide-left pair-decision-layout"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader((String(p.order||'').padStart(2,'0'))+' · '+pair+' · Tages-Makro für dieses Paar','Die Rohdaten kommen von Währungen & Rates. Hier bewertest du den kompletten Tages-Makro-Kontext paarbezogen.')}<div class="form-note"><strong>Automatisch übernommen:</strong> ${esc(base)} vs. ${esc(quote)} · Zentralbanken, Markpricing-Felder, 2Y-Werte und EdgeFinder-Realzins-Proxies werden aus der Währungsseite gelesen. Du trägst hier nur Bewertung, Fazit und Widersprüche ein.</div><details class="pair-edit-fields" data-pair-detail="${attr(editKey)}"${(pairDetailStates.get(editKey)??!window.matchMedia?.('(max-width: 760px)').matches)?' open':''}><summary>Bewertung bearbeiten</summary><div class="form-grid">${pairField(id,'direction','Vorläufiger Bias','select','',['Long Bias','Short Bias','Neutral','Nur beobachten'],'Long = Base kaufen / Quote verkaufen.','')}${pairField(id,'confidence','Confidence','select','',['High','Medium','Low'],'','')}${pairField(id,'edge','EdgeFinder-Bild','select','',['Base stärker','Quote stärker','Gemischt','Neutral/unklar'],'Was zeigt EdgeFinder relativ?','')}${pairField(id,'rates','Rates-Bild','select','',['Bestätigt Long','Bestätigt Short','Neutral','Widerspricht'],'OIS/Futures + 2Y-Differential.','')}${pairField(id,'driver','Market Driver passt?','select','',['Ja','Teilweise','Nein','Unklar'],'','')}${pairField(id,'technical','Technischer Blick','select','',['Noch nicht geprüft','Setup vorhanden','Warten auf Pullback','Kein Setup'],'','')}</div></details>${window.FXNews?pairDetailHtml(m.id,p.id,'news','Gespeicherte Headlines',window.FXNews.pairHtml(p)):''}${pairReviewNotice(m,p)}${previousPairReview(m,p)}${pairRatesMatrixHtml(m,p)}${pairDetailHtml(m.id,p.id,'snapshot','Übernommene Währungsdaten',pairDataSnapshotHtml(m,p))}${pairMacroChecklistHtml(id,p)}<section class="pair-closing" aria-label="Schlussbewertung">${sectionHeader('Schlussbewertung','Deine Entscheidung für dieses Paar.')}${boxField(`pairs.${id}.thesis`,'Warum ist dieses Paar interessant?',p.thesis,'Strong vs Weak, Rates, Market Driver, Event-Risiko …')}${boxField(`pairs.${id}.counterThesis`,'Was spricht gegen die These?',p.counterThesis,'Widersprüche, Gegenargumente und offene Risiken')}${boxField(`pairs.${id}.invalidation`,'Was würde den Bias invalidieren?',p.invalidation,'Konkrete fundamentale oder technische Invalidierung')}<div class="form-note"><strong>Nächster erfasster High-Impact-Termin:</strong> ${pairScreenEvent(pairScreenData(m,p).event)}</div>${pairEventPicker(m,p)}${boxField(`pairs.${id}.nextEvent`,'Zusätzliche Ereignisnotiz / erwartete Wirkung',p.nextEvent,'Termin, erwartete Wirkung und worauf du achten willst')}${boxField(`pairs.${id}.notes`,'Gesamtfazit / Quellen für dieses Paar',p.notes,'Datenstand, Links, offene Fragen …')}<div class="form-grid">${pairField(id,'status','Status','select','',['Ungeprüft','Kandidat','Watchlist','Bereit für Trade-Idee','Verworfen'],'','')}</div><p class="text-small">Ungeprüft: noch nicht bewertet · Kandidat: näher prüfen · Watchlist: abwarten · Bereit für Trade-Idee: bewusst ausgewählt · Verworfen: These verworfen. Checklistenfortschritt ändert diesen Status nicht.</p><div class="inline-actions mt-16">${btn('create-trade-from-pair','Als Trade-Idee übernehmen','primary')}</div><p class="text-small">Für die Übernahme Long oder Short auswählen. Die neue Trade-Idee bleibt unbewertet; Entry und Risiko prüfst du dort.</p></section></div>`)}</div><aside class="pair-decision-sidebar"><div id="pair-decision-summary">${pairDecisionHtml(m,p)}</div>${pairDetailHtml(m.id,p.id,'research','Quellen & Recherche',`<p class="text-small">Die App liest die Daten je Währung und berechnet den Paar-Kontext daraus.</p>${valid?sourceResourceList([D.CURRENCIES[base].source,D.CURRENCIES[quote].source,D.CURRENCIES[base].rate,D.CURRENCIES[quote].rate,D.CURRENCIES[base].yield,D.CURRENCIES[quote].yield]):''}<p class="text-small">Wenn EdgeFinder bullish ist, aber Markpricing/2Y gegen den Trade laufen, wird das als Widerspruch dokumentiert.</p>`)}</aside></div>`}
function pairDataSnapshotHtml(m,p){const pair=String(p.pair||'').toUpperCase().replace('/',''),base=pair.slice(0,3),quote=pair.slice(3,6);if(!C.includes(base)||!C.includes(quote)||base===quote)return '';const a=currencyView(m,base),b=currencyView(m,quote);const ref=x=>[x.bankRateRefType,x.bankRateDefinition].filter(Boolean).join(' · ')||'Referenzrate offen';const rows=[['Base-Zentralbank',D.CURRENCIES[base].bank+' · '+(a.bankRate||'Leitzins offen')+' · '+ref(a)+' · Ton: '+(a.tone||'offen')],['Quote-Zentralbank',D.CURRENCIES[quote].bank+' · '+(b.bankRate||'Leitzins offen')+' · '+ref(b)+' · Ton: '+(b.tone||'offen')],['Nächste Sitzung',base+': '+(a.nextMeetingDate||'offen')+' · '+quote+': '+(b.nextMeetingDate||'offen')],['Meeting-Wahrscheinlichkeit',base+': Hike '+(a.probHike||'–')+'% / Hold '+(a.probHold||'–')+'% / Cut '+(a.probCut||'–')+'% · '+quote+': Hike '+(b.probHike||'–')+'% / Hold '+(b.probHold||'–')+'% / Cut '+(b.probCut||'–')+'%'],['Pricing 3M',base+': '+(a.pricing3m||'offen')+' bp · '+(a.pricing3mMethod||'Methode offen')+' · '+quote+': '+(b.pricing3m||'offen')+' bp · '+(b.pricing3mMethod||'Methode offen')],['Pricing 12M',base+': '+(a.pricing12m||'offen')+' bp · '+(a.pricing12mMethod||'Methode offen')+' · '+quote+': '+(b.pricing12m||'offen')+' bp · '+(b.pricing12mMethod||'Methode offen')],['Erwartungsänderung',base+': '+(a.pricingChange||'offen')+' bp · '+(a.pricingChangeHorizon||'Horizont offen')+' · '+quote+': '+(b.pricingChange||'offen')+' bp · '+(b.pricingChangeHorizon||'Horizont offen')],['Realzins-Proxy',base+': '+(a.real||'offen')+' % · '+quote+': '+(b.real||'offen')+' %']];return `<div class="mini-table mt-16">${rows.map(([k,v])=>`<div class="mini-row"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`}
// Browser view preferences only: analysis and pair IDs isolate the opening state.
const pairDetailStates=new Map();
function loadPairDetails(){try{const entries=JSON.parse(localStorage.getItem('fxdesk-pair-details')||'[]');if(Array.isArray(entries))for(const entry of entries)if(Array.isArray(entry)&&typeof entry[0]==='string'&&typeof entry[1]==='boolean')pairDetailStates.set(entry[0],entry[1]);}catch{}}
function rememberPairDetail(el){const key=el?.dataset?.pairDetail;if(!key||el.isConnected===false||pairDetailStates.get(key)===!!el.open)return;pairDetailStates.set(key,!!el.open);try{localStorage.setItem('fxdesk-pair-details',JSON.stringify([...pairDetailStates]));}catch{if(!state.pairDetailsSaveWarning){state.pairDetailsSaveWarning=true;toast('Ansichtseinstellungen konnten nicht dauerhaft gespeichert werden.','error');}}}
function refreshPairRatesView(m,p){
 const host=document.createElement('div');host.innerHTML=pairRatesMatrixHtml(m,p);
 const grid=$('.rates-confirmation'),updated=host.querySelector('.rates-confirmation');
 if(grid&&updated)grid.innerHTML=updated.innerHTML;
 for(const key of ['quality','rates']){const id=JSON.stringify([m.id,p.id,key]);const current=$$('details[data-pair-detail]').find(el=>el.dataset.pairDetail===id),next=Array.from(host.querySelectorAll('details[data-pair-detail]')).find(el=>el.dataset.pairDetail===id);if(!current||!next)continue;
 if(key==='quality'){current.querySelector('summary').innerHTML=next.querySelector('summary').innerHTML;current.querySelector('.pair-detail-body').innerHTML=next.querySelector('.pair-detail-body').innerHTML;}else{current.querySelector('.rates-matrix').innerHTML=next.querySelector('.rates-matrix').innerHTML;}}
}
function refreshPairDetailExcerpts(){for(const el of $$('details[data-pair-detail]')){let ids;try{ids=JSON.parse(el.dataset.pairDetail)}catch{continue}if(ids[0]!==state.record?.id||!ids[2]?.startsWith('check-'))continue;const p=state.record.pairs?.find(p=>p.id===ids[1]),excerpt=el.querySelector(':scope > summary .pair-detail-excerpt');if(excerpt)excerpt.textContent=p?.['note_'+ids[2].slice(6)]||'';}}
function rememberPairDetails(){for(const el of $$('details[data-pair-detail]'))rememberPairDetail(el);}
function pairDetailHtml(mId,pId,key,title,body,summary=''){const id=JSON.stringify([mId,pId,key]);return `<details class="pair-detail card" data-pair-detail="${attr(id)}"${pairDetailStates.get(id)?' open':''}><summary><span class="pair-detail-title">${esc(title)}${summary?`<span class="pair-detail-status">${summary}</span>`:''}</span></summary><div class="pair-detail-body">${body}</div></details>`;}
function pairMacroChecklistHtml(id,p){const checks=p.checks||{},mId=state.record?.id||state.id;return `<div class="pair-checklist"><p class="form-note">Geprüft bedeutet dokumentiert, nicht tradebereit. Automatische Rates-Werte und EdgeFinder-Rohdaten sind keine zusätzlichen unabhängigen Bestätigungen. Halte Interpretation, Marktreaktion und Widersprüche fest.</p>${PAIR_MACRO_GROUPS().map(g=>{
const done=g.items.filter(item=>checks[pairCheckKey(g.id,item.id)]==='done').length;
const status=done===g.items.length?'Geprüft':done?'In Bearbeitung':'Offen';
const links=g.sourceLinks||[...new Set(g.items.flatMap(item=>item.links||[]))];
const help=pairDetailHtml(mId,id,'help-'+g.id,'Info anzeigen',`<p>${esc(g.subtitle)}</p>${g.items.map(item=>`<div class="pair-help-item"><strong>${esc(item.label)}</strong><p>${esc(item.help)}</p></div>`).join('')}`);
const sources=links.length?pairDetailHtml(mId,id,'sources-'+g.id,'Quellen & Recherche',sourceLinks(links)):'';
const body=`<div class="checklist">${g.items.map(item=>{const key=pairCheckKey(g.id,item.id),ok=checks[key]==='done';return `<div class="check-row ${ok?'done':''}"><input class="check-control" type="checkbox" data-pair-check="${attr(id+'.'+key)}" aria-label="${attr(item.label)}" ${ok?'checked':''}><div class="check-copy"><div class="check-label">${esc(item.label)}</div></div><div class="check-tools">${badge(ok?'geprüft':'offen',ok?'good':'neutral')}</div></div>`}).join('')}</div>${boxField(`pairs.${id}.note_${g.id}`,'Paar-Fazit zu '+g.title,p['note_'+g.id]||'','Was bedeutet dieser Block konkret für '+(p.pair||'das Paar')+'? Widerspruch oder Bestätigung?')}${help}${sources}`;
return pairDetailHtml(mId,id,'check-'+g.id,g.number+' · '+g.title,body,`${done}/${g.items.length} · ${status}<span class="pair-detail-excerpt">${esc(p['note_'+g.id]||'')}</span>`);
}).join('')}</div>`;}

function pairSpreadHtml(m,p){const pair=String(p.pair||'').toUpperCase().replace('/',''),base=pair.slice(0,3),quote=pair.slice(3,6),valid=/^[A-Z]{6}$/.test(pair)&&C.includes(base)&&C.includes(quote)&&base!==quote;if(!valid)return '<div class="alert warn mt-16"><strong>Gültiges FX-Paar fehlt.</strong> Beispiel: USDJPY oder EURUSD.</div>';const a=currencyView(m,base),b=currencyView(m,quote),n0=num(a.yield2),m0=num(b.yield2),n1=num(a.yield2Prev),m1=num(b.yield2Prev),n2=num(a.yield2Prev2),m2=num(b.yield2Prev2);const s0=n0!==null&&m0!==null?(n0-m0)*100:null,s1=n1!==null&&m1!==null?(n1-m1)*100:null,s2=n2!==null&&m2!==null?(n2-m2)*100:null,d1=s0!==null&&s1!==null?s0-s1:null,d2=s0!==null&&s2!==null?s0-s2:null;return `<div class="metric-result triple mt-16"><div class="review-cell"><div class="label">${base} – ${quote} · 2Y jetzt</div><div class="value numeric-value">${s0===null?'Daten fehlen':signed(s0,1)+' bp'}</div></div><div class="review-cell"><div class="label">2Y-Spread vs. vor 1 Woche</div><div class="value numeric-value">${d1===null?'Daten fehlen':signed(d1,1)+' bp'}</div></div><div class="review-cell"><div class="label">2Y-Spread vs. vor 2 Wochen</div><div class="value numeric-value">${d2===null?'Daten fehlen':signed(d2,1)+' bp'}</div></div></div>`}
function directionLabel(v,mode='support'){if(v===null||v===undefined)return ['Daten fehlen','neutral'];if(Math.abs(v)<0.05)return ['Neutral','neutral'];if(mode==='tightening')return v>0?['Mehr Straffung Base','good']:['Mehr Straffung Quote','bad'];if(mode==='level')return v>0?['Höheres Niveau Base','good']:['Höheres Niveau Quote','bad'];return v>0?['Für Base','good']:['Für Quote','bad'];}
function supportLabel(v){return directionLabel(v,'support')}
function methodGroup(x){x=String(x||'').toLowerCase();if(!x)return '';if(x.includes('meeting'))return 'meeting';if(x.includes('ois'))return 'ois';if(x.includes('future'))return 'futures';if(x.includes('broker'))return 'broker';if(x.includes('analyst'))return 'analyst';if(x.includes('edgefinder'))return 'edgefinder';return x.trim();}
function refGroup(x){x=String(x||'').toLowerCase();if(!x)return '';if(x.includes('effective'))return 'effective-market-rate';if(x.includes('forward')||x.includes('proxy'))return 'forward-proxy';if(x.includes('obergrenze')||x.includes('mittelpunkt')||x.includes('policy')||x.includes('deposit')||x.includes('main refinancing')||x.includes('cash')||x.includes('ocr')||x.includes('bank rate'))return 'official-policy-reference';return 'other';}

function qualityPresent(v){return v!==null&&v!==undefined&&String(v).trim()!=='';}
function qualityNumber(v,currency,label){
  if(!qualityPresent(v))return {value:null,issue:currency+': '+label+' fehlt.'};
  const raw=String(v).trim().replace(',','.');
  const n=Number(raw);
  return Number.isFinite(n)?{value:n,issue:''}:{value:null,issue:currency+': '+label+' ist keine gültige Zahl.'};
}
function qualityReport(issues=[],warnings=[],indications=[],critical=[]){
  const unique=a=>[...new Set(a.filter(Boolean))];
  issues=unique(issues);warnings=unique(warnings);indications=unique(indications);critical=unique(critical);
  return {ok:issues.length===0,indicative:warnings.length>0||indications.length>0||critical.length>0,
    issues,warnings,indications,critical,all:unique([...issues,...indications,...warnings,...critical])};
}
function qualityDate(value){
  if(!qualityPresent(value))return null;
  const raw=String(value).trim();
  const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?)?$/);
  let date,day;
  if(m){
    const [y,mo,d,h=0,mi=0,s=0]=m.slice(1).map(v=>v===undefined?undefined:Number(v));
    date=new Date(y,mo-1,d,h,mi,s);
    if(date.getFullYear()!==y||date.getMonth()!==mo-1||date.getDate()!==d||
      date.getHours()!==h||date.getMinutes()!==mi||date.getSeconds()!==s)return null;
    day=Date.UTC(y,mo-1,d);
    const dateOnly=!m[4];
    return {ms:date.getTime(),start:date.getTime(),end:dateOnly?new Date(y,mo-1,d+1).getTime()-1:date.getTime(),
      day,dayOnly:dateOnly,raw};
  }
  const ms=Date.parse(raw);
  if(!Number.isFinite(ms))return null;
  date=new Date(ms);
  day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  return {ms,start:ms,end:ms,day,dayOnly:false,raw};
}
function tradingDayGap(a,b){
  const first=qualityDate(a),second=qualityDate(b);
  if(!first||!second)return null;
  const lo=Math.min(first.day,second.day),hi=Math.max(first.day,second.day);
  let days=0;
  for(let day=lo+86400000;day<=hi;day+=86400000){
    const wd=new Date(day).getUTCDay();
    if(wd!==0&&wd!==6)days++;
  }
  return {days,calendarDays:Math.round((hi-lo)/86400000),first,second,
    hours:Math.abs(first.ms-second.ms)/3600000};
}
function qualityDateWarning(label,a,b,field,context={}){
  const av=a[field],bv=b[field],base=context.base||'Base',quote=context.quote||'Quote';
  if(!qualityPresent(av)||!qualityPresent(bv)){
    return {warnings:[label+': Datenqualität unvollständig – '+[!qualityPresent(av)?base:'',!qualityPresent(bv)?quote:''].filter(Boolean).join(' und ')+' Datenstand fehlt.'],critical:[]};
  }
  const gap=tradingDayGap(av,bv);
  if(!gap)return {warnings:[label+': ungültiger Bewertungsstichtag ('+base+' / '+quote+').'],critical:[]};
  const warnings=[],critical=[];
  if(gap.hours>0||gap.first.dayOnly!==gap.second.dayOnly){
    const n=gap.days;
    const amount=n+' Handelstag'+(n===1?'':'e');
    warnings.push(label+': Bewertungsstichtage unterscheiden sich um '+amount+
      (n===0?' (unterschiedliche Uhrzeiten, Datumspräzision oder Wochenendtage)':'')+
      ' ('+base+': '+dateTimeFmt(av)+' / '+quote+': '+dateTimeFmt(bv)+').');
    if(n>2)warnings.push(label+': Zeitversatz über 2 Handelstage – Vergleich nur indikativ.');
    const severe=documentedEventWarnings(gap.first,gap.second,context,label);
    critical.push(...severe);
  }
  return {warnings,critical};
}
function eventCurrenciesMatch(event,base,quote){
  const raw=String(event.currency||'Global').toUpperCase().trim();
  if(!raw||/^(GLOBAL|ALL|ALLE|WELTWEIT)$/.test(raw))return true;
  const tokens=raw.match(/[A-Z]{3}/g)||[];
  return tokens.includes(base)||tokens.includes(quote)||raw.includes(base+quote)||raw.includes(quote+base);
}
function importantRateDecision(title){
  return /\b(FOMC|FED RATE|ECB RATE|EZB[- ]?ZINS|BOJ[- ]?RATE|BOE[- ]?RATE|RBA[- ]?RATE|RBNZ[- ]?RATE|BOC[- ]?RATE|SNB[- ]?RATE|ZINSENTSCHEID|ZINSENTSCHEIDUNG|LEITZINSENTSCHEID|RATE DECISION|POLICY RATE DECISION|INTEREST RATE DECISION|MONETARY POLICY DECISION|MONETARY POLICY MEETING)\b/i.test(String(title||''));
}
function documentedEventWarnings(first,second,context,label){
  const base=context.base||'Base',quote=context.quote||'Quote';
  const lo=Math.min(first.start,second.start),hi=Math.max(first.end,second.end);
  const entries=[];
  for(const e of context.events||[]){
    if(!e||!eventCurrenciesMatch(e,base,quote))continue;
    if(String(e.impact||'').toLowerCase()!=='high'&&!importantRateDecision(e.title))continue;
    const date=qualityDate(e.at);
    if(date&&date.end>=lo&&date.start<=hi)entries.push({title:e.title||'Unbenanntes Event',at:e.at,currency:e.currency||'Global'});
  }
  // The last policy-decision date is useful evidence, but is not a complete
  // historical calendar. Only record decisions actually falling in the interval.
  for(const [currency,d] of [[base,context.a],[quote,context.b]]){
    if(!d||!qualityPresent(d.bankDate))continue;
    const date=qualityDate(d.bankDate);
    if(date&&date.end>=lo&&date.start<=hi)entries.push({title:currency+' – letzte dokumentierte Zentralbankentscheidung',at:d.bankDate,currency});
  }
  const seen=new Set(),messages=[];
  for(const e of entries){
    const id=e.title+'|'+e.at+'|'+e.currency;
    if(seen.has(id))continue;
    seen.add(id);
    messages.push(label+': Wichtiger dokumentierter Zinsentscheid oder High-Impact-Event zwischen den Stichtagen: '+e.title+' ('+e.currency+', '+dateTimeFmt(e.at)+'). Die Daten können unterschiedliche Marktregime abbilden; Vergleich besonders kritisch prüfen.');
  }
  return messages;
}
function qualityMethodWarning(label,a,b,field,context={}){
  const base=context.base||'Base',quote=context.quote||'Quote';
  const av=String(a[field]||'').trim(),bv=String(b[field]||'').trim();
  if(!av||!bv)return {warnings:[label+': Datenqualität unvollständig – '+[!av?base:'',!bv?quote:''].filter(Boolean).join(' und ')+' Methode fehlt.'],indications:[]};
  if(methodGroup(av)!==methodGroup(bv))return {warnings:[],indications:[label+': '+base+' '+av+' vs. '+quote+' '+bv+' – indikativer Vergleich.']};
  return {warnings:[],indications:[]};
}
function qualityMetadataText(label,a,b,field,context={},compare=false){
  const base=context.base||'Base',quote=context.quote||'Quote';
  const av=String(a[field]||'').trim(),bv=String(b[field]||'').trim();
  if(!av||!bv)return label+': Datenqualität unvollständig – '+[!av?base:'',!bv?quote:''].filter(Boolean).join(' und ')+' Angabe fehlt.';
  if(compare&&av.toLowerCase()!==bv.toLowerCase())return label+': '+base+' '+av+' vs. '+quote+' '+bv+' – indikativer Vergleich.';
  return '';
}
function qualityNumericIssue(value,currency,label){
  return qualityNumber(value,currency,label).issue;
}
function ratesInputIssue(d,currency,field,label){
  const issue=qualityNumericIssue(d[field],currency,label);
  if(issue)return issue;
  const expected=field==='bankRate'||field==='real'||field.startsWith('yield2')?'%':'bp';
  const unit=d[field+'Unit'];
  if(unit!==undefined&&unit!==null&&String(unit).trim()!==expected)return currency+': '+label+' hat eine unklare oder abweichende Einheit ('+(unit||'leer')+'); erwartet '+expected+'.';
  return '';
}
function realYieldDefinitionKind(value){
  const raw=String(value??'').trim();
  if(!raw)return {kind:'',detail:''};
  const s=raw.toLowerCase().replace(/[−–—]/g,'-');
  if(/\b(tips|inflation[- ]?linked|inflationsindexiert|index[- ]?linked|market[- ]?real[- ]?yield|real[- ]?bond)\b/.test(s)){
    const tenor=s.match(/\b(\d+(?:[.,]\d+)?)\s*(?:y|yr|years?|jahre?)\b/);
    return {kind:'market-real',detail:tenor?tenor[1].replace(',','.')+'Y':''};
  }
  if(/\b(ex[- ]?ante|expected inflation|inflation expectation|inflationserwartung)\b/.test(s)){
    return {kind:'ex-ante',detail:''};
  }
  if((/cpi|consumer price|verbraucherpreis|konsumentenpreis|inflation/.test(s))&&
     /leitzins|policy|bank rate|cash rate|ocr|interest rate|fed funds|einlagezins|deposit rate|edgefinder/.test(s)){
    const core=/\bcore\b|kerninflation/.test(s),headline=/\bheadline\b|gesamtinflation/.test(s);
    return {kind:'policy-cpi',detail:core?'core':headline?'headline':''};
  }
  return {kind:'unknown',detail:''};
}
function realYieldQuality(a,b,base='Base',quote='Quote'){
  const issues=[],warnings=[];
  const av=String(a.realTenor??'').trim(),bv=String(b.realTenor??'').trim();
  const ak=realYieldDefinitionKind(av),bk=realYieldDefinitionKind(bv);
  if(!av||!bv)warnings.push('Real Yield: Datenqualität unvollständig – '+[!av?base:'',!bv?quote:''].filter(Boolean).join(' und ')+' Definition/Methode fehlt. Der Vergleich wird anhand des EdgeFinder-Real-Yield-Feldes nur indikativ dargestellt.');
  else if(ak.kind!==bk.kind&&ak.kind!=='unknown'&&bk.kind!=='unknown'){
    issues.push('Real Yield: '+base+' '+av+' vs. '+quote+' '+bv+' – unterschiedliche Berechnungsgrundlagen, nicht automatisch vergleichbar.');
  }else if(ak.kind===bk.kind&&ak.kind!=='unknown'&&ak.detail&&bk.detail&&ak.detail!==bk.detail){
    issues.push('Real Yield: '+base+' '+av+' vs. '+quote+' '+bv+' – unterschiedliche Referenzzeiträume bzw. Inflationsdefinitionen.');
  }else if(av.toLowerCase()!==bv.toLowerCase()){
    warnings.push('Real Yield: Definitionen/Methode unterscheiden sich ('+base+': '+av+' / '+quote+': '+bv+'). Vergleich indikativ; gleiche Berechnungsgrundlage prüfen.');
  }else if(ak.kind==='unknown'){
    warnings.push('Real Yield: Berechnungsgrundlage nicht eindeutig klassifizierbar – indikativer Vergleich.');
  }
  if(ak.kind==='market-real'&&bk.kind==='market-real')warnings.push('Real Yield: Marktrealzinsen sind nicht der EdgeFinder-Proxy Leitzins − CPI YoY.');
  if(ak.kind==='ex-ante'&&bk.kind==='ex-ante')warnings.push('Real Yield: Ex-ante-Realzinsen sind nicht der EdgeFinder-Proxy Leitzins − CPI YoY.');
  return qualityReport(issues,warnings,[],[]);
}
function ratesMissingRow(a,b,base,quote,field,label,unit='bp'){
  const issues=[qualityNumericIssue(a[field],base,label),qualityNumericIssue(b[field],quote,label)].filter(Boolean);
  return issues.length?issues.join('; '):'';
}


function daysApart(a,b){const gap=tradingDayGap(a,b);return gap?gap.hours/24:null;}
function qualityIssue(label,a,b,field,opts={}){return optionalMetaIssue(label,a,b,field,opts);}
function optionalMetaIssue(label,a,b,field,opts={}){
  const context=opts.context||{};
  if(opts.date){const r=qualityDateWarning(label,a,b,field,context);return [...r.warnings,...r.critical].join(' ');}
  if(opts.method){const r=qualityMethodWarning(label,a,b,field,context);return [...r.warnings,...r.indications].join(' ');}
  return qualityMetadataText(label,a,b,field,context,!opts.presence);
}
function pricingQuality(label,a,b,prefix,opts={}){
  const context={...opts.context,a,b},warnings=[],indications=[],critical=[];
  for(const [name,field,type] of [['Datenstand',prefix+'AsOf','date'],['Methode',prefix+'Method','method'],['Instrument',prefix+'Instrument','presence'],['Referenzzeitraum',prefix+'RefPeriod','text'],['Quelle',prefix+'Source','presence']]){
    const title=label+' '+name;
    if(type==='date'){const r=qualityDateWarning(title,a,b,field,context);warnings.push(...r.warnings);critical.push(...r.critical);}
    else if(type==='method'){const r=qualityMethodWarning(title,a,b,field,context);warnings.push(...r.warnings);indications.push(...r.indications);}
    else {const issue=qualityMetadataText(title,a,b,field,context,type==='text');if(issue)warnings.push(issue);}
  }
  return qualityReport([],warnings,indications,critical);
}
function policyRateQuality(a,b,context={}){
  const base=context.base||'Base',quote=context.quote||'Quote',warnings=[],indications=[],critical=[];
  const typeA=String(a.bankRateRefType||'').trim(),typeB=String(b.bankRateRefType||'').trim();
  const defA=String(a.bankRateDefinition||'').trim(),defB=String(b.bankRateDefinition||'').trim();
  if(!typeA||!typeB)warnings.push('Leitzins-Referenzsatz: Datenqualität unvollständig – '+[!typeA?base:'',!typeB?quote:''].filter(Boolean).join(' und ')+' Referenzrate-Typ fehlt.');
  else if(typeA!==typeB)indications.push('Referenzzinsdefinitionen unterscheiden sich ('+base+': '+typeA+' / '+quote+': '+typeB+').');
  if(!defA||!defB)warnings.push('Leitzins-Referenzrate: Datenqualität unvollständig – '+[!defA?base:'',!defB?quote:''].filter(Boolean).join(' und ')+' Definition fehlt.');
  else if(defA!==defB)indications.push('Referenzzinsdefinitionen unterscheiden sich ('+base+': '+defA+' / '+quote+': '+defB+').');
  if([typeA,typeB,defA,defB].some(x=>/forward|proxy|futures/i.test(x)))indications.push('Forward-/Proxy-Referenzrate: kein exakt vergleichbares zukünftiges Policy-Rate-Niveau.');
  const dates=qualityDateWarning('Leitzins-Datenstand',a,b,'bankRateAsOf',{...context,a,b});
  warnings.push(...dates.warnings);critical.push(...dates.critical);
  return qualityReport([],warnings,indications,critical);
}
function normalizedRepriceHorizon(value){
  const raw=String(value??'').trim();
  if(!raw)return '';
  const compact=raw.toLowerCase().replace(/\s+/g,'').replace(',','.');
  const match=compact.match(/^(\d+(?:\.\d+)?)(m|mo|monat|monate|months?|y|yr|year|years?|jahr|jahre|w|week|weeks?|woche|wochen|d|day|days?|tag|tage)$/);
  if(match){
    const n=Number(match[1]),unit=match[2];
    if(!Number.isFinite(n)||n<=0)return '';
    if(['y','yr','year','years','jahr','jahre'].includes(unit))return String(n*12)+'M';
    if(['w','week','weeks','woche','wochen'].includes(unit))return String(n)+'W';
    if(['d','day','days','tag','tage'].includes(unit))return String(n)+'D';
    return String(n)+'M';
  }
  return compact;
}
function comparableRepriceHorizon(value){
  const raw=String(value??'').trim();
  if(!raw)return '';
  const compact=raw.toLowerCase().replace(/\s+/g,'');
  if(/^(custom|benutzerdefiniert|andere|unklar|unbekannt|unknown|n\/?a|nextmeeting|nächstesitzung)$/.test(compact))return '';
  const normalized=normalizedRepriceHorizon(raw);
  if(/^(?:\d+(?:\.\d+)?)(?:m|w|d)$/i.test(normalized)){
    return Number(normalized.slice(0,-1))>0?normalized:'';
  }
  // Also accept customary descriptions of the same explicit horizon.
  const expanded=compact.replace(/(?:-?pricing|[- ]?forward|[- ]?meetingpricing|[- ]?oisforward)?(?:ggü\.?(?:der)?vorwoche|gegenüber(?:der)?vorwoche|vs\.?vorwoche)?$/,'');
  if(expanded!==compact){
    const n=normalizedRepriceHorizon(expanded);
    if(/^\d+(?:\.\d+)?m$/i.test(n)&&Number(n.slice(0,-1))>0)return n;
  }
  // A custom meeting horizon must identify its actual meeting/period, not merely
  // say "next meeting", which may mean different dates for the two currencies.
  const date=raw.match(/(?:^|[^\d])(\d{4}-\d{2}-\d{2})(?:$|[^\d])/);
  if(date&&qualityDate(date[1])&&/^(?:\d{4}-\d{2}-\d{2}|.*(?:sitzung|meeting|termin|date|datum).*)$/i.test(raw)){
    return 'date:'+date[1];
  }
  return '';
}
function compareHorizon(a,b,base='Base',quote='Quote'){
  const ah=String(a.pricingChangeHorizon??'12M').trim(),bh=String(b.pricingChangeHorizon??'12M').trim();
  if(!ah||!bh)return [!ah?base+': Horizont der Erwartungsänderung fehlt.':'',!bh?quote+': Horizont der Erwartungsänderung fehlt.':''].filter(Boolean).join(' ');
  const na=comparableRepriceHorizon(ah),nb=comparableRepriceHorizon(bh);
  if(!na||!nb)return 'Erwartungsänderung: Horizont nicht eindeutig ('+base+' '+ah+' / '+quote+' '+bh+'). Bitte einen konkreten Zeitraum oder ein datiertes Meeting angeben.';
  if(na!==nb)return base+' '+ah+' vs. '+quote+' '+bh+' – nicht automatisch vergleichbar.';
  return '';
}
function repriceQuality(a,b,context={}){
  const ctx={...context,a,b},issues=[],warnings=[],indications=[],critical=[];
  if(a.pricingChangeSource==='RateProbability'&&b.pricingChangeSource==='RateProbability'&&
    (a.pricingChangeAsOf!==b.pricingChangeAsOf||a.pricingChangeHistoricalAsOf!==b.pricingChangeHistoricalAsOf)){
   issues.push('RateProbability · Unterschiedliche Vergleichstage.');
  }
  const horizon=compareHorizon(a,b,ctx.base||'Base',ctx.quote||'Quote');
  if(horizon)issues.push(horizon);
  for(const [name,field,type] of [['aktueller Datenstand','pricingChangeAsOf','date'],['historischer Vergleichs-Datenstand','pricingChangeHistoricalAsOf','date'],['Methode','pricingChangeMethod','method'],['Kontrakt/Kurve','pricingChangeInstrument','presence'],['Referenzzeitraum','pricingChangeRefPeriod','text'],['Quelle','pricingChangeSource','presence']]){
    const label='Erwartungsänderung '+name;
    if(type==='date'){const r=qualityDateWarning(label,a,b,field,ctx);warnings.push(...r.warnings);critical.push(...r.critical);}
    else if(type==='method'){const r=qualityMethodWarning(label,a,b,field,ctx);warnings.push(...r.warnings);indications.push(...r.indications);}
    else {const issue=qualityMetadataText(label,a,b,field,ctx,type==='text');if(issue)warnings.push(issue);}
  }
  for(const [currency,d] of [[ctx.base||'Base',a],[ctx.quote||'Quote',b]]){
    if(!qualityPresent(d.pricingChangeAsOf)||!qualityPresent(d.pricingChangeHistoricalAsOf))continue;
    const current=qualityDate(d.pricingChangeAsOf),historic=qualityDate(d.pricingChangeHistoricalAsOf);
    if(!current||!historic)continue;
    if(current.start<historic.start)warnings.push(currency+': historischer Vergleichsstichtag liegt nach dem aktuellen Datenstand.');
    critical.push(...documentedEventWarnings(current,historic,ctx,currency+' Erwartungsänderung'));
  }
  return qualityReport(issues,warnings,indications,critical);
}
// Retain sub-tenth precision for pair calculations while the field shows one decimal.
function importedRepricing(d){
 return d.pricingChangeSource==='RateProbability'&&Number.isFinite(d.pricingChangeRaw)&&
  qualityPresent(d.pricingChange)&&roundedWeek(d.pricingChangeRaw)===Number(d.pricingChange)
  ?d.pricingChangeRaw:d.pricingChange;
}
window.FXImportedRepricing=importedRepricing;
function relativeRepricingResult(a,b,p={},context={}){
  const quality=repriceQuality(a,b,context),issues=[...quality.issues];
  const base=context.base||'Base',quote=context.quote||'Quote';
  const baseInput=qualityNumber(importedRepricing(a),base,'numerische Erwartungsänderung (bp)');
  const quoteInput=qualityNumber(importedRepricing(b),quote,'numerische Erwartungsänderung (bp)');
  for(const [currency,d,input] of [[base,a,baseInput],[quote,b,quoteInput]]){
    if(input.issue)issues.push(input.issue);
    const unit=d.pricingChangeUnit===undefined||d.pricingChangeUnit===null?'bp':String(d.pricingChangeUnit).trim();
    if(unit!=='bp')issues.push(currency+': Erwartungsänderung hat eine unklare oder abweichende Einheit ('+(unit||'leer')+'); erwartet bp. Bitte den Quellenwert vor der Eingabe umrechnen.');
  }
  const warnings=[...quality.indications,...quality.warnings,...quality.critical];
  if(!issues.length){
    const difference=baseInput.value-quoteInput.value;
    return {value:Object.is(difference,-0)?0:difference,source:'auto',indicative:quality.indicative,
      issues:[],warnings,critical:quality.critical,horizon:String(a.pricingChangeHorizon??'12M').trim()};
  }
  const manual=manualReprice(p);
  if(manual.ok)return {value:manual.value,source:'manual',indicative:true,issues,warnings,critical:quality.critical,
    reason:manual.reason,horizon:String(a.pricingChangeHorizon??'').trim()};
  return {value:null,source:'none',indicative:false,issues,warnings,critical:quality.critical,
    horizon:String(a.pricingChangeHorizon??'').trim()};
}

function manualReprice(p){
  const value=qualityNumber(p.repriceOverrideValue,'Manueller Override','Wert (bp)');
  const reason=String(p.repriceOverrideReason??'').trim();
  const attempted=qualityPresent(p.repriceOverrideValue)||qualityPresent(p.repriceOverrideReason);
  const issues=[];
  if(attempted){
    if(value.issue)issues.push(value.issue);
    if(reason.length<5)issues.push('Manueller Override: Begründung fehlt oder ist zu kurz (mindestens 5 Zeichen).');
  }
  return {ok:attempted&&issues.length===0,value:value.value,reason,attempted,issues};
}
function expectedPolicyDifferentialResult(a,b,horizon,base='Base',quote='Quote',context={}){
  const h=String(horizon).toUpperCase();
  if(!['3M','12M'].includes(h))throw new Error('Erwartetes Leitzins-Differential: unbekannter Horizont.');
  const key=h==='3M'?'pricing3m':'pricing12m';
  const issues=[],warnings=[];
  const read=(d,currency,field,label,expectedUnit)=>{
    const issue=ratesInputIssue(d,currency,field,label);
    if(issue)issues.push(issue);
    return qualityNumber(d[field],currency,label).value;
  };
  const rateA=read(a,base,'bankRate','aktueller Leitzins','%');
  const rateB=read(b,quote,'bankRate','aktueller Leitzins','%');
  const priceA=read(a,base,key,h+'-Pricing','bp');
  const priceB=read(b,quote,key,h+'-Pricing','bp');
  context={...context,base,quote,a,b};
  const policyQ=policyRateQuality(a,b,context);
  const pricingQ=pricingQuality(h,a,b,key,{strictMethod:false,context});
  warnings.push(...policyQ.all,...pricingQ.all);
  const methodA=String(a[key+'Method']||''),methodB=String(b[key+'Method']||'');
  const refA=String(a[key+'RefRate']||''),refB=String(b[key+'RefRate']||'');
  if(!refA||!refB)warnings.push(h+'-Pricing: Referenzrate unvollständig.');
  else if(refA!==refB)warnings.push(h+'-Pricing: Referenzraten unterscheiden sich ('+refA+' / '+refB+').');
  if([methodA,methodB,refA,refB].some(x=>/forward|proxy|futures/i.test(x))){
    warnings.push(h+'-Pricing: Forward-/Futures-Proxy – erwartetes Leitzinsniveau nur indikativ.');
  }
  const critical=[...new Set([...policyQ.critical,...pricingQ.critical])];
  const uniqueWarnings=[...new Set(warnings)];
  if(issues.length)return {value:null,issues,warnings:uniqueWarnings,critical,indicative:false,currentSpread:null,pricingDifferential:null};
  const currentSpread=(rateA-rateB)*100;
  const pricingDifferential=priceA-priceB;
  const value=currentSpread+pricingDifferential;
  return {value:Object.is(value,-0)?0:value,issues:[],warnings:uniqueWarnings,critical,indicative:uniqueWarnings.length>0,currentSpread,pricingDifferential};
}

function ratesMatrixValues(a,b,p,context){
  const {base,quote}=context;
  const value=(d,c,field,label)=>qualityNumber(d[field],c,label).value;
  const pairValue=(field,label,unit='bp')=>{
    const issues=[ratesInputIssue(a,base,field,label),ratesInputIssue(b,quote,field,label)].filter(Boolean);
    const x=value(a,base,field,label),y=value(b,quote,field,label);
    return {value:issues.length?null:(x-y)*(unit==='%'?100:1),issues};
  };
  const p3=pairValue('pricing3m','3M-Pricing'),p12=pairValue('pricing12m','12M-Pricing');
  const diff3=p3.value,diff12=p12.value;
  const repriceResult=relativeRepricingResult(a,b,p,context),reprice=repriceResult.value;
  const exp3Result=expectedPolicyDifferentialResult(a,b,'3M',base,quote,context),exp12Result=expectedPolicyDifferentialResult(a,b,'12M',base,quote,context);
  const exp3=exp3Result.value,exp12=exp12Result.value;
  const spreadNow=pairValue('yield2','2Y-Rendite jetzt','%'),spreadWeek=pairValue('yield2Prev','2Y-Rendite vor 1 Woche','%'),spreadTwo=pairValue('yield2Prev2','2Y-Rendite vor 2 Wochen','%');
  const spread=spreadNow.value,spread1=spreadWeek.value,spread2=spreadTwo.value;
  const spreadDelta1=spread!==null&&spread1!==null?spread-spread1:null,spreadDelta2=spread!==null&&spread2!==null?spread-spread2:null;
  const realQuality=realYieldQuality(a,b,base,quote);
  const real=pairValue('real','EdgeFinder Real Yield','%');
  const realIssues=[...real.issues,...realQuality.issues];
  const realDiff=realIssues.length?null:real.value;
  return {p3,p12,diff3,diff12,repriceResult,reprice,exp3Result,exp12Result,spreadNow,spreadWeek,spreadTwo,spread,spreadDelta1,spreadDelta2,realIssues,realDiff,exp3,exp12};
}
window.FXRateMatrix=ratesMatrixValues;
function pairRatesMatrixHtml(m,p){
  const pair=String(p.pair||'').toUpperCase().replace('/',''),base=pair.slice(0,3),quote=pair.slice(3,6);
  if(!C.includes(base)||!C.includes(quote)||base===quote)return '';
  const a=currencyView(m,base),b=currencyView(m,quote),context={base,quote,a,b,events:m.events||[]};
  const {cards,details}=ratesView(ratesMatrixValues(a,b,p,context),context);
  const detailsBody=details+`<div class="divider"></div><div class="form-grid">${pairField(p.id,'repriceOverrideValue','Manueller Override: relatives Repricing (bp)','number','Optional',null,'Nur als Ersatz bei tatsächlich nicht möglicher Auto-Berechnung. Wert in bp; kurz begründen, weshalb du den manuellen Wert verwendest.')} ${pairField(p.id,'repriceOverrideReason','Begründung manueller Override','textarea','Warum verwendest du diesen Wert?',null,'Ohne Begründung wird der Override ignoriert.','span-2')}</div>`;
  return panel(`<div class="card-pad rates-confirmation">${sectionHeader('Relative Rates & Repricing',base+' minus '+quote+' · Berechnung und manuelle Eingabe unter Weitere Rates-Details.')}${cards}</div>`)+pairDetailHtml(m.id,p.id,'rates','Weitere Rates-Details',detailsBody);
}

// Both views use the same display, with data from their own analysis or saved entry.
function ratesView(values,{base,quote,a,b}){
  const {p3,p12,diff3,diff12,repriceResult,reprice,exp3Result,exp12Result,spreadNow,spreadWeek,spreadTwo,spread,spreadDelta1,spreadDelta2,realIssues,realDiff}=values;
  const repriceText=reprice===null?'Nicht berechnet':signed(reprice,1)+' bp'+(repriceResult.source==='manual'?' · Manuell begründet':'');
  const repriceLabel=directionLabel(reprice,'support');
  const realText=realDiff===null?'Nicht berechnet':signed(realDiff,1)+' bp';
  const row=(title,v,mode,note,issues=[])=>[title,v===null?'Nicht berechnet':signed(v,1)+' bp',...(v===null?['Nicht berechnet','neutral']:directionLabel(v,mode)),v===null?issues.join('; '):note];
  const expectedRow=(h,r)=>{
    const v=r.value;
    return ['Erwartetes Leitzins-Differential '+h,v===null?'Nicht berechnet':signed(v,1)+' bp',
      ...(v===null?['Nicht berechnet','neutral']:directionLabel(v,'level')),
      v===null?r.issues.join('; '):'Aktueller Leitzins-Spread ('+signed(r.currentSpread,1)+' bp) + '+h+'-Pricing-Differential ('+signed(r.pricingDifferential,1)+' bp)'];
  };
  const rows=[
    row(['3M-Pricing-Differential',a?.pricing3mNote&&base+' '+a.pricing3mNote,b?.pricing3mNote&&quote+' '+b.pricing3mNote].filter(Boolean).join(' · '),diff3,'tightening','Base Pricing − Quote Pricing; relative erwartete Straffung, keine automatische Trade-Bestätigung',p3.issues),
    row('12M-Pricing-Differential',diff12,'tightening','Base Pricing − Quote Pricing über 12M',p12.issues),
    ['Relatives Repricing ggü. Vorwoche',repriceText,...(reprice===null?['Nicht berechnet','neutral']:repriceLabel),
      repriceResult.source==='manual'?'Manuell begründet: '+repriceResult.reason+'; automatische Berechnung nicht möglich: '+repriceResult.issues.join('; '):reprice===null?repriceResult.issues.join('; '):'Base Wochenänderung − Quote Wochenänderung ('+repriceResult.horizon+'); '+'automatisch berechnet'],
    expectedRow('3M',exp3Result),expectedRow('12M',exp12Result),
    row('2Y-Differential jetzt',spread,'level','Base 2Y − Quote 2Y',spreadNow.issues),
    row('2Y-Repricing vs. 1W',spreadDelta1,'support','Spread-Veränderung seit vor 1 Woche',[...spreadNow.issues,...spreadWeek.issues]),
    row('2Y-Repricing vs. 2W',spreadDelta2,'support','Spread-Veränderung seit vor 2 Wochen',[...spreadNow.issues,...spreadTwo.issues]),
    ['Real-Yield-Differential',realText,...(realDiff===null?['Nicht berechnet','neutral']:directionLabel(realDiff,'level')),realDiff===null?realIssues.join('; '):'EdgeFinder Real Yield Base − Quote']
  ];
  const [quarter,year,weekly,policy3,policy12,current,week,twoWeeks,real]=rows;
  const main=[
    ['Zinsmomentum','Relatives Repricing',weekly],['Zinsmomentum','2Y Δ 1W',week],['Zinsniveau','2Y-Differential',current],
    ['Pricing',quarter[0].replace('3M-Pricing-Differential','3M Pricing'),quarter],['Pricing','12M Pricing',year],['Zinsniveau','Real Yield',real]
  ];
  const direction=label=>label.replace('Base',base).replace('Quote',quote);
  const cards='<div class="matrix-grid rates-overview">'+main.map(([group,title,[,value,label,tone]])=>
    `<div class="matrix-item"><small>${group}</small><strong>${esc(title)}</strong><span>${esc(value)}</span>${label===value?'':badge(direction(label),tone)}</div>`).join('')+'</div>';
  const extra=[twoWeeks,policy3,policy12].map(([title,value,label,tone,note])=>
    `<div class="mini-row"><span>${esc(title)}<small>${esc(note)}</small></span><strong>${esc(value)} ${label===value?'':badge(direction(label),tone)}</strong></div>`).join('');
  const notes=main.map(([group,title,[,,,,note]])=>`<li><strong>${esc(title)}</strong> · ${esc(note)}</li>`).join('');
  return {cards:cards+momentumDifference(values),details:`<div class="rates-matrix"><div class="mini-table">${extra}</div><h4>Berechnung und Hinweise</h4><ul class="text-small">${notes}</ul></div>`};
}
window.FXRatesView=ratesView;



function pairSummaryCard(m,p){const pair=String(p.pair||'').toUpperCase();return `<button class="pair-card" data-pair-tab="${attr(p.id)}"><div class="pair-card-top"><strong>${esc(pair||'Paar offen')}</strong>${badge(p.status||'Kandidat',biasTone(p.status))}</div><div class="pair-card-meta">${esc(p.direction||'Bias offen')} · ${esc(p.confidence||'Confidence offen')}</div>${pairSpreadHtml(m,p)}</button>`}
function renderChecklists(doc,macro=false){const groups=macro?D.pairMacroGroups:D.tradeGroups;const stats=checklistStats(doc,groups);const intro=macro?'Die Makro-Säulen für deinen täglichen Snapshot.':'Die vollständige Validierung für diesen Trade. EdgeFinder ist die Basis; hier dokumentierst du das Ergebnis, vermeidest Double Counting und prüfst die Lücken.';return `<div class="flex-between wrap mb-24"><div><h2 class="no-margin">${macro?'Makro-Checkliste':'Trade-Validation-Checkliste'}</h2><p class="text-small no-margin">${esc(intro)}</p></div><div class="inline-actions">${btn('expand-all','Alle Hilfen öffnen','ghost')}${btn('collapse-all','Hilfen schliessen','ghost')}</div></div><div class="review-strip"><div class="review-cell"><div class="label">Erledigt</div><div class="value">${stats.done} / ${stats.all}</div></div><div class="review-cell"><div class="label">Nicht anwendbar</div><div class="value">${stats.na} begründet</div></div><div class="review-cell"><div class="label">Noch offen</div><div class="value">${stats.missing}</div></div></div><div class="alert"><strong>So funktioniert die Checkliste:</strong> Haken bedeutet tatsächlich geprüft. N/A ist für nicht verfügbare oder nicht anwendbare Punkte und verlangt eine Begründung. Mit „?“ öffnest du eine kurze Anleitung und die passenden Quellen. EdgeFinder-Realzins, Inflation/Rates und 2Y dürfen nicht als drei komplett unabhängige Stimmen gezählt werden.</div><div class="inline-actions mb-24">${btn('trade-overview','These & Entscheidung bearbeiten','outline')}${btn('trade-execution','Technik, Entry & Risiko bearbeiten','outline')}</div>${groups.map(g=>renderCheckGroup(doc,g)).join('')}`}
function tradeDetail(t,key,title,body,summary=''){return pairDetailHtml('trade:'+t.id,'view',key,title,body,summary);}
function renderCheckGroup(doc,g){
 if(doc.kind==='trade'&&['technical','execution','invalidation'].includes(g.id))return '';
 const stats=checklistStats(doc,[g]),sourceKeys=g.sourceLinks||[...new Set(g.items.flatMap(item=>item.links||[]))];
 const fields=g.id==='thesis'?[]:g.fields||[];
 const sources=sourceKeys.length?`<details class="trade-source-details"><summary>Quellen & Recherche</summary>${sourceLinks(sourceKeys)}</details>`:'';
 const body=(fields.length?fieldsHtml(fields,doc):'')+sources;
 if(!g.items.length)return tradeDetail(doc,'check-'+g.id,g.title,body,'Optional');
 return `<section class="card section-card" id="section-${g.id}"><div class="section-head"><div class="section-title-group"><span class="section-number">${g.number}</span><div><h3>${esc(g.title)}</h3><p>${esc(g.subtitle)}</p></div></div>${badge(stats.done+'/'+stats.all,stats.missing?'neutral':'good')}</div><div class="section-content">${fields.length?tradeDetail(doc,'fields-'+g.id,'Angaben prüfen / bearbeiten',body,'Optional'):sources}${g.id==='thesis'?`<p class="text-small">Catalyst und fundamentale Invalidierung bearbeitest du in der Trade-Übersicht.</p>${btn('trade-overview','Zur Trade-Übersicht','outline')}`:''}<div class="checklist">${g.items.map(item=>renderCheckRow(doc,item)).join('')}</div></div></section>`;
}
function tradeMacroSummary(t){const snap=t.macroSnapshot;
 if(!snap)return panel(`<div class="card-pad">${sectionHeader('Analysegrundlage')}<p class="text-small">Noch keine Morgenanalyse übernommen. Du kannst eine Analyse verknüpfen oder die Angaben in der Checkliste selbst erfassen.</p>${btn('attach-macro','Morgenanalyse auswählen','primary')}${btn('trade-checklist','Angaben erfassen','outline')}</div>`);
 const p=(snap.pairs||[]).find(p=>p.id===t.sourcePairId)||(snap.pairs||[]).find(p=>p.pair===t.pair);
 const pairsMatch=p&&p.pair===t.pair;
 const facts=pairsMatch?[['Paar / Bias',p.pair+' · '+(p.direction||'Unbewertet')],['Confidence',p.confidence],['EdgeFinder',p.edge],['Rates',p.rates],['Market Driver',p.driver],['Technischer Blick',p.technical]]:[];
 const notes=pairsMatch?[['These',p.thesis],['Gegenargumente',p.counterThesis],['Invalidierung',p.invalidation],['Nächstes Ereignis',p.nextEvent],['Fazit / Quellen',p.notes],...PAIR_MACRO_GROUPS().map(g=>[g.title,p['note_'+g.id]])]:[];
 return panel(`<div class="card-pad">${sectionHeader('Analyse bei Übernahme')}<p class="text-small"><strong>${esc(snap.title||'Morgenanalyse')}</strong> · Stand ${dateFmt(snap.date)} · Übernommen ${dateTimeFmt(snap.attachedAt)}</p><p class="text-small">Gespeicherte Kopie vom oben genannten Übernahmezeitpunkt. Änderungen in der aktuellen Morgenanalyse verändern diesen Stand nicht; nur „Snapshot aktualisieren“ übernimmt ihn erneut.</p>${facts.length?`<dl class="trade-snapshot-facts">${facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'Nicht erfasst')}</dd></div>`).join('')}</dl>`:'<p class="text-small">Keine passende Paarbewertung in diesem Snapshot. Die übernommenen Angaben kannst du in der Checkliste prüfen.</p>'}${p&&(!pairsMatch||p.direction!==(t.direction==='Short'?'Short Bias':'Long Bias'))?'<p class="form-note">Paar oder Richtung weicht vom übernommenen Analysestand ab. Prüfe deine aktuelle These.</p>':''}${tradeDetail(t,'snapshot-notes','Analyse-Fazit & Quellen',notes.filter(([,v])=>String(v||'').trim()).map(([k,v])=>`<div class="trade-snapshot-note"><strong>${esc(k)}</strong><p>${esc(v)}</p></div>`).join('')||'<p class="text-small">Keine paarbezogenen Notizen im Snapshot.</p>')}<div class="inline-actions mt-16">${t.macroId&&findRecord(t.macroId)?btn('open-linked-macro','Original öffnen','ghost'):''}${btn('attach-macro','Snapshot aktualisieren','outline')}${btn('trade-checklist','Übernommene Angaben prüfen','outline')}</div></div>`);
}
function renderCheckRow(doc,item){const s=doc.checklist?.[item.id]||'todo',open=state.expanded.has(item.id),note=doc.checkNotes?.[item.id]||'';return `<div class="check-row ${s==='done'?'done':s==='na'?'na':''}" data-check-row="${item.id}"><input class="check-control" type="checkbox" aria-label="${attr(item.label)}" data-check="${item.id}" ${s==='done'?'checked':''} ${s==='na'?'title="Nicht anwendbar"':''}><div class="check-copy"><div class="check-label">${esc(item.label)}</div>${s==='na'?`<div class="check-note">Nicht anwendbar${note?' · '+esc(note):' · Begründung fehlt'}</div>`:''}${open?`<div class="check-detail"><p>${esc(item.help)}</p>${sourceLinks(item.links)}<div class="field"><label for="note-${item.id}">${s==='na'?'Begründung (erforderlich)':'Evidenz / Quelle / Notiz'}</label><textarea id="note-${item.id}" rows="2" data-check-note="${item.id}" placeholder="${s==='na'?'Warum ist dieser Punkt nicht anwendbar oder nicht verfügbar?':'Was habe ich geprüft? Quelle, Datum und kurze Erkenntnis …'}">${esc(note)}</textarea></div></div>`:''}</div><div class="check-tools"><button class="mini-action ${s==='na'?'selected':''}" data-check-na="${item.id}" title="Nicht anwendbar / Daten nicht verfügbar">N/A</button><button class="mini-action ${open?'selected good':''}" data-check-help="${item.id}" aria-expanded="${open}" aria-label="Hilfe und Notiz anzeigen">?</button></div></div>`}
function renderEvents(doc){const events=doc.events||[];return `${tradeEventSyncNotice(doc)}${panel(`<div class="card-pad">${sectionHeader('Catalysts & Wirtschaftskalender','Trage die Events ein, die deinen Trade oder die Morgenanalyse tatsächlich beeinflussen.',btn('new-event','+ Event hinzufügen','primary'))}<div class="alert"><strong>Zeitzone:</strong> Zeiten werden als deine lokale Browserzeit erfasst. Prüfe die Originalzeit und Sommer-/Winterzeit. Ereignisse werden nicht automatisch aktualisiert.</div>${events.length?`<div class="list-stack">${events.slice().sort((a,b)=>String(a.at).localeCompare(String(b.at))).map(eventRow).join('')}</div>`:empty('Noch keine Catalysts','Erfasse z. B. CPI, NFP, Zentralbankentscheide oder ein relevantes geopolitisches Ereignis.','new-event','Event erfassen')}</div>`)}<div class="section-title"><h2>Kalender-Quellen</h2></div><div class="two-col">${sourceCard('calendar')}${sourceCard('tecalendar')}</div>`}
function eventRow(e){return `<div class="record-row" style="cursor:default"><div class="record-main"><div class="record-symbol">◷</div><div style="min-width:0"><div class="record-title">${esc(e.title||'Unbenanntes Event')}</div><div class="record-sub">${esc(e.currency||'Global')} · ${dateTimeFmt(e.at)}${e.forecast?' · Forecast: '+esc(e.forecast):''}${e.actual?' · Actual: '+esc(e.actual):''}</div>${e.plan?`<div class="record-sub">${esc(e.plan)}</div>`:''}</div></div><div class="record-meta">${badge(e.impact||'Unbewertet',e.impact==='High'?'warn':'neutral')}<button class="button button-ghost button-small" data-edit-event="${attr(e.id)}">Bearbeiten</button><button class="button button-ghost button-small" data-delete-event="${attr(e.id)}" aria-label="Event löschen">×</button></div></div>`}
function renderTrade(t){const tabs=[['overview','Trade-Übersicht'],['checklist','Checkliste'],['execution','Entry & Risiko'],['events','Catalysts'],['screenshots','Screenshots'],['journal','Journal']];const body=state.tab==='checklist'?renderChecklists(t):state.tab==='execution'?renderExecution(t):state.tab==='screenshots'?renderImages(t):state.tab==='events'?renderEvents(t):state.tab==='journal'?renderJournal(t):renderTradeOverview(t);return renderDetailHead(t,'TRADE-VALIDATION',t.pair||'Noch kein Paar gewählt')+renderTabs(tabs)+body}
function pricingStand(m,pair){
 const codes=[pair.slice(0,3),pair.slice(3)];
 if(!m||!codes.every(c=>C.includes(c)))return '';
 function line(key,title){
  function dates(c){
   const end=[m.date,m.currencies?.[c]?.bankRateAsOf||'',key==='yieldHistory'?m.currencies?.[c]?.yieldCloseDate||'':''].sort().pop();
   return Object.keys(state.settings[key]?.[c]||{}).filter(d=>d<=end).sort().reverse();
  }
  const [a,b]=codes.map(dates),other=new Set(b);
  const fmt=d=>d?dateFmt(d):'fehlt';
  return title+' · '+fmt(a.find(d=>other.has(d)))+(a[0]!==b[0]?' ('+codes[0]+' '+fmt(a[0])+', '+codes[1]+' '+fmt(b[0])+')':'');
 }
 return '<p class="text-small"><strong>Letzter gemeinsamer Datenstand</strong> · '+line('pricingImports','Rates')+' · '+line('yieldHistory','2Y')+'</p>';
}
function ideaContext(t){
 const m=tradeRatesSource(t),p=m?.pairs?.find(x=>x.pair===t.pair);
 if(!m||!C.includes(t.pair?.slice(0,3))||!C.includes(t.pair?.slice(3)))return '';
 const changes=p?reviewChanges(m,p):[];
 const direction=t.direction==='Short'?'Short Bias':'Long Bias';
 return '<p><strong>Seit letzter Paarprüfung</strong> · '+esc(changes.join(' · ')||(p?.reviewBasis?'Keine Änderung':'Kein Vergleichsstand'))+'</p>'+
  '<p><strong>Sitzungstreiber</strong> · '+esc(pairDriverText(t.pair,direction,pairMeetingPath(m,t.pair)))+'</p>'+pairProbabilityHtml(m,t.pair,true)+pricingStand(m,t.pair);
}
// Compare explicit assessments only. Never infer an exit from a free-text condition.
function thesisCheck(t,m){
 if(t.status!=='Offen')return null;
 const entry=window.FXAnalytics?.entry?.(t),saved=t.ratesEntry;
 const unavailable=message=>({message,alerts:[],notes:[],missing:[]});
 if(!entry||!['Long','Short'].includes(entry.direction)||!C.includes(entry.pair.slice(0,3))||!C.includes(entry.pair.slice(3))||
    (saved&&(saved.pair!==entry.pair||saved.direction!==entry.direction)))return unavailable('Kein passender Einstiegsstand');
 const day=window.FXAnalytics.day(entry.capturedAt);
 if(!m||!validYieldDate(m.date)||m.date<day||m.date>localDate()||
    (m.date===day&&!(Date.parse(m.updatedAt)>Date.parse(entry.capturedAt))))return unavailable('Noch keine neuere Analyse');
 const p=m.pairs?.find(x=>x?.pair===entry.pair);
 const alerts=[],notes=[],missing=[];
 const bias=entry.direction+' Bias';
 if(p&&pairNeedsReview(m,p))missing.push('Paarbewertung nach Datenänderung erneut prüfen');
 else if(p){
  if(['Long Bias','Short Bias'].includes(p.direction)){
   if(p.direction!==bias)alerts.push('Bias gedreht · '+entry.direction+' → '+p.direction.replace(' Bias',''));
  }else if(['Neutral','Nur beobachten'].includes(p.direction))notes.push('Bias jetzt '+p.direction);
  else missing.push('Bias');
  function assess(key,name,current){
   const prior=window.FXAnalytics.rating(t,key);
   if(current==='Unbewertet'){missing.push(name);return}
   const line=name+' · '+prior+' → '+current;
   if(current==='Widerspricht')alerts.push(prior===current?name+' widerspricht weiterhin':line);
   else if(prior==='Bestätigt'&&current==='Neutral')alerts.push(line);
   else if(prior!==current&&prior!=='Keine Daten')notes.push(line);
  }
  assess('edgefinder','EdgeFinder',p.edge==='Gemischt'||p.edge==='Neutral/unklar'?'Neutral':
   pairDirectionalFactor(bias,p.edge,'Base stärker','Quote stärker'));
  // "Widerspricht" and the driver answer refer to the analysis bias, which may differ from the trade.
  assess('rates','Rates',p.rates==='Neutral'?'Neutral':p.rates==='Widerspricht'&&p.direction!==bias?'Unbewertet':
   pairDirectionalFactor(bias,p.rates,'Bestätigt Long','Bestätigt Short'));
  if(p.direction===bias&&p.driver==='Nein')alerts.push('Market Driver passt nicht zur Richtung');
  else if(p.direction===bias&&p.driver==='Teilweise')notes.push('Market Driver passt nur teilweise');
  else if(p.direction!==bias||p.driver!=='Ja')missing.push('Market Driver');
 }else missing.push('Paarbewertung');
 const before=entry.fundamentals?.riskRegime,after=m.fields?.riskRegime;
 if(before&&after&&before!==after)notes.push('Marktregime · '+before+' → '+after);
 if(!before||!after)missing.push('Marktregime');
 return {date:m.date,alerts,notes,missing};
}
function thesisCheckHtml(t,m,compact=false){
 const check=thesisCheck(t,m);
 if(!check)return '';
 const {message,alerts,notes,missing,date}=check;
 const title=message||(alerts.length?'These prüfen':notes.length?'Kontext geändert':missing.length?'Vergleich unvollständig':'Kein neuer Widerspruch erkannt');
 const when=date?' · Analyse vom '+dateFmt(date):'';
 const reason=alerts[0]||notes[0];
 if(compact)return '<div class="thesis-brief">'+badge(title,alerts.length?'warn':'neutral')+' '+esc((reason||'')+when)+'</div>';
 const items=[...alerts,...notes].map(line=>'<li>'+esc(line)+'</li>').join('');
 return '<section class="card card-pad thesis-review"><h3>These seit Einstieg'+esc(when)+'</h3>'+badge(title,alerts.length?'warn':'neutral')+
  (items?'<ul>'+items+'</ul>':'')+(missing.length?'<p class="text-small">Offen oder nicht vergleichbar · '+esc(missing.join(', '))+'</p>':'')+
  '<p class="text-small">Vergleich mit der gespeicherten Paarbewertung. Prüfe deine Invalidierung selbst.</p></section>';
}
function thesisText(t){
 return {thesis:t.macroSnapshot?.pairs?.find(p=>p.pair===t.pair)?.thesis||t.fields?.thesis||'',invalidation:t.fields?.fundamentalInvalidation||''};
}
function tradeFocus(t){
 if(t.status==='Geschlossen')return '<section class="card card-pad"><h2>Abschluss</h2><p>'+esc(t.closedAt?dateFmt(t.closedAt):'Abschlussdatum fehlt')+' · '+(num(t.realizedR)===null?'Ergebnis offen':signed(num(t.realizedR),2)+' R')+'</p>'+btn('trade-journal','Journal ansehen')+'</section>';
 const opened=t.status==='Offen',pair=t.ratesEntry?.pair||t.pair||'';
 const frozen=opened&&t.ratesEntry?.management;
 const text=frozen||thesisText(t);
 return (opened?thesisCheckHtml(t,latestAnalysis()):'')+
  '<section class="card card-pad"><h2>'+ (opened?(frozen?'These beim Einstieg':'These beim Management'):'These prüfen')+'</h2><p><strong>These</strong> · '+esc(text.thesis||'Offen')+'</p><p><strong>Invalidierung</strong> · '+esc(text.invalidation||'Offen')+'</p>'+
  (!opened?ideaContext(t):'')+(!t.fields?.stop?btn('trade-execution','Stop fehlt · Entry & Risiko'):'')+'</section>'+(opened?tradePricingSinceEntryHtml(t)+pricingStand({date:localDate()},pair):'');
}
function tradeResearch(t){
 const pair=t.ratesEntry?.pair||t.pair;
 const report=window.FXMacroResearch?.summaries?.(pair)?.[0];
 const source=t.ratesEntry?.source||tradeRatesSource(t);
 const news=window.FXNews?.pairHtml(source?.pairs?.find(p=>p.pair===pair))||'';
 if(!news&&!report)return '';
 return '<section class="card card-pad"><h3>Recherche</h3>'+(report?'<p>'+esc(report.decision||'Makrobericht')+' · '+esc(dateTimeFmt(report.as_of))+'</p>'+btn('trade-report','Makrobericht öffnen'):'')+
  (news?'<details><summary>Gespeicherte Headlines</summary>'+news+'</details>':'')+'</section>';
}
function backupContents(){
 const range=key=>{
  const days=C.flatMap(c=>Object.keys(state.settings[key]?.[c]||{})).filter(validYieldDate).sort();
  return days.length?dateFmt(days[0])+' bis '+dateFmt(days.at(-1)):'Keine';
 };
 return '<p>'+tradeRecords().length+' Trades · '+state.records.filter(r=>r.kind==='macro').length+' Marktanalysen · '+state.assets.size+' Screenshots</p><p>Rates-Stände · '+range('pricingImports')+'<br>2Y-Schlussstände · '+range('yieldHistory')+'</p>';
}
function marketRegimeField(doc){
 const options=D.tradeGroups.flatMap(g=>g.fields||[]).find(f=>f.id==='riskRegime').options;
 const hint=doc.kind==='macro'?'Optional. Wird in neue Trade-Ideen übernommen.':'Vor dem Öffnen prüfen. Änderungen in der Analyse werden hier nicht automatisch übernommen.';
 return field('fields.riskRegime','Marktregime','select','',options,hint,'',doc.fields?.riskRegime||'');
}
function tradeMarketContext(t){
 const entry=window.FXAnalytics?.entry(t);
 if(!entry){
  if(t.analyticsEntry||t.ratesEntry||t.closedAt||num(t.realizedR)!==null||['Offen','Geschlossen'].includes(t.status)){
   return '<p class="text-small">Kein passender Einstiegsstand für dieses Paar und diese Richtung gespeichert.</p>';
  }
  return `<div class="form-grid">${marketRegimeField(t)}${boxField('fields.driverMain','Haupttreiber des Marktes',t.fields?.driverMain||'','Welcher Faktor bewegt den Markt?')}</div>`;
 }
 const f=entry.fundamentals||{};
 const facts=[['Marktregime',f.riskRegime],['Haupttreiber',f.marketDriver],['Confidence',entry.confidence],['EdgeFinder Paar-Score',f.edgePairScore]];
 if(f.riskEvidence)facts.push(['Beobachtungen',f.riskEvidence]);
 return `<section class="entry-context"><h3>Beim Einstieg · ${esc(entry.pair)} ${esc(entry.direction)} · ${esc(dateFmt(window.FXAnalytics.day(entry.capturedAt)))}</h3>
 <dl>${facts.map(([name,value])=>`<div><dt>${name}</dt><dd>${esc(value??'Keine Daten')}</dd></div>`).join('')}</dl>
 <p class="text-small">Beim ersten Wechsel auf «Offen» gespeichert. Spätere Änderungen in der Checkliste bleiben separat.</p></section>`;
}
function tradeFundamentalsHtml(t){
 return window.FXDeskViews?.tradeFundamentals(t,findRecord(t.macroId))??'';
}
function renderTradeOverview(t){const stats=checklistStats(t);return `<div id="event-risk">${eventRiskHtml(latestAnalysis(),t)}</div><div id="portfolio-preview">${tradePortfolio(t)}</div><div id="trade-focus">${tradeFocus(t)}</div><div id="trade-meeting-scenarios">${tradeMeetingScenarios(t)}</div>${tradeCatalystSummary(t)}<div class="review-strip"><div class="review-cell"><div class="label">Status</div><div class="value">${esc(t.status)}</div></div><div class="review-cell"><div class="label">Checklisten-Fortschritt</div><div class="value">${stats.done}/${stats.all} · ${stats.na} N/A</div></div><div class="review-cell"><div class="label">Eigene Setup-Qualität</div><div class="value">${esc(t.grade)}</div></div></div><div class="panel-grid trade-overview-layout"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Trade-Idee','Richtung und Marktmechanismus zuerst, danach der Chart.')}<div class="form-grid">${textField('title','Titel',t.title,'z. B. USDJPY – Rates Divergence','span-2')}${field('pair','Währungspaar','text','USDJPY',null,'Sechs Buchstaben, z. B. EURUSD.','',t.pair,'maxlength="6" style="text-transform:uppercase"')}${field('direction','Richtung','select','',['Long','Short'],'','',t.direction)}${field('status','Journal-Status','select','',D.status,'„Offen“ bedeutet, dass du eine tatsächliche Position dokumentierst, nicht dass die App eine Order ausführt.','',t.status)}${field('fields.confidence','Confidence der Trade-These','select','',['High','Medium','Low'],'','',get(t,'fields.confidence'))}</div>${boxField('fields.catalyst','Catalyst / dominanter Driver',get(t,'fields.catalyst'),'Was soll die Bewegung auslösen oder fortsetzen?')}${boxField('fields.fundamentalInvalidation','Was würde meine fundamentale These zerstören?',get(t,'fields.fundamentalInvalidation'),'Konkretes Repricing, Datenüberraschung oder Regimewechsel')}${boxField('notes','Weitere Trade-Notizen',t.notes,'Gedanken, offene Fragen, Watchlist …')}</div>`)}${t.macroSnapshot?'<details class="card card-pad"><summary>Idee übernommen am '+esc(dateTimeFmt(t.macroSnapshot.attachedAt))+'</summary>'+tradeMacroSummary(t)+'</details>':tradeMacroSummary(t)}<div id="trade-carry">${tradeCarryHtml(t)}</div>${tradeRatesHistoryHtml(t)}${tradeResearch(t)}${panel(`<div class="card-pad">${sectionHeader('Fundamentale Einschätzung','Vier Säulen: EdgeFinder + Zusatzchecks statt Double Counting.')}<p class="text-small">Beim ersten Markieren als „Offen“ werden diese Bewertungen für die Auswertung festgehalten. Beurteile die Faktoren relativ zur geplanten Richtung. Ein Widerspruch bleibt ein Widerspruch – die App macht daraus keinen künstlichen Score.</p>${tradeMarketContext(t)}<div id="trade-factor-summary">${tradeFactorSummary(t)}</div><div class="factor-grid">${D.FACTORS.map(f=>renderFactor(t,f)).join('')}</div><div id="trade-rates-view">${tradeFundamentalsHtml(t)}</div></div>`)}</div><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Trade Readiness','Ein Prüfprotokoll, kein automatisches Signal.')}<div id="readiness">${readinessHtml(t)}</div><div class="inline-actions mt-16">${btn('trade-checklist','Checkliste öffnen','outline')}${btn('trade-execution','Entry planen','outline')}</div></div>`)}${panel(`<div class="card-pad">${sectionHeader('Wichtige Catalysts',`${(t.events||[]).length} manuell erfasste Events`,btn('new-event','+ Event','ghost'))}${(t.events||[]).length?`<div class="list-stack">${t.events.slice(0,3).map(eventRow).join('')}</div>`:'<p class="text-small">Noch keine Events erfasst. Prüfe den Kalender für beide Währungen.</p>'}<div class="inline-actions mt-16">${btn('trade-events','Alle Catalysts','outline')}${sourceLink('calendar','Kalender öffnen')}</div></div>`)}</div></div>`}
// Read legacy pair transfers without rewriting stored records; explicit current values win.
function tradeFactorValue(t,id){return t.factors?.[id]??(id==='edgefinder'?t.factors?.edge:undefined)??'Unbewertet';}
function renderFactor(t,f){const v=tradeFactorValue(t,f.id),n=t.factorNotes?.[f.id]||'';return `<div class="factor-card"><div class="factor-header"><h4>${esc(f.title)}</h4>${badge(v,v==='Bestätigt'?'good':v==='Widerspricht'?'bad':v==='Neutral'?'neutral':v==='Nicht verfügbar'?'warn':'neutral')}</div><p>${esc(f.description)}</p><div class="field mt-16"><label for="factor-${f.id}">Beurteilung</label><select id="factor-${f.id}" data-factor="${f.id}">${options(D.outcomes,v)}</select></div><div class="field"><label for="factor-note-${f.id}">Kurze Begründung</label><textarea id="factor-note-${f.id}" data-factor-note="${f.id}" rows="2" placeholder="Evidenz und wichtigste Einschränkung …">${esc(n)}</textarea></div></div>`}
function readiness(t){const issues=[],warnings=[];const pair=String(t.pair||'').toUpperCase().replace('/','');const validPair=/^[A-Z]{6}$/.test(pair)&&C.includes(pair.slice(0,3))&&C.includes(pair.slice(3))&&pair.slice(0,3)!==pair.slice(3);if(!validPair)issues.push('Gültiges FX-Paar fehlt.');if(!String(get(t,'fields.fundamentalInvalidation')).trim())issues.push('Fundamentale Invalidierung fehlt.');const r=calcRisk(t);if(!r.geometry)issues.push('Entry, Stop und Ziel fehlen oder die Preisgeometrie ist ungültig.');if(!(r.riskPercent>0))issues.push('Risiko pro Trade fehlt.');if(r.rr!==null&&r.rr<Number(state.settings.minRR))warnings.push('CRV liegt unter deinem eingestellten Mindestwert.');if(r.riskPercent>Number(state.settings.maxRisk))warnings.push('Risiko liegt über deinem eingestellten persönlichen Limit.');if(!(t.events||[]).length&&!String(get(t,'fields.nextEvent')).trim()&&!String(get(t,'fields.catalyst')).trim())warnings.push('Noch kein konkreter Catalyst / Event-Risiko dokumentiert.');if(!t.macroSnapshot)warnings.push('Kein eingefrorener Morgenanalyse-Snapshot verknüpft.');else{const dt=new Date(t.macroSnapshot.date+'T12:00:00');if(!Number.isNaN(dt.getTime())&&(Date.now()-dt.getTime())/86400000>3)warnings.push('Der verknüpfte Makro-Snapshot ist älter als drei Tage. Prüfe die aktuellen Daten erneut.')}for(const f of D.FACTORS){const value=tradeFactorValue(t,f.id);if(!value||value==='Unbewertet')issues.push('Säule „'+f.title+'“ noch unbewertet.');else if(value==='Nicht verfügbar'&&!String(t.factorNotes?.[f.id]||'').trim())issues.push('Datenlücke bei „'+f.title+'“ nicht begründet.');else if(value==='Widerspricht')warnings.push('Säule „'+f.title+'“ widerspricht der These.')}for(const id of ['finalEvidence','finalDrivers','finalContradictions','finalEvent','finalIndependent']){if(t.checklist?.[id]!=='done')issues.push('Finaler Check: '+D.tradeItems.find(x=>x.id===id).label+'.')}for(const [id,note] of Object.entries(t.checklist||{})){if(D.tradeCheckIds.has(id)&&note==='na'&&!String(t.checkNotes?.[id]||'').trim())issues.push('N/A-Begründung fehlt: '+(D.tradeItems.find(x=>x.id===id)?.label||id)+'.')}return {issues,warnings,ready:issues.length===0&&warnings.length===0}}
function readinessHtml(t){const r=readiness(t);const approved=!!t.approvalAt&&t.decision==='Trade geplant';return `<div class="alert ${r.ready?'good':r.issues.length?'warn':'warn'}"><strong>${approved?'Zuletzt freigegeben: '+dateTimeFmt(t.approvalAt):r.ready?'Die wesentlichen Prüfungen sind dokumentiert.':r.issues.length+' Pflichtpunkte offen'}</strong><p>${r.ready?'Du kannst deine Entscheidung nun bewusst dokumentieren. Dies ist keine Kauf-/Verkaufsempfehlung.':'Die App zeigt fehlende Voraussetzungen und Widersprüche an. Sie führt keine Orders aus.'}</p></div>${r.issues.length?`<div class="mini-label mb-16">Offene Pflichtpunkte</div><div class="review-list">${r.issues.slice(0,8).map(x=>`<div class="review-item bad"><span class="mark">○</span><p>${esc(x)}</p></div>`).join('')}${r.issues.length>8?`<p class="text-small mt-8">… und ${r.issues.length-8} weitere. Öffne die Checkliste.</p>`:''}</div>`:''}${r.warnings.length?`<div class="mini-label mt-16 mb-16">Warnungen & Widersprüche</div><div class="review-list">${r.warnings.map(x=>`<div class="review-item warn"><span class="mark">!</span><p>${esc(x)}</p></div>`).join('')}</div>`:''}<div class="divider"></div><div class="form-grid">${field('decision','Meine Entscheidung','select','',['Offen','Trade geplant','Kein Trade'],'','',t.decision)}${field('grade','Setup-Qualität','select','',['Unbewertet','A+','A','B','C'],'','',t.grade)}</div>${boxField('approvalNotes','Entscheidungsbegründung / bewusste Ausnahmen',t.approvalNotes,'Warum Trade / kein Trade? Welche Risiken akzeptiere ich?')}${btn('approve-trade','Entscheidung dokumentieren','primary')}`}
function renderStopManagement(t){return panel(`<div class="card-pad">${sectionHeader('SL-Management · EdgeFinder-Bias','Dein Plan für die laufende Position.')}<div class="alert"><strong>Nur nachziehen, solange EdgeFinder die Trade-Richtung bestätigt.</strong><p>Bei abweichendem oder unklarem Bias neu entscheiden: mit dem bestehenden SL weiterlaufen lassen oder den Trade schliessen. Ein bereits nachgezogener SL wird durch diesen Plan nicht wieder gelockert.</p></div><div class="sl-plan-steps" aria-label="Gewinnstufen und geplanter Stop-Loss">${[['+1 %','Break-even (Entry)'],['+1,5 %','+1 % absichern'],['+2 %','+1,5 % absichern'],['+2,5 %','+2 % absichern']].map(([profit,stop])=>`<div class="sl-plan-step"><span>Ab ${profit} im Plus</span><strong>${stop}</strong></div>`).join('')}</div><p class="text-small">Danach je weitere +0,5 % Gewinn den SL um 0,5 Prozentpunkte nachziehen: +3 % → SL +2,5 %, +3,5 % → SL +3 % usw. Break-even am Entry berücksichtigt keine Gebühren, Swaps oder Slippage.</p><div class="form-grid">${field('fields.reviewSlBasis','Prozentbasis','select','',['Kontogewinn (%)','Kursbewegung ab Entry (%)'],'Für Gewinnstufen und abgesicherten Gewinn dieselbe Basis verwenden.','',get(t,'fields.reviewSlBasis'))}${field('fields.reviewSlBias','Aktueller EdgeFinder-Bias','select','',['Bestätigt die Trade-Richtung','Widerspricht der Trade-Richtung','Neutral / unklar'],'Manuell prüfen; kein automatischer Live-Abgleich.','',get(t,'fields.reviewSlBias'))}${field('fields.reviewSlCheckedAt','Bias zuletzt geprüft','datetime-local','',null,'','',get(t,'fields.reviewSlCheckedAt'))}${field('fields.reviewSlCurrentStop','Aktuell gesetzter SL (Preis)','number','Tatsächlicher SL beim Broker',null,'Separat vom ursprünglichen Stop für Risiko und CRV.','',get(t,'fields.reviewSlCurrentStop'))}${field('fields.reviewSlDecision','Meine Management-Entscheidung','select','',['Nach Stufenplan nachziehen','Mit bestehendem SL weiterlaufen lassen','Trade schliessen'],'Dokumentiert deine Entscheidung; ändert weder Orders noch den Journal-Status.','span-2',get(t,'fields.reviewSlDecision'))}</div>${boxField('fields.reviewSlNotes','Management-Notiz',get(t,'fields.reviewSlNotes'),'Erreichte Gewinnstufe, SL-Anpassung oder Grund für Weiterlaufen / Schliessen …')}</div>`)}
function tradePortfolio(t){
 return window.FXAnalytics?.tradeRisk?.(listRecords('open'),t,state.settings.accountCurrency)||'';
}
function renderExecution(t){return `<div class="panel-grid"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Entry & Risk Plan','Entry, Stop, Ziel und persönliches Risiko dokumentieren.')}<div class="form-grid">${field('fields.entry','Geplanter Entry','number','Preis',null,'','',get(t,'fields.entry'))}${field('fields.stop','Stop Loss','number','Preis',null,'','',get(t,'fields.stop'))}${field('fields.target','Take Profit','number','Preis',null,'','',get(t,'fields.target'))}${field('fields.riskPercent','Risiko (%)','number','0.5',null,'Prozent des Kontokapitals, kein R-Multiple.','',get(t,'fields.riskPercent'))}${field('fields.account','Kontogrösse ('+(t.riskCurrency||state.settings.accountCurrency)+')','number','Optional',null,'','',get(t,'fields.account'))}${field('fields.orderType','Order-Typ','select','',['Limit','Stop','Market','Noch offen'],'','',get(t,'fields.orderType'))}${field('fields.horizon','Zeithorizont','select','',['2–5 Handelstage','1–3 Wochen','Länger / flexibel'],'','',get(t,'fields.horizon'))}</div><div id="risk-results">${riskHtml(t)}</div><div id="portfolio-preview">${tradePortfolio(t)}</div></div>`)}${renderStopManagement(t)}</div><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Risk-Gates')}<div id="risk-gates">${renderRiskGates(t)}</div></div>`)}${panel(`<div class="card-pad">${sectionHeader('Realisierter Trade','Optional: Ergebnis nach dem Schliessen dokumentieren.')}<div class="form-grid">${field('exitPrice','Exit-Preis','number','Tatsächlicher Schlusskurs',null,'','',t.exitPrice)}${field('closedAt','Geschlossen am','datetime-local','',null,'','',t.closedAt)}${field('realizedR','Realisierte R','number','z. B. 2.15',null,'Nach tatsächlichen Kosten und Teilverkäufen dokumentieren.','',t.realizedR)}${tradeMoneyFields(t)}</div><p class="text-small">Das Ergebnis wird nicht automatisch aus geplanten Kursen berechnet: Teilverkäufe, Slippage, Swap und Gebühren können das tatsächliche R verändern.</p>${btn('trade-journal','Zum Journal','outline')}</div>`)}</div></div>`}
function calcRisk(t){const e=num(get(t,'fields.entry')),s=num(get(t,'fields.stop')),tg=num(get(t,'fields.target')),pct=num(get(t,'fields.riskPercent')),account=num(get(t,'fields.account'));const geometry=e!==null&&s!==null&&tg!==null&&e>0&&s>0&&tg>0&&(t.direction==='Long'?s<e&&tg>e:tg<e&&s>e);const d=geometry?Math.abs(e-s):null;const reward=geometry?Math.abs(tg-e):null;const rr=d?reward/d:null;const pair=String(t.pair||'').toUpperCase();const pip=pair.length===6?(pair.endsWith('JPY')?.01:.0001):null;const distPips=d!==null&&pip?d/pip:null;const riskMoney=account>0&&pct>0?account*pct/100:null;return {geometry,d,reward,rr,pip,distPips,riskMoney,riskPercent:pct,account}}
function riskHtml(t){const r=calcRisk(t);return `<div class="metric-result"><div class="review-cell"><div class="label">Stop-Distanz</div><div class="value numeric-value">${r.d===null?'–':fmt(r.distPips,1)+' Pips'}</div></div><div class="review-cell"><div class="label">Geplantes CRV</div><div class="value numeric-value">${r.rr===null?'–':fmt(r.rr)+' R'}</div></div><div class="review-cell"><div class="label">Risiko in ${esc(t.riskCurrency||state.settings.accountCurrency)}</div><div class="value numeric-value">${r.riskMoney===null?'–':fmt(r.riskMoney)}</div></div></div>${!r.geometry?'<div class="alert warn mt-16 no-margin">Entry, Stop und Ziel müssen zur Richtung passen: Long Stop &lt; Entry &lt; Ziel; Short Ziel &lt; Entry &lt; Stop.</div>':''}`}
function renderRiskGates(t){const r=calcRisk(t);const checks=[['Preisgeometrie',r.geometry,'Stop und Ziel passen zur Richtung.'],['Mindest-CRV',r.rr!==null&&r.rr>=state.settings.minRR,'Persönlicher Filter: mindestens '+fmt(state.settings.minRR,1)+'R.'],['Risiko-Limit',r.riskPercent>0&&r.riskPercent<=state.settings.maxRisk,'Persönliches Limit: maximal '+fmt(state.settings.maxRisk,2)+' % pro Trade.']];return `<div class="review-list">${checks.map(([label,ok,help])=>`<div class="review-item ${ok?'good':'warn'}"><span class="mark">${ok?'✓':'○'}</span><div><strong>${esc(label)}</strong><p>${esc(help)}</p></div></div>`).join('')}</div>`}
function excursionNotice(t){
 const issues=window.FXAnalytics?.excursions(t).issues||[];
 return issues.length?'<div class="alert warn">'+esc(issues.join(' '))+' Betroffene Werte werden bei den MFE/MAE-Mittelwerten ausgelassen.</div>':'';
}
function exitReviewFields(t){
 if(!['Offen','Geschlossen'].includes(t.status))return '';
 const fields=field('bestR','MFE · Bestes zwischenzeitliches Ergebnis in R','number','z. B. 1.4',null,'Höchstes R seit Einstieg. Ohne Buchgewinn 0 eintragen.','',t.bestR,'min="0"')+
  field('worstR','MAE · Tiefstes zwischenzeitliches Ergebnis in R','number','z. B. -0.6',null,'Tiefstes R seit Einstieg. Ohne Buchverlust 0 eintragen.','',t.worstR,'max="0"')+
  '<div class="span-2"><p class="text-small">Beide Werte manuell in Einheiten des ursprünglichen Risikos erfassen, inklusive Exit. Unbekannte Werte leer lassen.</p><div id="excursion-notice" aria-live="polite">'+excursionNotice(t)+'</div></div>';
 if(t.status==='Offen')return fields;
 return fields+
  field('exitReason','Exit-Grund','select','',['Ursprünglicher Stop','Break-even','Nachgezogener Stop','Take-Profit','EdgeFinder-Bias gekippt','Manueller Exit','Sonstiges'],'','',t.exitReason);
}
function renderJournal(t){const entries=(t.journal||[]).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));return `<div class="panel-grid"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Trading Journal','Dokumentiere Entscheidungen, Management und den tatsächlichen Ausgang.')}<div class="form-grid">${field('status','Trade-Status','select','',D.status,'','',t.status)}${field('closedAt','Geschlossen am','datetime-local','',null,'','',t.closedAt)}${field('realizedR','Realisierte R','number','z. B. 2.15',null,'','',t.realizedR)}${tradeMoneyFields(t)}${exitReviewFields(t)}</div><div class="divider"></div>${t.status==='Verworfen'?boxField('fields.rejectionReason','Warum wurde diese Idee verworfen?',get(t,'fields.rejectionReason'),'z. B. Rates widersprechen, Catalyst fehlt oder These invalidiert'):''}<h3>Neuen Journaleintrag erstellen</h3><div class="form-grid">${field('journal-date','Datum / Uhrzeit','datetime-local','',null,'','',localDateTime())}${field('journal-type','Kategorie','select','',['Analyse','Entry','Management','Exit','Review'],'','', 'Analyse')}</div><div class="field"><label for="journal-text">Notiz</label><textarea id="journal-text" rows="4" placeholder="Was ist passiert? Was habe ich entschieden, und warum?"></textarea></div>${btn('add-journal','Eintrag speichern','primary')}<div class="journal-list">${entries.length?entries.map(j=>`<div class="journal-item"><div class="journal-date">${dateTimeFmt(j.at)} · ${esc(j.type||'Notiz')}</div><p>${esc(j.text)}</p><div class="journal-footer"><span class="muted text-small">${esc(j.author||'Trading Journal')}</span><button class="button button-ghost button-small" data-delete-journal="${attr(j.id)}">Löschen</button></div></div>`).join(''):'<p class="text-small">Noch keine Journaleinträge vorhanden.</p>'}</div></div>`)}</div><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Post-Trade Review','Was war gut am Prozess, unabhängig vom P/L?')}${boxField('fields.reviewProcess','Prozessqualität',get(t,'fields.reviewProcess'),'Habe ich meinen Plan befolgt? Welche Informationen waren relevant?')}${boxField('fields.reviewMistakes','Fehler / Lerneffekte',get(t,'fields.reviewMistakes'),'Welche Fehler möchte ich künftig vermeiden?')}${boxField('fields.reviewNext','Konkrete Verbesserung',get(t,'fields.reviewNext'),'Eine überprüfbare Änderung für die nächste Analyse …')}</div>`)}${panel(`<div class="card-pad">${sectionHeader('Ergebnis',t.status==='Geschlossen'?'Abgeschlossener Trade':'Noch kein abgeschlossener Trade')}<div class="metric-result"><div class="review-cell"><div class="label">Realisierte R</div><div class="value ${num(t.realizedR)>0?'outcome-pos':num(t.realizedR)<0?'outcome-neg':''}">${num(t.realizedR)===null?'–':signed(num(t.realizedR))+'R'}</div></div><div class="review-cell"><div class="label">Realisierter P/L</div><div class="value ${num(t.realizedPnl)>0?'outcome-pos':num(t.realizedPnl)<0?'outcome-neg':''}">${num(t.realizedPnl)===null?'–':signed(num(t.realizedPnl))}</div></div></div><p class="text-small mt-16">Ein guter Trade kann verlieren und ein schlechter Trade gewinnen. Bewerte deshalb die Ausführung getrennt vom Ergebnis.</p></div>`)}</div></div>`}
function renderImages(doc){return `${panel(`<div class="card-pad">${sectionHeader('Screenshots & Chart-Belege','Bilder bleiben in deiner lokalen Browser-Datenbank.',btn('pick-images','+ Screenshots hinzufügen','primary'))}<div class="image-drop" id="image-drop" tabindex="0" role="button" aria-label="Bilder auswählen oder hier ablegen"><div class="drop-icon">▧</div><strong>Charts und Screenshots hier ablegen</strong><p>PNG, JPG, WebP oder GIF · Maximal 12 MB pro Original · Grössere Bilder werden nach Möglichkeit optimiert.</p><button class="button button-outline button-small" data-action="pick-images">Dateien auswählen</button><p>Auch mehrere Bilder gleichzeitig. Die Bilder werden nicht zu GitHub hochgeladen.</p></div><div class="image-grid" id="image-grid">${(doc.images||[]).map(id=>imageCard(id)).join('')}</div>${!(doc.images||[]).length?'<p class="text-small mt-16">Noch keine Screenshots gespeichert. Füge beispielsweise EdgeFinder Scorecard, Real Yield History, COT/Retail, D1, H4, M15 oder Yield-Chart hinzu.</p>':''}</div>`)}<div class="section-title"><h2>So dokumentierst du einen Chart</h2></div><div class="three-col">${[['EdgeFinder / Macro','Scorecard, Real Yield, Positioning oder Market-Driver-Beleg speichern.'],['H4 / Setup','Zone, Retracement, Invalidierung und erwartetes Szenario markieren.'],['M15 / Entry','Tatsächlichen Trigger und Entry/Stop dokumentieren.']].map(([a,b])=>`<div class="card card-pad"><h3>${a}</h3><p class="text-small no-margin">${b}</p></div>`).join('')}</div>`}
function imageCard(id){const a=state.assets.get(id);if(!a)return `<div class="source-card"><p>Bild nicht gefunden: ${esc(id)}</p></div>`;return `<div class="image-card"><img class="image-preview" data-img-src="${attr(id)}" data-open-image="${attr(id)}" alt="${attr(a.name)}" loading="lazy"><div class="image-info"><strong>${esc(a.name)}</strong><p>${dateTimeFmt(a.createdAt)} · ${fmt(a.size/1024,0)} KB</p><div class="field mt-8">${current()?.kind==='trade'?'<label>Trade-Phase<select data-image-phase="'+attr(id)+'">'+options(['Vor Einstieg','Während des Trades','Nach Ausstieg'],a.phase||'',true)+'</select></label>':''}<label for="caption-${attr(id)}">Bildnotiz</label><textarea id="caption-${attr(id)}" data-image-caption="${attr(id)}" rows="2" placeholder="D1, H4, M15, Quelle, Beobachtung …">${esc(a.caption||'')}</textarea></div><div class="image-actions"><button class="button button-outline button-small" data-open-image="${attr(id)}">Ansehen</button><button class="button button-ghost button-small" data-delete-image="${attr(id)}">Löschen</button></div></div></div>`}
function sourceCard(key){const s=D.S[key];return `<div class="source-card"><div class="source-tag">${esc(s.category)}</div><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p>${sourceLink(key,'Quelle öffnen')}</div>`}
function renderSources(){const categories=['EdgeFinder','Workflow','Kalender','Zentralbanken','Zinserwartungen','2Y & Real Yields','Positioning','Risk & Intermarket','Makro & News'];return pageHead('RESEARCH LIBRARY','EdgeFinder & Quellen','Was EdgeFinder bereits abdeckt, was du zusätzlich prüfen musst und woher du die Zusatzdaten bekommst. Keine Live-Daten und keine Zugangsdaten erforderlich.')+`<div class="alert"><strong>Wichtig bei Zinserwartungen:</strong> EdgeFinder ist deine Baseline. Diese App ist kein zweiter EdgeFinder, sondern dein Prüf- und Journal-System für die Lücken: aktuelles Repricing, 2Y-Differentials, Market Driver, Event-Risiko, technische Invalidierung und Trade-Review.</div><div class="card card-pad mb-24">${sectionHeader('Dein Recherche-Ablauf','Welche Information brauchst du – und was sagt sie aus?')}<div class="two-col">${[['01 · EdgeFinder Baseline','Scorecard, Bias, Real Yield History, COT/Retail und relevante EdgeFinder-Tools übernehmen.'],['02 · Market Pricing','Nächste Sitzung und kumuliertes Pricing über 3–12 Monate. Den Unterschied zur Vorwoche notieren.'],['03 · 2Y Differentials','Nominale 2-jährige Staatsanleiherenditen gleicher Laufzeit vergleichen. Spread Base minus Quote in bp.'],['04 · EdgeFinder Real Yield','Leitzins minus CPI YoY dokumentieren. Das ist ein Proxy und keine Anleihelaufzeit.'],['05 · Market Driver','Aktuelle Nachrichten und Marktreaktionen miteinander verbinden. Den dominanten Treiber priorisieren.'],['06 · Risk & Positioning','COT/Retail aus EdgeFinder, VIX/Aktien/Bonds und relevante Rohstoffe als Kontext verwenden.']].map(([a,b])=>`<div class="callout-item"><div class="callout-number">${a.slice(0,2)}</div><div><strong>${esc(a.slice(5))}</strong><p>${esc(b)}</p></div></div>`).join('')}</div></div><div class="section-title"><h2>Quellen nach Kategorie</h2></div>${categories.map(cat=>`<section class="source-category"><h2>${cat}</h2><div class="three-col">${Object.keys(D.S).filter(k=>D.S[k].category===cat).map(sourceCard).join('')}</div></section>`).join('')}<div class="section-title"><h2>Zentralbank-Guide nach Währung</h2></div><div class="two-col">${C.map(c=>{const x=D.CURRENCIES[c];return `<div class="source-card"><h3>${c} · ${esc(x.bank)}</h3><p>${esc(x.focus)}</p>${sourceResourceList([x.source,x.rate,x.yield,...x.other])}</div>`}).join('')}</div>`}
function renderSettings(){const last=localStorage.getItem('fxdesk-last-backup');return pageHead('DATEN & SICHERHEIT','Backup & Einstellungen','Deine Daten gehören dir. Sichere sie regelmässig, besonders bevor du den Browser wechselst oder Browserdaten löschst.')+`<div class="panel-grid"><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Vollständiges Backup','Morgenanalysen, Trades, Screenshots, ChatGPT-Analysen, Zweitprüfungen, Eingabedaten, Trainingssammlung und EdgeFinder-Imports.')}${backupContents()}<div class="backup-warning"><strong>GitHub Pages ist keine Cloud-Datenbank.</strong><p>Deine Trade-Daten liegen ausschliesslich im jeweiligen Browserprofil und Gerät. Private Browserfenster, gelöschte Website-Daten oder ein Gerätewechsel können sie entfernen. Nutze regelmässig den vollständigen Export.</p></div><div class="inline-actions mt-16">${btn('export','Vollständiges JSON-Backup','primary')}${btn('import','Backup importieren','outline')}</div><p class="text-small mt-16">Letzter Export: ${last?dateTimeFmt(last):'Noch kein Backup erstellt'}. Der Import bietet „Zusammenführen“ oder „Bestehende Daten ersetzen“ an. Beides wird vorab bestätigt.</p></div>`)}${panel(`<div class="card-pad">${sectionHeader('Persönliche Risk-Filter','Deine Regeln – keine allgemeinen Empfehlungen.')}<div class="form-grid">${field('settings.minRR','Mindest-CRV (R)','number','2.0',null,'Nur ein Warnfilter, kein Nachweis eines positiven Erwartungswerts.','',state.settings.minRR)}${field('settings.maxRisk','Maximales Risiko pro Trade (%)','number','1.0',null,'Dein persönliches Limit. Prop-/Broker-Regeln separat prüfen.','',state.settings.maxRisk)}${field('settings.defaultRisk','Standard-Risiko bei neuer Idee (%)','number','0.5',null,'Kann in jeder Idee angepasst werden.','',state.settings.defaultRisk)}${field('settings.accountCurrency','Kontowährung','select','',C,'','',state.settings.accountCurrency)}</div><p class="text-small no-margin">Änderungen werden automatisch lokal gespeichert. Bereits erfasste Trade-Risiken werden nicht überschrieben.</p></div>`)}${panel(`<div class="card-pad">${sectionHeader('Daten löschen','Nur bewusst und nach einem Backup.')}<p class="text-small">Du kannst einzelne Ideen oder Screenshots direkt in der jeweiligen Ansicht entfernen. Hier lassen sich alle App-Daten endgültig löschen.</p>${btn('delete-all','Alle lokalen Daten löschen','danger')}</div>`)}</div><div class="list-stack">${panel(`<div class="card-pad">${sectionHeader('Datenspeicherung','Keine Registrierung und keine Serverdatenbank.')}<div class="review-list">${[['Datenbank','IndexedDB des aktuellen Browsers'],['Screenshots','Als Bilddateien in IndexedDB'],['Backup','JSON-Datei inklusive Bilddaten'],['Hosting','Statische HTML-, CSS- und JavaScript-Dateien'],['Synchronisierung','Nicht vorhanden'],['Live-Kurse','Nicht vorhanden – deine manuellen Daten'],['Trading / Orders','Keine Brokerverbindung, keine Orderausführung']].map(([a,b])=>`<div class="review-item"><strong>${a}</strong><p style="margin-left:auto;text-align:right">${b}</p></div>`).join('')}</div></div>`)}${panel(`<div class="card-pad">${sectionHeader('So verwendest du GitHub Pages')}<div class="callout-list">${[['1','Repository anlegen','Erstelle auf GitHub ein neues Repository, z. B. fx-edgefinder-companion.'],['2','Dateien hochladen','Lade den Inhalt des ZIPs in das Hauptverzeichnis hoch, nicht das ZIP als einzelne Datei.'],['3','Pages aktivieren','Settings → Pages → Deploy from a branch → main / (root) → Save.'],['4','Seite öffnen','GitHub zeigt dir die veröffentlichte URL an. Die App speichert Daten lokal pro Browser.']].map(([n,a,b])=>`<div class="callout-item"><div class="callout-number">${n}</div><div><strong>${a}</strong><p>${b}</p></div></div>`).join('')}</div><div class="inline-actions mt-16"><a class="button button-outline" href="https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site" target="_blank" rel="noopener noreferrer">GitHub-Anleitung ↗</a></div></div>`)}${panel(`<div class="card-pad">${sectionHeader('Version '+BUILD_VERSION+' · Hinweise')}<p class="text-small">Die App ist eine EdgeFinder-Ergänzung, Dokumentations- und Planungssoftware. Sie enthält keine Live-Datenanbindung, keine KI-API, keine Cloud-Synchronisierung und keine automatische Handelsfunktion. Ein Freigabe-Häkchen ersetzt keine eigenständige Risikoentscheidung.</p><p class="text-small no-margin">Für spätere Cloud-Synchronisierung wäre eine authentifizierte Datenbank mit Zugriffskontrolle, Backups und einer klaren Migration erforderlich. Veröffentliche niemals API-Schlüssel oder private Zugangsdaten in einem GitHub-Repository.</p></div>`)}</div></div>`}
function replaceCheckRow(id){const doc=current(),item=D.tradeItems.find(x=>x.id===id);if(!doc||!item)return;const row=document.querySelector(`[data-check-row="${id}"]`);if(row){const holder=document.createElement('div');holder.innerHTML=renderCheckRow(doc,item);row.replaceWith(holder.firstElementChild)}refreshChecklistStats()}
function refreshChecklistStats(){const doc=current();if(!doc||state.tab!=='checklist')return;const groups=doc.kind==='macro'?D.pairMacroGroups:D.tradeGroups;const s=checklistStats(doc,groups);const values=$$('.review-strip .review-cell .value');if(values.length>=3){values[0].textContent=s.done+' / '+s.all;values[1].textContent=s.na+' begründet';values[2].textContent=s.missing;}for(const g of groups){const el=$('#section-'+g.id);if(!el)continue;const ss=checklistStats(doc,[g]);const p=el.querySelector('.section-head .pill');if(p){p.textContent=ss.done+'/'+ss.all;p.className='pill '+(ss.missing?'neutral':'good')}}}
function refreshLive(key){
 if(state.route==='trade'&&current()){
 const t=current();
 if(key==='pair'){
  refreshEventRisk();
  const rates=$('#trade-rates-view');
  if(rates)rates.innerHTML=tradeFundamentalsHtml(t);
 }
 const focus=$('#trade-focus');if(focus)focus.innerHTML=tradeFocus(t);const scenarios=$('#trade-meeting-scenarios');if(scenarios)scenarios.innerHTML=tradeMeetingScenarios(t);const carry=$('#trade-carry');if(carry)carry.innerHTML=tradeCarryHtml(t);const preview=$('#portfolio-preview');if(preview)preview.innerHTML=tradePortfolio(t);const r=$('#risk-results');if(r)r.innerHTML=riskHtml(t);const g=$('.panel-grid #risk-gates');if(g)g.innerHTML=renderRiskGates(t);const ready=$('#readiness');if(ready)ready.innerHTML=readinessHtml(t)}if(state.route==='macro'&&current()){const s=$('#macro-spread');if(s)s.innerHTML=spreadHtml(current())}refreshImageSources()}
function refreshImageSources(){for(const el of $$('img[data-img-src]')){const id=el.dataset.imgSrc,a=state.assets.get(id);if(a){if(!state.imageUrls.has(id))state.imageUrls.set(id,URL.createObjectURL(a.blob));el.src=state.imageUrls.get(id)}}}
function invalidateApproval(doc,key){if(doc.kind!=='trade'||!doc.approvalAt)return;if(key.startsWith('journal')||['status','realizedR','realizedPnl','realizedChf','openChf','bestR','worstR','exitReason','exitPrice','closedAt','notes','approvalNotes','grade','decision'].includes(key)||key.startsWith('fields.review'))return;doc.approvalAt='';if(doc.status==='Bereit')doc.status='Watchlist';}
function handleBound(el){const doc=current(),key=el.dataset.bind;if(!key)return;let value=el.value;if(key==='pair')value=value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,6);if(el.type==='number')value=value.replace(',','.');if(key.startsWith('settings.')){if(key==='settings.accountCurrency'){
 for(const trade of tradeRecords())if(!trade.riskCurrency&&num(trade.fields?.account)>0)trade.riskCurrency=state.settings.accountCurrency;
 for(const trade of tradeRecords())if(!trade.realizedPnlCurrency && (num(trade.realizedPnl)!==null || num(trade.realizedChf)!==null))trade.realizedPnlCurrency=state.settings.accountCurrency;
}set(state,key,value);markDirty();return}if(!doc)return;
if(doc.kind==='trade'&&key==='fields.account'){
 if(num(value)>0)doc.riskCurrency=doc.riskCurrency||state.settings.accountCurrency;
}
if(key.startsWith('currencies.'))captureExistingPairReviews(doc);
if(key.endsWith('.pricingChange')&&key.startsWith('currencies.')){
 const d=currencyData(doc,key.split('.')[1]);
 if(d.pricingChangePreviousMeeting&&String(d.pricingChange)!==value){
  clearImportedWeek(d);
  el.closest?.('.field')?.querySelector('label [title]')?.remove();
 }
}
if(key.startsWith('currencies.') && (key.endsWith('.pricingChangeHorizonChoice') || key.endsWith('.pricingChangeCustomHorizon'))){
  const parts=key.split('.'),d=currencyData(doc,parts[1]);
  const previousHorizon=d.pricingChangeHorizon;
  if(parts[2]==='pricingChangeHorizonChoice'){
    if(value==='12M'||value==='3M')d.pricingChangeHorizon=value;
    else if(value==='Benutzerdefiniert'){
      const old=String(d.pricingChangeHorizon??'');
      d.pricingChangeHorizon=String(d.pricingChangeCustomHorizon??(!['12M','3M'].includes(old)?old:''));
    }
    if(previousHorizon!==d.pricingChangeHorizon&&d.pricingChangeSource==='RateProbability')clearImportedWeek(d);
    updateRecord(doc);render();return;
  }
  if(parts[2]==='pricingChangeCustomHorizon'){
    d.pricingChangeCustomHorizon=value;
    d.pricingChangeHorizon=value;
    if(previousHorizon!==value&&d.pricingChangeSource==='RateProbability'){
     clearImportedWeek(d);
     const input=document.querySelector('[data-bind="currencies.'+parts[1]+'.pricingChange"]');
     if(input){input.value='';input.closest?.('.field')?.querySelector('label [title]')?.remove();}
    }
    updateRecord(doc);return;
  }
}
if(doc.kind==='macro'&&(key==='fields.marketSummary'||key==='currencies.'+state.currency+'.tone')){
 const tone=key!=='fields.marketSummary',data=tone?currencyData(doc,state.currency):doc.fields;
 const day=qualityPresent(value)?localDate():'';
 data[tone?'toneCheckedDay':'marketSummaryDay']=day;
 const stamp=$(tone?'#tone-checked-day':'#market-checked-day');
 if(stamp)stamp.textContent=day?dateFmt(day):'–';
}
if(key.startsWith('pairs.')){const parts=key.split('.'),id=parts[1],prop=parts.slice(2).join('.');if(!Array.isArray(doc.pairs))doc.pairs=[];let p=doc.pairs.find(x=>x.id===id);if(!p){p={id};doc.pairs.push(p)}if(prop==='pair')value=value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,6);rememberPairBasis(doc,p);p[prop]=value;updateRecord(doc);if(['direction','status','confidence','edge','rates','driver','technical','catalystEventId'].includes(prop)||(prop==='pair'&&value.length===6)){render();return}refreshPairScreen();refreshPairDetailExcerpts();if(prop==='repriceOverrideValue'||prop==='repriceOverrideReason')refreshPairRatesView(doc,p);return}const previousDecision=doc.decision;if(doc.kind==='trade'&&key==='status'&&value==='Offen')captureRatesEntry(doc);if(key==='status'&&window.FXAnalytics)window.FXAnalytics.capture(doc,doc.status,value,now());if(key==='realizedPnl'||key==='realizedChf')doc.realizedPnlCurrency=pnlCurrency(doc);set(doc,key,value);if(doc.kind==='trade'&&key==='decision'&&value!==previousDecision){doc.approvalAt='';doc.checklist.finalDecision='todo';if(doc.status==='Bereit')doc.status='Watchlist';}if(key.startsWith('currencies.'+state.currency+'.')){
 const d=currencyData(doc,state.currency);
 if(key.endsWith('.real')||(key.endsWith('.realTenor')&&d.realHistoryDay===localDate())){
  storeRealObservation(state.currency,localDate(),d);
  const stamp=$('#real-observation-day');
  if(stamp)stamp.textContent=d.realHistoryDay?dateFmt(d.realHistoryDay):'–';
 }
 if(key.endsWith('.nextMeetingDate') && d.meetingHistoryDate && d.meetingHistoryDate!==value){
  d.pricingNext='';d.pricingNextAsOf='';delete d.meetingPricingDay;delete d.meetingHistoryDate;
  applyMeetingStand(d,value,meetingSeries(state.currency,value),localDate());
  const input=document.querySelector('[data-bind="currencies.'+state.currency+'.pricingNext"]');if(input)input.value=d.pricingNext;
 }
 if(key.endsWith('.pricingNext') && !d.meetingHistoryDate)d.meetingPricingDay=doc.date;
 if(key.endsWith('.pricingNextAsOf'))delete d.meetingPricingDay;
 const week=$('#meeting-week');if(week){const day=$('#meeting-point-day')?.value;week.innerHTML=weeklyPricingHtml(doc,state.currency);if(day)$('#meeting-point-day').value=day;}
}
if(doc.kind==='trade'&&['bestR','worstR','realizedR'].includes(key)){
 const notice=$('#excursion-notice');
 if(notice)notice.innerHTML=excursionNotice(doc);
}
refreshCurrencySummary(doc,key);refreshCurrencyDocumentation(doc,key);refreshCurrencySidebar(doc,key);if(key==='pair'&&doc.kind==='trade'&&doc.title==='Neue Trade-Idee'&&value.length===6)doc.title=value+' · '+doc.direction;if(key==='status'&&doc.kind==='trade'&&value==='Geschlossen'&&!doc.closedAt)doc.closedAt=localDateTime();invalidateApproval(doc,key);updateRecord(doc);if(key==='pair'||key==='direction'||key==='status'||key==='title'||key==='grade'||key==='decision'||key==='date'){$('#breadcrumbs').innerHTML=`Workspace <span>/</span> ${doc.kind==='trade'?'Trade-Idee':'Morgenanalyse'} <span>/</span> ${esc(doc.title)}`;if(key==='title'||key==='pair')$('.detail-banner h1')?.replaceChildren(document.createTextNode(doc.title));}if(['fields.entry','fields.stop','fields.target','fields.riskPercent','fields.account','fields.reviewSlCurrentStop','fields.pipValue','direction','pair','fields.compareBase','fields.compareQuote','fields.horizon'].includes(key))refreshLive(key);if(key.startsWith('currencies.'))refreshLive(key);if(key==='status'&&doc.kind==='trade')render();}
function handleCheck(id,kind){const doc=current();if(!doc||doc.kind!=='trade'||!D.tradeCheckIds.has(id))return;const old=doc.checklist[id]||'todo';const next=kind==='na'?(old==='na'?'todo':'na'):(old==='done'?'todo':'done');doc.checklist[id]=next;if(next==='na')state.expanded.add(id);invalidateApproval(doc,'checklist.'+id);updateRecord(doc);replaceCheckRow(id)}
function handleCheckHelp(id){if(!D.tradeCheckIds.has(id))return;if(state.expanded.has(id))state.expanded.delete(id);else state.expanded.add(id);replaceCheckRow(id)}
function handleNote(el){const doc=current();if(!doc)return;doc.checkNotes[el.dataset.checkNote]=el.value;invalidateApproval(doc,'checklist.'+el.dataset.checkNote);updateRecord(doc);const row=el.closest('.check-row');if(row?.classList.contains('na')){const note=row.querySelector('.check-note');if(note)note.textContent='Nicht anwendbar · '+(el.value||'Begründung fehlt')}}
function renderEventEditor(id=null){const doc=current();if(!doc)return;const e=doc.events.find(x=>x.id===id)||{id:uid(),title:'',at:localDateTime(),currency:doc.kind==='trade'?(doc.pair||'Global'):'Global',forecast:'',actual:'',impact:'High',plan:''};state.editingEvent=e.id;modal(id?'Event bearbeiten':'Catalyst erfassen',`<div class="form-grid">${field('modal-event-title','Event / Veröffentlichung','text','z. B. US CPI',null,'','span-2',e.title)}${field('modal-event-at','Datum / lokale Uhrzeit','datetime-local','',null,'','',e.at)}${field('modal-event-currency','Währung / Region','text','USD, EUR, Global …',null,'','',e.currency)}${field('modal-event-impact','Erwartete Bedeutung','select','',['Low','Medium','High'],'','',e.impact)}${field('modal-event-forecast','Konsens / Forecast','text','Optional',null,'','',e.forecast)}${field('modal-event-actual','Actual / Ergebnis','text','Optional',null,'','',e.actual)}</div><div class="field"><label for="modal-event-plan">Risiko und Handlungsplan</label><textarea id="modal-event-plan" rows="3" placeholder="Was könnte passieren? Was tue ich davor/danach?">${esc(e.plan)}</textarea></div>`,btn('close-modal','Abbrechen')+btn('save-event','Event speichern','primary'))}
function saveEvent(){const doc=current();if(!doc)return;const title=$('#modal-event-title')?.value.trim();if(!title){toast('Bitte einen Event-Namen eingeben.','error');return}const e={id:state.editingEvent||uid(),title,at:$('#modal-event-at').value,currency:$('#modal-event-currency').value.trim(),impact:$('#modal-event-impact').value,forecast:$('#modal-event-forecast').value.trim(),actual:$('#modal-event-actual').value.trim(),plan:$('#modal-event-plan').value.trim()};const i=doc.events.findIndex(x=>x.id===e.id);if(i>=0)doc.events[i]={...doc.events[i],...e};else doc.events.push(e);updateRecord(doc);closeModal();render();toast('Event gespeichert.')}
function attachMacro(){const t=current();if(!t||t.kind!=='trade')return;const macros=macroRecords();if(!macros.length){confirmAction('Noch keine Morgenanalyse','Erstelle zuerst eine Morgenanalyse. Danach kannst du deren Makro-Daten und Checkliste in einen Trade übernehmen.',()=>create('macro'),'Morgenanalyse erstellen');return}modal('Makro-Snapshot übernehmen',`<p>Wähle die Analyse, deren Daten du als Grundlage verwenden möchtest. Die Makro-Felder und Makro-Checkboxen werden übernommen; deine EdgeFinder-Daten, technischen Setups und Trade-Notizen bleiben erhalten.</p><div class="field"><label for="attach-select">Morgenanalyse</label><select id="attach-select">${macros.map(m=>`<option value="${attr(m.id)}">${esc(m.title)} · ${dateFmt(m.date)}</option>`).join('')}</select></div><div class="alert warn"><strong>Es wird eine Kopie erstellt.</strong> Wenn du später die ursprüngliche Morgenanalyse änderst, wird die Trade-These nicht automatisch aktualisiert. Eine erneute Übernahme überschreibt die zuvor übernommenen Makro-Felder und ersetzt importierte Events.</div>`,btn('close-modal','Abbrechen')+btn('attach-confirm','Snapshot übernehmen','primary'))}
function applyMacro(t,m){const snap={id:m.id,title:m.title,date:m.date,attachedAt:now(),fields:clone(m.fields||{}),currencies:clone(m.currencies||{}),checklist:clone(m.checklist||{}),checkNotes:clone(m.checkNotes||{}),events:clone(m.events||[]),pairs:clone(m.pairs||[]),conclusion:m.conclusion||'',notes:m.notes||''};const base=t.pair.slice(0,3),quote=t.pair.slice(3,6);for(const g of D.tradeGroups.filter(x=>x.macro)){for(const f of g.fields||[]){if(['riskRegime','driverMain'].includes(f.id)&&qualityPresent(t.fields[f.id]))continue;if(m.fields?.[f.id]!==undefined)t.fields[f.id]=m.fields[f.id]}for(const item of g.items){if(m.checklist?.[item.id])t.checklist[item.id]=m.checklist[item.id];if(m.checkNotes?.[item.id]!==undefined)t.checkNotes[item.id]=m.checkNotes[item.id]}}const a=m.currencies?.[base]||{},b=m.currencies?.[quote]||{};if(C.includes(base)&&C.includes(quote)){t.fields.policyBase=D.CURRENCIES[base].bank+(a.bankRate?' · '+a.bankRate+' %':'');t.fields.policyQuote=D.CURRENCIES[quote].bank+(b.bankRate?' · '+b.bankRate+' %':'');t.fields.policyPricing=base+': '+(a.pricingNext||'keine Angabe')+' bp nächste Sitzung, '+(a.pricing12m||'keine Angabe')+' bp 12M\n'+quote+': '+(b.pricingNext||'keine Angabe')+' bp nächste Sitzung, '+(b.pricing12m||'keine Angabe')+' bp 12M';t.fields.policyChange=base+': '+(a.pricingChange||'keine Angabe')+' bp; '+quote+': '+(b.pricingChange||'keine Angabe')+' bp';for(const [k,x,y] of [['yieldBase',a.yield2,b.yield2],['yieldQuote',b.yield2,a.yield2],['realBase',a.real,b.real],['realQuote',b.real,a.real]]){if(x!==undefined&&x!=='')t.fields[k]=x}if(a.yield2Prev!==undefined&&b.yield2Prev!==undefined&&a.yield2Prev!==''&&b.yield2Prev!=='')t.fields.yieldPrev=String((Number(a.yield2Prev)-Number(b.yield2Prev))*100);if(a.yield2Prev2!==undefined&&b.yield2Prev2!==undefined&&a.yield2Prev2!==''&&b.yield2Prev2!=='')t.fields.yieldPrev2=String((Number(a.yield2Prev2)-Number(b.yield2Prev2))*100);t.fields.realTenor=a.realTenor&&a.realTenor===b.realTenor?a.realTenor:'';t.fields.realSource=[a.source,b.source].filter(Boolean).join('\n');t.fields.yieldSource=[a.source,b.source].filter(Boolean).join('\n');t.fields.yieldNotes=[a.notes,b.notes].filter(Boolean).join('\n')}if(m.fields?.marketSummary&&!t.fields.driverMain)t.fields.driverMain=m.fields.marketSummary;t.events=(t.events||[]).filter(e=>!e.sourceMacro).concat((m.events||[]).map(e=>({...clone(e),id:uid(),sourceMacro:m.id,sourceEvent:e.id})));t.macroSnapshot=snap;t.macroId=m.id;invalidateApproval(t,'macroSnapshot');updateRecord(t)}
function confirmAttach(){const t=current(),m=findRecord($('#attach-select')?.value);if(!t||!m)return;applyMacro(t,m);closeModal();render();toast('Makro-Snapshot übernommen und eingefroren.')}
function approvalModal(){const t=current();if(!t)return;const r=readiness(t);const risky=r.issues.length||r.warnings.length;modal('Trade-Entscheidung dokumentieren',`<p>Du entscheidest selbst, ob du den Trade planst oder verwirfst. Die App führt keine Order aus.</p>${tradePortfolio(t)}${risky?`<div class="alert warn"><strong>${r.issues.length} offene Pflichtpunkte · ${r.warnings.length} Warnungen</strong><p>${esc([...r.issues,...r.warnings].slice(0,6).join(' · '))}</p></div>`:'<div class="alert good"><strong>Die wesentlichen Prüfungen sind dokumentiert.</strong><p>Das bedeutet nicht, dass der Trade eine positive Gewinnerwartung hat.</p></div>'}<div class="field"><label for="approval-decision">Entscheidung</label><select id="approval-decision">${options(['Offen','Trade geplant','Kein Trade'],['Offen','Trade geplant','Kein Trade'].includes(t.decision)?t.decision:'Offen')}</select></div><div class="field"><label for="approval-grade">Eigene Setup-Qualität</label><select id="approval-grade">${options(['Unbewertet','A+','A','B','C'],t.grade)}</select></div><div class="field"><label for="approval-reason">Begründung${risky?' / bewusste Ausnahmen':''}</label><textarea id="approval-reason" rows="4" placeholder="Warum ist diese Entscheidung sinnvoll? Welche Risiken akzeptiere ich?">${esc(t.approvalNotes||'')}</textarea></div>`,btn('close-modal','Abbrechen')+btn('approval-confirm','Entscheidung speichern','primary'))}
function saveApproval(){const t=current();if(!t)return;const r=readiness(t),decision=$('#approval-decision').value,reason=$('#approval-reason').value.trim();if(!['Offen','Trade geplant','Kein Trade'].includes(decision)){toast('Bitte eine Entscheidung auswählen.','error');return}if(decision==='Trade geplant'&&(r.issues.length||r.warnings.length)&&reason.length<15){toast('Begründe die bewusste Ausnahme mit mindestens 15 Zeichen.','error');return}t.decision=decision;t.grade=$('#approval-grade').value;t.approvalNotes=reason;t.approvalAt=decision==='Offen'?'':now();t.checklist.finalDecision=decision==='Offen'?'todo':'done';if(!['Offen','Geschlossen'].includes(t.status)){if(decision==='Kein Trade')t.status='Verworfen';else if(decision==='Trade geplant')t.status='Bereit';else if(['Bereit','Verworfen'].includes(t.status))t.status='Watchlist';}t.journal.push({id:uid(),at:now(),type:'Review',text:'Entscheidung: '+decision+' · Qualität: '+t.grade+'\n'+reason+(decision==='Trade geplant'&&(r.issues.length||r.warnings.length)?'\nBewusste Ausnahmen: '+[...r.issues,...r.warnings].join(' | '):'')});updateRecord(t);closeModal();render();toast('Entscheidung dokumentiert. Es wurde keine Order ausgeführt.')}
async function saveImageBlob(file,doc){const allowed=['image/png','image/jpeg','image/webp','image/gif'];if(!allowed.includes(file.type))throw new Error('Nicht unterstützter Bildtyp: '+file.name);if(file.size>12*1024*1024)throw new Error('Bild zu gross (max. 12 MB): '+file.name);let blob=file;if(file.type!=='image/gif'&&file.size>4*1024*1024){try{blob=await optimizeImage(file)}catch{blob=file}}const a={id:uid(),ownerId:doc.id,name:file.name.slice(0,180),type:blob.type||file.type,size:blob.size,blob,caption:'',createdAt:now()};await put('assets',a);state.assets.set(a.id,a);doc.images.push(a.id);updateRecord(doc);return a}
function optimizeImage(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);const scale=Math.min(1,2600/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx){reject(new Error('Canvas nicht verfügbar'));return}ctx.drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(b=>b?resolve(b.size<file.size?b:file):resolve(file),'image/webp',.92)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Bild konnte nicht gelesen werden.'))};img.src=url})}
async function addImages(files){const doc=current();if(!doc)return;const list=Array.from(files||[]).filter(Boolean);if(!list.length)return;let success=0,errors=[];for(const file of list){try{await saveImageBlob(file,doc);success++}catch(e){errors.push(e.message)}}await saveNow();render();if(errors.length)toast(success+' Bilder gespeichert. '+errors.join(' '),'error');else toast(success+' Screenshot(s) gespeichert.');}
async function deleteImage(id){const doc=current();if(!doc)return;doc.images=doc.images.filter(x=>x!==id);await removeUnusedAssets([id]);updateRecord(doc);render();toast('Screenshot gelöscht.');}
async function removeUnusedAssets(ids){for(const id of ids){const used=state.records.some(r=>(r.images||[]).includes(id));if(used)continue;await del('assets',id);state.assets.delete(id);if(state.imageUrls.has(id)){URL.revokeObjectURL(state.imageUrls.get(id));state.imageUrls.delete(id)}}}
function showImage(id){const a=state.assets.get(id);if(!a)return;const url=state.imageUrls.get(id)||URL.createObjectURL(a.blob);state.imageUrls.set(id,url);const host=$('#modal');host.innerHTML=`<div class="image-lightbox" role="dialog" aria-modal="true" aria-label="Screenshot ansehen"><div class="lightbox-bar"><strong>${esc(a.name)}</strong><button class="button button-outline button-small" data-action="close-modal">Schliessen ×</button></div><img src="${attr(url)}" alt="${attr(a.name)}"><div class="lightbox-bar"><span>${esc(a.caption||'Keine Bildnotiz')}</span></div></div>`}
async function deleteRecord(){const doc=current();if(!doc)return;await flush();state.records=state.records.filter(r=>r.id!==doc.id);await del('records',doc.id);await removeUnusedAssets(doc.images||[]);navigate(doc.kind==='trade'?'trades':'macros');toast('Eintrag gelöscht.');}
function duplicateRecord(){const doc=current();if(!doc)return;const copy=clone(doc);// A new day needs an explicit regime assessment.
 if(copy.fields)delete copy.fields.riskRegime;
 copy.id=uid();copy.title=doc.title+' · Kopie';copy.createdAt=now();copy.updatedAt=now();copy.images=[];rekeyCopiedEvents(copy);if(copy.kind==='trade'){delete copy.ratesEntry;if(copy.fields)delete copy.fields.reviewSlCurrentStop;delete copy.analyticsEntry;delete copy.analyticsRejectedAt;copy.status='Idee';copy.decision='Offen';copy.approvalAt='';copy.approvalNotes='';copy.journal=[];copy.exitPrice='';copy.closedAt='';copy.realizedR='';copy.realizedPnl='';delete copy.realizedPnlCurrency;delete copy.realizedChf;delete copy.openChf;delete copy.bestR;delete copy.worstR;delete copy.exitReason;copy.checklist.finalDecision='todo'}else {copy.reviewed=false;copy.carriedFrom={id:doc.id,date:doc.date,title:doc.title,copiedAt:copy.createdAt};}state.records.unshift(copy);markDirty();navigate(copy.kind==='trade'?'trade':'macro',copy.id);toast('Kopie erstellt. Screenshots werden nicht dupliziert.')}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
const blobData=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)});
async function exportBackup(){try{await flush();$('#save-status').textContent='Backup wird erstellt …';const assets=[];for(const a of state.assets.values())assets.push({id:a.id,ownerId:a.ownerId,name:a.name,type:a.type,size:a.size,caption:a.caption,phase:a.phase||'',createdAt:a.createdAt,data:await blobData(a.blob)});const payload={format:'fx-edgefinder-companion-backup',version:1,exportedAt:now(),settings:clone(state.settings),records:clone(state.records),assets,research:window.FXResearchBackup.capture()};download(new Blob([JSON.stringify(payload)],{type:'application/json'}),'fx-edgefinder-companion-backup-'+localDate()+'.json');localStorage.setItem('fxdesk-last-backup',now());if(state.route==='home')render();$('#save-status').textContent='Alles gespeichert';toast('Vollständiges Backup erstellt – inklusive Screenshots, ChatGPT-Analysen und Trainingssammlung.')}catch(e){$('#save-status').textContent='Backup fehlgeschlagen';toast('Backup fehlgeschlagen: '+e.message,'error')}}
function decodeImageData(value){const m=/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(value||'');if(!m)throw new Error('Ungültige Bilddaten im Backup.');const raw=atob(m[2]);if(raw.length>15*1024*1024)throw new Error('Ein Backup-Bild ist zu gross.');const u=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i);return new Blob([u],{type:m[1]})}
function validateBackup(data){if(data?.research!==undefined)window.FXResearchBackup.validate(data.research);if(!data||!['fx-edgefinder-companion-backup','fx-trade-desk-backup'].includes(data.format)||data.version!==1||!Array.isArray(data.records)||!Array.isArray(data.assets))throw new Error('Keine gültige FX-Trade-Desk-Backup-Datei (Version 1).');if(data.records.length>10000||data.assets.length>10000)throw new Error('Zu viele Einträge im Backup.');const ids=new Set();for(const r of data.records){if(!r||typeof r.id!=='string'||!['trade','macro'].includes(r.kind)||ids.has(r.id)||typeof r.fields!=='object'||!r.fields||Array.isArray(r.fields)||!Array.isArray(r.images)||!Array.isArray(r.events)||typeof r.checklist!=='object'||!r.checklist)throw new Error('Ein Backup-Eintrag ist ungültig oder doppelt.');ids.add(r.id)}const imageIds=new Set();let total=0;for(const a of data.assets){if(!a||typeof a.id!=='string'||imageIds.has(a.id)||typeof a.data!=='string')throw new Error('Ungültige Bildreferenz.');imageIds.add(a.id);total+=a.data.length;if(total>300*1024*1024)throw new Error('Backup überschreitet das unterstützte Bildvolumen.')}return data}
function missingBackupImages(data){
 const available=new Set(data.assets.map(a=>a.id));
 return data.records.some(r=>r.images.some(id=>!available.has(id)));
}
async function readBackup(file){if(!file)return;try{if(file.size>300*1024*1024)throw new Error('Backup-Datei ist zu gross.');const data=validateBackup(JSON.parse(await file.text()));state.importPayload=data;modal('Backup importieren',`<div class="alert warn"><strong>${data.records.length} Einträge · ${data.assets.length} Screenshots</strong><p>Erstellt: ${dateTimeFmt(data.exportedAt)}. Prüfe, ob du die richtige Datei gewählt hast. Der Import kann bei vielen Bildern Speicherplatz benötigen.</p>${missingBackupImages(data)?'<p><strong>Mindestens ein verknüpfter Screenshot fehlt.</strong> Nur Zusammenführen ist möglich. Die importierten Einträge enthalten nur die verfügbaren Bilder.</p>':''}<p>${esc(window.FXResearchBackup.summary(data.research))}</p></div><div class="field"><label for="import-mode">Import-Modus</label><select id="import-mode"><option value="merge">Zusammenführen (bestehende Daten behalten)</option>${missingBackupImages(data)?'':'<option value="replace">Alle bestehenden Daten ersetzen</option>'}</select><span class="hint">Beim Zusammenführen erhalten importierte Einträge bei ID-Konflikten neue IDs. Bei ChatGPT-Analysen, Reviews und Trainingsbeispielen bleiben beim Zusammenführen vorhandene Versionen mit gleicher Kennung erhalten. Ersetzen übernimmt die Research-Daten aus dem Backup vollständig; bei alten Backups ohne Research-Bereich bleiben sie unverändert.</span></div><p>Ein vollständiger Export deiner jetzigen Daten vor dem Import wird empfohlen.</p>`,btn('close-modal','Abbrechen')+btn('import-confirm','Import bestätigen','primary'))}catch(e){toast('Import fehlgeschlagen: '+e.message,'error')}}
async function commitImport(){const data=state.importPayload;if(!data)return;const mode=$('#import-mode')?.value||'merge';if(mode==='replace'){confirmAction('Alle bisherigen Daten ersetzen?','Analysen, Trade-Ideen und Screenshots werden durch das Backup ersetzt. Enthält es Research-Daten, werden auch ChatGPT-Analysen, Reviews, Trainingssammlung und EdgeFinder-Imports ersetzt. Alte Backups ohne diesen Bereich lassen vorhandene Research-Daten unverändert. Erstelle vorher einen Export, wenn du sie behalten möchtest.',()=>performImport(data,'replace'),'Alle Daten ersetzen',true)}else await performImport(data,'merge')}
async function performImport(data,mode){let undoResearch=null;try{
if(mode==='replace'&&missingBackupImages(data))throw new Error('Ein verknüpfter Screenshot fehlt. Bestehende Daten bleiben erhalten.');
await flush();const research=data.research===undefined?null:window.FXResearchBackup.prepare(data.research,mode);const recordMap=new Map(),assetMap=new Map();const existingR=new Set(mode==='merge'?state.records.map(r=>r.id):[]),existingA=new Set(mode==='merge'?state.assets.keys():[]);for(const r of data.records){let id=r.id;if(existingR.has(id)){id=uid()}recordMap.set(r.id,id);existingR.add(id)}for(const a of data.assets){let id=a.id;if(existingA.has(id)){id=uid()}assetMap.set(a.id,id);existingA.add(id)}const recs=data.records.map(r=>{const x=clone(r);x.id=recordMap.get(r.id);
if(x.kind==='trade'&&!x.riskCurrency&&num(x.fields?.account)>0&&C.includes(data.settings?.accountCurrency)&&mode==='merge'&&data.settings.accountCurrency!==state.settings.accountCurrency)x.riskCurrency=data.settings.accountCurrency;
if(x.ratesEntry?.source?.id&&recordMap.has(x.ratesEntry.source.id))x.ratesEntry.source.id=recordMap.get(x.ratesEntry.source.id);
x.images=(r.images||[]).map(id=>assetMap.get(id)).filter(Boolean);if(x.carriedFrom?.id)x.carriedFrom.id=recordMap.get(x.carriedFrom.id)||x.carriedFrom.id;if(x.macroId)x.macroId=recordMap.get(x.macroId)||x.macroId;if(x.macroSnapshot?.id&&recordMap.has(x.macroSnapshot.id))x.macroSnapshot.id=recordMap.get(x.macroSnapshot.id);x.events=(r.events||[]).map(e=>({...e,id:e.id||uid(),...(e.sourceMacro?{sourceMacro:recordMap.get(e.sourceMacro)||e.sourceMacro}:{})}));x.journal=Array.isArray(r.journal)?r.journal:[];x.checkNotes=x.checkNotes||{};x.factors=x.factors||{};x.factorNotes=x.factorNotes||{};return x});const assets=[];for(const a of data.assets){const blob=decodeImageData(a.data);assets.push({id:assetMap.get(a.id),ownerId:recordMap.get(a.ownerId)||a.ownerId,name:String(a.name||'Screenshot').slice(0,180),type:blob.type,size:blob.size,caption:String(a.caption||''),phase:String(a.phase||''),createdAt:a.createdAt||now(),blob})}const importedSettings=mode==='replace'?{...state.settings,...data.settings}:{...state.settings};
importedSettings.realHistory=mergeRealObservations(data.settings?.realHistory,mode==='merge'?state.settings.realHistory:null);
importedSettings.pricingImports=pricingImportsFrom(data.settings?.pricingImports,mode==='merge'?state.settings.pricingImports:null);
importedSettings.meetingHistory=mergedMeetingHistory(data.settings?.meetingHistory,mode==='merge'?state.settings.meetingHistory:null);
importedSettings.yieldHistory=importYieldHistory(data.settings?.yieldHistory,mode==='merge'?state.settings.yieldHistory:null);
if(research)undoResearch=window.FXResearchBackup.apply(research);await new Promise((resolve,reject)=>{const tx=state.db.transaction(['records','assets','meta'],'readwrite'),rs=tx.objectStore('records'),as=tx.objectStore('assets');if(mode==='replace'){rs.clear();as.clear()}for(const r of recs)rs.put(r);for(const a of assets)as.put(a);tx.objectStore('meta').put({key:'settings',value:importedSettings});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});undoResearch=null;state.settings=importedSettings;if(mode==='replace'){for(const url of state.imageUrls.values())URL.revokeObjectURL(url);state.imageUrls.clear();state.records=recs;state.assets=new Map(assets.map(a=>[a.id,a]));}else{state.records.push(...recs);for(const a of assets)state.assets.set(a.id,a)}state.dirty=false;closeModal();state.importPayload=null;navigate('home');toast(recs.length+' Einträge und '+assets.length+' Bilder importiert.'+(research?' ChatGPT- und EdgeFinder-Daten wiederhergestellt.':''))}catch(e){if(undoResearch){try{undoResearch()}catch(rollbackError){toast('Research-Wiederherstellung fehlgeschlagen: '+rollbackError.message,'error')}}toast('Import fehlgeschlagen: '+e.message,'error')}}
async function deleteAll(){await flush();const settings={...state.settings};delete settings.realHistory;delete settings.pricingImports;delete settings.yieldHistory;delete settings.meetingHistory;await new Promise((resolve,reject)=>{const tx=state.db.transaction(['records','assets','meta'],'readwrite');tx.objectStore('meta').put({key:'settings',value:settings});tx.objectStore('records').clear();tx.objectStore('assets').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});for(const url of state.imageUrls.values())URL.revokeObjectURL(url);state.imageUrls.clear();state.settings=settings;state.records=[];state.assets.clear();localStorage.removeItem('fxdesk-last-backup');navigate('home');toast('Alle lokalen App-Daten gelöscht.')}
function applyListFilter(){const kind=state.route==='macros'?'macro':state.route==='journal'?'journal':state.route==='open'?'open':'ideas',filtered=filteredListRecords(kind);const el=$('#list-results');if(el)el.innerHTML=filtered.length?filtered.map(kind==='open'?openPositionRow:recordRow).join(''):empty('Keine Treffer','Passe deine Suche oder den Statusfilter an.');}

function addPairCandidate(){const doc=current();if(!doc||doc.kind!=='macro')return;pairList(doc);state.pairId=doc.pairs[0]?.id||'';state.tab='pairs';render();toast('Alle '+pairList(doc).length+' FX-Paare sind bereits vorbereitet.')}
function deletePairCandidate(id){toast('FX-Paare sind fixe Vergleichspaare und werden nicht gelöscht. Setze den Status auf Verworfen.','error')}
function handlePairCheck(el){const doc=current();if(!doc||doc.kind!=='macro')return;const [id,key]=String(el.dataset.pairCheck||'').split('.');const p=pairData(doc,id);if(!p||!key)return;rememberPairBasis(doc,p);p.checks=p.checks&&typeof p.checks==='object'?p.checks:{};p.checks[key]=el.checked?'done':'todo';updateRecord(doc);render()}
function createTradeFromPair(){const doc=current();if(!doc||doc.kind!=='macro')return;const p=pairData(doc,state.pairId);if(!p){toast('Wähle zuerst ein Paar aus.','error');return}let t;try{t=pairTradeRecord(doc,p)}catch(e){toast(e.message,'error');return}state.records.unshift(t);markDirty();navigate('trade',t.id);toast('Trade-Idee aus FX-Paar-Checkliste erstellt.')}
async function dispatch(action,el){const doc=current();switch(action){
case'remove-yield-close':{
 const date=el.dataset.date;
 if(!validYieldDate(date)||!window.confirm('Schlusswert für '+state.currency+' vom '+dateFmt(date)+' löschen?'))break;
 removeYieldClose(doc,state.currency,date);
 render();toast('Schlusswert gelöscht.');break;
}
case'save-yield-close':{
 const date=$('#yield-close-date').value,value=$('#yield-close-value').value;
 if(!storeYieldClose(doc,state.currency,date,value)){toast('Gültiges Schlussdatum und Rendite eintragen.','error');break}
 render();toast('Schlusswert gespeichert.');break;
}
case'quality-open':openQualityCheck(el.dataset.quality,el.dataset.code);break;
case'confirm-tone':case'confirm-market':{
 if(doc?.kind!=='macro')break;
 const tone=action==='confirm-tone',data=tone?currencyData(doc,state.currency):doc.fields;
 if(!qualityPresent(data?.[tone?'tone':'marketSummary'])){toast('Bitte zuerst eine Einschätzung erfassen.');break}
 data[tone?'toneCheckedDay':'marketSummaryDay']=localDate();
 updateRecord(doc);render();break;
}
case'read-rates-import':if(doc?.kind==='macro')readRatesFor(doc);break;
case'confirm-real-yield':{
 if(doc?.kind!=='macro')break;
 const d=currencyData(doc,state.currency);
 if(!Number.isFinite(qualityNumber(d.real,state.currency,'Real Yield').value)){toast('Bitte einen gültigen Real Yield eingeben.');break}
 storeRealObservation(state.currency,localDate(),d);updateRecord(doc);render();break;
}
case'apply-rates-import':await saveRatesPreview(doc);break;
case'confirm-meeting-pricing':{
 const c=state.currency,d=currencyData(doc,c),meeting=d.nextMeetingDate;
 const day=$('#meeting-point-day').value,bp=num(d.pricingNext);
 if(!validYieldDate(meeting)||!validYieldDate(day)||day>meeting||day>localDate()||bp===null){
  toast('Sitzung, bp und gültiges Beobachtungsdatum bis zum Sitzungstag eintragen.','error');break;
 }
 const history=state.settings.meetingHistory??={},currency=history[c]??={},series=currency[meeting]??={};
 series[day]={bp,source:d.pricingNextSource||'',method:d.pricingNextMethod||''};
 applyMeetingStand(d,meeting,series,localDate());
 updateRecord(doc);render();toast('Pricing gespeichert.');break;
}
case'remove-meeting-point':{
 const {meeting,day}=el.dataset,c=state.currency,series=meetingSeries(c,meeting);
 if(!Object.hasOwn(series,day)||!window.confirm('Pricing für '+c+' vom '+dateFmt(day)+' für die Sitzung am '+dateFmt(meeting)+' löschen?'))break;
 delete series[day];
 const d=currencyData(doc,c);
 if(d.nextMeetingDate===meeting && d.meetingPricingDay===day && !applyMeetingStand(d,meeting,series,day)){
  d.pricingNext='';d.pricingNextAsOf='';delete d.meetingPricingDay;
 }
 updateRecord(doc);render();toast('Pricing gelöscht.');break;
}
case'equity-point':{
 const t=findRecord(el.dataset.id);
 if(!t || t.status!=='Geschlossen')break;
 const point=window.FXAnalytics.series(listRecords('journal').filter(t=>t.status==='Geschlossen')).points.find(p=>p.id===t.id);
 if(point)modal(t.pair||t.title,'<p>Schlussdatum · '+esc(dateFmt(point.date))+'</p><p>Trade · <strong>'+signed(point.r)+' R</strong></p><p>Kumuliert · <strong>'+signed(point.total)+' R</strong></p>',btn('equity-journal','Trade im Journal öffnen','primary',`data-id="${attr(t.id)}"`)+btn('close-modal','Schliessen'));
 break;
}
case'equity-journal':closeModal();navigate('trade',el.dataset.id,'journal');break;
case'trade-report':state.researchTrade=doc.id;state.researchPair=doc.ratesEntry?.pair||doc.pair;state.researchMacro=doc.macroId;navigate('research');break;
case'week-open':{const week=currentWeekAnalysis();if(week)navigate('macro',week.id,'overview');break}
case'desk-rates':case'desk-day':case'desk-pair':case'desk-pairs':{
 const m=latestAnalysis();if(!m)break;
 if(el?.dataset.pairId)state.pairId=el.dataset.pairId;
 navigate('macro',m.id,action==='desk-day'?'overview':action==='desk-rates'?'currencies':'pairs');
 if(action==='desk-day')dailyMacroModal();
 else if(action==='desk-pair')$('#pair-screen-summary')?.focus();
 else if(action==='desk-pairs'){const search=$('#pair-screen-search');const details=search?.closest('details');if(details)details.open=true;search?.focus();}
 break;
}
case'pair-watch':{const p=pairData(doc,state.pairId);if(p){rememberPairBasis(doc,p);p.status='Watchlist';updateRecord(doc);render()}break;}
case'research-back':{if(state.researchTrade){const id=state.researchTrade;state.researchTrade=null;navigate('trade',id);break}const m=findRecord(state.researchMacro);if(m){state.pairId=m.pairs?.find(p=>p.pair===state.researchPair)?.id;navigate('macro',m.id,'pairs');$('#pair-screen-summary')?.focus()}break;}
case'pair-research':{state.researchTrade=null;const p=pairData(doc,state.pairId);if(p){state.researchPair=p.pair;state.researchMacro=doc.id;navigate('research')}break;}
case'new-trade':create('trade');break;case'new-macro':create('macro');break;
case'go-trades':navigate('trades');break;case'go-journal':navigate('journal');break;case'go-macros':navigate('macros');break;
case'macro-currencies':state.tab='currencies';render();break;case'macro-pairs':state.tab='pairs';render();break;case'macro-checklist':state.tab='pairs';render();break;
case'trade-overview':state.tab='overview';render();window.scrollTo({top:0});break;
case'trade-checklist':state.tab='checklist';render();break;case'trade-execution':state.tab='execution';render();break;case'trade-screenshots':state.tab='screenshots';render();break;case'trade-journal':state.tab='journal';render();break;case'trade-events':state.tab='events';render();break;
case'new-event':renderEventEditor();break;case'save-event':saveEvent();break;case'add-pair':addPairCandidate();break;case'delete-pair':deletePairCandidate(el?.dataset.pairActionId);break;case'create-trade-from-pair':createTradeFromPair();break;
case'attach-macro':attachMacro();break;case'attach-confirm':confirmAttach();break;case'open-linked-macro':if(doc?.macroId)findRecord(doc.macroId)?navigate('macro',doc.macroId):toast('Originalanalyse nicht mehr vorhanden.','error');break;
case'approve-trade':approvalModal();break;case'approval-confirm':saveApproval();break;
case'toggle-review':if(doc){doc.reviewed=!doc.reviewed;updateRecord(doc);render()}break;
case'pair-basis-confirm':{const p=doc?.kind==='macro'?pairData(doc,el?.dataset.pairId):null;if(p){p.reviewBasis=pairBasis(doc,p);p.reviewedBasisAt=now();updateRecord(doc);render();toast('Aktueller Datenstand als geprüft bestätigt.');}break;}
case'sync-trade-events':tradeEventSyncModal();break;
case'sync-trade-events-confirm':syncTradeEvents();break;
case'daily-analysis':dailyMacroModal();break;
case'daily-analysis-create':createDailyMacro();break;
case'daily-analysis-source':if(doc?.carriedFrom?.id&&findRecord(doc.carriedFrom.id))navigate('macro',doc.carriedFrom.id);break;
case'duplicate':duplicateRecord();break;
case'delete-record':if(doc)confirmAction('Eintrag löschen?','„'+doc.title+'“ und seine Screenshots werden endgültig aus der lokalen Datenbank entfernt. Ein bereits gespeicherter Makro-Snapshot in anderen Trades bleibt erhalten.',deleteRecord,'Eintrag löschen',true);break;
case'pick-images':$('#image-picker').click();break;
case'export':modal('Inhalt des Backups',backupContents(),btn('close-modal','Abbrechen')+btn('download-backup','Backup herunterladen','primary'));break;
case'download-backup':closeModal();await exportBackup();break;case'import':$('#backup-picker').click();break;case'import-confirm':await commitImport();break;
case'delete-all':confirmAction('Alle lokalen Daten löschen?','Diese Aktion ist endgültig. Alle Analysen, Trades und Bilder dieses Browsers werden entfernt. Erstelle vorher ein vollständiges Backup.',deleteAll,'Alle Daten löschen',true);break;
case'add-journal':if(doc?.kind==='trade'){const text=$('#journal-text')?.value.trim();if(!text){toast('Bitte eine Journal-Notiz eingeben.','error');break}doc.journal.push({id:uid(),at:$('#journal-date').value||now(),type:$('#journal-type').value,text});updateRecord(doc);render();toast('Journaleintrag gespeichert.')}break;
case'expand-all':for(const g of (doc?.kind==='trade'?D.tradeGroups:D.pairMacroGroups))for(const i of g.items)state.expanded.add(i.id);render();break;
case'collapse-all':state.expanded.clear();render();break;
case'print':window.print();break;
case'close-modal':closeModal();break;
case'confirm-modal':{const cb=state.pendingAction;closeModal();if(cb)await cb();break}
case'export-trade':break;
default:break}}
function installEvents(){
 document.addEventListener('toggle',e=>{
  if(e.target.classList?.contains?.('pair-screen-collapsible')&&e.target.isConnected){
   try{localStorage.setItem('fxdesk-pair-screen-open',e.target.open?'1':'0')}catch{}
  }
 },true);
 window.setInterval?.(()=>{if(!document.hidden)refreshEventRisk()},30000);
 window.addEventListener('focus',refreshEventRisk);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshEventRisk()});
 document.addEventListener('change',e=>{
  const slot=e.target.dataset?.compareSlot;
  if(slot===undefined)return;
  const m=current();
  if(m?.kind!=='macro')return;
  chooseComparison(m,Number(slot),e.target.value);
  refreshComparison(m,Number(slot));
 });
 document.addEventListener('click',e=>{
  if(!e.target.closest('[data-compare-clear]'))return;
  const m=current();
  if(m?.kind!=='macro')return;
  compareSelections.delete(m.id);
  refreshComparison(m,0);
 });
 document.addEventListener('toggle',e=>{rememberCurrencyDetail(e.target);rememberPairDetail(e.target)},true);document.addEventListener('click',async e=>{if(e.target.closest('[data-screen-reset]')){resetPairScreen();return}if(e.target.closest('[data-analytics-reset]')){Object.keys(analyticsFilters).forEach(k=>analyticsFilters[k]='');render();return;}if(e.target.closest('[data-pair-screen-back]')){const screen=$('details.pair-screen-collapsible');if(screen)screen.open=true;$('#pair-screen-search')?.scrollIntoView({block:'center'});$('#pair-screen-search')?.focus({preventScroll:true});return}const nav=e.target.closest('[data-nav]');if(nav){if(nav.dataset.nav==='research'){state.researchPair=null;state.researchMacro=null;}state.filter='all';navigate(nav.dataset.nav);return}const open=e.target.closest('[data-open]');if(open){const r=findRecord(open.dataset.open);if(r)navigate(r.kind==='trade'?'trade':'macro',r.id);return}const tab=e.target.closest('[data-tab]');if(tab){state.tab=tab.dataset.tab;render();return}const cur=e.target.closest('[data-currency]');if(cur){const fromTabs=cur.classList.contains('currency-tab'),fromSidebar=cur.classList.contains('currency-quick-row');state.currency=cur.dataset.currency;render();if(fromTabs)document.querySelector('.currency-nav [data-currency="'+state.currency+'"]')?.focus({preventScroll:true});if(fromSidebar)document.querySelector('.currency-sidebar [data-currency="'+state.currency+'"]')?.focus({preventScroll:true});return}const pt=e.target.closest('[data-pair-tab]');if(pt){state.pairId=pt.dataset.pairTab;render();$('#pair-screen-summary')?.scrollIntoView({block:'start'});$('#pair-screen-summary')?.focus({preventScroll:true});return}const check=e.target.closest('[data-check-na]');if(check){handleCheck(check.dataset.checkNa,'na');return}const help=e.target.closest('[data-check-help]');if(help){handleCheckHelp(help.dataset.checkHelp);return}const edit=e.target.closest('[data-edit-event]');if(edit){renderEventEditor(edit.dataset.editEvent);return}const de=e.target.closest('[data-delete-event]');if(de){const id=de.dataset.deleteEvent,doc=current();confirmAction('Event löschen?','Dieses Event wird aus dem aktuellen Eintrag entfernt.',()=>{doc.events=doc.events.filter(x=>x.id!==id);updateRecord(doc);render()},'Löschen',true);return}const dj=e.target.closest('[data-delete-journal]');if(dj){const id=dj.dataset.deleteJournal,doc=current();confirmAction('Journaleintrag löschen?','Diese Notiz wird endgültig entfernt.',()=>{doc.journal=doc.journal.filter(x=>x.id!==id);updateRecord(doc);render()},'Löschen',true);return}const di=e.target.closest('[data-delete-image]');if(di){const id=di.dataset.deleteImage;confirmAction('Screenshot löschen?','Das Bild wird aus dieser Analyse entfernt.',()=>deleteImage(id),'Bild löschen',true);return}const oi=e.target.closest('[data-open-image]');if(oi){showImage(oi.dataset.openImage);return}const act=e.target.closest('[data-action]');if(act){e.preventDefault();try{await dispatch(act.dataset.action,act)}catch(err){toast(err.message||String(err),'error');console.error(err)}return}if(e.target.id==='modal')closeModal()});
document.addEventListener('input',e=>{const el=e.target;if(el.id==='pair-screen-search'){pairScreen.query=el.value;refreshPairResults();return}if(el.matches('[data-bind]'))handleBound(el);else if(el.matches('[data-check-note]'))handleNote(el);else if(el.matches('[data-factor-note]')){const doc=current();if(doc){doc.factorNotes[el.dataset.factorNote]=el.value;invalidateApproval(doc,'factor.'+el.dataset.factorNote);updateRecord(doc)}}else if(el.matches('[data-image-caption],[data-image-phase]')){const a=state.assets.get(el.dataset.imageCaption||el.dataset.imagePhase);if(a){if(el.dataset.imagePhase)a.phase=el.value;else a.caption=el.value;state.saveChain=state.saveChain.catch(()=>{}).then(()=>put('assets',a));$('#save-status').textContent='Speichert Bildnotiz …';state.saveChain.then(()=>$('#save-status').textContent='Alles gespeichert').catch(()=>toast('Bildnotiz konnte nicht gespeichert werden.','error'))}}else if(el.matches('[data-list-search]')){state.query=el.value;applyListFilter()}});
document.addEventListener('change',e=>{const el=e.target;if(Object.hasOwn(analyticsFilters,el.dataset.analyticsFilter)){analyticsFilters[el.dataset.analyticsFilter]=el.value;render();$('#analytics-'+el.dataset.analyticsFilter)?.focus();return;}if(['pair-screen-filter','pair-screen-sort','pair-screen-comparison'].includes(el.id)){pairScreen[el.id.slice('pair-screen-'.length)]=el.value;refreshPairResults();return}if(el.id==='pair-screen-select'){state.pairId=el.value;render();$('#pair-screen-summary')?.scrollIntoView({block:'start'});$('#pair-screen-summary')?.focus({preventScroll:true});return}if(el.matches('[data-pair-check]')){handlePairCheck(el)}else if(el.matches('[data-check]')){handleCheck(el.dataset.check,'check')}else if(el.matches('[data-factor]')){const doc=current();if(doc){doc.factors[el.dataset.factor]=el.value;
 const summary=$('#trade-factor-summary');
 if(summary)summary.innerHTML=tradeFactorSummary(doc);
 invalidateApproval(doc,'factor.'+el.dataset.factor);updateRecord(doc);const card=el.closest('.factor-card'),p=card?.querySelector('.pill');if(p){p.textContent=el.value;p.className='pill '+(el.value==='Bestätigt'?'good':el.value==='Widerspricht'?'bad':el.value==='Nicht verfügbar'?'warn':'neutral')}const ready=$('#readiness');if(ready)ready.innerHTML=readinessHtml(doc)}}else if(el.matches('[data-list-filter]')){state.filter=el.value;applyListFilter()}});
// Match the sticky tabs to the actual topbar height, including text zoom.
const topbar=$('.topbar');
const syncTopbarHeight=()=>{if(topbar)document.documentElement.style.setProperty('--fx-topbar-height',topbar.getBoundingClientRect().height+'px')};
syncTopbarHeight();
if(typeof ResizeObserver!=='undefined'&&topbar)new ResizeObserver(syncTopbarHeight).observe(topbar);
window.addEventListener('storage',event=>{
 if(state.route==='home'&&['td.edgefinder.snapshots.v1','fxdesk-last-backup'].includes(event.key))render();
});
window.addEventListener('resize',()=>{syncTopbarHeight();syncCurrencyNavHeight()});
$('#menu-button').addEventListener('click',()=>{$('#sidebar').classList.toggle('open');$('#mobile-shade').classList.toggle('open')});$('#mobile-shade').addEventListener('click',closeMenu);
$('#theme-button').addEventListener('click',()=>{const light=document.documentElement.dataset.theme==='light';document.documentElement.dataset.theme=light?'dark':'light';localStorage.setItem('fxdesk-theme',light?'dark':'light')});
$('#image-picker').addEventListener('change',async e=>{await addImages(e.target.files);e.target.value=''});$('#backup-picker').addEventListener('change',async e=>{await readBackup(e.target.files[0]);e.target.value=''});
document.addEventListener('dragover',e=>{const zone=$('#image-drop');if(zone&&zone.contains(e.target)){e.preventDefault();zone.classList.add('dragover')}});document.addEventListener('dragleave',e=>{const zone=$('#image-drop');if(zone&&!zone.contains(e.relatedTarget))zone.classList.remove('dragover')});document.addEventListener('drop',async e=>{const zone=$('#image-drop');if(zone&&zone.contains(e.target)){e.preventDefault();zone.classList.remove('dragover');await addImages(e.dataTransfer.files)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#modal').innerHTML)closeModal();else closeMenu()}if((e.key==='Enter'||e.key===' ')&&e.target.id==='image-drop'){e.preventDefault();$('#image-picker').click()}});
window.addEventListener('beforeunload',e=>{if(state.dirty||state.saving){e.preventDefault();e.returnValue=''}});
window.addEventListener('pagehide',()=>{for(const url of state.imageUrls.values())URL.revokeObjectURL(url)});
}
async function init(){try{
loadPairDetails();
if(window.FX_COMPANION_DATA_VERSION!==BUILD_VERSION)throw new Error('Versionskonflikt: Die Daten- und Programmdateien passen nicht zusammen. Bitte alle Dateien der Version '+BUILD_VERSION+' hochladen und die Seite neu laden.');
const loaded=$('#loaded-version');if(loaded)loaded.textContent='Code geladen · v'+BUILD_VERSION;
document.documentElement.dataset.theme=localStorage.getItem('fxdesk-theme')||'dark';state.db=await openDB();const [records,assets,meta]=await Promise.all([all('records'),all('assets'),all('meta')]);state.records=records.filter(r=>r&&['macro','trade'].includes(r.kind)).map(r=>({...r,fields:r.fields||{},checklist:r.checklist||{},checkNotes:r.checkNotes||{},events:r.events||[],images:r.images||[],journal:r.journal||[],factors:r.factors||{},factorNotes:r.factorNotes||{}}));state.assets=new Map(assets.map(a=>[a.id,a]));const saved=meta.find(x=>x.key==='settings');if(saved?.value)state.settings={...state.settings,...saved.value};installEvents();const hash=location.hash.match(/^#\/(trade|macro)\/([a-zA-Z0-9-]+)/);if(hash&&findRecord(hash[2]))navigate(hash[1],hash[2]);else render()}catch(e){console.error(e);$('#view').innerHTML=`<div class="empty-state"><div class="empty-icon">!</div><h2>App konnte nicht gestartet werden</h2><p>${esc(e.message)}</p><p>Prüfe, ob alle Dateien derselben Version hochgeladen wurden. Lade die Seite danach neu. Bei einem Speicherfehler verwende ein normales Browserfenster mit aktivierter Website-Speicherung. Es wurden keine Daten gelöscht.</p><button class="button button-outline" onclick="location.reload()">Erneut versuchen</button></div>`}}
init();
})();
