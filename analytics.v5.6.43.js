/* Read-only journal analytics; no market feed and no inferred historical ratings. */
'use strict';
(function(root){
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=x=>typeof x==='number'?Number.isFinite(x)?x:null:typeof x==='string'&&x.trim()!==''&&Number.isFinite(Number(x))?Number(x):null;
 const pair=x=>String(x||'').toUpperCase().replace(/[^A-Z]/g,'');
 const factor=(t,k)=>t.factors?.[k]??(k==='edgefinder'?t.factors?.edge:undefined)??'Unbewertet';
 const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x.slice(0,10)+'T12:00:00Z').toISOString().slice(0,10)===x.slice(0,10);
 function day(x){if(!validDate(x))return '';if(/(?:Z|[+-]\d\d:\d\d)$/.test(x)){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(x));return ['year','month','day'].map(k=>p.find(v=>v.type===k).value).join('-')}return x.slice(0,10)}
 const NO_DATA='Keine Daten';
 const CURRENCIES=['USD','EUR','GBP','JPY','AUD','NZD','CAD','CHF'];
 const FACTORS={edgefinder:'EdgeFinder',rates:'Rates',narrative:'Market Driver',risk:'Risk'};
 const RATINGS=['Bestätigt','Neutral','Widerspricht'];
 const FILTER_KEYS=['pair','direction','from','to','confidence','riskRegime','longCurrency','shortCurrency',...Object.keys(FACTORS)];
 const emptyFilters=()=>Object.fromEntries(FILTER_KEYS.map(k=>[k,'']));
 const text=x=>typeof x==='string'&&x.trim()?x.trim():null;
 // Only fields already held by the trade are frozen. No reads from a live analysis.
 function fundamentals(t){
  const f=t.fields||{},base2y=number(f.yieldBase),quote2y=number(f.yieldQuote);
  return {
   edgePairScore:number(f.edgePairScore),
   base2y,quote2y,spread2yBp:base2y!==null&&quote2y!==null?(base2y-quote2y)*100:null,
   previousSpread2yBp:number(f.yieldPrev),previousSpread2y2wBp:number(f.yieldPrev2),
   marketDriver:text(f.driverMain),riskRegime:text(f.riskRegime),riskEvidence:text(f.riskEvidence)
  };
 }
 function exposure(t){
  const symbol=pair(t.pair),base=symbol.slice(0,3),quote=symbol.slice(3);
  if(symbol.length!==6||!CURRENCIES.includes(base)||!CURRENCIES.includes(quote)||base===quote||!['Long','Short'].includes(t.direction))return {longCurrency:NO_DATA,shortCurrency:NO_DATA};
  return t.direction==='Long'?{longCurrency:base,shortCurrency:quote}:{longCurrency:quote,shortCurrency:base};
 }
 // The loss is measured from entry at the recorded stop, never from a live quote.
 function positionRisk(t,accountCurrency,planned=false){
  const f=t.fields||{},pct=number(f.riskPercent),account=number(f.account);
  const entry=number(f.entry),stop=number(f.stop);
  const sign=t.direction==='Long'?1:t.direction==='Short'?-1:0;
  const supplied=!planned && f.reviewSlCurrentStop!=null && String(f.reviewSlCurrentStop).trim()!=='';
  const active=supplied?number(f.reviewSlCurrentStop):stop;
  const initial=pct>0?pct:null;
  const distance=entry>0&&stop>0?sign*(entry-stop):null;
  const factor=distance>0&&active>0?Math.max(0,sign*(entry-active)/distance):null;
  const remaining=initial!==null&&factor!==null&&Number.isFinite(initial*factor)?initial*factor:null;
  const currency=t.riskCurrency||accountCurrency;
  const capital=account>0&&CURRENCIES.includes(currency)?account:null;
  return {...exposure(t),initial,remaining,capital,currency,assumed:!planned&&!supplied&&remaining!==null,
   wider:factor>1,legacy:capital!==null&&!t.riskCurrency&&!planned};
 }
 function riskSum(rows,key){
  const known=rows.filter(row=>row[key]!==null),amounts=new Map();
  let moneyCount=0;
  for(const row of known){
   if(!row.capital)continue;
   const amount=row.capital*(row[key]/100);
   if(!Number.isFinite(amount))continue;
   amounts.set(row.currency,(amounts.get(row.currency)||0)+amount);
   moneyCount++;
  }
  const pct=known.reduce((sum,row)=>sum+row[key],0);
  return {count:rows.length,known:known.length,pct:known.length===rows.length&&Number.isFinite(pct)?pct:null,amounts,moneyCount};
 }
 function riskBook(trades,accountCurrency,idea=null){
  const rows=trades.filter(t=>t.status==='Offen'&&(!t.kind||t.kind==='trade')).map(t=>positionRisk(t,accountCurrency));
  if(idea&&!['Offen','Geschlossen','Verworfen'].includes(idea.status))rows.push(positionRisk(idea,accountCurrency,true));
  const sides=[];
  for(const code of CURRENCIES)for(const side of ['long','short']){
   const group=rows.filter(r=>r[side+'Currency']===code);
   if(group.length)sides.push({code,side,count:group.length,initial:riskSum(group,'initial'),remaining:riskSum(group,'remaining')});
  }
  return {rows,sides,initial:riskSum(rows,'initial'),remaining:riskSum(rows,'remaining'),
   missing:rows.filter(r=>r.longCurrency===NO_DATA).length,
   assumed:rows.filter(r=>r.assumed).length,wider:rows.filter(r=>r.wider).length};
 }
 function riskPct(total){
  if(total.pct===null)return 'offen ('+total.known+'/'+total.count+' erfasst)';
  return total.pct>0&&total.pct<0.005?'&lt;0.01 %':total.pct.toFixed(2)+' %';
 }
 function riskMoney(total){
  if(!total.count)return '';
  if(total.moneyCount!==total.count)return 'Betrag offen · '+total.moneyCount+'/'+total.count+' erfasst';
  return [...total.amounts].map(([currency,value])=>value.toFixed(2)+' '+currency).join(' + ');
 }
 function riskNotes(book){
  const notes=[];
  if(book.assumed)notes.push('Ursprünglicher SL angenommen bei '+book.assumed+' von '+book.rows.length+' Positionen.');
  if(book.wider)notes.push('SL weiter als geplant bei '+book.wider+' Position(en).');
  if(book.missing)notes.push(book.missing+' Position(en) ohne gültiges FX-Paar oder Richtung.');
  if(book.remaining.pct===null)notes.push('Für das Restrisiko bitte Risiko, Entry und Stops prüfen.');
  if(new Set(book.rows.filter(r=>r.capital).map(r=>r.currency)).size>1)notes.push('Mehrere Kontowährungen. Prozentwerte sind die Summe der Einzelrisiken, Beträge bleiben getrennt.');
  if(book.rows.some(r=>r.legacy))notes.push('Bei älteren Einträgen ohne Währung gilt die eingestellte Kontowährung.');
  return notes.join(' ');
 }
 function riskHeading(book){
  return '<div class="portfolio-numbers">'+[['Initialrisiko',book.initial],['Restrisiko ab Entry',book.remaining]].map(([label,total])=>
   '<div><span>'+label+'</span><strong>'+riskPct(total)+'</strong><small>'+riskMoney(total)+'</small></div>').join('')+'</div>';
 }
 function concentration(book){
  const repeated=book.sides.filter(s=>s.count>1);
  return repeated.length?'<div class="portfolio-warning">Gleiche Richtung · '+repeated.map(s=>
   s.code+' '+(s.side==='long'?'Long':'Short')+' × '+s.count+' (Rest '+riskPct(s.remaining)+')').join(' · ')+'</div>':'';
 }
 function homeRisk(trades,currency){
  const book=riskBook(trades,currency);
  if(!book.rows.length)return '';
  return '<div class="portfolio-home">'+riskHeading(book)+concentration(book)+
   '<p class="text-small">'+riskNotes(book)+'</p><button class="button button-outline" data-nav="open">Währungsrisiko ansehen</button></div>';
 }
 function openExposure(trades,currency){
  const book=riskBook(trades,currency);
  const amount=s=>s?riskPct(s.initial)+' → '+riskPct(s.remaining)+'<br><small>'+riskMoney(s.initial)+' → '+riskMoney(s.remaining)+'</small>':'–';
  const rows=CURRENCIES.map(code=>{
   const sides=book.sides.filter(s=>s.code===code);
   if(!sides.length)return '';
   const long=sides.find(s=>s.side==='long'),short=sides.find(s=>s.side==='short');
   return '<tr><th scope="row">'+code+'</th><td>'+(long?.count||0)+'</td><td>'+(short?.count||0)+'</td><td>'+amount(long)+'</td><td>'+amount(short)+'</td></tr>';
  }).filter(Boolean);
  return '<section class="card card-pad portfolio-card"><h2>Währungsexposure</h2>'+riskHeading(book)+concentration(book)+
   '<p class="text-small">'+riskNotes(book)+'</p>'+table(rows,'Alle offenen Positionen · Initialrisiko → Restrisiko',['Währung','Long','Short','Long · Initial → Rest','Short · Initial → Rest'])+
   '<p class="text-small">Jeder Trade zählt im Portfolio einmal und bei beiden Währungen jeweils vollständig. Die Währungszeilen lassen sich daher nicht addieren. Gegenpositionen bleiben getrennt.</p>'+
   '<p class="text-small">Summe der erfassten Risiko-Prozente auf den jeweiligen Kontoständen. Beträge je Kontowährung. Geschätzter Verlust ab Entry bei Ausführung am SL mit unveränderter Positionsgrösse. Offene Gewinne, Gebühren, Kurslücken und Slippage bleiben unberücksichtigt.</p></section>';
 }
 function tradeRisk(trades,t,currency){
  if(['Geschlossen','Verworfen'].includes(t.status))return '';
  if(t.status==='Offen'){
   const row=positionRisk(t,currency);
   return '<div class="portfolio-preview"><strong>Diese Position · Rest '+riskPct(riskSum([row],'remaining'))+'</strong><p class="text-small">'+
    (row.remaining===null?'Risiko, Entry und Stops prüfen.':row.assumed?'Ursprünglicher SL angenommen.':row.wider?'SL weiter als geplant.':'Ab Entry bis zum gesetzten SL, vor Kosten.')+'</p></div>';
  }
  const now=riskBook(trades,currency);
  if(!now.rows.length)return '';
  const next=riskBook(trades,currency,t),candidate=next.rows.at(-1);
  const overlap=now.sides.filter(s=>candidate[s.side+'Currency']===s.code);
  const warning=overlap.map(s=>{
   const future=next.sides.find(x=>x.code===s.code&&x.side===s.side);
   return '<div class="portfolio-warning">'+s.code+' '+(s.side==='long'?'Long':'Short')+' · '+s.count+' → '+future.count+' Positionen<br>Initial '+riskPct(s.initial)+' → '+riskPct(future.initial)+' · Rest '+riskPct(s.remaining)+' → '+riskPct(future.remaining)+'</div>';
  }).join('');
  return '<div class="portfolio-preview"><strong>Portfolio · jetzt → mit dieser Idee</strong>'+
   '<p>Initial '+riskPct(now.initial)+' → '+riskPct(next.initial)+'<br>Rest ab Entry '+riskPct(now.remaining)+' → '+riskPct(next.remaining)+'</p>'+
   '<p class="text-small">Restbetrag '+riskMoney(now.remaining)+' → '+riskMoney(next.remaining)+'</p>'+
   warning+'<p class="text-small">'+riskNotes(now)+(candidate.longCurrency===NO_DATA?' Paar oder Richtung der Idee fehlt.':'')+'</p></div>';
 }
 function confidence(t){const v=entry(t)?.confidence;return ['High','Medium','Low'].includes(v)?v:NO_DATA}
 function rating(t,k){const v=entry(t)?.factors?.[k];return RATINGS.includes(v)?v:NO_DATA}
 function detail(t,k){return entry(t)?.fundamentals?.[k]??null}
 function combination(t,keys){return keys.map(k=>FACTORS[k]+': '+rating(t,k)).join(' · ')}
 function signGroup(value){return value===null?NO_DATA:value>0?'Positiv':value<0?'Negativ':'Null'}
 function directional(t,value){return value===null||!['Long','Short'].includes(t.direction)?null:value*(t.direction==='Long'?1:-1)}
 // Use one Zurich wall-clock ordering for both offset timestamps and local inputs.
 function orderKey(t){
  const x=t.closedAt;if(!validDate(x))return '';
  if(/(?:Z|[+-]\d\d:\d\d)$/.test(x)){
   const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(x));
   const value=k=>parts.find(p=>p.type===k).value;
   return ['year','month','day'].map(value).join('-')+'T'+['hour','minute','second'].map(value).join(':');
  }
  return x.length===10?x+'T00:00:00':x.length===16?x+':00':x;
 }
 function capture(t,previous,next,at){
  if(t.kind!=='trade'||previous===next)return;
  // Existing open/closed records cannot acquire a retrospective entry snapshot.
  if(next==='Offen'&&!['Offen','Geschlossen'].includes(previous)&&!t.analyticsEntry&&!t.closedAt&&number(t.realizedR)===null){
   t.analyticsEntry={version:1,capturedAt:at,pair:pair(t.pair),direction:t.direction,confidence:t.fields?.confidence||'Unbewertet',factors:Object.fromEntries(['edgefinder','rates','narrative','risk'].map(k=>[k,factor(t,k)])),detailsVersion:2,fundamentals:fundamentals(t)};
  }
  if(next==='Verworfen'&&!t.analyticsRejectedAt)t.analyticsRejectedAt=at;
 }
 function entry(t){const s=t.analyticsEntry;return s?.version===1&&validDate(s.capturedAt)&&pair(s.pair)===pair(t.pair)&&s.direction===t.direction?s:null}
 function group(t){const s=entry(t);if(!s)return 'Keine Daten (ohne passenden Bewertungsstand)';const e=s.factors?.edgefinder,r=s.factors?.rates;if(e==='Bestätigt'&&r==='Bestätigt')return 'EdgeFinder + Rates bestätigen';if(e==='Bestätigt'&&r==='Widerspricht')return 'EdgeFinder bestätigt, Rates widersprechen';if(e==='Widerspricht')return 'EdgeFinder widerspricht';if(e==='Unbewertet'||r==='Unbewertet'||!e||!r||e==='Nicht verfügbar'||r==='Nicht verfügbar')return 'Keine Daten (Bewertung unvollständig)';return 'Neutral / andere Kombination'}
 function stats(rows){const values=rows.map(t=>number(t.realizedR)).filter(x=>x!==null);const wins=values.filter(x=>x>0),losses=values.filter(x=>x<0);const sum=values.reduce((a,b)=>a+b,0),gain=wins.reduce((a,b)=>a+b,0),loss=-losses.reduce((a,b)=>a+b,0);return {n:values.length,missing:rows.length-values.length,wins:wins.length,losses:losses.length,flat:values.filter(x=>x===0).length,sum,avg:values.length?sum/values.length:null,winRate:values.length?wins.length/values.length*100:null,pf:loss?gain/loss:null,gain,loss,avgWin:wins.length?gain/wins.length:null,avgLoss:losses.length?-loss/losses.length:null,expectancy:values.length?sum/values.length:null}}
 function series(rows){const sorted=rows.filter(t=>number(t.realizedR)!==null&&validDate(t.closedAt)).slice().sort((a,b)=>orderKey(a).localeCompare(orderKey(b))||String(a.id).localeCompare(String(b.id)));let total=0,peak=0,drawdown=0;const points=sorted.map(t=>{total+=number(t.realizedR);peak=Math.max(peak,total);drawdown=Math.max(drawdown,peak-total);return {id:t.id,date:day(t.closedAt),r:number(t.realizedR),total,drawdown:total-peak}});return {points,drawdown:points.length?drawdown:null}}
 const regimes=['Strong Risk-On','Risk-On','Neutral','Risk-Off','Strong Risk-Off'];
 function entryRegime(t){
  const value=detail(t,'riskRegime');
  return regimes.includes(value)?value:NO_DATA;
 }
 function select(records,f={}){
  const invalidRange=!!(f.from&&f.to&&f.from>f.to);
  const matches=t=>(!f.pair||pair(t.pair)===f.pair)&&(!f.direction||t.direction===f.direction)&&(!f.confidence||confidence(t)===f.confidence)&&(!f.riskRegime||entryRegime(t)===f.riskRegime)&&(!f.longCurrency||exposure(t).longCurrency===f.longCurrency)&&(!f.shortCurrency||exposure(t).shortCurrency===f.shortCurrency)&&Object.keys(FACTORS).every(k=>!f[k]||rating(t,k)===f[k]);
  const trades=records.filter(t=>t.kind==='trade'&&matches(t));
  const allClosed=trades.filter(t=>t.status==='Geschlossen');
  const closed=invalidRange?[]:allClosed.filter(t=>{const d=day(t.closedAt);return (!f.from||d&&d>=f.from)&&(!f.to||d&&d<=f.to)});
  const rejected=trades.filter(t=>t.status==='Verworfen');
  return {closed,rejected,open:trades.filter(t=>t.status==='Offen').length,undated:allClosed.filter(t=>!day(t.closedAt)).length,invalidRange};
 }
 const fmt=(x,n=2)=>x===null?NO_DATA:new Intl.NumberFormat('de-CH',{maximumFractionDigits:n,minimumFractionDigits:n}).format(x);
 const r=x=>x===null?NO_DATA:`${x>0?'+':''}${fmt(x)} R`;
 const card=(title,value,sub)=>`<div class="card stat-card"><div class="stat-label">${escape(title)}</div><div class="stat-value">${escape(value)}</div><div class="stat-foot">${escape(sub)}</div></div>`;
 const option=(v,l,current)=>`<option value="${escape(v)}"${v===current?' selected':''}>${escape(l)}</option>`;
 function homeEquity(closed){
  const curve=series(closed);
  const heading='<h2>Equity-Kurve in R</h2>';
  if(!curve.points.length)return '<section class="card card-pad">'+heading+chart(curve)+'</section>';
  const current=curve.points.at(-1).drawdown;
  const coverage=curve.points.length+' von '+closed.length+' geschlossenen Trades mit R und Schlussdatum';
  return `<section class="card card-pad"><div class="metric-result"><div class="review-cell"><div class="label">Aktueller Drawdown</div><strong>${r(current)}</strong></div><div class="review-cell"><div class="label">Maximaler Drawdown</div><strong>${r(-curve.drawdown || 0)}</strong></div></div><details><summary>Equity-Kurve in R</summary><p class="text-small">${coverage}</p>${chart(curve,'total',true)}</details></section>`;
 }
 function chart(s,mode='total',interactive=false){if(!s.points.length)return '<p class="text-small">Für den Verlauf fehlen abgeschlossene Trades mit Ergebnis und Schlussdatum.</p>';const values=[0,...s.points.map(p=>p[mode])],min=Math.min(0,...values),max=Math.max(0,...values),span=max-min||1;const y=v=>170-(v-min)/span*140;const points=values.map((v,i)=>`${50+i/(values.length-1)*680},${y(v)}`).join(' ');const markers=interactive?s.points.map((p,i)=>{
  const label=escape(p.date+' · '+r(p.r)+' · Gesamt '+r(p.total));
  const x=50+(i+1)/s.points.length*680;
  return `<a href="#trade-point" data-action="equity-point" data-id="${escape(p.id)}" aria-label="${label}"><title>${label}</title><circle cx="${x}" cy="${y(p.total)}" r="9" fill="transparent"/><circle cx="${x}" cy="${y(p.total)}" r="3" fill="var(--accent)"/></a>`;
 }).join(''):'';return `<svg class="analytics-chart" viewBox="0 0 780 205" role="${interactive?'group':'img'}" aria-label="${mode==='drawdown'?'Drawdown der R-Summe':'Kumuliertes realisiertes R'}, ${s.points.length} Trades; Endstand ${escape(r(values.at(-1)))}"><line x1="50" y1="${y(0)}" x2="730" y2="${y(0)}" class="analytics-zero"/><text x="4" y="${y(max)+4}">${fmt(max,1)} R</text>${min!==max?`<text x="4" y="${y(min)+4}">${fmt(min,1)} R</text>`:''}<polyline points="${points}" fill="none" class="analytics-line ${mode==='drawdown'?'analytics-dd':''}"/>${markers}<text x="50" y="199">Start</text><text x="730" y="199" text-anchor="end">${s.points.length} Abschlüsse</text></svg>`}
 function table(rows,caption,head){return `<div class="analytics-table-wrap"><table class="analytics-table"><caption>${escape(caption)}</caption><thead><tr>${head.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${head.length}">Noch keine passenden Einträge.</td></tr>`}</tbody></table></div>`}
 function grouped(rows,key,order=[]){
  const groups=new Map(order.map(k=>[k,[]]));
  for(const t of rows){const k=key(t);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)}
  return [...groups].sort(([a],[b])=>order.length?(order.includes(a)?order.indexOf(a):order.length)-(order.includes(b)?order.indexOf(b):order.length)||a.localeCompare(b):a.localeCompare(b));
 }
 // Two-sided 95% Wilson score interval for wins among all recorded results.
 // https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
 function winInterval(s){
  const {wins,n}=s;
  if(!n)return null;
  const z=1.959963984540054,p=wins/n,z2=z*z;
  const center=wins+z2/2,offset=z*Math.sqrt(n*p*(1-p)+z2/4);
  return {low:wins?100*(center-offset)/(n+z2):0,high:wins===n?100:100*(center+offset)/(n+z2)};
 }
 function sampleLabel(n){
  return !n?'Keine Ergebnisse':n<5?'Sehr kleine Gruppe':n<20?'Kleine Gruppe':'';
 }
 function rangeText(interval){
  return fmt(interval.low,1)+'–'+fmt(interval.high,1)+' %';
 }
 function winCell(s){
  const interval=winInterval(s);
  return interval?fmt(s.winRate,1)+' %<small class="analytics-sample">95 % · '+rangeText(interval)+'</small>':NO_DATA;
 }
 function singleTradeEffect(rows){
  const values=rows.map(t=>number(t.realizedR)).filter(v=>v!==null);
  if(values.length<2)return null;
  const best=values.reduce((a,b)=>a>b?a:b),worst=values.reduce((a,b)=>a<b?a:b);
  function omit(value){
   const skip=values.indexOf(value);
   return values.reduce((total,v,i)=>i===skip?total:total+v,0)/(values.length-1);
  }
  return {withoutBest:omit(best),withoutWorst:omit(worst)};
 }
 function sampleReview(rows,s){
  const interval=winInterval(s),effect=singleTradeEffect(rows);
  const label=sampleLabel(s.n);
  const summary='Stichprobe · '+s.n+' von '+rows.length+' Trades mit R'+(label?' · '+label:'');
  if(!interval)return '<p class="text-small">'+summary+'</p>';
  const caution=effect&&s.avg>0&&effect.withoutBest<=0?'Ohne den besten Trade ist der Schnitt nicht mehr positiv.':
   effect&&s.avg<0&&effect.withoutWorst>=0?'Ohne den schlechtesten Trade ist der Schnitt nicht mehr negativ.':'';
  return `<section class="card card-pad sample-review">
   <h3>${summary}</h3>
   <div class="sample-columns"><div>
   <strong>Trefferquote · ${s.wins} von ${s.n} gewonnen</strong>
   <div class="sample-track" aria-hidden="true"><span style="left:${interval.low}%;width:${interval.high-interval.low}%"></span><i style="left:${s.winRate}%"></i></div>
   <div class="sample-scale"><span>0 %</span><strong>${fmt(s.winRate,1)} %</strong><span>100 %</span></div>
   <p>95%-Konfidenzintervall · ${rangeText(interval)}</p>
   </div><div><strong>Einfluss einzelner Trades auf Ø R</strong>
   ${effect?`<dl><div><dt>Alle Ergebnisse</dt><dd>${r(s.avg)}</dd></div><div><dt>Ohne besten Trade</dt><dd>${r(effect.withoutBest)}</dd></div><div><dt>Ohne schlechtesten Trade</dt><dd>${r(effect.withoutWorst)}</dd></div></dl>`:'<p>Ab zwei Ergebnissen verfügbar.</p>'}
   ${caution?'<p class="sample-caution">'+caution+'</p>':''}</div></div>
   <details><summary>Wie lese ich diese Werte?</summary>
   <p>Der Punkt zeigt die beobachtete Trefferquote. Das Band zeigt das 95%-Wilson-Intervall. Es geht von unabhängigen Trades mit gleicher Gewinnwahrscheinlichkeit aus. Gemeinsame Währungen oder Ereignisse können dazu führen, dass die Unsicherheit grösser ist.</p>
   <p>Break-even zählt als Ergebnis ohne Gewinn. Offene Trades und fehlende R-Werte sind ausgeschlossen. Pro Vergleich entfällt genau ein Trade, auch bei Gleichstand.</p>
   <p>Die Hinweise unter 5 und unter 20 Ergebnissen dienen der Orientierung. Auch grössere Gruppen belegen keinen dauerhaften Vorteil. Das Intervall bezieht sich ausschliesslich auf die Trefferquote.</p></details>
   </section>`;
 }
 function breakdown(rows,key,caption,order=[]){return table(grouped(rows,key,order).map(([label,list])=>{
  const s=stats(list),effect=singleTradeEffect(list);
  const sample=[sampleLabel(s.n),s.missing?s.missing+' ohne R':''].filter(Boolean).join(' · ');
  return `<tr><th scope="row">${escape(label)}</th><td>${list.length}</td><td>${s.n}<small class="analytics-sample">${sample}</small></td><td>${winCell(s)}</td><td>${r(s.avg)}</td><td>${s.n?r(s.sum):NO_DATA}</td><td>${fmt(s.pf)}</td><td>${effect?r(effect.withoutBest):'–'}</td></tr>`;
 }),caption,['Gruppe','Trades','Mit R','Trefferquote','Ø R / Expectancy','Gesamt-R','Profit Factor','Ø R ohne besten Trade'])}
 function filterSelect(key,label,values,f){return `<div class="field"><label for="analytics-${key}">${escape(label)}</label><select id="analytics-${key}" data-analytics-filter="${key}">${option('','Alle',f[key]||'')}${values.map(v=>option(v,v,f[key])).join('')}</select></div>`}
 function fold(title,body){return `<details class="analytics-fold"><summary>${escape(title)}</summary>${body}</details>`}
 function historicalTable(rows){
  const show=(v,unit='')=>v===null||v===undefined||v===''?NO_DATA:escape(typeof v==='number'?fmt(v):v)+unit;
  return table(rows.map(t=>{
   const values=[['EdgeFinder Rating',rating(t,'edgefinder')],['EdgeFinder Paar-Score',detail(t,'edgePairScore')],['Base 2Y',detail(t,'base2y'),' %'],['Quote 2Y',detail(t,'quote2y'),' %'],['2Y Spread',detail(t,'spread2yBp'),' bp'],['Spread vor 1W',detail(t,'previousSpread2yBp'),' bp'],['Spread vor 2W',detail(t,'previousSpread2y2wBp'),' bp'],['Market Driver Rating',rating(t,'narrative')],['Market Driver',detail(t,'marketDriver')],['Risk Rating',rating(t,'risk')],['Risk-Regime',detail(t,'riskRegime')]];
   return `<tr><td><button class="button button-ghost button-small" data-open="${escape(t.id)}">${escape(t.pair||t.title||'Trade')}</button></td><td>${escape(entry(t)?.capturedAt||NO_DATA)}</td><td>${escape(confidence(t))}</td><td>${escape(rating(t,'rates'))}</td><td><details><summary>Werte ansehen</summary><dl class="analytics-entry-values">${values.map(([label,value,unit])=>`<dt>${escape(label)}</dt><dd>${show(value,unit)}</dd>`).join('')}</dl></details></td></tr>`;
  }),'Eingefrorene Werte aus Trade-Feldern; keine Ergänzung aus späteren Änderungen',['Trade','Erfasst am','Confidence','Rates','Historische Werte']);
 }
 // Both extremes include entry (0 R) and exit. Validate each independently.
 function excursions(t){
  const peak=number(t.bestR),low=number(t.worstR);
  const exit=t.status==='Geschlossen'?number(t.realizedR):null;
  const issues=[];
  const supplied=x=>x!=null&&String(x).trim()!=='';
  const badPeak=supplied(t.bestR)&&(peak===null||peak<0||(exit!==null&&peak<exit));
  const badLow=supplied(t.worstR)&&(low===null||low>0||(exit!==null&&low>exit));
  if(badPeak)issues.push('MFE muss mindestens 0 R und mindestens so hoch wie das realisierte Ergebnis sein.');
  if(badLow)issues.push('MAE muss 0 R oder negativ sein und darf nicht über dem realisierten Ergebnis liegen.');
  return {mfe:badPeak?null:peak,mae:badLow?null:low,issues};
 }
 function excursionReview(closed){
  const rows=closed.map(t=>({...excursions(t),exit:number(t.realizedR)}));
  const invalid=rows.filter(x=>x.issues.length).length;
  function average(group,key){
   const values=group.map(x=>x[key]).filter(v=>v!==null);
   return values.length?r(values.reduce((a,b)=>a+b,0)/values.length)+'<small class="analytics-sample">'+values.length+' von '+group.length+'</small>':'–';
  }
  const groups=[['Alle',rows],['Gewinn',rows.filter(x=>x.exit>0)],['Break-even',rows.filter(x=>x.exit===0)],['Verlust',rows.filter(x=>x.exit<0)]];
  const body=groups.filter(([,group])=>group.length).map(([label,group])=>
   `<tr><th scope="row">${label}</th><td>${group.length}</td><td>${average(group,'mfe')}</td><td>${average(group,'mae')}</td></tr>`);
  return '<p class="text-small">Vom Einstieg bis zum Exit, gemessen am ursprünglichen Risiko. Die Anzahl unter jedem Mittelwert zeigt, wie viele gültige Angaben vorliegen. Fehlende Ergebnisse zählen nur unter «Alle».</p>'+
   (invalid?'<p class="text-small">Trades mit widersprüchlichen Angaben · '+invalid+'. Bitte im Journal prüfen. Der betroffene Wert ist vom Mittelwert ausgeschlossen.</p>':'')+
   table(body,'Geschlossene Trades nach realisiertem Ergebnis',['Ergebnis','Trades','Ø MFE · Hoch','Ø MAE · Tief']);
 }
 function excursionCell(t,key){
  const value=excursions(t)[key],input=key==='mfe'?t.bestR:t.worstR;
  return value===null?(String(input??'').trim()?'Prüfen':'–'):r(value);
 }
 // Use the same ordered, dated results as the equity curve.
 function performancePeriods(points){
  function summarize(list){
   const result=stats(list.map(p=>({realizedR:p.r})));
   const ordered=list.map(p=>p.r).sort((a,b)=>a-b);
   const n=ordered.length,mid=Math.floor(n/2);
   const median=n===0?null:n%2?ordered[mid]:(ordered[mid-1]+ordered[mid])/2;
   // Drop exactly one observation, even when the maximum occurs more than once.
   const withoutBest=n>1?ordered.slice(0,-1).reduce((sum,x)=>sum+x,0)/(n-1):null;
   return {...result,median,withoutBest,from:list[0]?.date,to:list.at(-1)?.date};
  }
  const months=new Map();
  let run=0,longestWin=0,longestLoss=0;
  for(const point of points){
   const month=point.date.slice(0,7);
   if(!months.has(month))months.set(month,[]);
   months.get(month).push(point);
   run=point.r>0?Math.max(run,0)+1:point.r<0?Math.min(run,0)-1:0;
   longestWin=Math.max(longestWin,run);
   longestLoss=Math.max(longestLoss,-run);
  }
  return {all:summarize(points),recent:summarize(points.slice(-10)),
   previous:points.length>=20?summarize(points.slice(-20,-10)):null,
   months:[...months].reverse().map(([month,list])=>({month,...summarize(list)})),
   run,longestWin,longestLoss};
 }
 function periodReview(curve,count){
  const n=curve.points.length;
  if(!n)return '<p class="text-small">Für den Vergleich brauchst du geschlossene Trades mit Abschlussdatum und realisiertem R.</p>';
  const {all,recent,previous,months,run,longestWin,longestLoss}=performancePeriods(curve.points);
  const date=d=>d.split('-').reverse().join('.');
  const row=(label,s,dates=false)=>`<tr><th scope="row">${escape(label)}${dates?'<small class="analytics-sample">'+date(s.from)+' – '+date(s.to)+'</small>':''}</th><td>${s.n}</td><td>${r(s.sum)}</td><td>${winCell(s)}</td><td>${r(s.avg)}</td><td>${r(s.median)}</td><td>${r(s.withoutBest)}</td></tr>`;
  const headings=['Zeitraum','Trades','Gesamt-R','Trefferquote','Ø R','Median','Ø R ohne besten Trade'];
  const windows=[row('Gesamte Auswahl',all,true)];
  if(n>10)windows.push(row('Letzte 10',recent,true));
  if(previous)windows.push(row('10 davor',previous,true));
  const current=run===0?'Break-even':run>0?run+' × Gewinn':(-run)+' × Verlust';
  const monthRows=months.map(s=>row(s.month.slice(5)+'.'+s.month.slice(0,4),s));
  return `<p class="text-small">${n} von ${count} geschlossenen Trades der Auswahl mit Abschlussdatum und R. Die Reihenfolge entspricht der Equity-Kurve. Fehlende Angaben werden übersprungen.</p>
   ${table(windows,'Ergebnisse nach Abschlussreihenfolge',headings)}
   ${previous?'':'<p class="text-small">Für zwei vollständige Zehnergruppen fehlen noch '+(20-n)+' datierte Ergebnisse.</p>'}
   <p class="text-small">Der Median ist der mittlere Wert der sortierten Ergebnisse. Die letzte Spalte lässt pro Zeile genau einmal das höchste Ergebnis weg. Bei nur einem Trade bleibt sie ohne Wert.</p>
   <h3>Serien in der Auswahl</h3>
   <p>Zuletzt · <strong>${current}</strong> &nbsp; Längste Gewinnserie · <strong>${longestWin}</strong> &nbsp; Längste Verlustserie · <strong>${longestLoss}</strong></p>
   <p class="text-small">Break-even beendet beide Serien. Ein Filter kann die Reihenfolge der berücksichtigten Trades verkürzen.</p>
   ${table(monthRows,'Abschlussmonate in Zürcher Zeit · nur Monate mit Ergebnissen',headings)}
   <p class="text-small">Angefangene und gefilterte Monate können unvollständig sein. Wenige Trades reichen für einen verlässlichen Vergleich kaum aus.</p>`;
 }
 function stopReview(closed){
  const recorded=closed.filter(t=>number(t.bestR)!==null && number(t.bestR)>=0);
  const reached=recorded.filter(t=>number(t.bestR)>=1);
  const complete=reached.filter(t=>number(t.realizedR)!==null && number(t.realizedR)<=number(t.bestR));
  const coverage=`Bestes R bei ${recorded.length} von ${closed.length} geschlossenen Trades erfasst. Davon erreichten ${reached.length} mindestens +1 R.`;
  const heading='<h2>Stop-Management ab +1 R</h2><p class="text-small">'+coverage+'</p>';
  if(!reached.length)return '<section class="card card-pad">'+heading+'<p>Die Auswertung beginnt mit dem ersten dokumentierten Trade ab +1 R.</p></section>';
  const result=stats(complete);
  const gap=t=>number(t.bestR)-number(t.realizedR);
  const averageGap=result.n?fmt(complete.reduce((sum,t)=>sum+gap(t),0)/result.n)+' R':'–';
  const incomplete=reached.length-result.n;
  const note=incomplete?`<p class="text-small">Bei ${incomplete} Trades fehlt das realisierte R oder es übersteigt das eingetragene Hoch. Diese Trades sind aus den Kennzahlen ausgenommen.</p>`:'';
  const rows=reached.slice().sort((a,b)=>String(b.closedAt||'').localeCompare(String(a.closedAt||''))).map(t=>
   `<tr><td><button class="button button-ghost button-small" data-open="${escape(t.id)}">${escape(t.pair||t.title||'Trade')}</button></td><td>${escape(day(t.closedAt)||'–')}</td><td>${r(number(t.bestR))}</td><td>${r(number(t.realizedR))}</td><td>${escape(t.exitReason||'–')}</td></tr>`);
  const outcomes=`${result.wins} Gewinn · ${result.flat} Break-even · ${result.losses} Verlust`;
  return `<section class="card card-pad">${heading}<div class="metric-result"><div class="review-cell"><div class="label">Ø realisiertes Ergebnis</div><strong>${r(result.avg)}</strong></div><div class="review-cell"><div class="label">Ø vom Hoch bis zum Exit abgegeben</div><strong>${averageGap}</strong></div></div><p>${outcomes}</p>${note}${fold('Trades ab +1 R ansehen',table(rows,'Break-even entspricht einem realisierten Ergebnis von genau 0 R.',['Paar','Abschluss','Bestes R','Realisiert','Exit-Grund']))}</section>`;
 }
 function render(records,f={}){
  const a=select(records,f),s=stats(a.closed),curve=series(a.closed),frozen=a.closed.filter(t=>entry(t)),unknown=a.closed.length-frozen.length;
  const pairs=[...new Set(records.filter(t=>t.kind==='trade').map(t=>pair(t.pair)).filter(Boolean))].sort();
  const active=FILTER_KEYS.filter(key=>f[key]).length;
  const filters=`<div class="card card-pad analytics-filters"><div class="field"><label for="analytics-pair">Währungspaar</label><select id="analytics-pair" data-analytics-filter="pair">${option('','Alle Paare',f.pair||'')}${pairs.map(p=>option(p,p,f.pair)).join('')}</select></div><div class="field"><label for="analytics-direction">Richtung</label><select id="analytics-direction" data-analytics-filter="direction">${option('','Long + Short',f.direction||'')}${['Long','Short'].map(p=>option(p,p,f.direction)).join('')}</select></div><div class="field"><label for="analytics-from">Abschluss von</label><input type="date" id="analytics-from" data-analytics-filter="from" value="${escape(f.from||'')}"></div><div class="field"><label for="analytics-to">Abschluss bis</label><input type="date" id="analytics-to" data-analytics-filter="to" value="${escape(f.to||'')}"></div>${filterSelect('confidence','Confidence',['High','Medium','Low',NO_DATA],f)}${filterSelect('riskRegime','Marktregime beim Einstieg',[...regimes,NO_DATA],f)}${filterSelect('longCurrency','Long Currency',[...CURRENCIES,NO_DATA],f)}${filterSelect('shortCurrency','Short Currency',[...CURRENCIES,NO_DATA],f)}${Object.entries(FACTORS).map(([k,label])=>filterSelect(k,label+' Rating',[...RATINGS,NO_DATA],f)).join('')}<button class="button button-outline" data-analytics-reset>Zurücksetzen</button></div>`;
  const tradeRows=a.closed.slice().sort((a,b)=>String(b.closedAt||'').localeCompare(String(a.closedAt||''))).map(t=>`<tr><td><button class="button button-ghost button-small" data-open="${escape(t.id)}">${escape(t.pair||t.title||'Trade')}</button></td><td>${escape(t.direction)}</td><td>${escape(day(t.closedAt)||NO_DATA)}</td><td>${r(number(t.realizedR))}</td><td>${excursionCell(t,'mfe')}</td><td>${excursionCell(t,'mae')}</td><td>${escape(t.exitReason||NO_DATA)}</td><td>${escape(group(t))}</td></tr>`);
  const rejectRows=a.rejected.map(t=>`<tr><td><button class="button button-ghost button-small" data-open="${escape(t.id)}">${escape(t.pair||t.title||'Idee')}</button></td><td>${escape(t.direction)}</td><td>${escape(t.fields?.rejectionReason||'Noch kein Ablehnungsgrund erfasst')}</td><td>${escape(t.notes||'–')}</td></tr>`);
  return `<div class="analytics"><div class="page-head"><div><div class="eyebrow">JOURNAL REVIEW</div><h1>Auswertung</h1><span class="pill neutral">Edge Analytics</span><p>Was haben deine Trades geliefert – und wie unterscheiden sich deine fundamentalen Bewertungen?</p></div></div>${a.invalidRange?'<div class="alert warn" role="alert">Das Startdatum liegt nach dem Enddatum. Bitte korrigieren.</div>':''}<div class="stats-grid">${card('Geschlossene Trades',s.n+' mit R',s.missing+' ohne Ergebnis · '+a.closed.length+' insgesamt')}${card('Gesamtergebnis',s.n?r(s.sum):NO_DATA,'Summe realisierter R')}${card('Ø R / Expectancy pro Trade',r(s.expectancy),'Historischer Mittelwert inklusive Break-even')}${card('Ø Gewinner',r(s.avgWin),s.wins+' Gewinn-Trades')}${card('Ø Verlierer',r(s.avgLoss),s.losses+' Verlust-Trades')}${card('Trefferquote',s.n?fmt(s.winRate,1)+' %':NO_DATA,`${s.wins} Gewinne · ${s.losses} Verluste · ${s.flat} Break-even`)}${card('Profitfaktor (R)',fmt(s.pf),s.loss?'Gewinn-R ÷ Verlust-R':'Ohne Verlust-R nicht berechenbar')}${card('Max. Rückgang der R-Summe',r(curve.drawdown),curve.points.length+' datierte Ergebnisse · kein Konto-DD')}</div><details class="analytics-fold"${active?' open':''}><summary>Auswertung filtern${active?' · '+active+' aktiv':''}</summary>${filters}</details>${sampleReview(a.closed,s)}<section class="card card-pad"><h2>Ergebnisverlauf</h2><p class="text-small">Kumulierte R nach Abschlussdatum. Offene und verworfene Ideen zählen nicht als Ergebnis. ${a.undated} geschlossene Trades ohne gültiges Schlussdatum: ohne Datumsfilter in Kennzahlen enthalten, im Verlauf und bei Datumsfilter ausgeschlossen.</p><div class="analytics-charts"><div><h3>Kumuliertes R</h3>${chart(curve)}</div><div><h3>Drawdown in R</h3>${chart(curve,'drawdown')}</div></div><p class="text-small">Drawdown = R-Summe minus bisheriger Höchststand, ausgehend von 0 innerhalb der gefilterten Auswahl. Das ist kein Konto-Drawdown; die Kurven zeigen keine offenen Buchgewinne/-verluste.</p></section>${fold('Zeitvergleich · letzte Trades, Serien und Monate',periodReview(curve,a.closed.length))}${fold('MFE und MAE · Hoch und Tief in R',excursionReview(a.closed))}${fold('Stop-Management ab +1 R',stopReview(a.closed))}<details class="card card-pad"><summary>Confidence: High, Medium oder Low?</summary><p class="text-small">Nur Confidence aus dem gespeicherten Entry-Stand. Alte Snapshots werden genutzt, soweit vorhanden; fehlende Werte bleiben „Keine Daten“.</p>${breakdown(a.closed,confidence,'Confidence beim Öffnen',['High','Medium','Low',NO_DATA])}</details>
