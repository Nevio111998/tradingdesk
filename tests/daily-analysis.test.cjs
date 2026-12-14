// Run: node tests/daily-analysis.test.cjs. Actual app code with simulated DOM/IndexedDB.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));

const preferences=new Map();
function runtime() {
  const elements = new Map();
  const detailNodes = [];
  const listeners = new Map();
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, {
      innerHTML: '', textContent: '', classList: { toggle() {}, remove() {} },
      querySelector() {return null;}, addEventListener() {}, focus(options) { this.focusOptions = options; },
      getBoundingClientRect() { return { height: 73 }; }
    });
    return elements.get(selector);
  };
  const document = {
    querySelector: element, querySelectorAll: selector => selector==='details[data-currency-detail]'?detailNodes:[],
    addEventListener(type, callback) { listeners.set(type, callback); },
    dispatchEvent(){}, documentElement: { dataset:{ratesAddon:'json-2-midpoint'}, style: { setProperty() {} } }
  };
  const storage = { records: new Map(), meta: new Map(), assets: new Map() };
  const db = { transaction(name) {
    const tx = { objectStore(storeName = name) { return { put(value) {
      storage[storeName].set(value.id || value.key, clone(value));
    } }; } };
    queueMicrotask(() => tx.oncomplete?.());
    return tx;
  } };
  const context = vm.createContext({
    localStorage:{getItem:k=>preferences.get(k)||null,setItem:(k,v)=>preferences.set(k,v)}, document, window: { addEventListener() {}, scrollTo() {} }, console,
    setTimeout: () => 0, clearTimeout() {}, Event, URL, Intl
  });
  vm.runInContext(read('data.base.v'+JSON.parse(read('build-info.json')).version+'.js'), context);
  const app = read('app.base.v'+JSON.parse(read('build-info.json')).version+'.js');
  assert(app.endsWith('init();\n})();\n'));
  const expose = `window.test={deskQuality,weeklyCurveImport,currencyField,readRatesFor,saveRatesPreview,localDate,ratesMoveSize,researchPricingHistory,state,D,applyReportedProbability,pricingStand,validRatesRow,individualMeetings,backupContents,meetingDrivers,pairDriverText,driverTable,tradePricingSinceEntryHtml,tradeMeetingScenarios,meetingWindowEnd,probabilityHistory,pairProbabilityHtml,tradeCarryHtml,currentCarry,pairMeetingPath,pairRatesHistory,tradeRatesHistoryHtml,storePricingImport,pricingImportTable,pricingImportsFrom,dailyMacroCopy,dailyMacroModal,createDailyMacro,dailyMacroNotice,previousPairReview,pairScreen,pairScreenRows,macroPairStats,performImport,renderChecklists,renderExecution,renderTradeOverview,renderCheckGroup,pairDetailStates,rememberPairDetail,pairDetailHtml,dispatch,defaultRecord,pairTradeRecord,readiness,readinessHtml,renderFactor,approvalModal,saveApproval,handleBound,saveNow,relativeRepricingResult,expectedPolicyDifferentialResult,renderHome,renderMacro,renderTrade,renderSources,renderSettings,tradeFactorValue};`;
  vm.runInContext(app.replace(/init\(\);\n\}\)\(\);\n$/, expose + '\n})();\n'), context);
  const api = context.window.test;
  api.state.db = db;
  return { ...api, element, listeners, storage, detailNodes };
}







