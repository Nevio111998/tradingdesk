const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const version=JSON.parse(read('build-info.json')).version;
const ctx=vm.createContext({window:{},Intl});vm.runInContext(read('analytics.v'+version+'.js'),ctx);const A=ctx.window.FXAnalytics;
const trade=(id,r,status='Geschlossen')=>({id,kind:'trade',pair:'EURUSD',direction:'Long',status,closedAt:'2026-09-'+String(10+Number(id)).padStart(2,'0')+'T12:00',realizedR:r,fields:{},factors:{edgefinder:'Bestätigt',rates:'Bestätigt'}});
const rows=[trade(1,'2'),trade(2,'-1'),trade(3,'0'),trade(4,''),trade(5,' '),trade(6,'invalid'),trade(7,'100','Verworfen'),trade(8,'50','Offen')];
const original=JSON.stringify(rows);const selected=A.select(rows,{}),s=A.stats(selected.closed);
assert.equal(s.n,3);assert.equal(s.missing,3);assert.equal(s.sum,1);assert.equal(s.avg,1/3);assert(Math.abs(s.winRate-100/3)<1e-10);assert.equal(s.pf,2);assert.equal(s.flat,1);assert.equal(selected.open,1);assert.equal(selected.rejected.length,1);
assert.equal(A.stats([]).avg,null);assert.equal(A.stats([trade(1,0)]).pf,null);assert.equal(A.stats([trade(1,2)]).pf,null);assert.equal(A.stats([trade(1,-2)]).pf,0);
assert.equal(A.series([trade(1,2),trade(2,-1),trade(3,-2),trade(4,4)]).drawdown,3);
assert.equal(A.series([trade(1,-2)]).drawdown,2);
assert.equal(A.series([{...trade(1,10),closedAt:''}]).points.length,0);
{
 const dated=Array.from({length:21},(_,i)=>({...trade(i+1,i-10),closedAt:'2026-09-'+String(i+1).padStart(2,'0')+'T12:00'})).reverse();
 const before=JSON.stringify(dated);
 const curve=A.series(dated),summary=A.performancePeriods(curve.points);
 assert.equal(summary.all.n,21);
 assert.equal(summary.all.median,0);
 assert.equal(summary.all.withoutBest,-0.5);
 assert.equal(summary.recent.sum,55);
 assert.equal(summary.previous.sum,-45);
 assert.equal(summary.previous.median,-4.5);
 assert.equal(summary.longestWin,10);
 assert.equal(summary.longestLoss,10);
 assert.equal(summary.run,10);
 assert.equal(A.performancePeriods(curve.points.slice(0,19)).previous,null);
 assert.equal(A.performancePeriods(curve.points.slice(0,20)).previous.n,10);
 assert.equal(A.performancePeriods([]).all.median,null);
 assert.equal(A.performancePeriods([curve.points[0]]).all.withoutBest,null);
 const ties=A.performancePeriods([2,2,0,-1,-2,0,-1].map(r=>({r,date:'2026-01-01'})));
 assert.equal(ties.longestLoss,2);
 assert.equal(ties.run,-1);
 assert.equal(ties.all.withoutBest,-2/6);
 assert.equal(A.performancePeriods(curve.points.slice(0,11)).run,0);
 const mixed=[{...trade(1,3),closedAt:'2026-09-30T22:30:00Z'},trade(2,0),trade(3,''),{...trade(4,14),closedAt:''},trade(5,2,'Offen')];
 const monthly=A.performancePeriods(A.series(A.select(mixed).closed).points);
 assert.deepEqual(Array.from(monthly.months,x=>[x.month,x.sum]),[['2026-10',3],['2026-09',0]]);
 assert.match(A.render(mixed),/2 von 4 geschlossenen Trades der Auswahl/);
 const filtered=A.render(mixed,{from:'2026-10-01'});
 assert.match(filtered,/1 von 1 geschlossenen Trades der Auswahl/);
 assert.match(filtered,/Auswertung filtern · 1 aktiv/);
 assert.doesNotMatch(filtered,/10 davor/);
 assert.match(A.render(dated),/10 davor/);
 assert.equal(JSON.stringify(dated),before);
}
{
 assert.equal(A.winInterval({n:0,wins:0}),null);
 const half=A.winInterval({n:10,wins:5});
 assert(Math.abs(half.low-23.659309)<0.00001);
 assert(Math.abs(half.high-76.340691)<0.00001);
 assert.equal(A.winInterval({n:1,wins:0}).low,0);
 assert.equal(A.winInterval({n:1,wins:1}).high,100);
 assert(A.winInterval({n:100,wins:50}).low>half.low);
 assert.deepEqual([0,1,4,5,19,20].map(A.sampleLabel),['Keine Ergebnisse','Sehr kleine Gruppe','Sehr kleine Gruppe','Kleine Gruppe','Kleine Gruppe','']);
 const subset=[trade(1,2),trade(2,2),trade(3,-1),trade(4,0),trade(5,'')];
 const effect=A.singleTradeEffect(subset);
 assert.equal(effect.withoutBest,1/3);
 assert.equal(effect.withoutWorst,4/3);
 assert.equal(A.singleTradeEffect([trade(1,0),trade(2,null)]),null);
 const data=[...subset,{...trade(6,10),pair:'GBPUSD'},trade(7,-10,'Offen'),trade(8,100,'Verworfen')];
 const frozen=JSON.stringify(data);
 const html=A.render(data,{pair:'EURUSD'});
 assert.match(html,/Stichprobe · 4 von 5 Trades mit R · Sehr kleine Gruppe/);
 assert.match(html,/Trefferquote · 2 von 4 gewonnen/);
 assert.match(html,/95%-Konfidenzintervall · 15.0–85.0 %/);
 assert.match(html,/Ohne besten Trade<\/dt><dd>\+0.33 R/);
 assert.match(html,/Ohne schlechtesten Trade<\/dt><dd>\+1.33 R/);
 assert.equal(JSON.stringify(data),frozen);
 assert.match(A.render([trade(1,3),trade(2,-1)]),/Ohne den besten Trade ist der Schnitt nicht mehr positiv/);
 assert.match(A.render([trade(1,1),trade(2,-3)]),/Ohne den schlechtesten Trade ist der Schnitt nicht mehr negativ/);
 assert.doesNotMatch(A.render([trade(1,'')]),/95%-Konfidenzintervall|NaN|Infinity/);
}
const curvePanel=A.homeEquity([trade(3,3),trade(1,-2),trade(2,-1),trade(4,'')]);
assert.match(curvePanel,/3 von 4 geschlossenen Trades/);
assert.match(curvePanel,/Aktueller Drawdown<\/div><strong>0.00 R/);
assert.match(curvePanel,/Maximaler Drawdown<\/div><strong>-3.00 R/);
assert.match(A.homeEquity([trade(1,-2)]),/Aktueller Drawdown<\/div><strong>-2.00 R/);
assert.doesNotMatch(A.homeEquity([]),/<svg|0.00 R/);
assert.equal(A.day('2026-09-29T23:30:00Z'),'2026-09-30');assert.equal(A.day('2026-02-30'),'');
assert.equal(A.select(rows,{from:'2026-09-12',to:'2026-09-12'}).closed.length,1);
assert.equal(A.select(rows,{from:'2026-09-13',to:'2026-09-12'}).invalidRange,true);
assert.equal(A.select(rows,{pair:'USDCHF'}).closed.length,0);
assert.equal(A.select(rows,{direction:'Short'}).closed.length,0);
assert.equal(A.select([{...trade(1,1),closedAt:''}],{from:'2026-01-01'}).closed.length,0);
assert.equal(A.select([{...trade(1,1),closedAt:''}],{}).closed.length,1);
assert.equal(A.group(rows[0]),'Keine Daten (ohne passenden Bewertungsstand)');
const t={...trade(9,''),status:'Idee',closedAt:''};A.capture(t,'Idee','Offen','2026-09-10T10:00:00Z');assert.equal(A.group(t),'EdgeFinder + Rates bestätigen');
const frozen=JSON.stringify(t.analyticsEntry);t.factors.rates='Widerspricht';A.capture(t,'Offen','Geschlossen','2026-09-11T10:00:00Z');assert.equal(JSON.stringify(t.analyticsEntry),frozen);assert.equal(A.group(t),'EdgeFinder + Rates bestätigen');
t.direction='Short';assert.equal(A.entry(t),null);t.direction='Long';t.pair='USDCHF';assert.equal(A.entry(t),null);
const old=trade(1,2);A.capture(old,'Geschlossen','Offen','2026-09-10T10:00:00Z');assert(!old.analyticsEntry);A.capture(old,'Watchlist','Offen','2026-09-10T10:00:00Z');assert(!old.analyticsEntry);
const legacy={...trade(1,''),closedAt:''};A.capture(legacy,'Offen','Geschlossen','2026-09-10T10:00:00Z');assert(!legacy.analyticsEntry);
const noFactors={...trade(1,''),closedAt:'',factors:{}};A.capture(noFactors,'Idee','Offen','2026-09-10T10:00:00Z');assert.equal(A.group(noFactors),'Keine Daten (Bewertung unvollständig)');
const html=A.render([...rows,{...trade(10,''),status:'Verworfen',notes:'<img src=x onerror=alert(1)>',fields:{rejectionReason:'<script>bad</script>'}}],{});assert(!html.includes('<img src=x'));assert(html.includes('&lt;script&gt;'));assert(html.includes('3 ohne Ergebnis'));assert.equal(JSON.stringify(rows),original,'Analytics never changes saved records');
{
 const sample=[
  {...trade(1,1),bestR:2,worstR:-0.5},
  {...trade(2,-1),bestR:0,worstR:-1},
  {...trade(3,0),bestR:1,worstR:0},
  {...trade(4,''),bestR:'',worstR:''},
  {...trade(5,2),bestR:1,worstR:0.3},
  {...trade(6,0,'Offen'),bestR:100,worstR:-50},
 ];
 assert.equal(A.excursions(sample[4]).issues.length,2);
 assert.equal(A.excursions(sample[3]).mae,null);
 assert.equal(A.excursions(sample[2]).mae,0);
 assert.equal(A.excursions({...sample[1],worstR:-0.9}).mae,null);
 assert.equal(A.excursions({...sample[0],bestR:-1}).mae,-0.5);
 assert.equal(A.excursions({...sample[1],worstR:-1.2}).mae,-1.2);
 const view=A.render(sample).split('Geschlossene Trades nach realisiertem Ergebnis')[1].split('</table>')[0];
 assert.match(view,/Alle<\/th><td>5<\/td><td>\+1.00 R/);
 assert.match(view,/-0.50 R/);
 assert.equal((view.match(/3 von 5/g)||[]).length,2);
 assert.match(view,/Break-even/);
 assert.match(A.render(sample,{pair:'EURUSD'}),/Trades mit widersprüchlichen Angaben · 1/);
 assert.doesNotMatch(A.render(sample,{pair:'USDCHF'}),/3 von 5/);
}
const review=A.render([
 {...trade(1,0),bestR:1.4},{...trade(2,-1),bestR:1},{...trade(3,1),bestR:2},
 {...trade(4,''),bestR:1},{...trade(5,0.5),bestR:0.8},trade(6,-1),
 {...trade(7,2),bestR:1},{...trade(8,0,'Offen'),bestR:1.5}
],{});
assert(review.includes('Bestes R bei 6 von 7 geschlossenen Trades erfasst. Davon erreichten 5 mindestens +1 R.'));
assert(review.includes('1 Gewinn · 1 Break-even · 1 Verlust'));
assert(review.includes('1.47 R</strong>'));
assert(review.includes('Bei 2 Trades fehlt'));
assert(A.render([]).includes('Die Auswertung beginnt'));
{
 const position=(id,pair,direction,sl)=>({...trade(id,'','Offen'),pair,direction,riskCurrency:'CHF',
  fields:{entry:'100',stop:direction==='Long'?'98':'102',riskPercent:'1',account:'10000',reviewSlCurrentStop:sl}});
 const left=position(1,'GBPJPY','Long','99'),right=position(2,'EURGBP','Short','100');
 const opposite=position(3,'GBPCAD','Short','103'),idea={...position(4,'GBPNZD','Long','103'),status:'Watchlist'};
 const positions=[left,right,opposite,idea,trade(5,'1'),trade(6,'','Verworfen')];
 const before=JSON.stringify(positions);
 const book=A.riskBook(positions,'CHF');
 assert.equal(book.initial.pct,3);assert.equal(book.remaining.pct,2);
 assert.equal(book.initial.amounts.get('CHF'),300);assert.equal(book.remaining.amounts.get('CHF'),200);
 assert.equal(book.wider,1);assert.equal(book.assumed,0);
 const gbp=book.sides.filter(s=>s.code==='GBP');
 assert.equal(gbp[0].initial.pct,2);assert.equal(gbp[0].remaining.pct,0.5);
 assert.equal(gbp[1].initial.pct,1);assert.equal(gbp[1].remaining.pct,1.5);
 assert.equal(A.riskBook(positions,'CHF',left).initial.pct,3);
 assert.equal(A.riskBook(positions,'CHF',idea).remaining.pct,3);
 assert.match(A.tradeRisk(positions,idea,'CHF'),/GBP Long · 2 → 3 Positionen/);
 assert.match(A.tradeRisk(positions,idea,'CHF'),/Rest 0.50 % → 1.50 %/);
 assert.match(A.homeRisk(positions,'CHF'),/GBP Long × 2/);
 assert.match(A.openExposure(positions,'CHF'),/200.00 CHF → 50.00 CHF/);
 assert.equal(JSON.stringify(positions),before);
 for(const [side,active,expected] of [['Long','101',0],['Short','99',0],['Short','101',0.5],['Long','97',1.5],['Long','',1],['Short','0',null],['Short','abc',null]]){
  const p=A.positionRisk(position(7,'USDCHF',side,active),'CHF');
  assert.equal(p.remaining,expected);assert.equal(p.assumed,active==='');
 }
 const missing=position(8,'bad','Long','');
 missing.fields.stop='105';
 const invalid=A.riskBook([left,missing],'CHF');
 assert.equal(invalid.remaining.pct,null);assert.equal(invalid.missing,1);assert.equal(invalid.initial.pct,2);
 missing.fields.riskPercent='';
 assert.equal(A.riskBook([left,missing],'CHF').initial.pct,null);
 const mixed={...right,riskCurrency:'EUR'};
 const totals=A.riskBook([left,mixed],'CHF').initial;
 assert.equal(totals.amounts.get('EUR'),100);assert.equal(totals.amounts.get('CHF'),100);
 mixed.fields={...mixed.fields,account:''};
 assert.match(A.homeRisk([left,mixed],'CHF'),/Betrag offen · 1\/2/);
 assert.equal(A.homeRisk([idea],'CHF'),'');
 assert.equal(A.tradeRisk(positions,trade(5,'1'),'CHF'),'');
 console.log('PASS: stop risk, BE, wider stops, missing data, currency separation, two legs, planned and open trades.');
}
// Exercise the actual core lifecycle, not just the standalone functions.
const nodes=new Map(),element=key=>{if(!nodes.has(key))nodes.set(key,{innerHTML:'',textContent:'',addEventListener(){},classList:{toggle(){},remove(){}},getBoundingClientRect(){return {height:70}},focus(){},querySelector(){return null}});return nodes.get(key)};
const listeners={};const dbData=new Map();const db={transaction(){const tx={objectStore(){return {put(v){dbData.set(v.id||v.key,JSON.parse(JSON.stringify(v)))}}}};queueMicrotask(()=>tx.oncomplete?.());return tx}};
const c=vm.createContext({window:{scrollTo(){},addEventListener(){}},document:{querySelector:element,querySelectorAll:()=>[],addEventListener:(k,v)=>listeners[k]=v,documentElement:{style:{setProperty(){}}}},localStorage:{getItem:()=>null},Intl,console,setTimeout:()=>0,clearTimeout(){},URL});
vm.runInContext(read('data.base.v'+version+'.js'),c);vm.runInContext(read('analytics.v'+version+'.js'),c);
vm.runInContext(read('app.base.v'+version+'.js').replace(/init\(\);\n\}\)\(\);\n$/,'window.test={state,defaultRecord,handleBound,duplicateRecord,render,saveNow,installEvents,analyticsFilters,performImport,validateBackup};\n})();\n'),c);
const T=c.window.test,record=T.defaultRecord('trade');record.pair='EURUSD';record.factors={edgefinder:'Bestätigt',rates:'Widerspricht'};
{
 const existing=T.defaultRecord('trade'),candidate=T.defaultRecord('trade');
 existing.pair='GBPCAD';existing.status='Offen';existing.fields={riskPercent:'1',account:'10000',entry:'2',stop:'1.9'};
 candidate.pair='GBPJPY';candidate.fields={riskPercent:'1',entry:'195',stop:'194'};
 Object.assign(T.state,{route:'trade',tab:'execution',id:candidate.id,records:[existing,candidate]});
 T.render();
 assert.match(element('#view').innerHTML,/GBP Long · 1 → 2 Positionen/);
 T.handleBound({dataset:{bind:'fields.account'},value:'10000'});
 assert.equal(candidate.riskCurrency,'CHF');
 assert.match(element('#portfolio-preview').innerHTML,/100.00 CHF → 200.00 CHF/);
 T.handleBound({dataset:{bind:'status'},value:'Offen'});
 T.handleBound({dataset:{bind:'fields.reviewSlCurrentStop'},type:'number',value:'194.5'});
 assert.match(element('#portfolio-preview').innerHTML,/Rest 0.50 %/);
 T.handleBound({dataset:{bind:'fields.reviewSlCurrentStop'},type:'number',value:'195'});
 assert.match(element('#portfolio-preview').innerHTML,/Rest 0.00 %/);
 assert.equal(candidate.fields.stop,'194');
 T.handleBound({dataset:{bind:'settings.accountCurrency'},value:'USD'});
 assert.equal(existing.riskCurrency,'CHF');
 T.state.route='open';T.state.id=null;T.render();
 assert.match(element('#view').innerHTML,/GBP Long × 2 \(Rest 1.00 %\)/);
 assert.match(element('#view').innerHTML,/200.00 CHF → 100.00 CHF/);
 T.state.route='home';T.render();
 assert.match(element('#view').innerHTML,/Währungsrisiko ansehen/);
 T.state.records=[];T.state.settings.accountCurrency='CHF';
 console.log('PASS: portfolio preview, status change, live SL edits, original stop, account settings and Home.');
}
Object.assign(T.state,{records:[record],id:record.id,route:'trade',db});T.handleBound({dataset:{bind:'status'},value:'Offen'});assert(record.analyticsEntry);const at=record.analyticsEntry.capturedAt;
T.installEvents();
const changeFactor=value=>listeners.change({target:{value,dataset:{factor:'rates'},matches:s=>s==='[data-factor]',closest:()=>null}});
changeFactor('Bestätigt');
assert.doesNotMatch(element('#trade-factor-summary').innerHTML,/Widerspruch zwischen Faktoren/);
assert.equal(record.analyticsEntry.factors.rates,'Widerspricht');
changeFactor('Widerspricht');
assert.match(element('#trade-factor-summary').innerHTML,/Widerspruch zwischen Faktoren/);
T.state.tab='journal';T.render();
assert.match(element('#view').innerHTML,/data-bind="worstR"/);
assert.doesNotMatch(element('#view').innerHTML,/data-bind="exitReason"/);
record.factors.rates='Bestätigt';T.handleBound({dataset:{bind:'status'},value:'Geschlossen'});record.realizedR='-1';assert.equal(record.analyticsEntry.capturedAt,at);assert.equal(record.analyticsEntry.factors.rates,'Widerspricht');
T.state.tab='journal';T.render();
assert.match(element('#view').innerHTML,/Bestes zwischenzeitliches Ergebnis/);
T.handleBound({dataset:{bind:'bestR'},type:'number',value:'1.4'});
T.handleBound({dataset:{bind:'worstR'},type:'number',value:'-0.5'});
assert.match(element('#excursion-notice').innerHTML,/MAE muss/);
T.handleBound({dataset:{bind:'worstR'},type:'number',value:'-1.1'});
assert.equal(element('#excursion-notice').innerHTML,'');
T.handleBound({dataset:{bind:'exitReason'},value:'Break-even'});
const portfolio=A.openExposure([{pair:'EURUSD',direction:'Long'},{pair:'GBPUSD',direction:'Long'},{pair:'USDJPY',direction:'Short'}].map(t=>({...t,status:'Offen'})),'CHF');
assert(portfolio.includes('USD</th><td>0</td><td>3</td>'));
T.state.route='home';T.state.id=null;T.render();
assert.match(element('#view').innerHTML,/data-action="equity-point"/);
T.installEvents();
const clickAction=action=>listeners.click({preventDefault(){},target:{closest:selector=>selector==='[data-action]'?{dataset:{action,id:record.id}}:null}});
clickAction('equity-point');
assert.match(element('#modal').innerHTML,/EURUSD/);
assert.match(element('#modal').innerHTML,/Kumuliert/);
clickAction('equity-journal');
assert.equal(T.state.tab,'journal');assert.equal(T.state.id,record.id);
T.state.route='analytics';T.state.id=null;T.render();assert(element('#view').innerHTML.includes('EdgeFinder bestätigt, Rates widersprechen'));
T.installEvents();listeners.change({target:{dataset:{analyticsFilter:'pair'},value:'USDCHF'}});assert.equal(T.analyticsFilters.pair,'USDCHF');for(const key of ['confidence','longCurrency','shortCurrency','edgefinder','rates','narrative','risk']){listeners.change({target:{dataset:{analyticsFilter:key},value:key==='confidence'?'High':'Keine Daten'}});assert(T.analyticsFilters[key]);}listeners.click({target:{closest:selector=>selector==='[data-analytics-reset]'?{}:null}});assert(Object.values(T.analyticsFilters).every(v=>v===''));assert(element('#view').innerHTML.includes('EdgeFinder bestätigt, Rates widersprechen'));
record.fields.reviewSlCurrentStop='1.2';T.state.route='trade';T.state.id=record.id;T.duplicateRecord();const copy=T.state.records.find(r=>r.id!==record.id);assert.equal(copy.fields.reviewSlCurrentStop,undefined);assert.equal(record.fields.reviewSlCurrentStop,'1.2');assert.equal(copy.bestR,undefined);assert.equal(copy.worstR,undefined);assert.equal(copy.exitReason,undefined);assert(!copy.analyticsEntry);assert(!copy.analyticsRejectedAt);assert.equal(record.analyticsEntry.capturedAt,at);
(async()=>{await T.saveNow();assert.equal(dbData.get(record.id).analyticsEntry.capturedAt,at);assert(!dbData.get(copy.id).analyticsEntry);const backup={format:'fx-edgefinder-companion-backup',version:1,records:[JSON.parse(JSON.stringify(record))],assets:[]};T.validateBackup(backup);await T.performImport(backup,'merge');const imported=T.state.records.find(r=>r.id!==record.id&&r.analyticsEntry);assert(imported);assert.equal(imported.bestR,'1.4');assert.equal(imported.worstR,'-1.1');assert.equal(imported.exitReason,'Break-even');assert.equal(JSON.stringify(imported.analyticsEntry),JSON.stringify(record.analyticsEntry));console.log('PASS: analytics metrics, missing/zero values, dates, exclusions, snapshots, legacy/reopen/duplicate behavior, filters, persistence and escaping.');})().catch(e=>{console.error(e);process.exitCode=1});
