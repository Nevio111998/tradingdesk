document.querySelector('form').onsubmit=async event=>{
  event.preventDefault();
  const field=document.querySelector('input'),status=document.querySelector('[role=status]');
  const match=/^rp_scrape=([^;\s]+)$/.exec(field.value.trim());
  if(!match){status.textContent='Bitte den vollständigen Wert mit rp_scrape= eingeben.';return}
  try{
    const cookie=await chrome.cookies.set({url:'https://rateprobability.com/data/all-banks.json',name:'rp_scrape',
      value:match[1],path:'/data/all-banks.json',secure:true,httpOnly:true,sameSite:'no_restriction'});
    if(!cookie)throw Error();
    field.value='';status.textContent='Gespeichert. Öffne in Tradingdesk „Rates importieren“.';
  }catch{status.textContent='Cookie konnte nicht gespeichert werden.'}
};
