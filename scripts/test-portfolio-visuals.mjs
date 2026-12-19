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
    // 줄바꿈 위치와 무관하게 content의 글과 수치가 도식에 모두 있는지 본다.
    const flat=value=>String(value).replace(/\s/g,'');
    const words=p=>[p.title,p.note,...(p.columns??[]).slice(p.kind==='rank'||p.kind==='bars'||p.kind==='batches'?1:0),...(p.rows??[]).flat(),...(p.items??[]).flat(),...(p.labels??[]),...(p.shots??[]).map(s=>s.caption)].filter(Boolean).map(flat);
    const drawn=sel=>page.$$eval(sel,els=>els.map(el=>el.textContent.replace(/\s/g,'')));
    const same=(texts,panels,where)=>{assert.equal(texts.length,panels.length,where);panels.forEach((p,i)=>words(p).forEach(word=>assert.ok(texts[i].includes(word),`${where}: ${word}`)));};
    for(const [step,fields] of Object.entries(c.stepVisuals??{}))same(await drawn(`#${c.id}-step-${step} .step-visual`),['problem','observed','judgment','implementation','verification'].flatMap(key=>fields[key]??[]),`${lang} ${c.id} step ${step}`);
    same(await drawn('.diagram'),[c.diagram],`${lang} ${c.id} diagram`);
    if(c.resultVisuals){
     same(await drawn('.result-visuals .step-visual'),c.resultVisuals,`${lang} ${c.id} result`);
     assert.equal(await page.$('.result-metrics'),null,'Avoid repeating the same results in metric cards');
    }
    // 글자끼리 겹치거나 그림 밖으로 나가면 실패한다.
    const clashes=await page.$$eval('.figure-scroll svg',els=>els.flatMap(svg=>{const box=svg.getBoundingClientRect(),texts=[...svg.querySelectorAll('text')].map(t=>[t.textContent,t.getBoundingClientRect()]);
     return texts.flatMap(([a,r],i)=>[...(r.left<box.left-1||r.right>box.right+1||r.bottom>box.bottom+1?[a]:[]),...texts.slice(i+1).filter(([,q])=>r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-4&&q.top<r.bottom-4).map(([b])=>`${a} / ${b}`)]);}));
    assert.deepEqual(clashes,[],`${lang} ${width} ${c.id}: overlapping labels`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${lang} ${width} ${c.id}: page overflow`);
    if(c.id==='fruition-jev-evidence'){
     if(lang==='ko'&&width!==320){await page.evaluate(()=>document.documentElement.style.scrollBehavior='auto');await page.locator(`#${c.id}-step-6`).scroll();await (await page.$(`#${c.id}-step-6`)).screenshot({path:`artifacts/visual-web-${width}.png`});}
    }
   }
  }
 }
 console.log('PASS: KO/EN visual data parity, label overlap, and 1440/390/320 layouts.');
}finally{await browser.close();}
