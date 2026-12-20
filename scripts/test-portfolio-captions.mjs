import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:process.env.CI?['--no-sandbox']:[]});
try{
 const page=await browser.newPage();
 for(const lang of ['ko','en']){
  const data=JSON.parse(await readFile(lang==='ko'?'content.json':'content.en.json','utf8'));
  const base='site/'+(lang==='en'?'en/':'');
  for(const width of [1440,390]){
   await page.setViewport({width,height:1000});
   for(const id of [...data.projects.map(p=>p.name.toLowerCase()),...data.cases.map(c=>c.id)]){
    await page.goto(pathToFileURL(resolve(base,'portfolio',id+'.html')).href,{waitUntil:'domcontentloaded'});
    assert.deepEqual(await page.$$eval('figcaption',nodes=>nodes.filter(n=>getComputedStyle(n).textAlign!=='center').map(n=>n.textContent)),[],`${lang} ${id}: captions`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${lang} ${id}: overflow`);
    if(id==='pilltip-data'){
     assert.equal(await page.$$eval('img[src$="pilltip-blocks.png"]',nodes=>nodes.length),1);
     assert.ok(await page.$('#pilltip-data-step-1 img[src$="pilltip-blocks.png"]'));
     assert.match(await page.$eval('#pilltip-data-step-1 figcaption',n=>n.textContent),/2025/);
     if(lang==='ko'&&width===1440)await (await page.$('#pilltip-data-step-1')).screenshot({path:'artifacts/portfolio-2025-output.png'});
    }
   }
  }
  await page.goto(pathToFileURL(resolve(`artifacts/portfolio-detailed-${lang}.html`)).href,{waitUntil:'domcontentloaded'});
  assert.deepEqual(await page.$$eval('figcaption,.gallery .caption,.diagram .caption',nodes=>nodes.filter(n=>getComputedStyle(n).textAlign!=='center').map(n=>n.textContent)),[]);
  const output=await page.$eval('img[src$="pilltip-blocks.png"]',n=>({caption:n.closest('figure').querySelector('figcaption').textContent,step:n.closest('.step').querySelector('h4 b').textContent,page:[...document.querySelectorAll('.slide')].indexOf(n.closest('.slide'))}));
  assert.equal(output.step,'1');assert.match(output.caption,/2025/);
  const spark=await page.$$eval('.step h4',nodes=>{const n=nodes.find(n=>/임계값 0.1|threshold 0.1/.test(n.textContent));return [...document.querySelectorAll('.slide')].indexOf(n.closest('.slide'));});
  assert.ok(output.page<spark,'2025 output must precede the later PySpark experiment');
 }
 const ko=JSON.parse(await readFile('content.json','utf8'));
 const problems=ko.cases.flatMap(c=>[c.problem,...(c.experiments??[]).map(s=>s[1]),...(c.designSteps??[]).map(s=>s.problem)]).concat(ko.resume.groups.flatMap(g=>g.cases.map(c=>c.problem??'')));
 for(const text of problems)for(const line of text.split('\n').filter(s=>s.trim()))assert.match(line.trim(),/(?:습니다|였습니다|했습니다)\.$/);
 console.log('PASS: centered KO/EN captions, desktop/mobile layout, 2025 output before PySpark in web/PDF, polite Korean problem statements');
}finally{await browser.close();}
