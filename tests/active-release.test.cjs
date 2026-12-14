// Active release integrity: all entrypoint dependencies exist; no archived bundles required.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const build=JSON.parse(read('build-info.json')),version=build.version;
const seen=new Set();
function visit(file){
 if(seen.has(file))return;seen.add(file);
 assert(fs.existsSync(path.join(root,file)),`Missing dependency: ${file}`);
 const text=read(file);
 if(file.endsWith('.js'))new vm.Script(text,{filename:file});
 const refs=file.endsWith('.html')?[...text.matchAll(/(?:src|href)="([^"?#]+)/g)].map(m=>m[1]):file.endsWith('.css')?[...text.matchAll(/url\(['"]?([^'"\s)]+)['"]?\)/g)].map(m=>m[1]):[];
 for(const ref of refs)if(!/^(https?:|data:|#)/.test(ref))visit(path.normalize(path.join(path.dirname(file),ref)));
}
visit('index.html');
for(const f of build.files)assert(seen.has(f),`Manifest runtime dependency is not reachable: ${f}`);
// Every versioned runtime asset in the publish directory must belong to the loaded release.
for (const file of fs.readdirSync(root)) {
  if (!/\.v\d+\.\d+\.\d+\.(?:js|css)$/.test(file)) continue;
  assert(file.endsWith(`.v${version}${path.extname(file)}`), `Obsolete release: ${file}`);
  assert(seen.has(file), `Unreferenced release asset: ${file}`);
}
assert.equal(JSON.parse(read('package.json')).version,version);
assert.equal(JSON.parse(read('package-lock.json')).version,version);
assert(read('index.html').includes('v'+version));
const addon=read('app.v'+version+'.js');
for(const marker of ['Rates-Bestätigungsmatrix','Zentralbanken & Sitzungswahrscheinlichkeiten','makePairScreenCollapsible','macroSnapshot','probHike'])assert(addon.includes(marker));
assert(![...seen].some(f=>f.startsWith('daily-probabilities.')));
assert(!addon.includes('seedYesterdayProbabilities'));
const context=vm.createContext({window:{},Intl,console});
vm.runInContext(read('data.base.v'+version+'.js'),context);
vm.runInContext(read('app.base.v'+version+'.js').split('init();\n})();')[0]+'})();',context);
vm.runInContext(addon,context);
const {tradeFundamentals,makePairScreenCollapsible}=context.window.FXDeskViews;
assert.doesNotMatch(addon,/indexedDB|setInterval|MutationObserver/);
assert.match(makePairScreenCollapsible('content'),/pair-screen-collapsible" open/);
const source={id:'m',kind:'macro',date:'2026-09-10',attachedAt:'2026-09-10T08:00:00Z',currencies:{USD:{},CHF:{}}};
const idea={pair:'USDCHF',macroId:'m',macroSnapshot:source};
const current=tradeFundamentals(idea,source),frozen=tradeFundamentals(idea,null);
const opened={...idea,pair:'EURCHF',ratesEntry:{pair:'USDCHF',source,at:source.attachedAt}};
assert.match(tradeFundamentals(opened,source),/Stand bei Trade-Eröffnung/);
assert.equal(opened.pair,'EURCHF');
assert.match(tradeFundamentals({...opened,ratesEntry:{pair:'USDCHF',source:null}},source),/Keine passende Morgenanalyse/);
assert(current.includes('Aktuelle Morgenanalyse'));assert(current.includes('kein automatischer Marktdatenfeed'));
assert(frozen.includes('Stand bei Trade-Übernahme'));assert(frozen.includes('Originalanalyse ist nicht verfügbar'));
assert(!current.includes('>Live<'));
const inputs={currencies:{USD:{real:1.2,realTenor:'Policy minus Core CPI',probPreviousDay:'2020-11-27',probHoldChange:'50'},CHF:{real:0.7,realTenor:'Policy minus Headline CPI'}}};
const matrix=()=>tradeFundamentals(idea,{...source,...inputs});
assert.match(matrix(),/unterschiedliche Referenzzeiträume/);
assert.match(matrix(),/Vorher · 27.11.2020/);
assert.doesNotMatch(matrix(),/\+50[.,]0 bp/);
inputs.currencies.CHF.realTenor=inputs.currencies.USD.realTenor;
assert.match(matrix(),/\+50[.,]0 bp/);
console.log('PASS: active release entrypoint, CSS dependencies, JS syntax, manifest and package versions.');
