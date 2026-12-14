/* TradingDesk EdgeFinder bridge panel. Standalone sidecar: never touches existing IndexedDB records. */
(()=>{
'use strict';
const KEY='td.edgefinder.snapshots.v1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pairs=['EURUSD','GBPUSD','AUDUSD','NZDUSD','USDCAD','USDJPY','CADJPY','EURGBP','EURAUD','EURNZD','EURCAD','EURJPY','AUDCAD','NZDCAD','GBPAUD','GBPNZD','GBPCAD','GBPJPY','AUDNZD','AUDJPY','NZDJPY','USDCHF','EURCHF','GBPCHF','AUDCHF','NZDCHF','CADCHF','CHFJPY'];
function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
function latest(){const m=new Map();for(const x of read())if(pairs.includes(x?.symbol)&&(!m.has(x.symbol)||String(x.captured_at)>String(m.get(x.symbol).captured_at)))m.set(x.symbol,x);return Array.from(m.values()).sort((a,b)=>a.symbol.localeCompare(b.symbol))}
function draw(){const view=document.querySelector('#edge-data');if(!view)return;const rows=latest();view.innerHTML=`<section class="edge-import-panel"><div class="edge-import-head"><div><h1>EdgeFinder Daten</h1><p>Direkt aus der Browser-Erweiterung · nur in diesem Browser gespeichert</p></div><button id="edge-export" class="button button-outline">EdgeFinder-Backup (JSON)</button></div><div class="edge-summary"><strong>${rows.length}</strong> von 28 Paaren erfasst · ${read().length} Snapshots</div>${rows.length?`<div style="overflow-x:auto"><table class="edge-table"><thead><tr><th>Paar</th><th>Gesamtscore</th><th>Technical</th><th>COT</th><th>Sentiment</th><th>Growth</th><th>Jobs</th><th>Inflation</th><th>Erfasst</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${esc(x.symbol)}</strong></td><td>${esc(x.total_score)}</td>${['technical_signal','cot','sentiment','economic_growth','jobs_market','inflation'].map(k=>`<td>${esc(x.indicators?.[k]?.score??'–')}</td>`).join('')}<td>${esc(new Date(x.captured_at).toLocaleString('de-CH'))}</td></tr>`).join('')}</tbody></table></div>`:'<p>Noch keine importierten Paare. Öffne EdgeFinder und klicke in der Erweiterung auf „Direkt an TradingDesk senden“.</p>'}<p class="edge-note">Wichtig: Das ist ein Datenimport, noch keine KI-Handelsempfehlung. Neue Scores werden beim nächsten Öffnen dieser Ansicht sichtbar.</p></section>`;document.querySelector('#edge-export')?.addEventListener('click',()=>{const b=new Blob([JSON.stringify({schema_version:'edgefinder-local-v1',snapshots:read()},null,2)],{type:'application/json'});const url=URL.createObjectURL(b);const a=document.createElement('a');a.href=url;a.download='tradingdesk-edgefinder-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})}
// Historical comparisons must never borrow a newer score from latest().
function scoresForDays(days){
 const scores=new Map(),times=new Map();
 for(const row of read()){
  if(!pairs.includes(row?.symbol)||typeof row.captured_at!=='string')continue;
  const day=window.FXAnalytics?.day(row.captured_at);
  if(!day||!days.includes(day))continue;
  const key=day+'|'+row.symbol,time=Date.parse(row.captured_at);
  if(!Number.isFinite(time)||time<times.get(key))continue;
  times.set(key,time);
  const value=row.total_score;
  if((typeof value==='number'||typeof value==='string'&&value.trim())&&Number.isFinite(Number(value)))scores.set(key,Number(value));
  else scores.delete(key);
 }
 return scores;
}
window.FXEdgeFinder={draw,latest,scoresForDays,snapshot:pair=>latest().find(row=>row.symbol===pair)};
window.addEventListener('storage',event=>{if(event.key===KEY&&document.querySelector('#edge-data'))draw()});
})();
