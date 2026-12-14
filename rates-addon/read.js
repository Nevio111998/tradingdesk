const ratesBanks={fed:['USD','midpoint'],ecb:['EUR','deposit_facility'],boe:['GBP','bank_rate'],
  boj:['JPY','call_rate_target'],boc:['CAD','overnight_rate_target'],rba:['AUD','cash_rate_target'],
  rbnz:['NZD','ocr'],snb:['CHF','policy_rate']};
function ratesDay(raw){
  if(typeof raw!=='string')return null;
  const iso=raw.match(/^(\d{4}-\d\d-\d\d)(?:$|[T ])/);
  const us=raw.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  const date=iso?iso[1]:us?[us[3],us[1].padStart(2,'0'),us[2].padStart(2,'0')].join('-'):null;
  const stamp=Date.parse(date?date+'T00:00:00Z':/[A-Za-z]{3}/.test(raw)?raw+' UTC':'');
  if(!Number.isFinite(stamp))return null;
  const day=new Date(stamp).toISOString().slice(0,10);
  return date && day!==date?null:day;
}
function ratesHorizon(day,months){
  const date=new Date(day+'T00:00:00Z'),n=date.getUTCDate();
  date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+months);
  date.setUTCDate(Math.min(n,new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()));
  return date.toISOString().slice(0,10);
}
function ratesRow(bank,code,rateField){
  const error={code,error:'Datenformat oder Sitzungspfad unvollständig.'};
  const day=ratesDay(bank?.rundate),rate=bank?.rates?.[rateField],step=bank?.assumed_move_bps;
  if(code==='USD'&&!Number.isFinite(bank?.rates?.midpoint))return {code,error:'Fed-Midpoint fehlt.'};
  if(!day||!Number.isFinite(rate)||!Number.isFinite(step)||step<=0||!Array.isArray(bank.meetings))return error;
  if(code==='USD'){
    const {midpoint,target_band_lower:low,target_band_upper:high}=bank.rates;
    if(rateField!=='midpoint'||rate!==midpoint)return error;
    if(Number.isFinite(low)&&Number.isFinite(high)&&(low>high||Math.abs((low+high)/2-rate)>1e-9)){
      return {code,error:'Fed-Midpoint passt nicht zum Zielband.'};
    }
  }
  const points=bank.meetings.map(m=>({...m,date:ratesDay(m?.date)}));
  if(points.some(p=>!p.date||!Number.isFinite(p.chg_bps)))return error;
  const path=points.filter(p=>p.date>=day).sort((a,b)=>a.date.localeCompare(b.date));
  const first=path[0];
  if(!first)return error;
  const horizon=n=>path.filter(p=>p.date<=ratesHorizon(day,n)).at(-1);
  const exactQuarter=horizon(3),year=horizon(12);
  const gap=(Date.parse(first.date)-Date.parse(ratesHorizon(day,3)))/86400000;
  const quarterApproxDays=!exactQuarter && gap>0 && gap<=14 ? gap : 0;
  const quarter=exactQuarter || (quarterApproxDays ? first : null);
  const decisions=Object.fromEntries(path.map(p=>{
    const point={bp:p.chg_bps};
    if(Number.isFinite(p.prob_pct)&&Math.abs(p.prob_pct)<=100&&typeof p.prob_is_cut==='boolean'){
      point.prob=Math.abs(p.prob_pct);point.cut=p.prob_is_cut;
    }
    return [p.date,point];
  }));
  const observation=decisions[first.date];
  const move=Math.abs(first.chg_bps)<=step?observation.prob:null;
  const known=Number.isFinite(move);
  return {code,day,rate,rateField,step,meeting:first.date,meetings:path.map(p=>p.date),next:first.chg_bps,decisions,
    quarterApproxDays,quarter:quarter?.chg_bps??null,year:year?.chg_bps??null,hike:known?(observation.cut?0:move):null,
    hold:known?100-move:null,cut:known?(observation.cut?move:0):null,
    implied:Object.fromEntries(path.filter(p=>Number.isFinite(p.implied_rate)).map(p=>[p.date,p.implied_rate]))};
}
