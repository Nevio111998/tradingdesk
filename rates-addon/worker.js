importScripts('read.js');
const endpoint='https://rateprobability.com/data/all-banks.json';
let pending;
async function readAll(){
  const {retryAt}=await chrome.storage.local.get('retryAt');
  if(Date.now()<retryAt)return {error:'RateProbability bittet um eine Pause. Bitte nach fünf Minuten erneut versuchen.'};
  if(!await chrome.cookies.get({url:endpoint,name:'rp_scrape'}))return {error:'Öffne das Add-on und hinterlege deinen persönlichen Cookie.'};
  try{
    const res=await fetch(endpoint,{credentials:'include',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
    const body=await res.text();
    if(res.status===429 || (/retry later/i.test(body) && (!res.ok || !/"banks"\s*:/.test(body)))){
      await chrome.storage.local.set({retryAt:Date.now()+300000});
      return {error:'Bitte fünf Minuten bis zum nächsten Abruf warten.'};
    }
    if(!res.ok)return {error:'Abruf fehlgeschlagen (HTTP '+res.status+'). Zugang im Add-on prüfen.'};
    const data=JSON.parse(body);
    if(!data?.banks)throw Error();
    const carry={day:ratesDay(data.carry?.rundate),values:data.carry?.current_bps};
    return {carry,rows:Object.entries(ratesBanks).map(([bank,[code,field]])=>ratesRow(data.banks[bank],code,field))};
  }catch{return {error:'JSON-Abruf fehlgeschlagen. Verbindung, Cookie und Datenformat prüfen.'}}
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(msg.action!=='read'||!sender.url?.startsWith('https://nevio111998.github.io/tradingdesk/'))return;
  pending??=readAll().finally(()=>{pending=null});
  pending.then(respond,()=>respond({error:'Zugang konnte nicht gelesen werden.'}));return true;
});
