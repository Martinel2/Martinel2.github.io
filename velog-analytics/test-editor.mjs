import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer';
import worker from './worker.mjs';
import {validate} from './editor.mjs';
const content=JSON.parse(readFileSync(new URL('../content.json',import.meta.url),'utf8'));
validate(content,content);
const linkEdit=structuredClone(content);linkEdit.home.coreCases.items[0].href='portfolio/attendance-workflow.html';validate(linkEdit,content);linkEdit.overview.experience1Href='javascript:alert(1)';assert.throws(()=>validate(linkEdit,content));
const changed=structuredClone(content);changed.cases[0].id='bad';assert.throws(()=>validate(changed,content));
changed.cases[0].id=content.cases[0].id;changed.writings[0].url='javascript:alert(1)';assert.throws(()=>validate(changed,content));
const badHome=structuredClone(content);badHome.home.sections.writingsUrl='javascript:alert(1)';assert.throws(()=>validate(badHome,content));
const english=JSON.parse(readFileSync(new URL('../content.en.json',import.meta.url),'utf8'));
let enStored=structuredClone(english),enSha='en-abc',enWrites=0;
let stored=structuredClone(content),sha='abc',writes=0,fail=false,previewFail=false;
const nativeFetch=globalThis.fetch;
globalThis.fetch=async(url,options={})=>{
 if(String(url).startsWith('https://martinel2.github.io/')){assert.equal(options.headers,undefined,'Public preview must not receive credentials');assert.equal(options.redirect,'manual');if(previewFail)return new Response('',{status:503});const path=new URL(url).pathname;return new Response(readFileSync(new URL('../site'+path,import.meta.url),'utf8'));}
 const isEnglish=String(url).includes('content.en.json');
 if(isEnglish){
  if(options.method==='PUT'){const body=JSON.parse(options.body);assert.equal(body.sha,enSha);enStored=JSON.parse(Buffer.from(body.content,'base64').toString());enSha='en-next'+(++enWrites);return Response.json({content:{sha:enSha},commit:{html_url:'https://github.com/test'}});}
  return Response.json({sha:enSha,content:Buffer.from(JSON.stringify(enStored)).toString('base64')});
 }
 if(String(url).startsWith('https://raw.githubusercontent.com/'))return new Response(JSON.stringify(stored));
 assert.match(String(url),/^https:\/\/api.github.com\/repos\/Martinel2\/Martinel2.github.io\/contents\/content.json/);
 if(fail)return new Response('{}',{status:403});
 if(options.method==='PUT'){
  const body=JSON.parse(options.body);assert.equal(body.sha,sha);assert.equal(body.branch,'main');
  stored=JSON.parse(Buffer.from(body.content,'base64').toString());sha='next'+(++writes);
  return Response.json({content:{sha},commit:{html_url:'https://github.com/Martinel2/Martinel2.github.io/commit/test'}});
 }
 return Response.json({sha,content:Buffer.from(JSON.stringify(stored)).toString('base64')});
};
const password='test-password-for-admin-at-least-32-characters';
const env={ADMIN_PASSWORD:password,GITHUB_TOKEN:'test-only',ASSETS:{async fetch(request){return new Response(readFileSync(new URL('./public'+new URL(request.url).pathname,import.meta.url)),{headers:{'Content-Type':request.url.endsWith('.js')?'text/javascript':'text/html'}});}}};
const auth='Basic '+Buffer.from('admin:'+password).toString('base64');
async function call(path,options={}){return worker.fetch(new Request('https://editor.test'+path,options),env,{});}
for(const path of ['/admin','/admin/index.html','/admin/editor.js','/admin/api/content','/admin/api/preview','/admin/visual-editor.js'])assert.equal((await call(path)).status,401);
assert.equal((await call('/admin/api/content',{method:'POST',headers:{Authorization:auth,Origin:'https://evil.test','X-Editor-Action':'save','Content-Type':'application/json'},body:'{}'})).status,403);
for(const query of ['page=https://evil.test/','page=../content.json','lang=xx','page=portfolio/../index.html'])assert.equal((await call('/admin/api/preview?'+query,{headers:{Authorization:auth}})).status,400);
assert.equal((await call('/admin/api/preview',{method:'POST',headers:{Authorization:auth}})).status,405);
const postHeaders={Authorization:auth,Origin:'https://editor.test','X-Editor-Action':'save','Content-Type':'application/json'};
assert.equal((await call('/admin/api/content',{method:'POST',headers:postHeaders,body:JSON.stringify({sha:'stale',data:content})})).status,409);
assert.equal(writes,0);
assert.equal((await call('/admin/api/content?lang=../../bad',{headers:{Authorization:auth}})).status,400);
assert.equal((await call('/admin/api/content?lang=en',{method:'POST',headers:postHeaders,body:JSON.stringify({sha:'abc',data:english})})).status,409);
const missing={...env,GITHUB_TOKEN:undefined};
const readOnly=await worker.fetch(new Request('https://editor.test/admin/api/content',{headers:{Authorization:auth}}),missing,{});
assert.equal(readOnly.status,200);const publicRead=await readOnly.json();assert.equal(publicRead.canSave,false);assert.match(publicRead.sha,/^[a-f0-9]{40}$/);assert.equal(publicRead.data.overview.title,content.overview.title);
assert.equal((await worker.fetch(new Request('https://editor.test/admin/api/content',{method:'POST',headers:postHeaders,body:'{}'}),missing,{})).status,503);
const server=createServer(async(req,res)=>{try{const chunks=[];for await(const c of req)chunks.push(c);const response=await worker.fetch(new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})}),env,{});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch(e){res.writeHead(500);res.end(String(e));}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await puppeteer.launch({headless:true});
try{
 const page=await browser.newPage();await page.authenticate({username:'admin',password});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/admin`);
 await page.waitForSelector('#field-home-hero-greeting');
 assert.ok(await page.$eval('#intro-preview',e=>e.textContent));
 // The default editor is the actual page, not a separate list of fields.
 await page.waitForFunction(()=>document.querySelector('#visual-frame').contentDocument?.querySelector('[data-edit-path]'));
 assert.equal(await page.$eval('#form-editor',e=>e.hidden),true);
 const frame=()=>page.frames().find(f=>f.url()==='about:srcdoc');
 const edit=async(path,value)=>{const selector='[data-edit-path='+JSON.stringify(JSON.stringify(path))+']';await frame().$eval(selector,(node,value)=>{node.focus();node.textContent=value;node.dispatchEvent(new Event('input',{bubbles:true}));node.blur();},value);};
 const open=async(value)=>{await page.select('#visual-page',value);await page.waitForFunction(value=>document.querySelector('#visual-frame').hidden===false&&document.querySelector('#visual-frame').contentDocument?.baseURI.endsWith(value),{},value);};
 await edit(['home','hero','greeting'],'페이지에서 직접 수정');
 assert.equal(await page.$eval('#field-home-hero-greeting',e=>e.value),'페이지에서 직접 수정');
 await edit(['resume','tagline','0'],'직접 수정한 소개 <안전>');
 await edit(['home','actions','blog','label'],'블로그 바로가기');
 assert.equal(await frame().$eval('.home-actions a:last-child',e=>e.href),'https://velog.io/@kkuldangi3/posts');
 await open('resume.html');assert.equal(await frame().$eval('.cv-case h4',e=>e.firstElementChild.dataset.editPath),JSON.stringify(['resume','groups','0','cases','0','title']));await edit(['resume','summary'],'직접 수정한 이력서 요약');
 await open('portfolio.html');await edit(['overview','description'],'직접 수정한 포트폴리오 소개');
 await open('portfolio/pilltip-data.html');
 const drugIndex=String(content.cases.findIndex(c=>c.id==='pilltip-data'));
 assert.ok(await frame().$('#pilltip-data-step-1 .project-figure figcaption'));
 await edit(['cases',drugIndex,'image','caption'],'2025년 처리 산출물');
 await open('portfolio/attendance.html');await edit(['projects','3','origin'],'직접 수정한 시작 계기');
 const attendance=String(content.cases.findIndex(c=>c.project==='Attendance'));
 await open('portfolio/attendance-workflow.html');await edit(['cases',attendance,'designSteps','0','judgment'],'서버의 메모리를 고려해 최대 4개로 제한했습니다.');
 await open('portfolio/shopping-state.html');
 const shoppingIndex=String(content.cases.findIndex(c=>c.id==='shopping-state'));
 for(const empty of ['', ' \n ']){
  await edit(['cases',shoppingIndex,'tradeoff'],empty);
  assert.equal(await frame().$eval('.limits strong',n=>getComputedStyle(n).display),'none');
 }
 await edit(['cases',shoppingIndex,'tradeoff'],content.cases[Number(shoppingIndex)].tradeoff);
 assert.notEqual(await frame().$eval('.limits strong',n=>getComputedStyle(n).display),'none');
 await edit(['cases',shoppingIndex,'designSteps','0','problem'],'');
 assert.equal(await frame().$eval('#shopping-state-step-1 p[data-field="problem"] strong',n=>getComputedStyle(n).display),'none');
 assert.equal(await frame().$eval('#shopping-state-step-1 p[data-field="judgment"] [data-edit-path]',n=>n.dataset.editPath),JSON.stringify(['cases',shoppingIndex,'designSteps','0','judgment']));
 await edit(['cases',shoppingIndex,'designSteps','0','problem'],content.cases[Number(shoppingIndex)].designSteps[0].problem);
 for(const value of await page.$$eval('#visual-page option',options=>options.map(o=>o.value))){await open(value);assert.ok(await frame().$('[data-edit-path]'),value+' must have editable sentences');assert.equal(await frame().$('script'),null);}
 await open('index.html');
 assert.equal(await frame().$eval('.home-lead',e=>e.textContent),'직접 수정한 소개 <안전>'+content.resume.tagline[1]);
 assert.equal(await frame().$('안전'),null);
 // Loading failures and page switches keep the draft intact.
 previewFail=true;await page.select('#visual-page','resume.html');await page.waitForSelector('#visual-retry',{visible:true});
 assert.match(await page.$eval('#dirty',e=>e.textContent),/수정됨/);previewFail=false;await page.click('#visual-retry');
 await page.waitForFunction(()=>!document.querySelector('#visual-frame').hidden);
 await open('index.html');await edit(['home','hero','greeting'],content.home.hero.greeting);await edit(['resume','tagline','0'],content.resume.tagline[0]);
 await page.setViewport({width:1440,height:1000});mkdirSync(new URL('../artifacts',import.meta.url),{recursive:true});await page.screenshot({path:fileURLToPath(new URL('../artifacts/admin-visual-home.png',import.meta.url))});
 await page.setViewport({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:fileURLToPath(new URL('../artifacts/admin-visual-mobile.png',import.meta.url))});await page.setViewport({width:1440,height:1000});
 // Real typing, save and reload prove the inline edits use the existing persistent draft.
 const greeting='[data-edit-path=\"[\\\"home\\\",\\\"hero\\\",\\\"greeting\\\"]\"]';
 await frame().click(greeting);await frame().$eval(greeting,node=>{const range=document.createRange();range.selectNodeContents(node);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);});await page.keyboard.type('Keyboard edit');
 assert.equal(await frame().$eval(greeting,e=>e.innerText),'Keyboard edit');await edit(['home','hero','greeting'],content.home.hero.greeting);
 await page.click('#review');await page.click('#save');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('저장됐습니다'));
 assert.equal(stored.resume.summary,'직접 수정한 이력서 요약');assert.equal(stored.overview.description,'직접 수정한 포트폴리오 소개');assert.equal(stored.projects[3].origin,'직접 수정한 시작 계기');assert.equal(stored.cases[Number(attendance)].designSteps[0].judgment,'서버의 메모리를 고려해 최대 4개로 제한했습니다.');assert.equal(stored.cases[Number(drugIndex)].image.caption,'2025년 처리 산출물');assert.equal(stored.home.actions.blog.label,'블로그 바로가기');assert.equal(writes,1);
 await page.click('#reload');await page.waitForFunction(()=>document.querySelector('#dirty').textContent==='저장된 내용과 같습니다.'&&document.querySelector('#reload').disabled===false);

 await page.click('#editor-mode');

 assert.ok(await page.$('[data-path="home.actions"]'));
 for(const selector of ['#field-home-hero-nameLine','#field-resume-tagline-0','#field-resume-tagline-1'])assert.ok(await page.$(selector),'Home intro must expose '+selector);
 await page.select('#content-language','en');
 await page.waitForFunction(greeting=>document.querySelector('#field-home-hero-greeting')?.value===greeting,{},english.home.hero.greeting);
 await page.$eval('#field-home-hero-greeting',input=>{input.value='Welcome,';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>!document.querySelector('#visual-frame').hidden&&document.querySelector('#visual-frame').contentDocument?.baseURI.includes('/en/'));await edit(['resume','tagline','1'],'Edited English introduction.');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.select('#content-language','ko');
 await page.waitForFunction(()=>document.querySelector('#content-language').value==='en');
 assert.equal(await page.$eval('#field-home-hero-greeting',e=>e.value),'Welcome,');
 await page.click('#review');await page.click('#save');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('저장됐습니다'));
 assert.equal(enStored.resume.tagline[1],'Edited English introduction.');assert.equal(enStored.home.hero.greeting,'Welcome,');assert.equal(enWrites,1);assert.equal(writes,1);
 await page.select('#content-language','ko');
 await page.waitForFunction(greeting=>document.querySelector('#field-home-hero-greeting')?.value===greeting,{},content.home.hero.greeting);

 await page.$eval('#field-home-hero-greeting',input=>{input.value='반갑습니다,';input.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.match(await page.$eval('#intro-preview',e=>e.textContent),/반갑습니다,/);
 for(const [selector,value] of [['#field-home-hero-nameLine','김재형입니다. 이름 편집 확인'],['#field-resume-tagline-0','첫째 줄 편집 확인'],['#field-resume-tagline-1','둘째 줄 편집 확인']])await page.$eval(selector,(input,value)=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));},value);
 assert.match(await page.$eval('#intro-preview',e=>e.textContent),/이름 편집 확인[\s\S]*첫째 줄 편집 확인[\s\S]*둘째 줄 편집 확인/);
 // The resume opens as one intro section plus one section per project and per list.
 await page.click('[data-path="resume"]');
 assert.equal(await page.$eval('#field-resume-role',e=>e.value),content.resume.role);
 assert.equal(await page.$eval('#field-resume-tagline-0',e=>e.value),'첫째 줄 편집 확인');
 assert.equal(await page.$('#field-resume-groups-0-org'),null,'Projects are edited in their own sections');
 await page.click('[data-path="resume.groups.0"]');
 const judgments=await page.$$eval('#fields textarea[id$="-judgment"]',inputs=>inputs.map(i=>i.value));
 assert.deepEqual(judgments,content.resume.groups[0].cases.map(c=>c.judgment));
 assert.match(await page.$eval('label[for="field-resume-groups-0-cases-0-visual-rows-0-0"]',e=>e.textContent),/라벨/);
 for(const id of ['shopping','attendance']){
  const index=content.resume.groups.findIndex(g=>g.id===id);
  assert.equal(await page.$eval(`[data-path="resume.groups.${index}"]`,e=>e.textContent),'이력서 프로젝트: '+content.resume.groups[index].org);
  await page.click(`[data-path="resume.groups.${index}"]`);
  const selector=`#field-resume-groups-${index}-cases-0-judgment`;
  assert.equal(await page.$eval(selector,e=>e.value),content.resume.groups[index].cases[0].judgment);
 }
 await page.click('[data-path="home.coreCases"]');
 await page.$eval('#field-home-coreCases-items-0-label',input=>{input.value='핵심 사례 편집 테스트';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.click('[data-path="projects.2"]');
 await page.$eval('#field-projects-2-displayName',input=>{input.value='쇼핑몰 이름 편집 테스트';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.click('[data-path="overview"]');

 await page.$eval('#field-overview-title',input=>{input.value='테스트 소개 <안전>';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.click('#review');await page.waitForSelector('dialog[open]');
 assert.match(await page.$eval('#changes',e=>e.textContent),/테스트 소개 <안전>/);
 await page.click('#save');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('저장됐습니다'));
 assert.equal(stored.home.hero.nameLine,'김재형입니다. 이름 편집 확인');assert.deepEqual(stored.resume.tagline,['첫째 줄 편집 확인','둘째 줄 편집 확인']);
 assert.equal(stored.home.hero.greeting,'반갑습니다,');assert.equal(stored.overview.title,'테스트 소개 <안전>');assert.equal(writes,2);
 assert.equal(stored.home.coreCases.items[0].label,'핵심 사례 편집 테스트');
 assert.equal(stored.projects[2].displayName,'쇼핑몰 이름 편집 테스트');
 await page.$eval('#field-overview-title',input=>{input.value='충돌 시 보존할 문장';input.dispatchEvent(new Event('input',{bubbles:true}));});
 sha='changed-elsewhere';await page.click('#review');await page.click('#save');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('다른 곳에서'));
 assert.equal(await page.$eval('#field-overview-title',e=>e.value),'충돌 시 보존할 문장');assert.equal(writes,2);
 // A stalled save must stop blocking the editor without losing the draft.
 await page.setRequestInterception(true);
 page.on('request',request=>{if(request.method()!=='POST')request.continue();});
 await page.evaluate(()=>{AbortSignal.timeout=()=>{const c=new AbortController();setTimeout(()=>c.abort(new DOMException('Timed out','TimeoutError')),500);return c.signal;};});
 await page.click('#review');await page.click('#save');
 assert.equal(await page.$eval('#save',e=>e.disabled),true);
 assert.match(await page.$eval('#save-status',e=>e.textContent),/저장 중/);
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('대기를 중단'));
 assert.equal(await page.$eval('#field-overview-title',e=>e.value),'충돌 시 보존할 문장');
 assert.equal(await page.$eval('#review',e=>e.disabled),false);
 assert.equal(await page.$eval('#backup',e=>e.disabled),false);
 assert.equal(writes,2);
 await page.setViewport({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 mkdirSync(new URL('../artifacts',import.meta.url),{recursive:true});await page.screenshot({path:fileURLToPath(new URL('../artifacts/admin-mobile.png',import.meta.url)),fullPage:true});
 await page.setViewport({width:1440,height:960});await page.screenshot({path:fileURLToPath(new URL('../artifacts/admin-desktop.png',import.meta.url))});
 assert.deepEqual(errors,[]);
 fail=true;assert.equal((await call('/admin/api/content',{headers:{Authorization:auth}})).status,502);
 console.log('PASS: inline page editing, actual keyboard input, page/language switching, preview failure recovery, inline save/reload, admin authentication, CSRF, immutable identifiers/URLs, missing token, GitHub save, stale edit conflict, retained draft, stalled-save timeout and visible progress, responsive UI, escaped review, upstream errors');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));globalThis.fetch=nativeFetch;}
