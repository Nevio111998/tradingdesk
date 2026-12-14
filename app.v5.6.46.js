/* TradingDesk v5.6.46 – view helpers. The core supplies the already loaded records. */
'use strict';
(() => {
  const BANKS={USD:'Federal Reserve',EUR:'Europäische Zentralbank',GBP:'Bank of England',JPY:'Bank of Japan',AUD:'Reserve Bank of Australia',NZD:'Reserve Bank of New Zealand',CAD:'Bank of Canada',CHF:'Schweizerische Nationalbank'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const has=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
  const n=v=>has(v)&&Number.isFinite(Number(v))?Number(v):null;
  const pct=v=>n(v)===null?'–':`${Number(v).toFixed(1).replace(/\.0$/,'')}%`;
  const dateFmt=v=>{if(!has(v))return '–';const d=new Date(String(v).length===10?String(v)+'T12:00:00':v);return Number.isNaN(d.getTime())?String(v):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d)};
  const dateTimeFmt=v=>{if(!has(v))return '–';const d=new Date(v);return Number.isNaN(d.getTime())?String(v):new Intl.DateTimeFormat('de-CH',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(d)};

  function pill(text,tone='neutral'){return `<span class="pill ${tone}">${esc(text)}</span>`}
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
    return values;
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
    const a=source.currencies[base]||{},b=source.currencies[quote]||{},m=metrics(source,base,quote,a,b),warnings=qualityWarnings(a,b,m);
    const {cards,details}=window.FXRatesView(m,{base,quote,a,b});
    const sourceText=t.ratesEntry?'Stand bei Trade-Eröffnung':isLive?'Aktuelle Morgenanalyse':'Stand bei Trade-Übernahme';
    const sourceTone=isLive?'neutral':'blue';
    return `<div id="trade-fundamentals-v5612" class="trade-fundamental-addon">
      <div class="divider"></div>
      <div class="trade-addon-heading"><div><h3>Rates-Bestätigungsmatrix</h3><p>${esc(sourceText)} · ${esc(base)} vs. ${esc(quote)} · Analyse ${esc(dateFmt(source.date))}${source.updatedAt?' · aktualisiert '+esc(dateTimeFmt(source.updatedAt)):''}${!isLive&&source.attachedAt?' · übernommen '+esc(dateTimeFmt(source.attachedAt)):''}</p></div>${pill(isLive?'Aktuelle Analyse':'Gespeicherter Stand',sourceTone)}</div><p class="text-small">${t.ratesEntry?'Gespeichert beim ersten Wechsel auf Offen · '+esc(dateTimeFmt(t.ratesEntry.at)):isLive?'Deine gespeicherten Angaben aus der verknüpften Morgenanalyse, kein automatischer Marktdatenfeed. Der Stand bei Trade-Übernahme bleibt separat erhalten.':'Die Originalanalyse ist nicht verfügbar. Angezeigt wird ausschliesslich die gespeicherte Kopie vom Übernahmezeitpunkt.'}</p>
      ${cards}
      ${warnings.length?`<details class="trade-addon-details"><summary>Datenqualität · ${warnings.length} Hinweise</summary><div class="trade-addon-detail-body"><ul>${warnings.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></details>`:''}
      <details class="trade-addon-details"><summary>Weitere Rates-Details</summary><div class="trade-addon-detail-body">${details}</div></details>
      <div class="trade-addon-heading trade-cb-title"><div><h3>Zentralbanken & Sitzungswahrscheinlichkeiten</h3><p>Aktueller Ton und Hike/Hold/Cut-Pricing beider Währungen. Aktueller und vorheriger Stand jeweils in %.</p></div></div>
      <div class="trade-cb-grid">${bankCard(base,a)}${bankCard(quote,b)}</div>
    </div>`;
  }

  // Source precedence mirrors the entry snapshot lifecycle. Rendering never writes to a record.
  function tradeFundamentals(t,linked){
    if(t.ratesEntry)return addonHtml({...t,pair:t.ratesEntry.pair},t.ratesEntry.source,false);
    if(linked?.kind==='macro'&&linked.id===t.macroId)return addonHtml(t,linked,true);
    return addonHtml(t,t.macroSnapshot||null,false);
  }

  function makePairScreenCollapsible(content){
    let open=true;
    try{open=localStorage.getItem('fxdesk-pair-screen-open')!=='0'}catch{}
    return `<details class="pair-screen-collapsible"${open?' open':''}><summary><span><strong>FX-Paar-Screener</strong><small> Alle Paare im Überblick</small></span><span class="pair-screen-toggle" aria-hidden="true">+</span></summary>${content}</details>`;
  }
  window.FXDeskViews={tradeFundamentals,makePairScreenCollapsible};
})();