<details class="card card-pad"><summary>Marktregime beim Einstieg</summary><p class="text-small">Bei ${a.closed.filter(t=>entryRegime(t)!==NO_DATA).length} von ${a.closed.length} geschlossenen Trades ist das Regime beim Einstieg bekannt. Fehlende Einstufungen bleiben separat. Kleine Gruppen sind nur eingeschränkt aussagekräftig.</p>${breakdown(a.closed,entryRegime,'Geschlossene Trades nach Einstiegsregime',[...regimes,NO_DATA].filter(k=>a.closed.some(t=>entryRegime(t)===k)))}</details>
<details class="card card-pad"><summary>Welche Währungen funktionieren?</summary><p class="text-small">Exposure aus Paar und Richtung: AUDNZD Long = Long AUD / Short NZD. Jeder Trade erscheint einmal in jeder der beiden Tabellen. Die Ergebnisse dürfen nicht über beide Tabellen addiert werden; sie isolieren keinen kausalen Währungseffekt.</p>${breakdown(a.closed,t=>exposure(t).longCurrency,'Long Currency')}${breakdown(a.closed,t=>exposure(t).shortCurrency,'Short Currency')}</details>
<details class="card card-pad"><summary>EdgeFinder und Rates im Vergleich</summary><p>Bewertungen werden beim ersten Markieren als „Offen“ festgehalten. Spätere Änderungen der Einschätzung verändern diesen Stand nicht.</p><p class="text-small">${frozen.length} mit passendem Bewertungsstand · ${unknown} ohne. Alte Trades erscheinen separat. Bei geändertem Paar oder geänderter Richtung wird der alte Stand nicht zugeordnet. Kleine Gruppen erlauben keine belastbare Schlussfolgerung; auch grössere Gruppen belegen keinen kausalen Filtervorteil.</p>${breakdown(a.closed,group,'Vergleich anhand festgehaltener Bewertungen')}<p class="text-small">Trefferquote = Trades mit R &gt; 0 ÷ alle Trades mit R, inklusive Break-even. Fehlende Ergebnisse zählen nicht als 0. Ohne Verlust-R ist der Profit Factor nicht berechenbar. Expectancy = Gewinnanteil × Ø Gewinner + Verlustanteil × Ø Verlierer (negativ); sie entspricht dem Ø R. Unter 5 Ergebnissen: sehr kleine Gruppe, unter 20: kleine Gruppe. Diese Hinweise sind keine Signifikanztests; 20 Trades garantieren keine Belastbarkeit.</p></details><details class="card card-pad"><summary>Fundamentale Faktoren</summary><p class="text-small">Bewertungen beziehen sich auf die Handelsrichtung und stammen ausschliesslich aus dem Entry-Snapshot. „Keine Daten“ fasst fehlende, unbewertete und nicht verfügbare Angaben zusammen.</p>${Object.entries(FACTORS).map(([k,label])=>fold(label,breakdown(a.closed,t=>rating(t,k),label+' beim Öffnen',[...RATINGS,NO_DATA]))).join('')}
<p class="text-small">Der Paar-Score ist der eingegebene Originalscore. Für den Vergleich in Handelsrichtung bleibt sein Vorzeichen bei Long gleich und wird bei Short umgekehrt. Historische Einzelwährungs-Scores werden nicht in einen Paar-Score umgerechnet.</p>${fold('Weitere historische Werte',breakdown(a.closed,t=>{const v=number(detail(t,'edgePairScore'));return v===null?NO_DATA:String(v)},'EdgeFinder Paar-Score beim Öffnen')+breakdown(a.closed,t=>signGroup(directional(t,number(detail(t,'edgePairScore')))),'Paar-Score in Handelsrichtung (Long: Originalscore; Short: umgekehrtes Vorzeichen)')+breakdown(a.closed,t=>signGroup(directional(t,number(detail(t,'spread2yBp')))),'2Y-Spread Long-Währung minus Short-Währung')+breakdown(a.closed,t=>{const n=number(detail(t,'spread2yBp')),p=number(detail(t,'previousSpread2yBp'));return signGroup(directional(t,n!==null&&p!==null?n-p:null))},'Veränderung dieses 2Y-Spreads seit vor 1W'))}</details>
<details class="card card-pad"><summary>Faktor-Kombinationen</summary><p class="text-small">Alle beobachteten Kombinationen, inklusive neutraler, widersprechender und fehlender Bewertungen. Dieselben Trades werden aus mehreren Blickwinkeln gezeigt; Tabellen nicht zusammenzählen. Kleine Gruppen sind keine belastbaren Gewinner-Filter.</p>${[['edgefinder','rates'],['rates','narrative'],['rates','risk'],['edgefinder','rates','narrative']].map(keys=>fold(keys.map(k=>FACTORS[k]).join(' + '),breakdown(a.closed,t=>combination(t,keys),'Kombination beim Öffnen'))).join('')}</details>
<details class="card card-pad"><summary>Paare und Richtung</summary>${breakdown(a.closed,t=>(t.pair||'Paar fehlt')+' · '+(t.direction||'Richtung fehlt'),'Abgeschlossene Trades nach Paar und Richtung')}</details><details class="card card-pad"><summary>Ergebnisse nachvollziehen</summary>${fold('Historische Entry-Werte ansehen',historicalTable(a.closed))}${table(tradeRows,'Trades im gewählten Abschlusszeitraum',['Trade','Richtung','Abschluss','Ergebnis','MFE','MAE','Exit-Grund','Bewertungsgruppe'])}</details><details class="card card-pad"><summary>Verworfene Ideen · ${a.rejected.length}</summary><p class="text-small">Alle Zeiträume, mit den gewählten Paar-, Richtungs-, Währungs- und Snapshot-Filtern. Ideen ohne Entry-Snapshot erscheinen bei „Alle“ oder „Keine Daten“, nicht unter konkreten Confidence-/Faktorbewertungen. Nur verworfene Trade-Ideen, keine wiederholten Tagesbewertungen aus Morgenanalysen. Keine hypothetischen Gewinne oder Verluste. Ablehnungsgründe kannst du im Journal ergänzen. ${a.open} offene Trades für diese Auswahl bleiben ebenfalls ausserhalb der Ergebnisstatistik.</p>${table(rejectRows,'Verworfene Trade-Ideen',['Idee','Richtung','Ablehnungsgrund','Notizen'])}</details></div>`;
 }
 root.FXAnalytics={winInterval,singleTradeEffect,sampleLabel,performancePeriods,excursions,riskBook,positionRisk,homeRisk,tradeRisk,openExposure,homeEquity,number,day,capture,entry,group,stats,series,select,render,fundamentals,exposure,confidence,rating,detail,combination,grouped,emptyFilters,FILTER_KEYS};
})(typeof window==='undefined'?globalThis:window);
