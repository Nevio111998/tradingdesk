/* Tradingdesk v5.6.31 add-on: live trade fundamentals, daily meeting-probability deltas and collapsible pair screener. */
'use strict';
(() => {
  const ADDON_VERSION='5.6.31';
  const CORE_VERSION='5.6.31';
  const BANKS={USD:'Federal Reserve',EUR:'Europäische Zentralbank',GBP:'Bank of England',JPY:'Bank of Japan',AUD:'Reserve Bank of Australia',NZD:'Reserve Bank of New Zealand',CAD:'Bank of Canada',CHF:'Schweizerische Nationalbank'};
  let dbPromise=null,timer=null,retryTimer=null,lastSig='';

  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const has=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
  const n=v=>has(v)&&Number.isFinite(Number(v))?Number(v):null;
  const pct=v=>n(v)===null?'–':`${Number(v).toFixed(1).replace(/\.0$/,'')}%`;
  const deltaPct=v=>n(v)===null?'–':`${Number(v)>0?'+':''}${Number(v).toFixed(1).replace(/\.0$/,'')}%`;
  const dateFmt=v=>{if(!has(v))return '–';const d=new Date(String(v).length===10?String(v)+'T12:00:00':v);return Number.isNaN(d.getTime())?String(v):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d)};
  const dateTimeFmt=v=>{if(!has(v))return '–';const d=new Date(v);return Number.isNaN(d.getTime())?String(v):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(d)};

  function pill(text,tone='neutral'){return `<span class="pill ${tone}">${esc(text)}</span>`}
  function label(v,mode,base,quote){
    if(v===null)return ['Nicht berechnet','neutral'];
    if(Math.abs(v)<0.05)return ['Neutral','neutral'];
    if(mode==='tightening')return v>0?[`Mehr Straffung ${base}`,'good']:[`Mehr Straffung ${quote}`,'bad'];
    if(mode==='level')return v>0?[`Höheres Niveau ${base}`,'good']:[`Höheres Niveau ${quote}`,'bad'];
    return v>0?[`Für ${base}`,'good']:[`Für ${quote}`,'bad'];
  }
  function openDb(){
    if(dbPromise)return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('IndexedDB nicht verfügbar'));return}
      const req=indexedDB.open('fx-trade-desk',1);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error||new Error('Datenbank konnte nicht geöffnet werden'));
      req.onblocked=()=>reject(new Error('Datenbank ist blockiert'));
    });
    return dbPromise;
  }
  async function getRecord(id){
    if(!id)return null;
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readonly');
      const req=tx.objectStore('records').get(id);
      req.onsuccess=()=>resolve(req.result||null);
      req.onerror=()=>reject(req.error);
    });
  }
  function tradeId(){const m=location.hash.match(/^#\/trade\/([a-zA-Z0-9-]+)/);return m?.[1]||''}
  function macroId(){const m=location.hash.match(/^#\/macro\/([a-zA-Z0-9-]+)/);return m?.[1]||''}

  function probCell(name,current,previous,day){return `<div class="trade-prob-cell"><span>${esc(name)}</span><strong>${esc(pct(current))}</strong><small>Vorher${day?' · '+esc(dateFmt(day)):''} ${esc(pct(previous))}</small></div>`}
  function bankCard(code,d){
    const tone=has(d?.tone)?d.tone:'Nicht erfasst';
    const toneTone=/hawk/i.test(tone)?'good':/dov/i.test(tone)?'bad':'neutral';
    return `<section class="trade-cb-card">
      <div class="trade-cb-head"><div><span class="trade-cb-code">${esc(code)}</span><strong>${esc(BANKS[code]||code)}</strong></div>${pill(tone,toneTone)}</div>
      <div class="trade-cb-facts">
        <div><span>Aktueller Leitzins</span><strong>${n(d?.bankRate)===null?'–':esc(String(d.bankRate))+' %'}</strong></div>
        <div><span>Letzte Entscheidung</span><strong>${esc(dateFmt(d?.bankDate))}</strong></div>
        <div><span>Nächste Sitzung</span><strong>${esc(dateFmt(d?.nextMeetingDate))}</strong></div>
        <div><span>Erwartete Änderung</span><strong>${n(d?.pricingNext)===null?'–':`${Number(d.pricingNext)>0?'+':''}${Number(d.pricingNext).toFixed(1).replace(/\.0$/,'')} bp`}</strong></div>
      </div>
      <div class="trade-prob-grid">${probCell('Hike',d?.probHike,d?.probHikeChange,d?.probPreviousDay)}${probCell('Hold',d?.probHold,d?.probHoldChange,d?.probPreviousDay)}${probCell('Cut',d?.probCut,d?.probCutChange,d?.probPreviousDay)}</div>
    </section>`;
  }

  function metrics(source,base,quote,a,b){
    const pair=(source?.pairs||[]).find(p=>String(p?.pair||'').toUpperCase().replace('/','')===base+quote)||{};
    const values=window.FXRateMatrix(a,b,pair,{base,quote,a,b,events:source.events||[]});
    const result=values.repriceResult;
    const repricingNote=result.source==='auto'
      ?base+' Wochenänderung − '+quote+' Wochenänderung ('+result.horizon+')'
      :result.source==='manual'?'Manueller Override aus der Paaranalyse: '+result.reason:result.issues.join(' · ');
    return {...values,currentSpread:values.spread,repricing:result.value,repricingNote};
  }
  function matrixCard(group,title,value,mode,base,quote,suffix='bp',extra=''){
    const [lab,tone]=label(value,mode,base,quote);
    const val=value===null?'Nicht berechnet':`${value>0?'+':''}${value.toFixed(1)} ${suffix}${extra}`;
    return `<div class="matrix-item"><small>${esc(group)}</small><strong>${esc(title)}</strong><span>${esc(val)}</span>${pill(lab,tone)}</div>`;
  }
  function detailRow(title,value,note,mode,base,quote,extra=''){
    const [lab,tone]=label(value,mode,base,quote);
    return `<div class="mini-row"><span>${esc(title)}<small>${esc(note)}</small></span><strong>${value===null?'Nicht berechnet':esc(`${value>0?'+':''}${value.toFixed(1)} bp${extra}`)} ${pill(lab,tone)}</strong></div>`;
  }
  function qualityWarnings(a,b,m){
    const out=[...m.realIssues,...m.repriceResult.issues];
    for(const [labelName,av,bv] of [['3M Pricing',a?.pricing3m,b?.pricing3m],['12M Pricing',a?.pricing12m,b?.pricing12m],['2Y aktuell',a?.yield2,b?.yield2],['2Y vor 1 Woche',a?.yield2Prev,b?.yield2Prev],['2Y vor 2 Wochen',a?.yield2Prev2,b?.yield2Prev2],['Real Yield',a?.real,b?.real]]){
      const missing=[];if(n(av)===null)missing.push('Base');if(n(bv)===null)missing.push('Quote');if(missing.length)out.push(`${labelName}: Daten für ${missing.join(' und ')} fehlen.`);
    }
    return [...new Set(out)];
  }

  function addonHtml(t,source,isLive){
    const pair=String(t?.pair||'').toUpperCase().replace('/',''),base=pair.slice(0,3),quote=pair.slice(3,6);
    if(!source?.currencies||pair.length!==6||!source.currencies[base]||!source.currencies[quote])return `<div id="trade-fundamentals-v5612" class="trade-fundamental-addon"><div class="divider"></div><h3>Rates & Zentralbanken</h3><div class="alert warn"><strong>Keine passende Morgenanalyse verfügbar.</strong><p>Verknüpfe eine Morgenanalyse mit diesem Trade. Danach erscheinen hier Rates-Matrix, Zentralbank-Ton und Sitzungswahrscheinlichkeiten für Base und Quote.</p></div></div>`;
    const a=source.currencies[base]||{},b=source.currencies[quote]||{},m=metrics(source,base,quote,a,b),warnings=qualityWarnings(a,b,m),repricingExtra=m.repricingNote.startsWith('Manueller Override')?' · manuell':'';
    const sourceText=t.ratesEntry?'Stand bei Trade-Eröffnung':isLive?'Aktuelle Morgenanalyse':'Stand bei Trade-Übernahme';
    const sourceTone=isLive?'neutral':'blue';
    return `<div id="trade-fundamentals-v5612" class="trade-fundamental-addon">
      <div class="divider"></div>
      <div class="trade-addon-heading"><div><h3>Rates-Bestätigungsmatrix</h3><p>${esc(sourceText)} · ${esc(base)} vs. ${esc(quote)} · Analyse ${esc(dateFmt(source.date))}${source.updatedAt?' · aktualisiert '+esc(dateTimeFmt(source.updatedAt)):''}${!isLive&&source.attachedAt?' · übernommen '+esc(dateTimeFmt(source.attachedAt)):''}</p></div>${pill(isLive?'Aktuelle Analyse':'Gespeicherter Stand',sourceTone)}</div><p class="text-small">${t.ratesEntry?'Gespeichert beim ersten Wechsel auf Offen · '+esc(dateTimeFmt(t.ratesEntry.at)):isLive?'Deine gespeicherten Angaben aus der verknüpften Morgenanalyse, kein automatischer Marktdatenfeed. Der Stand bei Trade-Übernahme bleibt separat erhalten.':'Die Originalanalyse ist nicht verfügbar. Angezeigt wird ausschliesslich die gespeicherte Kopie vom Übernahmezeitpunkt.'}</p>
      <div class="matrix-grid trade-rates-matrix">
        ${matrixCard('Zinsmomentum','Relatives Repricing',m.repricing,'support',base,quote,'bp',repricingExtra)}
        ${matrixCard('Zinsmomentum','2Y Δ 1W',m.spreadDelta1,'support',base,quote)}
        ${matrixCard('Zinsmomentum','2Y Δ 2W',m.spreadDelta2,'support',base,quote)}
        ${matrixCard('Zinsniveau',['3M Pricing',a.pricing3mNote&&base+' '+a.pricing3mNote,b.pricing3mNote&&quote+' '+b.pricing3mNote].filter(Boolean).join(' · '),m.diff3,'tightening',base,quote)}
        ${matrixCard('Zinsniveau','12M Pricing',m.diff12,'tightening',base,quote)}
        ${matrixCard('Zinsniveau','Real Yield absolut',m.realDiff,'level',base,quote)}
      </div>
      ${warnings.length?`<details class="trade-addon-details"><summary>Datenqualität · ${warnings.length} Hinweise</summary><div class="trade-addon-detail-body"><ul>${warnings.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></details>`:''}
      <details class="trade-addon-details"><summary>Weitere Rates-Details</summary><div class="trade-addon-detail-body"><div class="mini-table">
        ${detailRow('3M-Pricing-Differential',m.diff3,'Base Pricing − Quote Pricing über 3M','tightening',base,quote)}
        ${detailRow('12M-Pricing-Differential',m.diff12,'Base Pricing − Quote Pricing über 12M','tightening',base,quote)}
        ${detailRow('Relatives Repricing ggü. Vorwoche',m.repricing,m.repricingNote,'support',base,quote,repricingExtra)}
        ${detailRow('Erwartetes Leitzins-Differential 3M',m.exp3,'Aktueller Leitzins-Spread + 3M Pricing-Differential','level',base,quote)}
        ${detailRow('Erwartetes Leitzins-Differential 12M',m.exp12,'Aktueller Leitzins-Spread + 12M Pricing-Differential','level',base,quote)}
        ${detailRow('2Y-Differential jetzt',m.currentSpread,'Base 2Y − Quote 2Y','level',base,quote)}
        ${detailRow('2Y-Repricing vs. 1W',m.spreadDelta1,'Spread-Veränderung seit vor 1 Woche','support',base,quote)}
        ${detailRow('2Y-Repricing vs. 2W',m.spreadDelta2,'Spread-Veränderung seit vor 2 Wochen','support',base,quote)}
        ${detailRow('Real-Yield-Differential',m.realDiff,'EdgeFinder Real Yield Base − Quote','level',base,quote)}
      </div></div></details>
      <div class="trade-addon-heading trade-cb-title"><div><h3>Zentralbanken & Sitzungswahrscheinlichkeiten</h3><p>Aktueller Ton und Hike/Hold/Cut-Pricing beider Währungen. Aktueller und vorheriger Stand jeweils in %.</p></div></div>
      <div class="trade-cb-grid">${bankCard(base,a)}${bankCard(quote,b)}</div>
    </div>`;
  }

  function sourceSignature(t,source,isLive){
    const pair=String(t?.pair||'').toUpperCase().replace('/',''),base=pair.slice(0,3),quote=pair.slice(3,6),a=source?.currencies?.[base]||{},b=source?.currencies?.[quote]||{};
    return JSON.stringify([ADDON_VERSION,t?.ratesEntry?.at,t?.id,t?.macroId,isLive,source?.id,source?.date,source?.updatedAt,pair,
      a.bankRate,a.bankDate,a.nextMeetingDate,a.tone,a.pricingNext,a.probHike,a.probHold,a.probCut,a.probHikeChange,a.probHoldChange,a.probCutChange,a.pricing3m,a.pricing12m,a.pricingChange,a.pricingChangeHorizon,a.pricingChangeMethod,a.pricingMethod,a.yield2,a.yield2Prev,a.yield2Prev2,a.real,a.realTenor,a.probPreviousDay,
      b.bankRate,b.bankDate,b.nextMeetingDate,b.tone,b.pricingNext,b.probHike,b.probHold,b.probCut,b.probHikeChange,b.probHoldChange,b.probCutChange,b.pricing3m,b.pricing12m,b.pricingChange,b.pricingChangeHorizon,b.pricingChangeMethod,b.pricingMethod,b.yield2,b.yield2Prev,b.yield2Prev2,b.real,b.realTenor,b.probPreviousDay]);
  }

  async function renderAddon(){
    clearTimeout(retryTimer);const id=tradeId();if(!id)return;
    const target=[...document.querySelectorAll('.card-pad')].find(el=>el.querySelector(':scope > .card-header h2')?.textContent.trim()==='Fundamentale Einschätzung');if(!target)return;
    try{
      const t=await getRecord(id);if(!t){retryTimer=setTimeout(renderAddon,700);return}
      let source=null,isLive=false;
      if(t.ratesEntry){source=t.ratesEntry.source;t.pair=t.ratesEntry.pair;}
      else if(t.macroId){const linked=await getRecord(t.macroId);if(linked?.kind==='macro'){source=linked;isLive=true}}
      if(!source&&!t.ratesEntry)source=t.macroSnapshot||null;
      const sig=sourceSignature(t,source,isLive),existing=document.getElementById('trade-fundamentals-v5612');
      if(existing?.dataset.signature===sig)return;
      const holder=document.createElement('div');holder.innerHTML=addonHtml(t,source,isLive).trim();const node=holder.firstElementChild;node.dataset.signature=sig;
      const old=document.getElementById('trade-fundamentals-v5611');if(old)old.remove();
      if(existing)existing.replaceWith(node);else target.appendChild(node);
      lastSig=sig;
    }catch(err){console.warn('v5.6.31 fundamentals add-on:',err)}
  }

  function patchProbabilityLabels(){
    for(const p of document.querySelectorAll('.currency-section-note')){
      if(p.textContent.includes('Veränderung gegenüber Vorwoche in Prozentpunkten'))p.textContent='Aktueller und vorheriger Stand jeweils in %.';
    }
    const replacements={
      'Hike Δ Vorwoche (pp)':'Hike vorher (%)',
      'Hold Δ Vorwoche (pp)':'Hold vorher (%)',
      'Cut Δ Vorwoche (pp)':'Cut vorher (%)'
    };
    for(const label of document.querySelectorAll('.field label')){
      const key=label.textContent.trim();if(replacements[key])label.textContent=replacements[key];
    }
    const subsection=[...document.querySelectorAll('.currency-subsection h4')].find(h=>h.textContent.trim()==='Sitzungswahrscheinlichkeiten');
    if(subsection){const section=subsection.closest('.currency-subsection');if(section&&!section.querySelector('.v5612-prob-note')){const note=document.createElement('p');note.className='currency-section-note v5612-prob-note';note.textContent='Beim Rates-Import stammen die Vergleichswerte aus dem letzten vergleichbaren Stand der vier vorangegangenen Tage. Das genaue Datum steht im Verlauf.';section.appendChild(note)}}
  }

  function makePairScreenCollapsible(){
    const section=document.querySelector('section.pair-screen');
    if(!section||section.closest('details.pair-screen-collapsible'))return;
    const details=document.createElement('details');details.className='pair-screen-collapsible';
    const saved=localStorage.getItem('fxdesk-pair-screen-open');details.open=saved===null?true:saved==='1';
    const summary=document.createElement('summary');summary.innerHTML='<span><strong>Alle FX-Paare im Überblick</strong><small> Paar-Screener ein- oder ausklappen</small></span><span class="pair-screen-toggle" aria-hidden="true">+</span>';
    section.parentNode.insertBefore(details,section);details.appendChild(summary);details.appendChild(section);
    details.addEventListener('toggle',()=>{try{localStorage.setItem('fxdesk-pair-screen-open',details.open?'1':'0')}catch{}});
  }

  window.FXOpenPairScreener=()=>{
    makePairScreenCollapsible();
    const screen=document.querySelector('details.pair-screen-collapsible');
    if(screen)screen.open=true;
  };

  function fixVersionLabels(){
    const badge=document.querySelector('.version-badge');if(badge&&badge.textContent!=='v'+ADDON_VERSION)badge.textContent='v'+ADDON_VERSION;
    const loaded=document.getElementById('loaded-version');if(loaded&&loaded.textContent!=='Code geladen · v'+ADDON_VERSION)loaded.textContent='Code geladen · v'+ADDON_VERSION;
    document.title=document.title.replace(/v5\.6\.(?:10|11)/g,'v'+ADDON_VERSION);
    for(const h of document.querySelectorAll('.card-header h2'))if(h.textContent.includes('Version '+CORE_VERSION+' · Hinweise'))h.textContent=h.textContent.replace('Version '+CORE_VERSION,'Version '+ADDON_VERSION);
    window.FX_COMPANION_VERSION=ADDON_VERSION;
  }
  function schedule(delay=120){clearTimeout(timer);timer=setTimeout(()=>{fixVersionLabels();patchProbabilityLabels();makePairScreenCollapsible();renderAddon()},delay)}
  const observer=new MutationObserver(()=>schedule());
  const start=()=>{const view=document.getElementById('view');if(view)observer.observe(view,{childList:true,subtree:true});fixVersionLabels();schedule(250);setInterval(()=>{if(tradeId())renderAddon()},1400)};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.addEventListener('hashchange',()=>schedule(250));
  window.addEventListener('focus',()=>schedule(100));
  document.addEventListener('input',()=>schedule(800),true);
  document.addEventListener('change',()=>schedule(800),true);
})();
