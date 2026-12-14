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
  const detailNodes = [];const syncNodes=[];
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
    querySelector: element, querySelectorAll: selector => selector==='details[data-currency-detail]'?detailNodes:selector==='[data-event-sync]'?syncNodes:[],
    addEventListener(type, callback) { listeners.set(type, callback); },
    documentElement: { style: { setProperty() {} } }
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
    setTimeout: () => 0, clearTimeout() {}, URL, Intl
  });
  vm.runInContext(read('data.base.v'+JSON.parse(read('build-info.json')).version+'.js'), context);
  const app = read('app.base.v'+JSON.parse(read('build-info.json')).version+'.js');
  assert(app.endsWith('init();\n})();\n'));
  const expose = `window.test={refreshPairResults,resetPairScreen,renderPairShortlist,eventTiming,eventRiskHtml,tradeFocus,captureRatesEntry,thesisCheck,thesisCheckHtml,pairScreenSummary,pairFactorGroups,tradeFactorSummary,analysisComparison,analysisReference,renderMacroOverview,applyMacro,tradeMarketContext,chooseComparison,comparisonBody,pairScreenTable,pairRatesMatrixHtml,pairScreenRates,spreadHtml,state,D,pairNeedsReview,pairBasis,rememberPairBasis,captureExistingPairReviews,handlePairCheck,relevantPairEvents,selectedPairEvent,pairEventPicker,pairScreenData,tradeEventChanges,tradeCatalystSummary,tradeEventSyncNotice,tradeEventSyncModal,syncTradeEvents,rekeyCopiedEvents,dailyMacroCopy,dailyMacroModal,createDailyMacro,dailyMacroNotice,previousPairReview,pairScreen,pairScreenRows,macroPairStats,performImport,renderChecklists,renderExecution,renderTradeOverview,renderCheckGroup,pairDetailStates,rememberPairDetail,pairDetailHtml,dispatch,defaultRecord,pairTradeRecord,readiness,readinessHtml,renderFactor,approvalModal,saveApproval,handleBound,saveNow,relativeRepricingResult,expectedPolicyDifferentialResult,renderHome,renderMacro,renderTrade,renderSources,renderSettings,tradeFactorValue};`;
  vm.runInContext(app.replace(/init\(\);\n\}\)\(\);\n$/, expose + '\n})();\n'), context);
  const addon=read('app.v'+JSON.parse(read('build-info.json')).version+'.js');
  vm.runInContext(addon,context);
  context.window.test.views=context.window.FXDeskViews;
  vm.runInContext(read('analytics.v'+JSON.parse(read('build-info.json')).version+'.js'),context);
  vm.runInContext(read('edgefinder-integration.js'),context);
  const api = context.window.test;
  api.analytics=context.window.FXAnalytics;
  api.state.db = db;
  return { ...api, element, listeners, storage, detailNodes,syncNodes };
}







