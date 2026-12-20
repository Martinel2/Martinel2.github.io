/* Bind the actual published layouts to the same draft used by the form editor. */
function mountPageEditor(doc, data, view, onChange, onSelect, navigate){
 const bindings=[];
 const at=path=>path.reduce((value,key)=>value?.[key],data);
 const create=(tag,text)=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 function bind(node,path,{rich=false,tags=false,heading=null}={}){
  if(!node||typeof at(path)!=='string')return;
  const id=JSON.stringify(path);
  node.dataset.editPath=id;node.tabIndex=0;node.setAttribute('role','textbox');node.setAttribute('aria-multiline','true');
  node.setAttribute('aria-label','문장 편집: '+at(path).slice(0,80));node.title='클릭해서 문장 수정';
  const visibility=()=>{const empty=!at(path).trim();node.classList.toggle('empty',empty);heading?.toggleAttribute('data-empty-heading',empty);};
  const paint=()=>{
   const value=at(path);node.replaceChildren();
   if(tags){value.split(/,(?![^()]*\))/).forEach(text=>node.append(create('span',text.trim())));}
   else if(rich){value.split(/(\*\*.*?\*\*)/gs).forEach(text=>node.append(text.startsWith('**')&&text.endsWith('**')?create('b',text.slice(2,-2)):doc.createTextNode(text)));}
   else node.textContent=value;
   visibility();
  };
  paint();node.contentEditable='plaintext-only';
  node.addEventListener('focus',()=>{if(rich||tags)node.textContent=at(path);onSelect(path);});
  node.addEventListener('input',()=>{const value=node.innerText.replace(/\r\n/g,'\n');if(value.length<=30000){onChange(path,value);visibility();}else{paint();node.blur();}});
  node.addEventListener('blur',paint);
  // Drops and paste remain plain text; links never navigate while typing.
  node.addEventListener('drop',event=>event.preventDefault());
  bindings.push({node,path,id,paint});
 }
 const one=(selector,path,options)=>bind(doc.querySelector(selector),path,options);
 const many=(selector,fn)=>[...doc.querySelectorAll(selector)].forEach(fn);
 function textPart(node,path,options){
  if(!node)return;
  const span=create('span');
  const texts=[...node.childNodes].filter(child=>child.nodeType===3),first=texts.shift();
  if(first){first.replaceWith(doc.createTextNode(first.textContent.match(/^\s*/)[0]),span,doc.createTextNode(first.textContent.match(/\s*$/)[0]));texts.forEach(child=>child.remove());}
  else node.append(span);
  bind(span,path,{...options,heading:node.querySelector(':scope > strong')});
 }
 function lines(node,paths){if(!node)return;node.replaceChildren();paths.forEach((path,i)=>{if(i)node.append(create('br'));const span=create('span');node.append(span);bind(span,path);});}
 const nav=['homeLabel','aboutLabel','skillsLabel','projectsLabel','activitiesLabel'];
 many('.header nav a',(node,i)=>bind(node,['home','navigation',nav[i]]));
 function resumeGroups(){
  data.resume.groups.forEach((group,i)=>{
   const root=doc.getElementById(group.id)||doc.querySelector('#'+group.id+'-dialog article');if(!root)return;
   const base=['resume','groups',String(i)];
   const field=(selector,key,options)=>bind(root.querySelector(selector),[...base,key],options);
   field('.cv-job h3','org');field('.cv-job > span','dates');field('.cv-role','role');field('.cv-summary','summary');
   [...root.querySelectorAll('.cv-case')].forEach((row,j)=>{
    const p=[...base,'cases',String(j)],c=group.cases[j];
    textPart(row.querySelector('h4'),[...p,'title']);bind(row.querySelector('h4 a'),['resume','detailLabel']);
    bind(row.querySelector('.cv-problem'),[...p,'problem']);
    bind(row.querySelector(':scope > div:first-child > p:last-child'),[...p,'judgment'],{rich:true});
    bind(row.querySelector('.cv-result'),[...p,'result']);
    if(c.visual){const v=[...p,'visual'];bind(row.querySelector('.cv-caption'),[...v,'title']);bind(row.querySelector('.cv-sum'),[...v,'summary'],{rich:true});bind(row.querySelector('.cv-visual > small'),[...v,'note']);
     [...row.querySelectorAll('.cv-bar')].forEach((bar,n)=>{bind(bar.querySelector('span'),[...v,'rows',String(n),'0']);bind(bar.querySelector('b'),[...v,'rows',String(n),'1']);});
     [...row.querySelectorAll('.cv-shots figcaption')].forEach((caption,n)=>bind(caption,[...v,'shots',String(n),'caption']));
    }
   });
  });
 }
 function background(home){
  const extras=data.resume.extras.map((item,i)=>({item,path:['resume','extras',String(i)]}));
  if(home){data.home.additionalProjects.items.forEach((item,i)=>extras.push({item:{badge:item.type+' · '+item.period},path:['home','additionalProjects','items',String(i)]}));extras.sort((a,b)=>String(b.item.badge.match(/\d{4}\.\d{2}/g)?.sort().at(-1)).localeCompare(String(a.item.badge.match(/\d{4}\.\d{2}/g)?.sort().at(-1))));}
  const shown=extras.filter(x=>home||!x.item.homeOnly);
  one('#activities > h2',['resume','extrasTitle']);
  many('#activities .cv-extra',(node,i)=>{const p=shown[i]?.path;if(!p)return;const extra=p[0]==='home';bind(node.querySelector('strong'),[...p,extra?'name':'title']);if(!extra)bind(node.querySelector(':scope > p:first-child > span'),[...p,'badge']);textPart(node.querySelector(':scope > p:nth-child(2)'),[...p,extra?'description':'desc']);});
  // The remaining background sections have a stable order: education/certifications, awards.
  const sections=[...doc.querySelectorAll(home?'.home-background-section':'.resume-section')];
  const lists=sections.filter(node=>node.querySelector('.cv-line'));
  const edu=lists[0],awards=lists[1];
  if(edu){bind(edu.querySelector('h2'),['resume','backgroundTitle']);const items=[...data.resume.education.map((item,i)=>({item,path:['resume','education',String(i)]})).filter(x=>home||!x.item.homeOnly),...data.resume.certifications.map((item,i)=>({item,path:['resume','certifications',String(i)]}))];
   [...edu.querySelectorAll('.cv-line')].forEach((node,i)=>{const p=items[i]?.path;if(!p)return;bind(node.querySelector('strong'),[...p,'title']);bind(node.querySelector('span'),[...p,'year']);if(p[1]==='certifications')bind(node.querySelector('em'),[...p,'org']);});}
  if(awards){bind(awards.querySelector('h2'),['resume','awardsTitle']);const items=data.resume.awards.map((item,i)=>({item,path:['resume','awards',String(i)]})).filter(x=>home||!x.item.homeOnly);[...awards.querySelectorAll('.cv-line')].forEach((node,i)=>{const p=items[i]?.path;if(p){bind(node.querySelector('strong'),[...p,'title']);bind(node.querySelector('em'),[...p,'org']);bind(node.querySelector('span'),[...p,'year']);}});}
 }
 function cards(){
  data.cases.forEach((c,i)=>{const node=doc.getElementById(c.id);if(!node?.classList.contains('case-item'))return;const p=['cases',String(i)];bind(node.querySelector('h3 a'),[...p,'title']);bind(node.querySelector(':scope > p:not(.case-item-kicker)'),[...p,'summary']);textPart(node.querySelector('.case-item-kicker'),[...p,'category']);[...node.querySelectorAll('.case-glance > div')].forEach((n,j)=>{bind(n.querySelector('strong'),[...p,'metrics',String(j),'1']);bind(n.querySelector('span'),[...p,'metrics',String(j),'0']);});});
 }
 if(view==='index.html'){
  one('.home-intro > .eyebrow',['home','hero','eyebrow']);
  lines(doc.querySelector('.home-intro h1'),[['home','hero','greeting'],['home','hero','nameLine']]);
  lines(doc.querySelector('.home-lead'),[['resume','tagline','0'],['resume','tagline','1']]);
  one('.home-about > .eyebrow',['home','about','eyebrow']);one('.home-about > h2',['home','about','title']);one('.home-about > p:not(.eyebrow)',['resume','about','0']);one('.home-about > p:last-child',['home','about','description']);
  many('.home-actions a',(node,i)=>textPart(node,['home','actions',['resume','portfolio','github','linkedin','blog'][i],'label']));
  one('#projects > .eyebrow',['home','sections','projectsEyebrow']);one('#projects > h2',['home','sections','projectsTitle']);
  data.projects.forEach((p,i)=>{const node=doc.getElementById('project-'+p.name.toLowerCase());if(!node)return;const path=['projects',String(i)];bind(node.querySelector('h3 a'),[...path,'displayName']);bind(node.querySelector('.project-meta dd'),[...path,'affiliation']);bind(node.querySelector(':scope > p'),[...path,'description']);[...node.querySelectorAll('.project-links a')].forEach((a,n)=>bind(a,[...path,'links',String(n),'label']));bind(node.querySelector('.read-more'),['home','projectLabels','detailsLabel']);});
  one('#skills > .eyebrow',['home','sections','skillsEyebrow']);
  many('.skill-group',(node,i)=>{const p=['resume','skills',String(i)];bind(node.querySelector('p'),[...p,'category']);const tags=node.querySelector('.tags');if(tags){tags.classList.add('editable-skills');bind(tags,[...p,'items'],{tags:true});}});
  one('.home-side .side-section:last-child > .eyebrow',['home','coreCases','title']);many('.arrow-list a',(node,i)=>bind(node,['home','coreCases','items',String(i),'label']));
  one('.writings > .eyebrow',['home','sections','writingsEyebrow']);one('.writings-heading h2',['home','sections','writingsTitle']);one('.writings-heading a',['home','sections','writingsLinkLabel']);
  many('.writings .more-grid > a',(node,i)=>{const p=['writings',String(i)];bind(node.querySelector('span'),[...p,'label']);bind(node.querySelector('h3'),[...p,'title']);bind(node.querySelector('p'),[...p,'description']);});
  resumeGroups();background(true);
 }else if(view==='resume.html'){
  one('.cv-title',['resume','role']);one('.cv-about',['resume','summary']);one('.cv-actions a:first-child',['resume','pdfLabel']);one('.cv-actions a:last-child',['resume','docxLabel']);
  many('.cv-contacts a',(node,i)=>{if(i>0)bind(node,['resume','links',i===1?'portfolio':'github']);});
  one('#projects-list > h2',['resume','projectsTitle']);one('#skill-list h2',['resume','skillsTitle']);
  many('.cv-skill',(node,i)=>{bind(node.querySelector('strong'),['resume','coreSkills',String(i),'category']);bind(node.querySelector('span'),['resume','coreSkills',String(i),'items']);});
  resumeGroups();background(false);
 }else if(view==='portfolio.html'){
  for(const [selector,key] of [['.overview-main > .eyebrow','eyebrow'],['#portfolio-title','title'],['.overview-description','description'],['.profile-role','profileRole']])one(selector,['overview',key]);
  lines(doc.querySelector('.profile-summary'),[['overview','profileLine1'],['overview','profileLine2']]);
  many('.experience-index li',(node,i)=>{bind(node.querySelector('strong'),['overview',`experience${i+1}Title`]);bind(node.querySelector('span'),['overview',`experience${i+1}Description`]);});
  data.projects.forEach((p,i)=>{const node=doc.getElementById('project-'+p.name.toLowerCase());if(!node)return;const path=['projects',String(i)];bind(node.querySelector('.group-head h2'),[...path,'displayName']);bind(node.querySelector('.project-card > p:not(.case-item-kicker)'),[...path,'description']);});cards();
 }else{
  const slug=view.replace('portfolio/','').replace('.html',''),projectIndex=data.projects.findIndex(p=>p.name.toLowerCase()===slug),caseIndex=data.cases.findIndex(c=>c.id===slug);
  if(projectIndex>=0){
   const p=['projects',String(projectIndex)];one('.project-hero h1',[...p,'displayName']);one('.project-hero > p:not(.eyebrow)',[...p,'description']);
   const origin=doc.querySelector('.project-origin');if(origin){origin.replaceChildren();['origin','goal'].forEach(key=>{const span=create('span');origin.append(span,doc.createTextNode(' '));bind(span,[...p,key]);});}
   many('.team-list > div',(node,i)=>{textPart(node.querySelector('dt'),[...p,'team',String(i),'0']);const work=node.querySelector('.me-summary')||node.querySelector('dd');bind(work,[...p,'team',String(i),'1']);});
   many('.me-work li',(node,i)=>{bind(node.querySelector('b'),[...p,'contributions',String(i),'0']);bind(node.querySelector('span'),[...p,'contributions',String(i),'1']);});
   many('.project-gallery figcaption',(node,i)=>bind(node,[...p,'gallery',String(i),'caption']));many('.project-page > .text-link',(node,i)=>bind(node,[...p,'links',String(i),'label']));cards();
  }else if(caseIndex>=0){
   const c=data.cases[caseIndex],p=['cases',String(caseIndex)],part=key=>doc.getElementById(slug+'-'+key);
   one('.case-hero h1',[...p,'title']);one('.case-summary',[...p,'summary']);one('.case-meta',[...p,'period']);many('.case-hero .tags span',(node,i)=>bind(node,[...p,'tags',String(i)]));
   bind(part('background')?.querySelector(':scope > p'),[...p,'problem']);bind(part('background')?.querySelector('.case-expected p'),[...p,'expected'],{heading:part('background')?.querySelector('.case-expected strong')});
   if(c.processTitle)textPart(part('process')?.querySelector('h3'),[...p,'processTitle']);
   many('.experiment-timeline > li',(node,i)=>{const steps=c.designSteps?'designSteps':'experiments',path=[...p,steps,String(i)];bind(node.querySelector('h4'),[...path,steps==='designSteps'?'title':'0']);[...node.querySelectorAll(':scope > p')].forEach(n=>{const key=n.dataset.field;if(key)textPart(n,[...path,steps==='designSteps'?key:String(['problem','observed','judgment'].indexOf(key)+1)]);});});
   many('.table-scroll tbody tr',(row,i)=>[...row.querySelectorAll('td')].forEach((node,j)=>bind(node,[...p,'options',String(i),String(j)])));one('.decision p',[...p,'decision']);
   [...(part('structure')?.querySelectorAll(':scope > ul > li')||[])].forEach((node,i)=>bind(node,[...p,'implementation',String(i)]));one('.diagram-caption',[...p,'diagramCaption']);one('.case-part .project-figure figcaption',[...p,'image','caption']);
   bind(part('result')?.querySelector(':scope > h4'),[...p,'resultTitle']);bind(part('result')?.querySelector(':scope > p:not(.next):not(.source)'),[...p,'result']);one('.limits p',[...p,'tradeoff'],{heading:doc.querySelector('.limits strong')});textPart(doc.querySelector('.next'),[...p,'next']);textPart(doc.querySelector('.source'),[...p,'source']);
   many('.case-hero .case-glance > div',(node,i)=>{bind(node.querySelector('strong'),[...p,'metrics',String(i),'1']);bind(node.querySelector('span'),[...p,'metrics',String(i),'0']);});
   many('.result-metrics > div',(node,i)=>['span','strong','small'].forEach((sel,j)=>bind(node.querySelector(sel),[...p,'metrics',String(i),String(j)])));
   [...(part('result')?.querySelectorAll(':scope > .text-link')||[])].forEach((node,i)=>bind(node,[...p,'links',String(i),'label']));
  }
 }
 const style=create('style',`[data-empty-heading]{display:none!important} [data-edit-path]{white-space:pre-wrap;cursor:text;border-radius:3px;outline:1px dashed #1684b155;outline-offset:3px;min-width:1em} [data-edit-path]:hover{outline:2px solid #1684b1;background:#e6f4ff55} [data-edit-path]:focus{outline:2px solid #087eae;background:#e6f4ff88} [data-edit-path].empty:before{content:'문장 입력';color:#637786;font-size:14px} .editable-skills{line-height:1.8} .companion,.sky-end,.egg-whisper,.graph-quest,.hero-character,.me-node{display:none!important} html{scroll-behavior:auto!important}`);doc.head.append(style);
 doc.addEventListener('click',event=>{
  const editable=event.target.closest('[data-edit-path]');if(editable){event.preventDefault();return;}
  const close=event.target.closest('dialog form button');if(close){event.preventDefault();close.closest('dialog').close();return;}
  const link=event.target.closest('a');if(!link)return;event.preventDefault();
  const url=new URL(link.getAttribute('href'),doc.baseURI);if(url.origin!=='https://martinel2.github.io')return;
  const dialog=doc.getElementById(url.hash.slice(1)+'-dialog');if(dialog){dialog.showModal();return;}
  if(url.hash&&url.pathname===new URL(doc.baseURI).pathname){doc.getElementById(url.hash.slice(1))?.scrollIntoView();return;}
  navigate(url.pathname.replace(/^\/(en\/)?/,'')||'index.html',url.hash);
 });
 doc.addEventListener('submit',event=>event.preventDefault());
 return {sync(path){const id=JSON.stringify(path);bindings.filter(b=>b.id===id&&b.node!==doc.activeElement).forEach(b=>b.paint());},setBusy(busy){bindings.forEach(b=>b.node.contentEditable=busy?'false':'plaintext-only');},count:bindings.length};
}
