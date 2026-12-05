import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:process.env.CI?['--no-sandbox']:[]});
try{
 await mkdir('artifacts',{recursive:true});
 const page=await browser.newPage();
 for(const lang of ['ko','en']){
  const data=JSON.parse(await readFile(lang==='ko'?'content.json':'content.en.json','utf8'));
  // Backgrounds and reasoning need connected prose; evidence lists may remain lists.
  const narrative=[];
  for(const c of data.cases){
   for(const key of ['problem','expected','result','tradeoff'])narrative.push([`${c.id}.${key}`,c[key]??'']);
   for(const [i,step] of (c.designSteps??[]).entries())for(const key of ['problem','judgment'])narrative.push([`${c.id}.step${i+1}.${key}`,step[key]]);
   for(const [i,step] of (c.experiments??[]).entries())for(const index of [1,3])narrative.push([`${c.id}.experiment${i+1}.${index}`,step[index]]);
  }
  for(const project of data.projects)for(const [title,text] of project.contributions??[])narrative.push([`${project.name}.${title}`,text]);
  for(const [name,text] of narrative)assert.ok(!/(?:^|\n)\s*- /.test(text.replaceAll('\\n','\n')),`${lang} ${name}: use prose for background and reasoning`);
  for(const width of [1440,390,320]){
   await page.setViewport({width,height:1000});
   for(const c of data.cases){
    await page.goto(pathToFileURL(resolve(`site/${lang==='en'?'en/':''}portfolio/${c.id}.html`)).href,{waitUntil:'domcontentloaded'});
    await page.evaluate(async()=>{document.querySelectorAll('details').forEach(el=>el.open=true);await document.fonts.ready;});
    for(const [step,fields] of Object.entries(c.stepVisuals??{})){
     const panels=Object.values(fields).flat();
     const rendered=await page.$$eval(`#${c.id}-step-${step} .step-visual`,els=>els.map(el=>({title:el.querySelector('h5').textContent,rows:[...el.querySelectorAll('tbody tr')].map(row=>[...row.cells].map(cell=>cell.textContent)),items:[...el.querySelectorAll('.visual-cards>div,.visual-flow>div')].map(item=>[item.querySelector('b').textContent,item.querySelector('span').textContent])})));
     assert.deepEqual(rendered,panels.map(p=>({title:p.title,rows:p.rows??[],items:p.items??[]})));
    }
    if(c.resultVisuals){
     const rendered=await page.$$eval('.result-visuals .step-visual',els=>els.map(el=>({title:el.querySelector('h5').textContent,rows:[...el.querySelectorAll('tbody tr')].map(row=>[...row.cells].map(cell=>cell.textContent)),note:el.querySelector('.comparison-note')?.textContent??''})));
     assert.deepEqual(rendered,c.resultVisuals.map(p=>({title:p.title,rows:p.rows,note:p.note})),`${lang} ${c.id}: result data and evaluation scope`);
     assert.equal(await page.$('.result-metrics'),null,'Avoid repeating the same results in metric cards');
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${lang} ${width} ${c.id}: page overflow`);
    if(c.id==='fruition-jev-evidence'){
     const smallTables=await page.$$eval(`#${c.id}-step-6 .step-visuals>.step-visual:nth-child(-n+2) .table-scroll`,els=>els.every(el=>el.scrollWidth<=el.clientWidth+1));
     assert.ok(smallTables,`${lang} ${width}: before/after columns must be visible together`);
     const selected=await page.$$eval('.selected-choice',els=>els.map(el=>el.textContent));
     assert.ok(selected.some(text=>text.includes('200'))&&selected.includes('95.4%')&&selected.includes('0.868'));
     if(lang==='ko'&&width!==320){await page.evaluate(()=>document.documentElement.style.scrollBehavior='auto');await page.locator(`#${c.id}-step-6`).scroll();await (await page.$(`#${c.id}-step-6`)).screenshot({path:`artifacts/visual-web-${width}.png`});}
    }
   }
  }
 }
 console.log('PASS: KO/EN visual data parity, selected candidate, and 1440/390/320 layouts; before/after columns visible together.');
}finally{await browser.close();}