(async()=>{
const rt=runtime();
const m=rt.defaultRecord('macro');m.date='2026-09-10';
const select=r=>Object.assign(rt.state,{records:[m,...(r===m?[]:[r])],id:r.id,record:r,route:r.kind==='macro'?'macro':'trade',tab:'overview'});
select(m);
{
 const analysis=rt.defaultRecord('macro');
 analysis.fields={riskRegime:'Risk-Off',marketSummary:'Öl und Inflation'};
 assert.match(rt.renderMacroOverview(analysis),/value="Risk-Off" selected/);
 const p=analysis.pairs.find(x=>x.pair==='EURUSD');
 p.direction='Short Bias';
 const idea=rt.pairTradeRecord(analysis,p);
 assert.equal(idea.fields.riskRegime,'Risk-Off');
 assert.equal(idea.fields.driverMain,analysis.fields.marketSummary);
 assert.match(rt.renderTradeOverview(idea),/data-bind="fields.riskRegime"/);
 assert(!rt.dailyMacroCopy(analysis,'2026-12-15').fields.riskRegime);
 assert.equal(analysis.fields.riskRegime,'Risk-Off');
 idea.fields.riskRegime='Neutral';
 idea.fields.driverMain='Rates <USD>';
 idea.fields.riskEvidence='VIX <20';
 idea.fields.edgePairScore='0';
 rt.applyMacro(idea,analysis);
 assert.equal(idea.fields.riskRegime,'Neutral');
 rt.analytics.capture(idea,'Idee','Offen','2026-12-14T11:00:00Z');
 idea.status='Offen';
 idea.fields.riskRegime='Strong Risk-On';
 idea.fields.driverMain='Verändert';
 idea.fields.riskEvidence='';
 const html=rt.tradeMarketContext(idea);
 assert.match(html,/Neutral/);
 assert.match(html,/Rates &lt;USD&gt;/);
 assert.match(html,/VIX &lt;20/);
 assert.match(html,/Paar-Score<\/dt><dd>0</);
 assert.doesNotMatch(html,/Strong Risk-On|Verändert/);
 assert(rt.renderTradeOverview(idea).includes(html));
 idea.status='Geschlossen';
 idea.realizedR=1;
 const legacy=clone(idea);
 delete legacy.analyticsEntry;
 const rows=[idea,legacy];
 assert.equal(rt.analytics.select(rows,{riskRegime:'Neutral'}).closed[0],idea);
 assert.equal(rt.analytics.select(rows,{riskRegime:'Strong Risk-On'}).closed.length,0);
 assert.equal(rt.analytics.select(rows,{riskRegime:'Keine Daten'}).closed[0],legacy);
 assert.match(rt.analytics.render(rows),/Bei 1 von 2 geschlossenen Trades/);
 assert.match(rt.analytics.render(rows),/data-analytics-filter="riskRegime"/);
 idea.direction='Long';
 assert.match(rt.tradeMarketContext(idea),/Kein passender Einstiegsstand/);
 assert.equal(rt.analytics.select(rows,{riskRegime:'Keine Daten'}).closed.length,2);
}
{
 const old=rt.defaultRecord('macro'),latest=rt.defaultRecord('macro');
 old.date='2026-12-10';latest.date='2026-12-14';
 const p=latest.pairs.find(x=>x.pair==='EURUSD');
 old.currencies={EUR:{pricingChange:'8',yield2:'3.07',tone:'Hawkish'},USD:{pricingChange:'0',yield2:'3'}};
 latest.currencies={EUR:{pricingChange:'-3',yield2:'3',tone:'Dovish <x>'},USD:{pricingChange:'0',yield2:'3'}};
 old.carry={values:{EURUSD:-5}};latest.carry={values:{EURUSD:0}};
 const sameDay={...old,id:'same-day',date:latest.date},future={...old,id:'future',date:'2026-12-15'};
 rt.state.records=[sameDay,future,latest];
 assert.equal(rt.analysisReference(latest),null);
 rt.state.records.push(old,{...old,id:'older',date:'2026-12-09'});
 assert.equal(rt.analysisReference(latest),old);
 const key='td.edgefinder.snapshots.v1';
 preferences.set(key,JSON.stringify([
  {symbol:'EURUSD',captured_at:'2026-12-09T23:30:00Z',total_score:7},
  {symbol:'EURUSD',captured_at:'2026-12-14T09:00:00Z',total_score:0},
  {symbol:'EURUSD',captured_at:'2026-12-14T08:00:00Z',total_score:4},
  {symbol:'EURUSD',captured_at:'2026-12-15T12:00:00Z',total_score:9}
 ]));
 const before=JSON.stringify(rt.state.records);
 const view=rt.analysisComparison(latest,[p]);
 assert.match(view,/10.12.2026 → 14.12.2026/);
 assert.match(view,/Relatives Repricing \+8.0 → -3.0 bp/);
 assert.match(view,/Vorzeichenwechsel/);
 assert.match(view,/2Y-Differential.*\+7.0 → 0.0 bp/);
 assert.match(view,/EdgeFinder-Score.*\+7 → 0</);
 assert.match(view,/Carry.*-5.0 → 0.0 bp/);
 assert.match(view,/Hawkish → Dovish &lt;x&gt;/);
 assert.match(rt.analysisComparison(latest,[p],true),/1 von 1 beobachteten Paaren/);
 assert.equal(JSON.stringify(rt.state.records),before);
 preferences.delete(key);
 for(const c of ['EUR','USD'])latest.currencies[c].pricingChangeHorizon='3M';
 assert.match(rt.analysisComparison(latest,[p]),/Horizont gewechselt/);
 for(const c of ['EUR','USD'])latest.currencies[c].pricingChangeHorizon='12M';
 latest.currencies.EUR.pricingChangeMeeting='2027-12-01';
 delete latest.currencies.USD.yield2;
 assert.match(rt.analysisComparison(latest,[p]),/Sitzung gewechselt/);
 assert.match(rt.analysisComparison(latest,[p]),/2Y-Differential · Wert fehlt/);
 assert.doesNotMatch(rt.analysisComparison(latest,[p]),/Vorzeichenwechsel|EdgeFinder-Score/);
 const unchanged=clone(old);unchanged.date=latest.date;unchanged.id=latest.id;
 assert.match(rt.analysisComparison(unchanged,[p]),/Keine Änderung bei vergleichbaren Werten/);
 select(m);
}
{
 const sample=clone(m),p=sample.pairs.find(p=>p.pair==='EURUSD');
 Object.assign(p,{edge:'Base stärker',rates:'Bestätigt Short',driver:'Ja',direction:'Long Bias'});
 const before=JSON.stringify(sample);
 assert.match(rt.pairScreenTable(sample),/Faktoren widersprechen sich/);
 let html=rt.pairScreenSummary(sample,p);
 assert.match(html,/Bestätigt die Richtung<\/strong> · EdgeFinder, Market Driver/);
 assert.match(html,/Widerspricht der Richtung<\/strong> · Rates/);
 assert.equal(JSON.stringify(sample),before);
 p.direction='Short Bias';
 assert.match(rt.pairScreenSummary(sample,p),/Widerspricht der Richtung<\/strong> · EdgeFinder/);
 p.direction='Neutral';
 assert.match(rt.pairScreenSummary(sample,p),/Long<\/strong> · EdgeFinder.*Short<\/strong> · Rates/);
 p.rates='Widerspricht';
 assert.equal(rt.pairFactorGroups(p).conflict,false);
 p.direction='Long Bias';p.rates='Neutral';p.edge='Gemischt';
 assert.equal(rt.pairFactorGroups(p).conflict,false);
 p.edge='Quote stärker';p.driver='Nein';
 assert.equal(rt.pairFactorGroups(p).conflict,false);
 p.driver='Ja';
 assert.equal(rt.pairFactorGroups(p).conflict,true);
 const t=rt.defaultRecord('trade');
 t.pair=p.pair;
 t.factors={edge:'Bestätigt',risk:'Widerspricht',rates:'Neutral',narrative:'Nicht verfügbar'};
 assert.match(rt.tradeFactorSummary(t),/EdgeFinder.*Risk.*Offen oder nicht verfügbar.*Market Driver/);
 t.factors.risk='Neutral';
 assert.doesNotMatch(rt.tradeFactorSummary(t),/Widerspruch zwischen Faktoren/);
 for(const c of ['EUR','USD'])sample.currencies[c]={yield2:'3',yield2Prev:'3',pricingChange:'0',pricingChangeHorizon:'12M'};
 sample.currencies.EUR.pricingChange='8';
 sample.currencies.USD.yield2='3.07';
 assert.match(rt.pairRatesMatrixHtml(sample,p),/Gegenläufige Zinsbewegungen.*\+8.0 bp.*-7.0 bp/);
 assert.match(rt.views.tradeFundamentals({...t,macroId:sample.id},sample),/Gegenläufige Zinsbewegungen/);
 for(const value of ['3','3.0001','2.95','']){
  sample.currencies.USD.yield2=value;
  assert.doesNotMatch(rt.pairRatesMatrixHtml(sample,p),/Gegenläufige Zinsbewegungen/);
 }
}
{
 const analysis=rt.defaultRecord('macro');
 analysis.date='2020-05-15';
 analysis.fields.riskRegime='Risk-Off';
 const p=analysis.pairs.find(p=>p.pair==='EURUSD');
 Object.assign(p,{edge:'Base stärker',rates:'Bestätigt Long',driver:'Ja',direction:'Long Bias',thesis:'Original <USD>',invalidation:'Ursprüngliche Grenze'});
 const t=rt.pairTradeRecord(analysis,p);
 t.fields.riskRegime='Risk-On';
 rt.state.records=[analysis,t];
 rt.captureRatesEntry(t);
 rt.analytics.capture(t,'Idee','Offen','2020-05-14T10:00:00Z');
 t.status='Offen';
 const frozen=JSON.stringify([t.ratesEntry,t.analyticsEntry]);
 t.fields.fundamentalInvalidation='Nachträglich verändert';
 t.macroSnapshot.pairs.find(x=>x.pair===p.pair).thesis='Nachträglich verändert';
 const initial=rt.thesisCheck(t,analysis);
 assert.equal(initial.alerts.length,0);
 assert.match(initial.notes[0],/Risk-On → Risk-Off/);
 Object.assign(p,{direction:'Short Bias',edge:'Quote stärker',rates:'Bestätigt Short',driver:'Ja'});
 const review=rt.thesisCheck(t,analysis);
 assert.equal(review.alerts.length,3);
 assert(review.missing.includes('Market Driver'));
 assert.match(rt.thesisCheckHtml(t,analysis,true),/These prüfen.*Bias gedreht/);
 const view=rt.tradeFocus(t);
 assert.match(view,/Original &lt;USD&gt;/);
 assert.match(view,/Ursprüngliche Grenze/);
 assert.doesNotMatch(view,/Nachträglich verändert/);
 assert.match(view,/EdgeFinder · Bestätigt → Widerspricht/);
 p.rates='Widerspricht';
 assert(rt.thesisCheck(t,analysis).missing.includes('Rates'));
 p.reviewBasis='old';
 assert.equal(rt.thesisCheck(t,analysis).alerts.length,0);
 delete p.reviewBasis;
 const short=clone(t);
 short.direction=short.analyticsEntry.direction=short.ratesEntry.direction='Short';
 p.rates='Bestätigt Short';
 assert.equal(rt.thesisCheck(short,analysis).alerts.length,0);
 p.driver='Nein';
 assert.match(rt.thesisCheckHtml(short,analysis),/Market Driver passt nicht/);
 p.edge='Gemischt';
 assert.match(rt.thesisCheckHtml(short,analysis),/Bestätigt → Neutral/);
 assert.match(rt.thesisCheckHtml({...t,direction:'Short'},analysis),/Kein passender/);
 assert.match(rt.thesisCheckHtml({...t,analyticsEntry:null},analysis),/Kein passender/);
 assert.equal(rt.thesisCheckHtml({...t,status:'Geschlossen'},analysis),'');
 assert.match(rt.thesisCheckHtml(t,null),/Noch keine neuere Analyse/);
 assert.match(rt.thesisCheckHtml(t,{...analysis,date:'2020-05-14',updatedAt:'2020-05-14T09:00:00Z'}),/Noch keine neuere Analyse/);
 assert.match(rt.thesisCheckHtml(t,{...analysis,date:'2020-05-14',updatedAt:'2020-05-14T11:00:00Z'}),/These prüfen/);
 assert.match(rt.thesisCheckHtml(t,{...analysis,pairs:[]}),/Paarbewertung/);
 assert.equal(JSON.stringify([t.ratesEntry,t.analyticsEntry]),frozen);
 select(m);
}
{
 const clock=Date.parse('2026-12-14T09:00:00Z'),hour=3600000;
 const at=h=>new Date(clock+h*hour).toISOString();
 for(const [h,band] of [[0,'six'],[6,'six'],[6.01,'day'],[24,'day'],[24.1,'two'],[48,'two'],[48.1,'later']]){
  assert.equal(rt.eventTiming(at(h),clock).band,band);
 }
 assert.equal(rt.eventTiming(at(-24),clock),null);
 assert.equal(rt.eventTiming(at(-1),clock).band,'past');
 assert.equal(rt.eventTiming('2026-02-31',clock),null);
 assert.equal(rt.eventTiming('2026-12-14',clock).band,'unknown');
 const calendar=rt.defaultRecord('macro');
 const event={title:'CPI <UK>',currency:'GBP',at:at(4),impact:'High',id:'evt'};
 calendar.events=[event,{...event,id:'copy'},{...event,id:'past',at:at(-24),title:'Past'},
  {...event,id:'low',impact:'Medium',title:'Medium'},{...event,id:'future',at:at(60),title:'Later'},
  {...event,id:'usd',currency:'USD',title:'USD only'},{...event,id:'global',currency:'Global',title:'Summit',at:at(12)}];
 calendar.pairs.find(x=>x.pair==='GBPAUD').status='Watchlist';
 const trades=['GBPJPY','GBPCAD','GBPCHF','EURGBP'].map((pair,i)=>({...rt.defaultRecord('trade'),pair,direction:'Long',status:'Offen'}));
 trades[0].events=[{...event,id:'linked',sourceMacro:calendar.id,sourceEvent:'evt',at:at(1),title:'Old time'}];
 const idea={...rt.defaultRecord('trade'),pair:'GBPUSD',status:'Idee'};
 const closed={...idea,id:'closed',status:'Geschlossen'};
 const watch={...idea,id:'watch',pair:'GBPNZD',status:'Watchlist'};
 rt.state.records=[calendar,...trades,idea,closed,watch];
 const before=JSON.stringify(rt.state.records);
 const html=rt.eventRiskHtml(calendar,null,clock);
 assert.equal(html.match(/CPI &lt;UK&gt;/g).length,1);
 assert.match(html,/4 offene Trades · 3 × GBP Long · 1 × GBP Short/);
 assert.match(html,/GBPAUD · Watchlist/);
 assert.match(html,/GBPNZD · Long · Watchlist/);
 assert.match(html,/In 4 Std./);
 assert.match(html,/Summit/);
 const [alerts,more]=html.split('<details class="more-events">');
 assert.doesNotMatch(alerts,/Old time|GBPUSD|Medium|Past|Later|USD only/);
 assert.match(more,/Weitere Termine \(3\)/);
 assert.match(more,/Medium.*USD only.*Later/);
 assert.doesNotMatch(more,/CPI|Summit|Past|Old time/);
 assert.doesNotMatch(rt.eventRiskHtml(calendar,trades[0],clock),/Weitere Termine/);
 rt.state.records=[calendar];
 const noOpen=rt.eventRiskHtml(calendar,null,clock);
 assert.match(noOpen,/Weitere Termine/);
 assert.doesNotMatch(noOpen,/USD only/);
 const untracked={...calendar,pairs:[]};
 rt.state.records=[untracked];
 const plain=rt.eventRiskHtml(untracked,null,clock);
 assert.match(plain,/Weitere Termine/);
 assert.match(plain,/USD only/);
 assert.equal(plain.match(/CPI &lt;UK&gt;/g).length,1);
 rt.state.records=[calendar,...trades,idea,closed,watch];
 assert.equal(rt.eventRiskHtml(calendar,closed,clock),'');
 const planned=rt.eventRiskHtml(calendar,idea,clock);
 assert.match(planned,/USD only/);
 assert.match(planned,/CPI &lt;UK&gt;/);
 assert.equal(JSON.stringify(rt.state.records),before);
 const older={...calendar,id:'earlier',events:[{...event,at:at(1)}]};
 rt.state.records.push(older);
 trades[0].events[0].sourceMacro=older.id;
 assert.doesNotMatch(rt.eventRiskHtml(calendar,trades[0],clock),/In 1 Std/);
 trades[0].events[0].sourceMacro=calendar.id;
 calendar.events=[];
 assert.equal(rt.eventRiskHtml(calendar,null,clock),'');
 calendar.currencies.GBP={nextMeetingDate:'2026-12-15'};
 assert.match(rt.eventRiskHtml(calendar,null,clock),/Uhrzeit offen/);
 calendar.events=[{...event,title:'BoE Zinsentscheid',at:at(24)}];
 assert.equal(rt.eventRiskHtml(calendar,null,clock).match(/Zinsentscheid/g).length,1);
 trades[0].events.push({...event,title:'Privater Termin',at:at(2)});
 assert.match(rt.eventRiskHtml(calendar,trades[0],clock),/Privater Termin/);
 assert.doesNotMatch(rt.eventRiskHtml(calendar,trades[1],clock),/Privater Termin/);
 assert.match(rt.eventRiskHtml(calendar,null,clock+25*hour),/Vor 1 Std/);
 assert.equal(rt.eventRiskHtml(calendar,null,clock+49*hour),'');
 select(m);
}
{
 const p=m.pairs[0];
 rt.state.pairId=p.id;
 const before=JSON.stringify(m);
 preferences.set('fxdesk-pair-screen-open','0');
 assert.match(rt.renderPairShortlist(m),/pair-screen-collapsible"><summary>/);
 preferences.delete('fxdesk-pair-screen-open');
 assert.match(rt.renderPairShortlist(m),/data-screen-reset/);
 const summary=rt.element('#pair-screen-summary'),comparison=rt.element('#pair-comparison');
 summary.innerHTML='selected';comparison.innerHTML='comparison';
 rt.pairScreen.query='USD';
 rt.refreshPairResults();
 assert.match(rt.element('#pair-screen-results').innerHTML,/7 von 28/);
 rt.pairScreen.filter='Watchlist';rt.pairScreen.sort='Status';rt.pairScreen.comparison='meeting';
 rt.resetPairScreen();
 assert.match(rt.element('#pair-screen-results').innerHTML,/28 von 28/);
 assert.equal(summary.innerHTML,'selected');
 assert.equal(comparison.innerHTML,'comparison');
 assert.equal(rt.state.pairId,p.id);
 assert.equal(JSON.stringify(m),before);
 assert.deepEqual(clone(rt.pairScreen),{query:'',filter:'Alle',sort:'Paar',comparison:'yield'});
}
{
 // CAD CPI at 14:30 local time, viewed ten minutes later on the same day.
 const calendar=rt.defaultRecord('macro');
 const event={title:'CPI m/m',currency:'CAD',at:'2026-12-14T14:30',impact:'High',id:'cpi'};
 calendar.events=[event,...[15,16,17,18].map(h=>({...event,id:'n'+h,title:'Later '+h,at:'2026-12-14T'+h+':00'}))];
 const open={...rt.defaultRecord('trade'),pair:'USDCAD',status:'Offen'};
 const watch={...rt.defaultRecord('trade'),pair:'GBPCAD',status:'Watchlist'};
 const other={...rt.defaultRecord('trade'),pair:'GBPJPY',status:'Offen'};
 const base={...rt.defaultRecord('trade'),pair:'CADJPY',status:'Offen'};
 rt.state.records=[calendar,open,watch,other,base];
 const view=(time,t=null)=>rt.eventRiskHtml(calendar,t,new Date(time).getTime());
 assert.match(view('2026-12-14T14:20'),/In 10 Min.*CAD · CPI m\/m/);
 assert.match(view('2026-12-14T14:30'),/Jetzt.*CAD · CPI m\/m/);
 const home=view('2026-12-14T14:40');
 assert.match(home,/Vor 10 Min.*CAD · CPI m\/m/);
 assert.equal(home.match(/CPI m\/m/g).length,1);
 const past=home.split('Heute · vergangene Termine')[1];
 for(const pair of ['USDCAD','GBPCAD','CADJPY'])assert(past.includes(pair));
 assert.doesNotMatch(past,/GBPJPY|event-six/);
 const idea=view('2026-12-14T14:40',open);
 assert.match(idea,/Later 15/);
 assert.match(idea,/Later 16/);
 assert.match(idea,/Later 17/);
 assert.doesNotMatch(idea,/Later 18/);
 assert.match(idea,/CPI m\/m/);
 assert.match(view('2026-12-14T23:59:59'),/CPI m\/m/);
 assert.equal(view('2026-12-15T00:00'),'');
 select(m);
}
// Render rates with missing metadata and retain real calculation blockers.
for(const code of ['EUR','USD','CHF'])m.currencies[code]={bankRate:'3',pricing3m:'10',pricing12m:'20',pricingChange:'5',pricingChangeHorizon:'12M',yield2:'2',yield2Prev:'1.9',yield2Prev2:'1.8',real:'1'};
for(const pair of ['EURUSD','USDCHF']){
 const html=rt.pairRatesMatrixHtml(m,m.pairs.find(p=>p.pair===pair));
 assert(!/indikativ|datenqualität|qualitätswarn|metadaten/i.test(html));
 assert(html.includes('0.0 bp'));
}
{
 const sample=clone(m),p=sample.pairs.find(p=>p.pair==='EURUSD');
 sample.carry={day:sample.date,values:{EURUSD:-35}};
 sample.currencies.EUR.yield2='2.12';
 rt.pairScreen.query='EURUSD';
 const screen=rt.pairScreenTable(sample);
 assert.match(screen,/2Y Δ 1W[^>]*><span[^>]*>\+12.0 bp/);
 assert.match(screen,/Carry"><span[^>]*>-35.0 bp/);
 rt.pairScreen.comparison='meeting';
 assert.match(rt.pairScreenTable(sample),/Nächste Sitzung · Δ 1W/);
 rt.pairScreen.comparison='yield';
 delete sample.currencies.USD.yield2Prev;
 delete sample.carry;
 assert.match(rt.pairScreenTable(sample),/2Y Δ 1W">–<\/td>\s*<td data-label="Carry">–/);
 rt.pairScreen.query='';
 sample.currencies.EUR.pricingChangeHorizon='3M';
 p.repriceOverrideValue='-6.5';
 p.repriceOverrideReason='Test <Grund>';
 const entry=clone(sample);
 sample.currencies.EUR.pricing3m='99';
 const trade=rt.views.tradeFundamentals({pair:p.pair,ratesEntry:{at:sample.date,source:entry,pair:p.pair}},sample);
 assert.match(trade,/Stand bei Trade-Eröffnung/);
 assert.doesNotMatch(trade,/89.0 bp/);
 for(const html of [trade,rt.pairRatesMatrixHtml(entry,p)]){
  assert.equal(html.match(/class="matrix-item"/g).length,6);
  assert.match(html,/-6.5 bp · Manuell begründet/);
  assert.match(html,/Test &lt;Grund&gt;/);
  assert.match(html,/0.0 bp/);
  assert.equal(html.match(/2Y-Repricing vs. 2W/g).length,1);
  assert(html.indexOf('Weitere Rates-Details')<html.indexOf('2Y-Repricing vs. 2W'));
  assert.match(html,/Erwartetes Leitzins-Differential 12M/);
 }
}
// A comparison is scoped to its analysis and uses the same Base-minus-Quote data as the screener.
{
 const sample=clone(m);
 sample.id='comparison';
 const eur=sample.pairs.find(p=>p.pair==='EURUSD'),usd=sample.pairs.find(p=>p.pair==='USDCHF');
 eur.direction='Long Bias';
 usd.direction='Short Bias';
 eur.thesis='<b>untrusted</b>';
 sample.currencies.EUR.pricingChange='7';
 sample.currencies.EUR.yield2='2.1';
 sample.currencies.CHF.pricing3mNote='3M-Näherung';
 sample.carry={day:sample.date,values:{EURUSD:0,USDCHF:-20}};
 const before=clone(sample);
 rt.chooseComparison(sample,0,'EURUSD');
 rt.chooseComparison(sample,1,'EURUSD');
 rt.chooseComparison(sample,2,'INVALID');
 assert.doesNotMatch(rt.comparisonBody(sample),/<table/);
 rt.chooseComparison(sample,1,'USDCHF');
 let html=rt.comparisonBody(sample);
 assert.match(html,/USD · mehrfach Short/);
 assert.match(html,/\+2.0 bp/);
 assert.match(html,/\+10.0 bp/);
 assert.match(html,/Carry<\/th><td><span class="">0.0 bp<\/span><\/td><td><span class="pricing-negative">-20.0 bp/);
 assert.match(html,/3M-Näherung/);
 assert.match(html,/&lt;b&gt;untrusted/);
 assert.doesNotMatch(html,/<b>untrusted/);
 assert.deepEqual(sample,before);
 assert.doesNotMatch(rt.comparisonBody({...sample,id:'other'}),/<table/);
 rt.chooseComparison(sample,2,'EURCHF');
 usd.direction='Long Bias';
 html=rt.comparisonBody(sample);
 assert.equal(html.match(/data-pair-tab=/g).length,3);
 assert.match(html,/USD · gegenläufig/);
 usd.direction='Neutral';
 sample.currencies.USD.pricingChangeHorizon='3M';
 delete sample.currencies.CHF.yield2Prev;
 html=rt.comparisonBody(sample);
 assert.doesNotMatch(html,/compare-overlap/);
 assert.match(html,/Relatives Repricing<\/th><td>Nicht berechnet/);
 assert.match(html,/2Y Δ 1W<\/th><td>[^]*?<\/td><td>–<\/td>/);
 rt.chooseComparison(sample,1,'');
 assert.equal(rt.comparisonBody(sample).match(/data-pair-tab=/g).length,2);
}
assert(!/indikativ/i.test(rt.pairScreenRates({value:5,horizon:'12M',indicative:true,source:'auto'})));
m.currencies.USD.pricingChangeHorizon='3M';
assert(rt.pairRatesMatrixHtml(m,m.pairs.find(p=>p.pair==='EURUSD')).includes('Nicht berechnet'));
m.currencies.USD.pricingChangeHorizon='12M';
const preserved=JSON.stringify(m.currencies);
rt.pairRatesMatrixHtml(m,m.pairs.find(p=>p.pair==='USDCHF'));
assert.equal(JSON.stringify(m.currencies),preserved);
assert.equal(m.pairs.length,28);assert(m.pairs.every(p=>p.status==='Ungeprüft'&&!p.direction&&!p.confidence));
const eur=m.pairs.find(p=>p.pair==='EURUSD'),gbp=m.pairs.find(p=>p.pair==='GBPUSD'),chf=m.pairs.find(p=>p.pair==='USDCHF'),aud=m.pairs.find(p=>p.pair==='AUDNZD');
for(const p of [eur,gbp,chf,aud]){p.status='Watchlist';p.direction='Long Bias';p.checks={test:'done'};}
m.currencies.USD={bankRate:'4',asOf:'2026-09-09T10:00'};
rt.handleBound({dataset:{bind:'currencies.USD.bankRate'},value:'4.5',type:'number'});
for(const p of [eur,gbp,chf])assert(rt.pairNeedsReview(m,p));
assert(!rt.pairNeedsReview(m,aud));assert.equal(eur.status,'Watchlist');assert.equal(eur.checks.test,'done');
const oldBasis=eur.reviewBasis;rt.handlePairCheck({dataset:{pairCheck:eur.id+'.another'},checked:true});assert.equal(eur.reviewBasis,oldBasis);assert(rt.pairNeedsReview(m,eur),'Ticking one check cannot silently acknowledge all changes');
await rt.dispatch('pair-basis-confirm',{dataset:{pairId:eur.id}});assert(!rt.pairNeedsReview(m,eur));assert(rt.pairNeedsReview(m,gbp));
rt.handleBound({dataset:{bind:'currencies.USD.bankRate'},value:'4.5',type:'number'});assert(!rt.pairNeedsReview(m,eur),'Same value is not a change');
rt.state.tab='currencies';rt.renderMacro(m);assert(!rt.pairNeedsReview(m,eur),'Rendered currency defaults do not create false alarms');
rt.handleBound({dataset:{bind:'currencies.USD.asOf'},value:'2026-09-10T10:00',type:'datetime-local'});assert(rt.pairNeedsReview(m,eur),'Metadata update also triggers review');
rt.pairScreen.filter='Watchlist';assert.equal(rt.pairScreenRows(m).length,4);
chf.status='Verworfen';rt.pairScreen.filter='Verworfen';assert.equal(rt.pairScreenRows(m)[0].p.pair,'USDCHF');
rt.pairScreen.filter='Ungeprüft';assert.equal(rt.pairScreenRows(m).length,24);rt.pairScreen.filter='Alle';
m.events=[{id:'usd-cpi',title:'CPI',at:'2026-09-11T14:30',currency:'USD',impact:'High',forecast:'2.5',actual:'',plan:'Watch reaction'},{id:'aud-jobs',title:'Jobs AU',at:'2026-09-11T03:30',currency:'AUD',impact:'High'},{id:'global',title:'Global risk',at:'2026-09-12T09:00',currency:'Global',impact:'Medium'}];
eur.catalystEventId='usd-cpi';eur.nextEvent='My independent interpretation';
assert.equal(rt.selectedPairEvent(m,eur).title,'CPI');assert(!rt.relevantPairEvents(m,eur).some(e=>e.id==='aud-jobs'));
assert(rt.pairEventPicker(m,eur).includes('CPI'));
m.events[0].title='CPI revised';assert.equal(rt.selectedPairEvent(m,eur).title,'CPI revised');assert.equal(rt.pairScreenData(m,eur).event.e.title,'CPI revised');
const t=rt.pairTradeRecord(m,eur);assert.equal(t.events.length,2);assert.equal(t.fields.nextEvent,'My independent interpretation');assert(rt.tradeCatalystSummary(t).includes('CPI revised'));
const snapshot=JSON.stringify(t.macroSnapshot),tradeEvent=t.events.find(e=>e.sourceEvent==='usd-cpi');
select(t);m.events[0].at='2026-09-11T15:00';assert.equal(tradeEvent.at,'2026-09-11T14:30','Original update must not mutate trade snapshot');assert.equal(rt.tradeEventChanges(t).length,1);
t.events.push({id:'manual',title:'Manual event',at:'2026-09-12T12:00'});
rt.syncNodes.push({checked:true,dataset:{eventSync:'usd-cpi'}});rt.syncTradeEvents();assert.equal(t.events.find(e=>e.sourceEvent==='usd-cpi').at,'2026-09-11T15:00');assert.equal(t.events.length,3);assert.equal(rt.tradeEventChanges(t).length,0);assert.equal(JSON.stringify(t.macroSnapshot),snapshot);assert.equal(t.fields.nextEvent,'My independent interpretation');
rt.syncTradeEvents();assert.equal(t.events.length,3,'Repeated sync never duplicates');
t.events.find(e=>e.sourceEvent==='usd-cpi').plan='Local override';assert.equal(rt.tradeEventChanges(t).length,1);rt.syncNodes[0].checked=false;rt.syncTradeEvents();assert.equal(t.events.find(e=>e.sourceEvent==='usd-cpi').plan,'Local override');
m.events=m.events.filter(e=>e.id!=='usd-cpi');assert(rt.tradeEventSyncNotice(t).includes('nicht mehr vorhanden'));assert(rt.pairEventPicker(m,eur).includes('nicht mehr verfügbar'));
// Selected IDs survive daily copies and record duplication; day copies discard review acknowledgements.
m.events.push({id:'usd-cpi',title:'Restored CPI',at:'2026-09-11T15:00',currency:'USD',impact:'High'});
const next=rt.dailyMacroCopy(m,'2026-09-11');assert.notEqual(next.pairs.find(p=>p.pair==='EURUSD').catalystEventId,'usd-cpi');assert.equal(rt.selectedPairEvent(next,next.pairs.find(p=>p.pair==='EURUSD')).title,'Restored CPI');assert(!next.pairs.find(p=>p.pair==='EURUSD').reviewBasis);
const duplicate=clone(t);rt.rekeyCopiedEvents(duplicate);assert(duplicate.events.some(e=>e.id===duplicate.catalystEventId));
await rt.saveNow();assert.equal(rt.storage.records.get(m.id).pairs.find(p=>p.pair==='EURUSD').reviewBasis,eur.reviewBasis);
await rt.performImport({records:[clone(m),clone(t)],assets:[]},'merge');const importedM=rt.state.records[2],importedT=rt.state.records[3];assert.equal(importedT.macroId,importedM.id);assert(importedT.events.filter(e=>e.sourceMacro).every(e=>e.sourceMacro===importedM.id));
console.log('PASS: pair freshness, explicit acknowledgement, no false alarms, all filters/defaults, shared catalysts, controlled sync, free notes, frozen snapshots, daily copy links and import persistence.');
})().catch(e=>{console.error(e);process.exitCode=1});
