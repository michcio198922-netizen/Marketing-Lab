const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const M = require('../logic');
(async () => {
  const listeners = {};
  const els = {
    view:{innerHTML:'',scrollTop:0},
    crumb:{textContent:''},
    'save-status':{textContent:''},
    toast:{textContent:'',classList:{add(){},remove(){},toggle(){}}},
    'modal-root':{innerHTML:''}
  };
  const persisted=[];
  const desktop = {loadData:async()=>({version:1,decoders:[],scripts:[],posts:[]}),saveData:async x=>{persisted.push(x);return true;},openLink:async()=>true,exportBackup:async()=>true,importBackup:async()=>null,pickVideo:async()=>null,copyText:async()=>true,exportCsv:async()=>true};
  const document = {getElementById:id=>els[id]||null,querySelector:sel=>els[sel.slice(1)]||null,querySelectorAll:()=>[],addEventListener:(type,fn)=>listeners[type]=fn};
  const window={ML:M,desktop};
  const c={window,document,console,URL,setTimeout,clearTimeout,localStorage:{getItem:()=>null,setItem(){}},confirm:()=>true};
  c.globalThis=c;
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8'), c);
  await new Promise(r=>setTimeout(r,10));
  assert.ok(els.view.innerHTML.includes('Buduj lepszy content'));
  function nav(view){return listeners.click({target:{closest:sel=>sel==='[data-nav]'?{dataset:{nav:view}}:null}})}
  await nav('decoder');assert.ok(els.view.innerHTML.includes('Zapisz analizę'));
  const decVals={ 'd-name':'Dobry viral','d-platform':'TikTok','d-link':'https://www.tiktok.com/@test/video/123','d-hook':'problem','d-retention':'quick','d-format':'faceless','d-cta':'profile','d-attraction':'visual','d-takeaway':'Szybkie ujęcia','d-notes':'notatka'};
  const decForm={id:'decoder-form',elements:{namedItem:key=>({value:decVals[key]||''})}};
  await listeners.submit({target:decForm,preventDefault(){}});
  assert.equal(persisted.at(-1).decoders.length,1);
  assert.ok(els.view.innerHTML.includes('Wnioski z analizy'));
  await nav('hooks');assert.ok(els.view.innerHTML.includes('Utwórz propozycje hooków'));
  const hookVals={ 'h-product':'Lampka LED','h-audience':'Osoby ozdabiające pokój','h-problem':'brak nastroju','h-benefit':'ciepłe światło','h-platform':'TikTok','h-duration':'10','h-goal':'attention','h-kind':'problem','h-cta':'profile','h-source':'','h-extra':''};
  const hookForm={id:'hook-form',elements:{namedItem:key=>({value:hookVals[key]||''})}};
  await listeners.submit({target:hookForm,preventDefault(){}});
  assert.ok(els.view.innerHTML.includes('Twój hook'));
  await nav('analyzer');assert.ok(els.view.innerHTML.includes('Dodaj wyniki filmu'));
  const postVals={'p-name':'Test filmu','p-platform':'Instagram','p-date':'2026-11-29','p-duration':'10','p-views':'1000','p-likes':'25','p-comments':'4','p-shares':'2','p-saves':'3','p-watch':'5','p-completion':'21','p-profile':'8','p-hook':'problem','p-script':'','p-notes':''};
  const form={id:'post-form',elements:{namedItem:key=>({value:postVals[key]||''})}};
  await listeners.submit({target:form,preventDefault(){}});
  assert.equal(persisted.at(-1).posts.length,1);
  assert.ok(els.view.innerHTML.includes('21,0%'));
  console.log('PASS: UI smoke (dashboard, decoder, hook wizard, content analyzer, persistence)');
})().catch(err=>{console.error(err);process.exit(1);});