(async()=>{
{
 const app=runtime(),m=app.defaultRecord('macro'),day='2026-12-14',fri='2026-12-11';
 const codes=Object.keys(app.D.CURRENCIES);
 m.fields={marketSummary:'Risk-on',marketSummaryDay:'2026-12-07'};
 m.carry={day,values:{}};
 for(const c of codes){
  for(const b of codes)if(b!==c)m.carry.values[c+b]=0;
  m.currencies[c]={bankRate:'0',bankRateAsOf:day,pricingNext:0,pricingNextAsOf:day,nextMeetingDate:'2027-01-01',
   pricing3m:0,pricing3mAsOf:day,pricing12m:'0',pricing12mAsOf:day,pricingChange:'0',pricingChangeSource:'RateProbability',
   pricingChangeAsOf:day,pricingChangeHistoricalAsOf:'2026-12-07',real:0,realHistoryDay:'2026-12-07',tone:'Neutral',toneCheckedDay:day,
   yield2:'0',yieldCloseDate:fri,probHike:0,probHold:100,probCut:0};
 }
 const scores=[{symbol:'GBPJPY',captured_at:day,total_score:0},{symbol:'GBPCAD',captured_at:fri,total_score:3}];
 const readQuality=()=>app.deskQuality(m,day,scores,'2026-12-06',['GBPJPY','GBPJPY','GBPNZD']);
 const before=clone(m),q=readQuality();
 assert.equal(q.session,day);assert.equal(q.close,fri);assert.equal(q.carryCount,56);
 assert.equal(q.backup.tone,'warn');assert.equal(q.macro.tone,'good');
 assert.equal(q.edges.length,2);assert.equal(q.edgeIssues[0].pair,'GBPNZD');
 assert.equal(q.edgeIssues.length,1);
 for(const row of q.currencies)for(const [key] of q.columns)assert.equal(row[key].tone,'good',key);
 assert.deepEqual(clone(m),before);
 const sunday=app.deskQuality(m,'2026-12-13',scores,null);
 assert.equal(sunday.session,fri);assert.equal(sunday.close,fri);assert.equal(sunday.edge.tone,'bad');
 assert.equal(sunday.currencies[0].rates.tone,'bad');
 assert.equal(sunday.backup.label,'Fehlt');
 const usd=m.currencies.USD;
 usd.realHistoryDay='2026-12-06';usd.yieldCloseDate='2026-12-10';usd.pricing12m='';delete usd.toneCheckedDay;
 usd.pricingChangeHistoricalAsOf=fri;delete m.carry.values.USDCHF;
 const partial=readQuality(),us=partial.currencies.find(r=>r.code==='USD');
 assert.equal(us.rates.label,'12M fehlt');assert.equal(us.weekly.label,'Basis prüfen');
 assert.equal(us.real.label,'Veraltet');assert.equal(us.yield.label,'Veraltet');assert.equal(us.tone.label,'Ohne Datum');
 assert.equal(partial.carry.tone,'warn');assert.equal(partial.carryCount,55);
 m.date=app.localDate();app.state.records=[m];
 const html=app.renderHome();
 assert.match(html,/Aktuelle Wochenanalyse öffnen/);
 assert.doesNotMatch(html,/>Wochenanalyse<|>Nächste Termine<|Letzte Analyse ·/);
 app.state.records=[];
 assert.match(app.renderHome(),/Morgenanalyse starten/);
 const today=new Date(m.date+'T12:00:00Z');
 if(today.getUTCDay()){
  today.setUTCDate(today.getUTCDate()-today.getUTCDay());
  app.state.records=[m,{...m,id:'sunday',date:today.toISOString().slice(0,10)}];
  assert.ok(app.renderHome().includes('data-open="'+m.id+'">Letzte Analyse ·'));
 }
 app.state.records=[m];
 assert.match(html,/Datenqualität/);assert.match(html,/data-quality="real" data-code="USD"/);
 assert.match(html,/55\/56/);
 await app.dispatch('quality-open',{dataset:{quality:'tone',code:'USD'}});
 assert.equal(app.state.id,m.id);assert.equal(app.state.currency,'USD');assert.equal(app.state.tab,'currencies');
 assert.match(app.element('#view').innerHTML,/:USD:A" open/);
 await app.dispatch('confirm-tone');
 assert.equal(usd.toneCheckedDay,app.localDate());
 app.handleBound({dataset:{bind:'fields.marketSummary'},value:'Neue Einschätzung'});
 assert.equal(m.fields.marketSummaryDay,app.localDate());
 const copy=app.dailyMacroCopy(m,'2027-01-03');
 assert.equal(copy.fields.marketSummaryDay,m.fields.marketSummaryDay);
 assert.equal(copy.currencies.USD.toneCheckedDay,usd.toneCheckedDay);
 assert.equal(app.deskQuality(copy,'2027-01-03',[],null).macro.label,'Veraltet');
 console.log('PASS: home data quality, weekdays, coverage, active pairs, zero, stale, future and missing values, navigation and copy dates.');
}
{
 const app=runtime(), day='2026-12-14',week='2026-12-07',last='2027-10-27',date='2027-12-08';
 const row={code:'USD',day,meetings:[date],implied:{[date]:4.451}};
 function compare(history,live=4.451){
  app.state.settings.pricingImports={USD:history};
  return app.weeklyCurveImport({...row,implied:{[date]:live}},'12M');
 }
 const shorter={path:{[last]:4.545,'2027-03-01':4.8}};
 assert.equal(compare({[week]:shorter}).delta,-9.4);
 assert.equal(compare({[week]:{path:{[last]:4.67}}},4.575).delta,-9.5);
 assert.equal(compare({[week]:{path:{[last]:4.68}}},4.575).delta,-10.5);
 // A binary floating-point subtraction would give -9.549999999999947.
 const half=compare({[week]:{path:{[date]:4.6705}}},4.575);
 assert.equal(half.rawDelta,-9.55);
 assert.equal(half.delta,-9.6);
 assert.equal(compare({[week]:{path:{[date]:4.575}}},4.6705).delta,9.6);
 assert.equal(compare({[week]:{path:{[date]:4.5755}}},4.575).delta,-0.1);
 assert.equal(compare({[week]:{path:{[date]:4.57549999}}},4.575).delta,0);
 assert.equal(compare({[week]:{path:{[last]:4,[date]:null}}}),null);
 assert.equal(compare({[week]:shorter,'2026-12-04':{path:{[date]:4.4}}}).delta,5.1);
 assert.equal(compare({[week]:{path:{[date]:0,[last]:4}}},0).delta,0);
 assert.equal(compare({[week]:{path:{[last]:0}}},-0.012).delta,-1.2);
 // 45.14 - 54.46 = -9.32 bp. Rounding the inputs first would give -9.4.
 assert.equal(compare({[week]:{path:{[last]:4.5446}}},4.4514).delta,-9.3);
 assert.equal(compare({[week]:{path:{[last]:4,'2028-01-01':4.7}}}),null);
 assert.equal(compare({[week]:{path:{[last]:4},meetingDates:[last,date]}}),null);
 assert.equal(compare({'2026-12-03':shorter,'2026-12-08':shorter}),null);
 assert.equal(compare({[week]:{path:{[last]:null}}}),null);
 assert.equal(compare({}),null);
 assert.equal(compare({[week]:shorter},null),null);
 const march='2027-03-01';
 app.state.settings.pricingImports={USD:{[week]:{path:{'2027-02-15':3.5}}}};
 assert.equal(app.weeklyCurveImport({...row,meetings:[march,date],implied:{[march]:3.6}},'3M').delta,10);
 console.log('PASS: identical meetings, historical curve end, gaps, USD example, full precision, zero and missing values.');
}
{
 // Exercise the real extension worker, preview, confirmation and backup with synthetic data.
 let app=runtime(), m=app.defaultRecord('macro');
 app.state.records=[m];app.state.id=m.id;
 const today=app.localDate();
 m.currencies.GBP={real:'1.2',realHistoryDay:'2020-11-19',realTenor:'Policy minus Core CPI'};
 const banks={}, fields={fed:'midpoint',ecb:'deposit_facility',boe:'bank_rate',boj:'call_rate_target',boc:'overnight_rate_target',rba:'cash_rate_target',rbnz:'ocr',snb:'policy_rate'};
 const codes=['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF'];
 for(const [i,[bank,field]] of Object.entries(fields).entries()){
  banks[bank]={rundate:'2020-11-23',rates:{[field]:i/2},assumed_move_bps:25,meetings:[
   {date:'2021-10-01',chg_bps:-20,implied_rate:i/2-0.20},
   {date:'2020-12-09',chg_bps:-10,prob_pct:-40,prob_is_cut:true,implied_rate:i/2-0.10},
   {date:'2021-02-01',chg_bps:0,implied_rate:i/2},
   {date:'2022-01-20',chg_bps:50,implied_rate:i/2+0.50}]};
 }
 const data={banks,carry:{rundate:'2020-11-23',current_bps:{GBP_NZD:0,USD_CAD:-50}}};
 let listener;
 const worker=vm.createContext({importScripts(){},AbortSignal,
  chrome:{storage:{local:{get:async()=>({})}},cookies:{get:async()=>true},
   runtime:{onMessage:{addListener:fn=>listener=fn}}},
  fetch:async()=>({ok:true,text:async()=>JSON.stringify(data)})});
 vm.runInContext(read('rates-addon/read.js')+'\n'+read('rates-addon/worker.js'),worker);
 const load=()=>new Promise(resolve=>listener({action:'read'},{url:'https://nevio111998.github.io/tradingdesk/'},resolve));
 function preview(payload){
  app.element('#rates-reading').isConnected=true;
  app.readRatesFor(m);
  app.listeners.get('tradingdesk-rates-result')({detail:JSON.stringify(payload)});
  return app.element('#modal').innerHTML;
 }
 banks.fed.rates={midpoint:4.125,last_effr:4.14,target_band_lower:4,target_band_upper:4.25};
 for(const meeting of banks.fed.meetings)meeting.implied_rate+=4.125;
 const initial=await load();
 const legacy=clone(initial);
 delete legacy.rows[0].rateField;
 assert.match(preview(legacy),/Fed-Midpoint fehlt/);
 banks.fed.rates.midpoint=4.14;
 assert.match(preview(await load()),/passt nicht zum Zielband/);
 delete banks.fed.rates.midpoint;
 assert.match(preview(await load()),/7 von 8/);
 banks.fed.rates.midpoint=4.125;
 assert.match(preview(initial),/rates-dialog.*4.125 %.*Fed-Midpoint/);

 assert.match(preview(initial),/8 von 8/);
 assert.equal(m.currencies.USD,undefined);
 await app.saveRatesPreview(m);
 for(const [i,c] of codes.entries()){
  const d=m.currencies[c];
  assert.deepEqual([d.bankRate,d.pricingNext,d.pricing3m,d.pricing12m,d.probHike,d.probHold,d.probCut],
   [String(i===0?4.125:i/2),'-10','0','-20','0','60','40']);
 }
 assert.equal(m.carry.values.GBPNZD,0);assert.equal(m.carry.values.USDCAD,-50);
 assert.equal(app.state.settings.pricingImports.USD['2020-11-23'].rate,4.125);
 assert.equal(app.expectedPolicyDifferentialResult(m.currencies.USD,m.currencies.EUR,'12M','USD','EUR').value,362.5);
 const raw={pricingChange:'1',pricingChangeRaw:1.041,pricingChangeSource:'RateProbability'};
 assert.ok(Math.abs(app.relativeRepricingResult(raw,{...raw,pricingChangeRaw:0.959}).value-0.082)<1e-10);
 const previous=clone(app.state.settings.pricingImports.GBP['2020-11-23']);
 for(const bank of Object.values(banks))bank.rundate='2020-11-27';
 preview(await load());await app.saveRatesPreview(m);
 for(const bank of Object.values(banks)){
  bank.rundate='2020-11-30';bank.meetings[0].implied_rate+=0.09;
 }
 preview(await load());await app.saveRatesPreview(m);
 const d=m.currencies.GBP;
 assert.doesNotMatch(app.currencyField('GBP','pricingChange','Vergleich'),/Ersatzwert/);
 assert.equal(d.pricingChange,'9');assert.equal(d.probPreviousDay,'2020-11-27');
 const broken=await load();
 broken.rows[0].year=200;
 broken.rows.push(broken.rows[1]);
 broken.rows[3].hold=null;
 broken.rows[4].meetings.push(broken.rows[4].meeting);
 broken.rows[5].day='2020-11-20';
 broken.rows[6].next=999;
 const html=preview(broken);
 assert.match(html,/2 von 8/);assert.match(html,/Doppelte Währung/);
 assert.match(html,/Neuerer Stand/);assert.match(html,/12M passt nicht/);
 assert.match(html,/doppelt oder ungeordnet/);
 banks.boe.meetings=[banks.boe.meetings[3]];
 preview(await load());await app.saveRatesPreview(m);
 const saved=app.state.settings.pricingImports;
 const restored=app.pricingImportsFrom({GBP:{'2020-11-30':previous}},clone(saved));
 assert.deepEqual(clone(restored.GBP['2020-11-23']),previous);
 for(const key of ['quarter','year','selected'])assert.equal(restored.GBP['2020-11-30'][key],undefined);
 assert.equal(d.pricingChange,'');assert.equal(d.pricingChangeMeeting,undefined);
 assert.equal(d.pricing12m,'');assert.equal(d.pricing3m,'');
 assert.equal(app.state.settings.meetingHistory.GBP['2020-12-09']['2020-11-30'],undefined);
 banks.boe.rundate=today;
 banks.boe.meetings=[{date:today,chg_bps:0,implied_rate:1}];
 preview(await load());await app.saveRatesPreview(m);
 assert.equal(d.bankRateAsOf,today);
 assert.equal(d.realHistoryDay,'2020-11-19');assert.equal(app.state.settings.realHistory?.GBP?.[today],undefined);
 app.state.currency='GBP';
 await app.dispatch('confirm-real-yield');
 assert.equal(app.state.settings.realHistory.GBP[today].value,1.2);
 const a={pricingChange:2,pricingChangeSource:'RateProbability',pricingChangeAsOf:'2020-11-30',pricingChangeHistoricalAsOf:'2020-11-23'};
 assert.equal(app.relativeRepricingResult(a,{...a,pricingChangeHistoricalAsOf:'2020-11-20'}).value,null);
 // Two complete imports with the final meeting rolling beyond the previous path.
 app=runtime();m=app.defaultRecord('macro');app.state.records=[m];app.state.id=m.id;
 for(const bank of Object.values(banks)){
  bank.rundate='2026-12-07';
  const rate=bank.rates.midpoint??Object.values(bank.rates)[0];
  bank.meetings=[
   {date:'2027-01-06',chg_bps:-10,prob_pct:40,prob_is_cut:true,implied_rate:rate-0.10},
   {date:'2027-10-27',chg_bps:54.5,implied_rate:rate+0.545}];
 }
 assert.match(preview(await load()),/8 von 8/);
 await app.saveRatesPreview(m);
 for(const bank of Object.values(banks)){
  bank.rundate='2026-12-14';
  bank.meetings.push({date:'2027-12-08',chg_bps:45.1,implied_rate:(bank.rates.midpoint??Object.values(bank.rates)[0])+0.451});
 }
 const inconsistent=await load();
 inconsistent.rows[0].implied['2027-12-08']+=0.015;
 assert.match(preview(inconsistent),/Zinspfad und ausgewiesenes Pricing weichen ab/);
 const weeklyPreview=preview(await load());
 assert.doesNotMatch(weeklyPreview,/Zinspfad und ausgewiesenes Pricing weichen ab/);
 assert.equal((weeklyPreview.match(/\+45.1 − \(\+54.5\) bp/g)||[]).length,8);
 assert.equal((weeklyPreview.match(/Lokal vom 07.12.2026 \+54.5 bp/g)||[]).length,16);
 assert.equal((weeklyPreview.match(/title="Ersatzwert für die Vorwoche/g)||[]).length,8);
 await app.saveRatesPreview(m);
 const history=app.pricingImportsFrom(clone(app.state.settings.pricingImports));
 for(const code of codes){
  const currency=m.currencies[code],point=history[code]['2026-12-14'].selected;
  assert.equal(currency.pricingChange,'-9.4');
  assert.match(app.currencyField(code,'pricingChange','Vergleich'),/Aktuell \+45.1 bp.*Lokal vom 07.12.2026 \+54.5 bp/);
  assert.equal(app.deskQuality(m,'2026-12-14',[],null).currencies.find(r=>r.code===code).weekly.fallback,true);
  assert.equal(currency.pricingChangePreviousMeeting,'2027-10-27');
  assert.equal(point.previousMeeting,'2027-10-27');
  assert.equal(point.meeting,'2027-12-08');
  assert.ok(Math.abs(point.bp+9.4)<1e-10);
  assert.deepEqual([currency.pricing3m,currency.pricing12m,currency.probCut],['-10','45.1','40']);
  assert.match(app.currencyField(code,'pricingChange','Vergleich'),/title="Ersatzwert.*27.10.2027 statt 08.12.2027/);
  assert.match(app.pricingImportTable({date:'2026-12-14'},code),/title="Ersatzwert/);
 }
 delete app.state.settings.pricingImports.USD['2026-12-07'];
 assert.match(preview(await load()),/Kein passender lokaler Vorwochenwert/);await app.saveRatesPreview(m);
 assert.equal(m.currencies.USD.pricingChange,'');
 assert.equal(m.currencies.USD.pricingChangePreviousMeeting,undefined);
 assert.doesNotMatch(app.currencyField('USD','pricingChange','Vergleich'),/Ersatzwert/);
 console.log('PASS: eight-bank worker, import preview, duplicate/stale rows, zero, signed cut, weekly dates, carry, replacement, backup and real-yield isolation.');
}
{
 const app=runtime(), meeting='2026-12-09', day='2026-11-30';
 function record(code,date,hike,step=25){
  app.storePricingImport({code,day:date,meeting,step,hike,hold:100-hike,cut:0},'12M');
 }
 for(const code of ['USD','CAD']){
  record(code,'2026-11-23',30);
  record(code,'2026-11-27',40);
  record(code,day,code==='USD'?60:40);
 }
 app.state.settings.pricingImports=app.pricingImportsFrom(app.state.settings.pricingImports);
 assert.equal(app.probabilityHistory('USD',day).prior.old.hike,40);
 assert.equal(app.probabilityHistory('USD',day).week.old.hike,30);
 assert.match(app.pairProbabilityHtml({date:day},'USDCAD'),/Für USD/);
 record('USD',day,70,50);
 assert.equal(app.probabilityHistory('USD',day).prior.reason,'Andere Schrittgrösse');
 assert.doesNotMatch(app.pairProbabilityHtml({date:day},'USDCAD'),/Für USD/);
}
{
 const app=runtime();
 assert.equal(app.meetingWindowEnd('2026-12-04','2–5 Handelstage'),'2026-12-11');
 const currency={nextMeetingDate:'2026-12-09',meetingHistoryDate:'2026-12-09',pricingNext:'24',probabilityStepBp:25};
 const entry={planDay:'2026-12-04',planHorizon:'1–3 Wochen',pair:'USDCAD',direction:'Long',source:{currencies:{USD:currency,CAD:currency}}};
 const trade={ratesEntry:entry,status:'Offen',direction:'Short'};
 const html=app.tradeMeetingScenarios(trade);
 assert.match(html,/Nahe am Pricing/);
 assert.match(html,/Δ -24.0 bp · Spricht gegen Long/);
 assert.match(html,/Δ -24.0 bp · Stützt Long/);
 entry.planDay='2026-11-01';
 assert.match(app.tradeMeetingScenarios(trade),/Nach dem geplanten Haltezeitraum/);
 assert.equal(app.tradeMeetingScenarios({status:'Offen'}),'');
}
{
 const app=runtime(),day='2020-11-25',meeting='2021-01-15',pair='EURUSD';
 function record(code,date,quarter,year){
  app.storePricingImport({code,day:date,meetings:[meeting],meeting,quarter,year},'12M');
 }
 record('EUR',day,10,12);
 record('USD',day,18,32);
 const rows=app.pairRatesHistory({date:day},pair);
 const rates=app.state.settings.yieldHistory={EUR:{[day]:1,'2020-12-01':0.9},USD:{[day]:2,'2020-12-01':2}};
 const entrySpread=rows.find(r=>r.label==='2Y-Renditeabstand');
 entrySpread.points=[{day,value:(rates.EUR[day]-rates.USD[day])*100,ref:''}];
 const entry={pair,direction:'Short',planDay:day,rows};
 const t={status:'Offen',ratesEntry:entry};
 record('EUR','2020-12-01',4,16);
 assert.doesNotMatch(app.tradePricingSinceEntryHtml(t).split('3M-Pricing')[1].split('</tr>')[0],/für deinen Short/);
 record('USD','2020-12-01',18,32);
 let html=app.tradePricingSinceEntryHtml(t);
 assert.match(html,/-10.0 bp · für deinen Short/);
 assert.match(html,/Relatives Repricing ggü. Vorwoche/);
 assert.match(html,/-6.0 bp · für deinen Short/);
 assert.match(html,/Bewegung kam vom EUR/);
 const point=rows.find(row=>row.label==='3M-Pricing').points[0];
 delete point.baseBp;delete point.quoteBp;
 assert.match(app.tradePricingSinceEntryHtml(t),/Einzelwerte beim Einstieg fehlen/);
 entry.source={currencies:{EUR:{pricing3m:'10',pricing3mAsOf:day,pricing3mSource:'RateProbability'},USD:{pricing3m:'18',pricing3mAsOf:day,pricing3mSource:'RateProbability'}}};
 assert.doesNotMatch(app.tradePricingSinceEntryHtml(t),/Einzelwerte beim Einstieg fehlen/);
 record('USD','2020-12-01',12,32);
 assert.match(app.tradePricingSinceEntryHtml(t),/gleichen sich im Zinsabstand aus/);
 record('USD','2020-12-01',18,32);
 assert.match(html,/\+4.0 bp · gegen deinen Short/);
 entry.direction='Long';
 assert.match(app.tradePricingSinceEntryHtml(t),/-6.0 bp · gegen deinen Long/);
 app.state.settings.pricingImports.EUR['2020-12-01'].year.meeting='2021-02-10';
 assert.match(app.tradePricingSinceEntryHtml(t),/Terminwechsel/);
 assert.equal(rows.find(row=>row.label==='3M-Pricing').points[0].value,-8);
 assert.equal(app.tradePricingSinceEntryHtml({...t,status:'Watchlist'}),'');
}
{
 const app=runtime(), dates=['2020-12-09','2021-01-27','2021-03-17'];
 for(const code of ['EUR','USD'])for(const day of ['2020-11-23','2020-11-30']){
  const jan=code==='USD'&&day==='2020-11-30'?1.30:1.22;
  app.storePricingImport({code,day,meeting:dates[0],next:20,meetings:dates,
   implied:{[dates[0]]:1.20,[dates[1]]:jan,[dates[2]]:jan-0.05}},'12M');
 }
 app.state.settings.pricingImports=app.pricingImportsFrom(app.state.settings.pricingImports);
 const m={date:'2020-11-30'}, rows=app.meetingDrivers('USD',m.date,'2020-11-23');
 assert.equal(rows[1].delta,8);
 assert.equal(rows[2].delta,0);
 assert.match(app.driverTable(m,'USD'),/27.01.2021/);
 const path=app.pairMeetingPath(m,'EURUSD');
 assert.match(app.pairDriverText('EURUSD','Short Bias',path),/USD am .*für deinen Short/);
 const imports=app.state.settings.pricingImports;
 for(const [code,delta] of [['EUR',1],['USD',-2],['CAD',4]]){
  imports[code]??={};
  imports[code]['2020-11-27']=JSON.parse(JSON.stringify(imports[code]['2020-11-23']||{}));
  imports[code][m.date]??={};
  imports[code]['2020-11-27'].quarter={meeting:dates[1],bp:10};
  imports[code][m.date].quarter={meeting:dates[1],bp:10+delta};
 }
 const insights=app.pairMeetingPath(m,'EURUSD').insights;
 assert.equal(insights.driver.date,dates[1]);
 assert.equal(insights.driver.net,-8);
 assert.equal(insights.breadth[0].higher,1);
 assert.equal(insights.breadth[1].higher,0);
 assert.equal(insights.extremes[1].high.date,dates[1]);
 assert.equal(insights.extremes[1].low.date,dates[0]);
 assert.equal(app.pairMeetingPath(m,'USDEUR').insights.driver.net,8);
 imports.CAD[m.date].quarter.meeting=dates[2];
 assert.equal(app.pairMeetingPath(m,'EURUSD').insights.breadth[0].count,1);
 delete app.state.settings.pricingImports.USD[m.date].path[dates[1]];
 assert.equal(app.meetingDrivers('USD',m.date,'2020-11-23')[2].delta,null);
 app.state.settings.pricingImports.EUR[m.date].meetingDates.splice(1,1);
 assert.equal(app.meetingDrivers('EUR',m.date,'2020-11-23')[1].delta,null);
}
{
 const app=runtime(),addon=vm.createContext({});
 vm.runInContext(read('rates-addon/read.js'),addon);
 const bank={rundate:'2020-11-22',assumed_move_bps:25,rates:{test:2},meetings:[
  {date:'2020-12-09',chg_bps:30,prob_pct:20,prob_is_cut:false,implied_rate:2.30},
  {date:'2021-01-27',chg_bps:41.5,prob_pct:46,prob_is_cut:false,implied_rate:2.42}]};
 for(const [bp,prob,cut,expected] of [[25.7,100,false,[100,0,0]],[-25.7,100,true,[0,0,100]],[30,20,false,[20,null,null]]]){
  const imported={next:bp,step:25,meeting:'2020-12-09',decisions:{'2020-12-09':{prob,cut}}};
  app.applyReportedProbability(imported);
  assert.deepEqual([imported.hike,imported.hold,imported.cut],expected);
 }
 const row=addon.ratesRow(bank,'EUR','test');
 assert(app.validRatesRow(row));assert.equal(row.hike,null);
 app.storePricingImport(row,'12M');
 app.state.settings.pricingImports=app.pricingImportsFrom(app.state.settings.pricingImports);
 const snapshot=app.state.settings.pricingImports.EUR[row.day],points=app.individualMeetings(snapshot);
 assert.equal(points[1].move,11.5);assert.equal(points[1].reported.prob,46);
 assert.equal(snapshot.prob,undefined);
 app.storePricingImport({...row,code:'USD'},'12M');
 app.storePricingImport({...row,day:'2020-11-23'},'12M');
 const status=app.pricingStand({date:'2020-11-23'},'EURUSD');
 assert.match(status,/Rates · 22.11.2020/);assert.match(status,/EUR 23.11.2020/);
 bank.meetings[0].chg_bps=25;assert.equal(addon.ratesRow(bank,'EUR','test').hike,20);
 delete bank.meetings[1].prob_pct;
 assert.equal(addon.ratesRow(bank,'EUR','test').decisions['2021-01-27'].prob,undefined);
 assert.match(app.backupContents(),/22.11.2020 bis 23.11.2020/);
}
const rt=runtime();
{
 const rates=runtime();
 const m={date:'2026-11-22',currencies:{USD:{bankRateAsOf:'2026-11-23'}}};
 const row={code:'USD',meeting:'2026-12-09',meetings:['2026-12-09','2027-02-01','2027-10-01'],
  next:20,quarter:40,year:60};
 const w={horizon:'12M',date:'2027-10-01',delta:-10};
 rates.storePricingImport({...row,day:'2026-11-16',week:w},'12M');
 rates.storePricingImport({...row,day:'2026-11-20',next:21});
 rates.storePricingImport({...row,day:'2026-11-23',next:23});
 rates.storePricingImport({...row,day:'2026-11-23',next:24,year:null,curve:[{date:row.meeting,live:24,past:16}],week:{...w,delta:-14}},'12M');
 assert.equal(Object.keys(rates.state.settings.pricingImports.USD).length,3);
 rates.state.settings.pricingImports=rates.pricingImportsFrom(clone(rates.state.settings.pricingImports));
 const table=rates.pricingImportTable(m,'USD');
 assert.match(table,/20[.,]0 bp/);
 assert.match(table,/Erwartungsänderung ggü. Vorwoche \(12M\)/);
 assert.match(table,/-4[.,]0 bp/);
 assert.match(table,/21[.,]0 bp/);
 assert.match(table,/\+3[.,]0 bp/);
 assert.match(table,/Vorwoche · 16.11.2026/);
 assert.match(table,/Letzter Stand · 20.11.2026/);
 assert.doesNotMatch(table,/Grafik|1w ago/);
 assert.equal(rates.state.settings.pricingImports.USD['2026-11-23'].year,undefined);
 rates.storePricingImport({...row,day:'2026-11-23',meeting:'2027-02-01'});
 assert.match(rates.pricingImportTable(m,'USD'),/Sitzungswechsel/);
}
{
 const r=runtime(),m=r.defaultRecord('macro'),t=r.defaultRecord('trade');
 m.date='2026-11-22'; t.pair='USDCAD'; t.macroId=m.id;
 const meeting='2026-12-09';
 for(const [day,base,quote] of [['2026-11-16',50,22],['2026-11-20',40,20],['2026-11-23',35,20]]){
  for(const [code,value,rate] of [['USD',base,4],['CAD',quote,3]]){
   r.storePricingImport({code,day,meeting,meetings:[meeting],next:value,quarter:value,year:value,rate},'12M');
   m.currencies[code]={bankRateAsOf:day,pricing3m:String(value)};
  }
 }
 r.state.records=[m,t];r.state.id=t.id;r.state.route='trade';
 for(const c of ['USD','CAD']){
  for(const day of ['2026-11-16','2026-11-20','2026-11-23']){
   r.state.settings.pricingImports[c][day].path={[meeting]:3,'2027-02-01':c==='USD'?2.8:3.1};
  }
 }
 const path=r.pairMeetingPath(m,t.pair);
 assert.equal(path.rows[0].bp,15);
 const metric=r.researchPricingHistory(m,t.pair).metrics;
 assert.equal(metric.next.current.base_bp,35);
 assert.equal(metric.next.since_last.pair_delta_bp,-5);
 assert.equal(metric.quarter.since_week.pair_delta_bp,-13);
 assert.equal(metric.year.since_last.observation.date,'2026-11-20');
 const historicPoint=r.state.settings.pricingImports.USD['2026-11-20'].quarter;
 historicPoint.meeting='2027-02-10';
 assert.equal(r.researchPricingHistory(m,t.pair).metrics.quarter.since_last.status,'meeting_changed');
 historicPoint.meeting=meeting;
 assert.equal(path.rows[0].daily,-5);
 assert.equal(Math.round(path.rows[1].bp),-15);
 const rows=r.pairRatesHistory(m,t.pair);
 assert.deepEqual(Array.from(rows[1].points,p=>p.value),[15,20,28]);
 assert.equal(rows[4].points[0].value,115);
 assert.match(r.tradeRatesHistoryHtml(t),/für CAD/);
 m.carry=r.currentCarry({day:'2020-11-23',values:{USD_CAD:100,USD_GBP:0,USD_JPY:null}});
 assert.equal(m.carry.values.USDGBP,0);
 assert.equal(m.carry.values.USDJPY,undefined);
 assert.match(r.tradeCarryHtml(t),/unterstützt USDCAD Long/);
 t.direction='Short';
 assert.match(r.tradeCarryHtml(t),/spricht gegen USDCAD Short/);
 r.handleBound({dataset:{bind:'status'},value:'Offen'});
 assert.equal(t.ratesEntry.source.currencies.USD.pricing3m,'35');
 m.currencies.USD.pricing3m='60';r.state.settings.pricingImports.USD['2026-11-23'].quarter.bp=60;
 assert.equal(r.pairRatesHistory(m,t.pair)[1].points[0].value,40);
 m.carry.values.USDCAD=-100;
 assert.match(r.tradeCarryHtml(t),/spricht gegen USDCAD Short/);
 assert.equal(t.ratesEntry.rows[1].points[0].value,15);
 assert.equal(t.ratesEntry.source.currencies.USD.pricing3m,'35');
}
const original=rt.defaultRecord('macro');
original.date='2026-09-09';original.title='Gestern';original.reviewed=true;
original.fields={asOf:'2026-09-09T08:00',marketSummary:'Old context',overnight:'Old overnight',customLegacy:'keep'};
original.images=['asset-original'];original.events=[{id:'event-original',at:'2026-09-11T14:30',title:'CPI',impact:'High'}];
original.checklist={legacy:'done'};original.checkNotes={legacy:'Keep old note'};
for(const c of Object.keys(rt.D.CURRENCIES))original.currencies[c]={policyRate:'3.5',yield2y:'4',yield2y1w:'3.8',yield2y2w:'3.7',asOf:'2026-09-08T09:00',pricing12m:'-25',pricing12mSource:'Official source',unknownMetadata:{keep:true}};
for(const p of original.pairs){Object.assign(p,{direction:'Long Bias',status:'Bereit für Trade-Idee',confidence:'High',edge:'Base stärker',rates:'Bestätigt Long',driver:'Ja',technical:'Setup vorhanden',thesis:'Keep thesis',counterThesis:'Keep counter',invalidation:'Keep invalidation',notes:'Keep notes',nextEvent:'CPI Friday',note_driver:'Keep driver note',repriceOverrideValue:'12',repriceOverrideReason:'Old source',unknownField:'keep'});for(const g of rt.D.pairMacroGroups)for(const i of g.items)p.checks[g.id+'__'+i.id]='done';p.checks.legacy='done';}
const frozen=JSON.stringify(original),copy=rt.dailyMacroCopy(original,'2026-09-10');
assert.equal(JSON.stringify(original),frozen,'Original untouched');
assert.notEqual(copy.id,original.id);assert.equal(copy.date,'2026-09-10');assert.equal(copy.reviewed,false);
assert.deepEqual(clone(copy.fields),original.fields);const expectedCurrencies=clone(original.currencies);for(const d of Object.values(expectedCurrencies))Object.assign(d,{probHikeChange:'',probHoldChange:'',probCutChange:''});assert.deepEqual(clone(copy.currencies),expectedCurrencies);
assert.equal(copy.images.length,0);assert.equal(original.images[0],'asset-original');
assert.notEqual(copy.events[0].id,original.events[0].id);assert.equal(copy.events[0].at,original.events[0].at);
assert.equal(copy.checklist.legacy,'todo');assert.equal(copy.checkNotes.legacy,'Keep old note');
assert.equal(copy.pairs.length,28);assert.equal(new Set(copy.pairs.map(p=>p.pair)).size,28);
for(const p of copy.pairs){
 assert.equal(p.status,'Ungeprüft');assert.equal(p.direction,'');assert.equal(p.confidence,'');
 for(const key of ['edge','rates','driver','repriceOverrideValue','repriceOverrideReason'])assert.equal(p[key],'');
 assert(Object.values(p.checks).every(x=>x==='todo'));
 assert.equal(p.previousReview.direction,'Long Bias');assert.equal(p.previousReview.repriceOverrideValue,'12');assert.equal(p.previousReview.date,original.date);
 assert.equal(p.thesis,'Keep thesis');assert.equal(p.unknownField,'keep');assert.equal(p.note_driver,'Keep driver note');
}
assert.equal(rt.macroPairStats(copy).done,0);assert.equal(rt.macroPairStats(copy).ready,0);
assert.equal(rt.macroPairStats(original).done,476);
rt.pairScreen.filter='Ungeprüft';assert.equal(rt.pairScreenRows(copy).length,28);
rt.pairScreen.filter='Bereit';assert.equal(rt.pairScreenRows(copy).length,0);
rt.pairScreen.filter='Neutral';assert.equal(rt.pairScreenRows(copy).length,0);
rt.pairScreen.filter='Alle';
for(const invalid of ['', '2026-02-30','2026-13-10','today','2026-9-1'])assert.throws(()=>rt.dailyMacroCopy(original,invalid),/gültiges/);
assert.equal(rt.dailyMacroCopy(original,'2028-02-29').date,'2028-02-29');
assert.throws(()=>rt.dailyMacroCopy({kind:'trade'},'2026-09-10'),/Morgenanalyse/);
for(const pair of ['EURUSD','GBPUSD','USDCHF']){
 const p=copy.pairs.find(p=>p.pair===pair);
 assert.throws(()=>rt.pairTradeRecord(copy,p),/Long- oder Short/,'Cannot reuse old directional rating');
 const html=rt.previousPairReview(copy,p);assert(html.includes('Old source'));assert(html.includes('Long Bias'));
 assert(!/data-bind=/.test(html),'Previous rating is read only');
 // No override can remain active after carry-forward.
 assert.equal(rt.relativeRepricingResult({}, {}, p).source,'none');
 assert.equal(rt.relativeRepricingResult({}, {}, original.pairs.find(x=>x.pair===pair)).source,'manual');
}
Object.assign(rt.state,{records:[original],record:original,id:original.id,route:'macro',tab:'overview'});
rt.dailyMacroModal();assert(rt.element('#modal').innerHTML.includes('Originalanalyse'));
rt.element('#daily-analysis-date').value='2026-02-30';rt.createDailyMacro();assert.equal(rt.state.records.length,1);assert(rt.element('#daily-analysis-error').textContent.includes('gültiges'));
rt.element('#daily-analysis-date').value='2026-09-10';rt.createDailyMacro();assert.equal(rt.state.records.length,2);
const created=rt.state.records[0];assert.equal(rt.state.id,created.id);
for(const tab of ['overview','currencies','pairs','events','screenshots']){rt.state.tab=tab;assert(rt.renderMacro(created).includes('Aus Gestern übernommen'));}
for(const c of ['USD','EUR','CHF']){rt.state.currency=c;rt.state.tab='currencies';rt.renderMacro(created);assert.equal(created.currencies[c].asOf,'2026-09-08T09:00');}
await rt.saveNow();const restored=rt.storage.records.get(created.id);assert.equal(restored.carriedFrom.id,original.id);assert.equal(restored.pairs[0].previousReview.status,'Bereit für Trade-Idee');
assert.equal(JSON.stringify(original),frozen,'Rendering and saving new copy never changes original');
await rt.dispatch('daily-analysis-source');assert.equal(rt.state.id,original.id);
const next=rt.dailyMacroCopy(created,'2026-09-11');assert.equal(next.carriedFrom.id,created.id);assert.equal(next.pairs[0].previousReview.status,'Ungeprüft');assert(!next.pairs[0].previousReview.previousReview,'No recursive snapshot growth');
// Importing a backup alongside originals must remap provenance to the imported source.
const originalId=original.id,createdId=created.id;
await rt.performImport({records:[clone(original),clone(created)],assets:[]},'merge');
assert.equal(rt.state.records.length,4);
const importedSource=rt.state.records[2],importedCopy=rt.state.records[3];
assert.notEqual(importedSource.id,originalId);assert.notEqual(importedCopy.id,createdId);
assert.equal(importedCopy.carriedFrom.id,importedSource.id);
assert.equal(importedCopy.pairs[0].previousReview.status,'Bereit für Trade-Idee');
assert.equal(rt.state.records[1].id,originalId);
// One atomic carry-forward for all currencies, including numeric zero and missing values.
const source=rt.defaultRecord('macro');source.date='2026-09-10';
for(const c of Object.keys(rt.D.CURRENCIES))source.currencies[c]={probHike:0,probHold:'75',probCut:'25',probHikeChange:'old',probHoldChange:'old',probCutChange:'old',yield2Prev:'3.2',pricingChange:'12'};
delete source.currencies.CHF.probCut;
const unchanged=JSON.stringify(source),day=rt.dailyMacroCopy(source,'2026-09-11');
assert.equal(JSON.stringify(source),unchanged);
for(const [c,d] of Object.entries(day.currencies)){assert.equal(d.probHikeChange,0);assert.equal(d.probHoldChange,'75');assert.equal(d.probCutChange,c==='CHF'?'':'25');assert.equal(d.yield2Prev,'3.2');assert.equal(d.pricingChange,'12');}
day.currencies.USD.probHoldChange='68';day.currencies.USD.probHold='80';
Object.assign(rt.state,{records:[source,day],id:day.id,record:day,route:'macro',tab:'currencies'});
for(const c of Object.keys(rt.D.CURRENCIES)){rt.state.currency=c;rt.renderMacro(day);}
assert.equal(day.currencies.USD.probHoldChange,'68','Rendering never reseeds manual comparisons');
rt.handleBound({dataset:{bind:'currencies.USD.probHoldChange'},value:'68',type:'number'});await rt.saveNow();assert.equal(rt.storage.records.get(day.id).currencies.USD.probHoldChange,'68');
const following=rt.dailyMacroCopy(day,'2026-09-12');assert.equal(following.currencies.USD.probHoldChange,'80','Next day uses current value, never the older comparison');
console.log('Daily analysis: 28 pairs, original preservation, dates, metadata, counters, filters, three pairs/currencies, navigation and persistence passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const app=runtime(), start='2020-11-30', end='2020-12-01';
 assert.match(app.ratesMoveSize(-0.1,start,end),/Neutral \/ klein/);
 assert.match(app.ratesMoveSize(2,start,end),/Beachtenswert · Faustregel/);
 assert.match(app.ratesMoveSize(-5,start,end),/Gross · Faustregel/);
 assert.match(app.ratesMoveSize(5,start,'2020-12-07'),/Beachtenswert · Faustregel/);
 assert.equal(app.ratesMoveSize(null,start,end),'');
 const points=Array.from({length:50},(_,i)=>({day:new Date(Date.UTC(2020,10,30-i)).toISOString().slice(0,10),ref:'same',value:i}));
 assert.match(app.ratesMoveSize(-2,start,end,points),/Gross · Historie/);
 assert.match(app.ratesMoveSize(1,start,end,points),/Neutral \/ klein · Historie/);
}

{
 const runner = vm.createContext({});
 vm.runInContext(read('rates-addon/read.js'), runner);
 const bank = {rundate:'2026-12-10', rates:{policy_rate:0}, assumed_move_bps:25,
  meetings:[{date:'2027-03-18', chg_bps:5}, {date:'2027-06-17', chg_bps:10}]};
 const row = runner.ratesRow(bank, 'CHF', 'policy_rate');
 assert.equal(row.quarter, 5);
 assert.equal(row.quarterApproxDays, 8);
 assert.equal(row.next, 5);
 assert.equal(row.year, 10);
 const desk = runtime();
 desk.storePricingImport(row, '3M');
 const history = desk.pricingImportsFrom(desk.state.settings.pricingImports);
 assert.equal(history.CHF[row.day].quarter.meeting, row.meeting);
 assert.equal(history.CHF[row.day].quarter.approxDays, 8);
 assert.match(desk.pricingImportTable({date:row.day}, 'CHF'), /3M-Näherung.*8 Tage/);
 bank.meetings[0].date = '2027-03-25';
 assert.equal(runner.ratesRow(bank, 'CHF', 'policy_rate').quarter, null);
 bank.meetings[0].date = '2027-03-24';
 assert.equal(runner.ratesRow(bank, 'CHF', 'policy_rate').quarterApproxDays, 14);
 bank.meetings[0].date = '2027-03-10';
 bank.meetings[0].chg_bps = 0;
 assert.equal(runner.ratesRow(bank, 'CHF', 'policy_rate').quarter, 0);
}
