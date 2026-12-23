/* Run with node --test tests/test_audit_display.mjs.
   Runs renderer against published JSON without a browser or network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
const docs=resolve(import.meta.dirname,'../docs');
const js=readFileSync(resolve(docs,'assets/audit-display.js'),'utf8');
const fixedDate='2026-12-22';
const source=rel=>readFileSync(resolve(docs,rel),'utf8');
const ag=JSON.parse(source('audits/'+fixedDate+'/summary.json'));
const qual=JSON.parse(source('audits/'+fixedDate+'/quality/summary.json'));
const hist=JSON.parse(source('data/qualifications.json'));
const settle=()=>new Promise(resolve=>setTimeout(resolve,30));
async function harness({date=fixedDate,secondary=true,broken=false,injection=false}={}) {
  const root={innerHTML:'',addEventListener(){}};
  const listeners={};
  const refresh={addEventListener(name,fn){listeners.refresh=fn;}};
  const document={documentElement:{lang:'fr'},getElementById(id){return id==='audit-display'?root:id==='refresh'?refresh:null;}};
  const a=structuredClone(ag);a.date=date;
  const q=structuredClone(qual);q.date=date;
  if(injection)a.repositories[0].repository='<img src=x onerror=alert(1)>';
  class DOMParser {parseFromString(html) {
    const canonical=html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    return {querySelector(){return {getAttribute(){return canonical;}};}};
  }}
  const files={'audits/latest/index.html':'<link rel="canonical" href="../'+date+'/'+(secondary?'quality/':'')+'index.html">',
    ['audits/'+date+'/summary.json']:a,['audits/'+date+'/quality/summary.json']:q,'data/qualifications.json':hist};
  const requests=[];
  const fetch=async url=>{requests.push(url);return {ok:!(broken&&url.endsWith('/summary.json'))&&url in files,status:404,text:async()=>files[url],json:async()=>files[url]};};
  runInNewContext(js,{document,DOMParser,fetch,window:{addEventListener(name,fn){listeners[name]=fn;}},console:{warn(){}},Intl,Number,Map});
  await settle();
  return {root,document,listeners,requests};
}
test('approved aggregates: 10 frameworks, nine repositories and native successes',async()=>{
  const {root}=await harness();
  assert.match(root.innerHTML,/Audit de qualité/);
  assert.match(root.innerHTML,/1[\s\u00a0\u202f]?450/);
  assert.equal((root.innerHTML.match(/class="au-standard"/g)||[]).length,10);
  assert.match(root.innerHTML,/ISO\/IEC 25010:2023/);
  assert.match(root.innerHTML,/ISO\/IEC 42001:2023/);
  assert.match(root.innerHTML,/Échec sur copie/);
  assert.match(root.innerHTML,/Les 13 axes de contrôle/);
  for(const r of ag.repositories)assert.ok(root.innerHTML.includes(r.repository));
  assert.match(root.innerHTML,/aucun référentiel n’est déclaré conforme/i);
});
test('uses latest pointer for future approved dates; optional supplementary report',async()=>{
  const {root,requests}=await harness({date:'2027-01-08',secondary:false});
  assert.ok(requests.includes('audits/2027-01-08/summary.json'));
  assert.ok(!requests.includes('audits/2027-01-08/quality/summary.json'));
  assert.match(root.innerHTML,/2027-01-08/);
  assert.match(root.innerHTML,/Pas de campagne complémentaire/);
});
test('fails closed when latest published evidence is missing',async()=>{
  const {root}=await harness({broken:true});
  assert.match(root.innerHTML,/indisponibles/);
  assert.doesNotMatch(root.innerHTML,/class="au-value"/);
});
test('English rendering and escaping of published labels',async()=>{
  const {root,document,listeners}=await harness({injection:true});
  assert.doesNotMatch(root.innerHTML,/<img src=x onerror/);
  assert.match(root.innerHTML,/&lt;img/);
  document.documentElement.lang='en';listeners['koa:languagechange']();
  assert.match(root.innerHTML,/Quality &amp; security/);
  assert.match(root.innerHTML,/Not assessed/);
});
test('Graph row distinguishes passed coverage from the three failed scenarios', async()=>{
  const {root}=await harness();
  const row=root.innerHTML.split('<tr>').find(x=>x.includes('<strong>kOA-Graph</strong>')).split('</tr>')[0];
  assert.match(row,/Réussi</);
  assert.match(row,/Échecs · 3/);
  assert.match(row,/Réussites · 1/);
});
