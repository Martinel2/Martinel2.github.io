import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {Document, Packer, Paragraph, TextRun, Tab, ExternalHyperlink, ImageRun, Footer, PageNumber, TabStopType, BorderStyle, Table, TableRow, TableCell, WidthType} from 'docx';

// 이력서 데이터(content.json의 resume)를 웹, PDF와 같은 순서의 편집 가능한 Word로 만든다.
const BLUE='2F5FD0',GRAY='5B616B',INK='1B1D21';
const RIGHT=9638; // A4 본문 폭(좌우 여백 14mm)의 오른쪽 탭
const SITE='https://martinel2.github.io/';

export async function buildResumeDocx(page, lang = 'ko') {
  const dir=process.env.RESUME_DIR||(lang==='en'?'site/en':'site');
  const suffix=lang==='en'?'-en':'';
  const R=JSON.parse(await readFile(lang==='en'?'content.en.json':'content.json','utf8')).resume;
  const base=SITE+(lang==='en'?'en/':'');
  // 테스트가 Word 글자를 웹 이력서 글자와 맞춰 보도록, 페이지에 보이는 글자를 그대로 남긴다.
  const source=await page.browser().newPage();
  await source.goto(pathToFileURL(resolve(dir,'resume.html')).href,{waitUntil:'load'});
  const {text,lead,photo}=await source.$eval('.resume-shell',el=>{const c=el.cloneNode(true);c.querySelectorAll('.cv-actions,.resume-photo').forEach(e=>e.remove());
    c.querySelector('.cv-header').after(...c.querySelectorAll('.resume-lead'));
    // A cover-letter build (scripts/build-cover-letter.mjs) adds a photo and .resume-lead sections to the page.
    return {text:[c.textContent],photo:el.querySelector('.resume-photo')?.src||'',
      lead:[...el.querySelectorAll('.resume-lead')].map(s=>({title:s.querySelector('h2').textContent,items:[...s.querySelectorAll('p,li')].map(e=>({text:e.textContent,li:e.tagName==='LI'}))}))};});
  await source.close();
  await writeFile(`artifacts/resume-docx-source${suffix}.json`,JSON.stringify(text));

  const run=(text,o={})=>new TextRun({text,color:INK,...o});
  // **글** 은 웹과 같이 굵게 쓴다.
  const rich=(text,o={})=>text.split('**').map((part,j)=>run(part,{size:21,...(j%2?{bold:true,...o}:{})}));
  const link=(text,url,o={})=>new ExternalHyperlink({link:url,children:[run(text,{color:BLUE,size:20,...o})]});
  const P=(children,o={})=>new Paragraph({children,...o});
  const small=(t,o={})=>P([run(t,{size:18,color:GRAY})],o);
  const h2=t=>P([run(t,{bold:true,size:25})],{spacing:{before:300,after:120},keepNext:true,border:{bottom:{style:BorderStyle.SINGLE,size:6,color:INK,space:3}}});
  const right=(left,date,o={})=>P([...left,run('\t'+(date||''),{color:GRAY,size:20})],{tabStops:[{type:TabStopType.RIGHT,position:RIGHT}],...o});
  const line=x=>right([run(x.title+' ',{bold:true,size:21}),run([x.org,x.description].filter(Boolean).join(', '),{size:21,color:GRAY})],x.year);
  const shown=items=>items.filter(x=>!x.homeOnly);
  const picture=async(x,width)=>P([new ImageRun({type:'png',data:await readFile(resolve('site',x.src)),transformation:{width,height:Math.round(width*x.height/x.width)},altText:{name:x.alt,title:x.alt,description:x.alt}})],{spacing:{after:60}});
  const body=[];

  if(photo)body.push(P([new ImageRun({type:'jpg',data:await readFile(fileURLToPath(photo)),transformation:{width:70,height:93},
    floating:{horizontalPosition:{relative:'margin',align:'right'},verticalPosition:{relative:'margin',align:'top'},wrap:{type:1}}})]));
  body.push(P([run(R.name,{bold:true,size:46})]));
  body.push(P([run(R.role,{size:24})],{spacing:{after:60}}));
  const contacts=[['kkuldangi2@gmail.com','mailto:kkuldangi2@gmail.com'],[R.links.portfolio,base+'portfolio.html'],[R.links.github,'https://github.com/Martinel2']];
  body.push(P(contacts.flatMap(([t,u],i)=>[...(i?[run('    ')]:[]),link(t,u)]),{spacing:{after:160}}));

  for(const l of lead){
    body.push(h2(l.title));
    for(const x of l.items)body.push(P([run(x.text,{size:21})],{spacing:{after:60},...(x.li?{bullet:{level:0}}:{})}));
  }
  body.push(P([run(R.summary,{size:21})]));
  body.push(h2(R.projectsTitle));
  for(const g of R.groups){
    body.push(right([run(g.org,{bold:true,size:28})],g.dates,{spacing:{before:200},keepNext:true}));
    body.push(P([run(g.role.replaceAll(' | ',', '),{size:21,color:GRAY})],{keepNext:true}));
    body.push(P([run(g.summary,{size:21})],{keepNext:true}));
    for(const k of g.cases){
      const v=k.visual;
      body.push(P([run(k.title+' ',{bold:true,size:23}),link(R.detailLabel,base+k.href)],{spacing:{before:200},keepNext:true}));
      if(k.problem)body.push(P([run(k.problem,{size:21,color:GRAY})],{keepNext:true}));
      body.push(P(rich(k.judgment),{spacing:{after:60},keepNext:Boolean(v||k.result)}));
      if(k.result)body.push(P([run(k.result,{bold:true,size:21})]));
      if(v?.kind==='bars'){
        body.push(small(v.title,{keepNext:true}));
        v.rows.forEach(([label,value],i)=>body.push(P([run(label+'\t',{size:20,color:GRAY}),run(value,{bold:true,size:24,color:i?BLUE:INK})],{tabStops:[{type:TabStopType.LEFT,position:1100}],keepNext:true})));
      }else if(v?.across){
        const none={style:BorderStyle.NONE,size:0,color:'auto'},width=Math.floor(RIGHT/v.shots.length);
        const cells=await Promise.all(v.shots.map(async x=>new TableCell({width:{size:width,type:WidthType.DXA},borders:{top:none,bottom:none,left:none,right:none},children:[small(x.caption),await picture(x,200)]})));
        body.push(new Table({borders:{top:none,bottom:none,left:none,right:none,insideHorizontal:none,insideVertical:none},width:{size:RIGHT,type:WidthType.DXA},columnWidths:v.shots.map(()=>width),rows:[new TableRow({children:cells,cantSplit:true})]}));
      }else if(v)for(const x of v.shots)body.push(await picture(x,Math.min(x.width,360)));
      if(v?.summary)body.push(P(rich(v.summary,{color:BLUE})));
      if(v?.note)body.push(small(v.note));
    }
  }
  body.push(h2(R.extrasTitle));
  for(const x of shown(R.extras)){
    body.push(right([run(x.title,{bold:true,size:21})],x.badge,{keepNext:true}));
    body.push(P([run(x.desc+' ',{size:21}),...(x.links||[]).map(l=>link(l.label,l.url))],{spacing:{after:100}}));
  }
  body.push(h2(R.skillsTitle));
  for(const s of R.coreSkills)body.push(P([run(s.category+'\t',{bold:true,size:21}),run(s.items,{size:21})],{tabStops:[{type:TabStopType.LEFT,position:1500}]}));
  body.push(h2(R.awardsTitle),...shown(R.awards).map(line));
  body.push(h2(R.backgroundTitle),...shown(R.education).map(line),...R.certifications.map(line));

  const footer=new Footer({children:[new Paragraph({tabStops:[{type:TabStopType.RIGHT,position:RIGHT}],children:[
    new TextRun({text:R.name+' | '+R.role,size:16,color:GRAY}),new TextRun({children:[new Tab()]}),
    new TextRun({children:[PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES],size:16,color:GRAY})]})]});
  const doc=new Document({creator:R.name,title:R.name+(lang==='en'?' Resume':' 이력서'),
    styles:{default:{document:{run:{font:{ascii:'Malgun Gothic',hAnsi:'Malgun Gothic',eastAsia:'Malgun Gothic',cs:'Malgun Gothic'},size:21,color:INK,
      language:{value:lang==='en'?'en-US':'ko-KR',eastAsia:'ko-KR'}},paragraph:{spacing:{line:312}}}}},
    sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:737,bottom:850,left:794,right:794,footer:454}}},footers:{default:footer},children:body}]});
  await writeFile(dir+'/resume.docx',await Packer.toBuffer(doc));
  console.log(`Built editable ${dir}/resume.docx from the resume data.`);
}
