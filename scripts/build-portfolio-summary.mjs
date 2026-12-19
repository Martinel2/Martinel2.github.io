import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// 소개 페이지에서 내려받는 제출용 포트폴리오. 배치와 문구는 제출본(지마켓, 카카오뱅크, SK증권)을 따른다.
// 본문은 1280x720 좌표에 직접 배치하고, 겹침과 넘침은 빌드할 때 검사한다.
export async function buildPortfolioSummary(browser, lang) {
  const PAGES=18;
  const en=lang==='en', t=(ko,enText)=>en?enText:ko;
  const dir=en?'site/en':'site';
  const base=`https://martinel2.github.io/${en?'en/':''}`;
  const content=JSON.parse(await readFile(en?'content.en.json':'content.json','utf8'));
  const R=content.resume;
  const projects=JSON.parse(await readFile('portfolio-projects.json','utf8'));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const br=s=>esc(s).replaceAll('\n','<br>');
  const INK='#0a0c10',GRAY='#5a6072',LINE='#c8ccd4',BLUE='#2f5fd0',SKY='#a6d6f0',PALE='#d9edf9';

  const at=(x,y,w,s,cls='')=>`<div class="${cls}" style="left:${x}px;top:${y}px;width:${w}px">${s}</div>`;
  const head=(x,y,s,cls='')=>at(x,y,560,esc(s),`head ${cls}`);
  const step=(x,y,n,s,w=400)=>at(x,y,w,`<b>0${n}</b>${esc(s)}`,'step');
  const list=(x,y,w,...items)=>at(x,y,w,items.map(s=>`<p>- ${br(s)}</p>`).join(''),'list');
  const note=(x,y,w,s)=>at(x,y,w,br(s),'note');
  const result=(x,y,w,before,after)=>at(x,y,w,`${before?`<i>${esc(before)} →</i> `:''}${esc(after)}`,'result');
  const shot=(x,y,w,h,file,alt)=>`<img src="${pathToFileURL(resolve('site/assets/projects',file))}" alt="${esc(alt)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;object-fit:contain">`;

  const text=(x,y,s,size=16,{fill=INK,bold=false,anchor='start'}={})=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${bold?' font-weight="700"':''}>${esc(s)}</text>`;
  const line=(points,{color=INK,arrow=false,dash=false,width=1.6}={})=>`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}"${dash?' stroke-dasharray="5 4"':''}${arrow?` marker-end="url(#${color===BLUE?'blue':'ink'})"`:''}/>`;
  const arrow=(x1,x2,y,label='')=>line(`${x1},${y} ${x2},${y}`,{arrow:true})+(label?text((x1+x2)/2,y-13,label,15,{fill:GRAY,anchor:'middle'}):'');
  const rect=(x,y,w,h,fill='#fff',stroke='none',width=1.5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle=(x,y,r,color=INK)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${color}" stroke-width="2.4"/>`;
  const doc=(x,y,lines=`<path d="M11 32h34M11 44h34M11 56h22" stroke="${INK}" stroke-width="2.2"/>`)=>`<g transform="translate(${x},${y})"><path d="M0 0h40l16 16v58H0z" fill="#fff" stroke="${INK}" stroke-width="2.4"/><path d="M40 0v16h16" fill="none" stroke="${INK}" stroke-width="2.4"/>${lines}</g>`;
  const folder=(x,y)=>`<path transform="translate(${x},${y})" d="M0 0h24l8 10h40v52H0z" fill="#fff" stroke="${INK}" stroke-width="2.4"/>`;
  const marks=[['ink',INK],['blue',BLUE]].map(([id,c])=>`<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="${c}"/></marker>`).join('');
  const draw=(...parts)=>`<svg width="1280" height="720" viewBox="0 0 1280 720"><defs>${marks}</defs>${parts.join('')}</svg>`;

  const slides=[];
  const slide=(crumb,title,sub,id,...body)=>slides.push(`<section>${at(46,26,700,esc(crumb),'note')}<a href="${base}portfolio/${id}.html">${t('상세 과정 보기 ↗','Full case ↗')}</a><h2>${esc(title)}</h2>${at(46,104,1188,br(sub),'sub')}${body.join('')}${at(1194,680,40,String(slides.length+1).padStart(2,'0'),'number')}</section>`);

  const stack=(key,name,id,sub)=>{
    const spec=projects[key];
    slide(t(`${name} / 전체 기술`,`${name} / Technology`),t(`${name} 전체 기술과 담당 범위`,`${name} technology and ownership`),sub,id,
      at(46,160,1188,`<table>${(en?spec.sectionsEn:spec.sections).map(([area,tech],i)=>{
        const scope=spec.ownership[i],detail=(en?spec.ownershipNotesEn:spec.ownershipNotes)[i];
        const owner=scope==='own'?t('본인','Me'):detail?detail.replace(/^(본인 담당|My scope): ?/,t('본인: ','Me: ')):t('팀원','Teammates');
        return `<tr${scope==='team'?'':' class="own"'}><th>${esc(area)}</th><td>${esc(tech.replaceAll('\n',' / '))}</td><td>${esc(owner)}</td></tr>`;
      }).join('')}</table>`));
  };
  const architecture=(key,name,id,sub,...parts)=>slide(t(`${name} / 전체 구조`,`${name} / Architecture`),t(`${name} 전체 서비스 구조`,`${name} service architecture`),sub,id,draw(...parts),
    at(46,674,900,`${t('파란 영역: 본인 담당 / 주요 연결만 표시','Blue area: my scope / main connections only')} &nbsp; <u><a class="inline" href="${esc(projects[key].source)}">${t('원본 아키텍처 ↗','Original architecture ↗')}</a></u>`,'note'));
  const logo=(x,y,size,file)=>`<image x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" href="${pathToFileURL(resolve('site/assets/logos',file.includes('.')?file:`${file}.svg`))}"/>`;
  // 로고를 (x,y)에 놓고 이름과 설명을 아래에 쓴다. 로고가 여러 개면 나란히 놓는다.
  const tech=(x,y,files,label,detail='',{size=50,own=false}={})=>[files].flat().map((f,i,all)=>logo(x+(i-(all.length-1)/2)*(size+12),y,size,f)).join('')
    +text(x,y+size/2+23,label,17,{bold:true,fill:own?BLUE:INK,anchor:'middle'})+(detail?detail.split('\n').map((s,i)=>text(x,y+size/2+43+i*18,s,14,{fill:GRAY,anchor:'middle'})).join(''):'');
  const area=(x,y,w,h,fill,stroke,dash=false)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${dash?' stroke-dasharray="6 5"':''}/>`;
  const both=points=>line(points,{arrow:true,color:BLUE,width:2}).replace('marker-end','marker-start="url(#blue)" marker-end');

  const links=[[base,'briefcase',t('소개 페이지','Website')],['https://github.com/Martinel2','github','GitHub'],['https://www.linkedin.com/in/%EC%9E%AC%ED%98%95-%EA%B9%80-b75920345/','linkedin','LinkedIn'],['https://velog.io/@kkuldangi3/posts','file-text','Velog']]
    .map(([url,icon,label])=>`<a class="button" href="${url}"><img src="${pathToFileURL(resolve('site/assets/icons',`${icon}.svg`))}" alt="">${label}</a>`).join('');
  slides.push(`<section class="cover"><aside><b>${esc(R.name)}</b><p>${esc(R.role)}</p></aside><div style="left:90px;bottom:70px"><p class="lead">${esc(R.tagline[0])}</p><h1 style="font-size:56px">${esc(R.tagline[1])}</h1><p class="links" style="max-width:1000px">${br(R.about[0])}</p><nav>${links}</nav></div></section>`);

  slide(t('Fruition / AI SW마에스트로 17기','Fruition / AI SW Maestro, 17th cohort'),t('LLM Wiki 기반 지식 관리 워크스페이스 - Fruition','Fruition, an AI knowledge workspace built on an LLM Wiki'),
    t('여러 문서의 내용을 Wiki로 정리해 필요한 정보를 검색하고 문서 작성에 활용','Turns documents into a Wiki to cut the effort of finding and organizing information, then uses it for search and editing'),'fruition-agent',
    head(46,156,t('Wiki로 연결한 개념과 원문','Concepts linked to their sources')),shot(46,192,482,338,'deck-fruition-wiki.png','Wiki graph'),
    head(664,156,t('답변의 인용에서 원문으로 이동','Click a citation to open its source')),shot(664,192,517,338,'deck-fruition-query.png','Citation'),draw(arrow(544,648,360)),
    note(46,540,900,t('화면 구현: 팀원 / Wiki 생성과 검색, 답변: 본인','Frontend: teammate / Wiki generation, search, and answers: me')),
    head(46,584,t('담당 범위 / AI 파트 리드','My scope / AI lead'),'blue'),at(46,616,580,esc(t('PDF → Markdown 변환, Wiki로 지식 구조화, RAG 기반 질의 및 문서 편집 Agent, MCP, 평가셋을 통한 AI 품질 평가','PDF conversion, Wiki upkeep, AI agents, AI evaluation, MCP'))),
    note(46,en?644:668,590,t('팀원: Spring 백엔드, 프론트엔드, DevOps / 외주 디자이너 협업','Teammates: Spring backend, frontend, DevOps / external designer')),
    head(664,584,t('개발 환경','Environment')),at(664,616,560,br(t('본인: Python, FastAPI, LangGraph, PostgreSQL, Kafka\n팀: Spring Boot, Next.js, Redis, Docker, AWS EKS','Me: Python, FastAPI, LangGraph, PostgreSQL, Kafka\nTeam: Spring Boot, Next.js, Redis, Docker, AWS EKS'))),
    note(664,671,500,t('2026.04 — 2026.12 / 약 30명 대상 알파 테스트','2026.04 — 2026.12 / alpha test with about 30 users')));
  stack('fruition','Fruition','fruition-agent',t('서비스 분리는 팀원, 멘토와 함께 설계 / AI 파트는 AI 코딩 도구로 구현하고 설계, 코드 검토와 평가 담당','Service boundaries designed with teammates and mentors / AI part built with coding tools; I designed, reviewed, and evaluated'));
  architecture('fruition','Fruition','fruition-agent',t('오래 걸리는 AI 작업은 Kafka로 전달해 요청 처리와 분리','Long AI jobs go through Kafka, apart from request handling'),
    area(290,150,670,420,'#fff','#ed7100',true),logo(312,172,30,'eks'),text(334,178,'AWS EKS',15,{bold:true}),
    area(520,166,424,394,'#eef4fd',BLUE),text(928,190,t('AI 파트 / 본인 담당','AI part / my scope'),15,{bold:true,fill:BLUE,anchor:'end'}),
    circle(88,322,13),`<path d="M62 372c0-34 52-34 52 0" fill="none" stroke="${INK}" stroke-width="2.4"/>`,text(88,398,t('사용자','User'),17,{bold:true,anchor:'middle'}),
    line('126,345 170,345',{arrow:true}),tech(208,345,'alb','ALB',t('경로별 연결','Routing')),
    line('240,345 354,345',{arrow:true}),line('312,345 312,232 354,232',{arrow:true}),line('312,345 312,455 354,455',{arrow:true}),
    tech(400,232,'nextjs',t('웹 화면','Web'),'Next.js'),tech(400,345,'spring','Access',t('인증, 권한','Auth, access')),tech(400,455,'spring','Document',t('문서, 채팅','Docs, chat')),
    line('446,438 488,438 488,240 552,240',{arrow:true}),
    tech(622,240,['fastapi','mcp'],'AI API',t('FastAPI, MCP\n질의와 도구 요청','FastAPI, MCP\nQueries and tools'),{own:true}),line('622,338 622,414',{arrow:true,color:BLUE,width:2}),
    both('448,460 586,460'),tech(622,448,'apachekafka','Kafka',t('작업 요청과 결과','Jobs and results'),{own:true}),
    both('660,448 766,448'),tech(836,448,['python','langgraph'],'AI Worker',t('Python, LangGraph\nPDF 변환, Wiki 생성\n질의, 문서 편집','Python, LangGraph\nPDF, Wiki, queries,\nediting'),{own:true}),
    line('836,412 836,240 1010,240',{arrow:true,color:BLUE,width:2}),
    tech(1114,212,['openai','gemini','claude'],t('AI 모델','AI models'),'GPT, Gemini, Claude, Jev',{size:42,own:true}),
    line('960,445 990,445',{width:1.6}),line('990,345 990,555',{width:1.6}),...[345,450,555].map(y=>line(`990,${y} 1034,${y}`,{arrow:true})),
    ...[['postgresql','PostgreSQL',t('서비스별 DB, 벡터','DB per service')],['redis','Redis',t('권한 조회 캐시','Permission cache')],['s3','Amazon S3',t('원본 파일과 결과','Files and results')]]
      .map(([f,n,d],i)=>logo(1066,345+i*105,48,f)+text(1102,341+i*105,n,17,{bold:true})+text(1102,362+i*105,d,14,{fill:GRAY})),
    text(290,626,t('배포와 운영 / 팀원','Deployment / teammates'),15,{bold:true}),
    ...[['docker','Docker'],['terraform','Terraform'],['githubactions','GitHub Actions'],['cloudwatch','CloudWatch']].map(([f,n],i)=>logo([500,620,760,924][i],621,32,f)+text([524,644,784,948][i],626,n,15)));

  slide(t('Fruition / Wiki 검색','Fruition / Wiki search'),t('RAG 기반 지식 검색','Finding evidence that the top 8 missed'),t('본인: 평가셋 작성, 근거 선택 방식 결정, AI가 작성한 코드 검토','Me: wrote the evaluation set, chose the selection method, reviewed AI-written code'),'fruition-jev-evidence',
    step(46,158,1,t('문제','Problem')),step(468,158,2,t('해결','Decision')),step(892,158,3,t('결과','Evaluation and result'),340),
    draw(...Array.from({length:11},(_,i)=>rect(60,222+i*21,150,15,i<8?PALE:'#fff',i===9?BLUE:i<8?SKY:LINE,i===9?2.2:1.5)),line('46,387 216,387',{dash:true}),text(224,392,'Top-8',15),text(220,424,t('정답 근거','Evidence'),16,{fill:BLUE,bold:true}),
      `<path d="M222 254C340 254 390 310 476 318M222 317C340 317 390 322 476 324" fill="none" stroke="${LINE}" stroke-width="1.6"/><path d="M306 418C390 418 400 330 476 330" fill="none" stroke="${BLUE}" stroke-width="2" marker-end="url(#blue)"/>`,
      circle(522,324,44),text(522,331,'Jev',21,{bold:true,anchor:'middle'}),arrow(572,884,324,t('필요한 근거만 전달','Only what the question needs')),doc(900,286,`<path d="M11 32h34" stroke="${INK}" stroke-width="2.2"/><path d="M11 44h34M11 56h22" stroke="${BLUE}" stroke-width="3.2"/>`),text(974,318,t('답변과 인용','Answer and citations'),19,{bold:true}),text(974,343,t('인용을 눌러 원문 확인','Click to see the source'),15,{fill:GRAY})),
    list(46,478,390,t('검색한 자료에 있는 근거를 답변에 활용하지 못함','Happened in 76 of 90 questions'),t('90문항 중 76문항에서 정답 근거가 상위 8개에 없음','The evidence was retrieved, but ranked below 8'),t('가중치와 RRF를 조정해도 점수가 비슷함','Tuning weights and RRF barely helped')),
    list(468,478,390,t('분야마다 표현이 달라 가중치 조정으로 해결하지 못함','Wording differs by field, so one weighting failed'),t('Jev로 질문에 필요한 근거를 선택하도록 변경','Let Jev pick the evidence instead of rank'),t('GPT보다 비용이 낮은 Jev 사용\n(같은 선택지의 라우팅 비교에서 GPT가 약 2.5배)','In a routing test with the same choices,\nGPT cost about 2.5×')),
    list(892,478,340,t('문서 11개, 100문항 × 3회','100 questions from 11 documents'),t('팀원이 질문 검수','Reviewed by teammates, 3 runs each')),
    note(892,546,340,t('Wiki RAG 최종 답변 정답률','Final answer accuracy')),result(892,566,340,'71.7%','93.0%'),note(892,622,340,t('근거 적합성 70.0% → 95.4%','Evidence suitability 70.0% → 95.4%')),
    note(46,674,900,t('답변과 채점 모델: gpt-6-luna / 위 그림은 개념도','gpt-6-luna for both answers and grading / the list on the left is a concept diagram')));

  const PX=n=>110+(300-n)*1.9, PY=v=>(0.9-v)*1350+250;
  const recall=[[300,.873],[200,.868],[150,.849],[100,.808]];
  slide(t('Fruition / Wiki 검색','Fruition / Wiki search'),t('Wiki 검색 비용 절감','Cutting the cost that came with accuracy'),t('Jev 적용 후 1,000회당 추정 비용이 $0.19–0.35에서 약 $2.7로 증가 / 본인: 측정과 후보 수 결정','With Jev, the estimated cost per 1,000 requests rose from $0.19–0.35 to about $2.7 / Me: measurement and candidate count'),'fruition-jev-evidence',
    step(46,158,1,t('근거 후보를 300개에서 200개로 축소','From 300 candidates to 200'),520),step(664,158,2,t('요청 크기를 중복 계산하던 오류 수정','Fixed request size being counted twice'),560),
    draw(text(46,224,t('정답 인용문 재현율','Citation recall'),15,{fill:GRAY}),line('92,400 520,400',{color:LINE}),line(recall.map(([n,v])=>`${PX(n)},${PY(v)}`).join(' '),{color:BLUE,width:2.4}),
      ...recall.map(([n,v])=>`<circle cx="${PX(n)}" cy="${PY(v)}" r="${n===200?9:5.5}" fill="${n===200?BLUE:'#fff'}" stroke="${BLUE}" stroke-width="2.2"/>`+text(PX(n),PY(v)-18,v.toFixed(3),n===200?19:16,{bold:n===200,fill:n===200?BLUE:INK,anchor:'middle'})+text(PX(n),424,n,16,{bold:n===200,fill:n===200?BLUE:GRAY,anchor:'middle'})),
      text(520,424,t('후보 수','Count'),15,{fill:GRAY}),
      text(664,236,t('수정 전: 필요 이상으로 나눠 호출','Before: split into needlessly small calls'),16,{bold:true}),...Array.from({length:14},(_,i)=>rect(664+i*36,252,28,34,PALE,SKY)),
      text(664,344,t('수정 후: 한도까지 묶어 호출','After: bundled up to the limit'),16,{bold:true}),...Array.from({length:7},(_,i)=>rect(664+i*72,360,64,34,BLUE))),
    list(46,462,520,t('150개부터 재현율이 떨어져 200개로 결정','Recall dropped from 150, so I chose 200'),t('근거 적합성 95.0% → 95.4%','Evidence suitability held, 95.0% → 95.4%')),note(46,562,500,t('후보 수에 비례하는 비용','Cost tied to candidate count')),result(46,582,560,'',t('약 3분의 1 감소','about a third less')),
    note(664,420,560,t('위 그림은 개념도','Concept diagram of how requests are bundled')),
    list(664,462,560,t('별도 20문항 × 3회로 수정 전후 비교','Compared on a separate 20 questions, 3 runs each'),t('입력 토큰 713만 → 525만','Input tokens 7.13M → 5.25M'),t('근거 충족 94.1% → 100%','Evidence sufficiency 94.1% → 100%')),
    note(664,562,560,t('AI 호출 횟수','AI calls')),result(664,582,560,t('460회','460'),t('227회','227')));

  slide(t('Fruition / Skill과 문서 편집','Fruition / Skills and editing'),t('문서 편집 자동화와 품질 검증','Repeated work as Skills, changes only after approval'),t('본인: Skill 작성과 검사 흐름 설계, 평가셋 작성, AI가 작성한 코드 검토','Me: designed the Skill and inspection flow, wrote the evaluation set, reviewed AI-written code'),'fruition-agent',
    head(46,150,t('AI 편집안을 수락하면 문서에 반영','Nothing is saved until you accept the AI draft')),shot(46,188,600,398.9,'deck-fruition-edit.png',t('AI 편집안과 거절, 수락 버튼','AI draft with reject and accept buttons')),
    note(46,604,600,t('요청: "핵심용어정리를 표로 정리하고 정의 설명을 한줄로 짧게 요약해줘"\n빨간 줄은 지울 내용, 파란 표는 AI 편집안 / 화면 구현: 팀원','Request: "Turn the key terms into a table with one-line definitions"\nRed: text to remove, blue: AI draft / Frontend: teammate')),
    step(700,150,1,t('문제','Problem'),500),list(700,196,534,t('사용자마다 반복하는 작업과 문서 양식이 다름','Each user has different repeated tasks and formats'),t('평가에서 정상적인 표도 실패로 처리','The evaluation failed valid tables')),
    step(700,276,2,t('해결','Decision and evaluation'),500),list(700,322,534,t('사용자별 작업을 Skill로 저장해 문서 편집\n게시 전 권한과 위험 문구 검사, 실행 버전 고정','Skills are checked before publishing and run on a fixed version'),t('승인 범위를 벗어난 변경이 있는지 저장 전에 검사','Changes outside the approved scope are rechecked'),t('표 평가 기준 수정, 팀원이 검수한 요청 30개 × 3회로 평가','Fixed the criteria, then ran 30 reviewed requests 3 times'),t('코드 검사와 Claude 블라인드 채점을 모두 통과하면 성공','Must pass both code checks and blind Claude grading')),
    step(700,484,3,t('결과','Result'),500),note(700,532,400,t('편집 요청 성공 횟수','Successful edits')),result(700,550,500,'77/90','80/90'));

  const X=[250,430,610,790],names=[t('폴더 변경','Folder'),t('문서 수정','Edit'),t('문서 이동','Move'),t('문서 수정','Edit')];
  slide(t('Fruition / 작업 취소','Fruition / Cancellation'),t('작업 취소 시 변경 내용 복구','Undoing changes left by a cancelled task'),t('본인: 실행 기록과 복구 방식 설계, AI가 작성한 코드 검토','Me: designed execution records and recovery, reviewed AI-written code'),'fruition-rollback',
    draw(text(46,220,t('작업 전','Before'),18,{bold:true}),text(46,244,t('폴더 2개, 문서 6개','2 folders, 6 docs'),15,{fill:GRAY}),arrow(184,242,214),
      ...X.map((x,i)=>(i?doc(x+10,176):folder(x,184))+text(x+38,276,names[i],17,{bold:true,anchor:'middle'})+(i<3?arrow(x+84,x+176,214):'')),arrow(874,946,214),
      circle(984,214,30),`<path d="M973 203l22 22M995 203l-22 22" stroke="${INK}" stroke-width="2.6"/>`,text(1030,210,t('취소','Cancel'),19,{bold:true}),text(1030,234,t('새 쓰기를 막고 대기','Block new writes'),15,{fill:GRAY}),
      line('984,252 984,346 110,346 110,264',{color:BLUE,arrow:true,width:2.4}),...X.map((x,i)=>line(`${x+38},288 ${x+38},328`,{dash:true})+circle(x+38,346,15,BLUE)+text(x+38,352,4-i,16,{bold:true,fill:BLUE,anchor:'middle'})),
      text(1004,340,t('기록한 값으로','Restore recorded'),17,{bold:true,fill:BLUE}),text(1004,364,t('역순 복구','values in reverse'),17,{bold:true,fill:BLUE})),
    step(46,404,1,t('문제','Problem')),list(46,452,330,t('작업을 취소해도 이미 저장된 변경은 남음','Stopping leaves the saved changes behind'),t('DB 2개와 객체 저장소를 함께 복구해야 함','Two databases and object storage must be restored together')),
    step(420,404,2,t('해결','Decision')),list(420,452,370,t('AI에게 되돌리도록 요청하면 원래 값을\n보장하지 못함','Asking AI to reverse it cannot guarantee\nthe original values'),t('변경 전후 값과 승인 범위를 기록해 역순으로 복구','Record before/after values and approved scope'),t('작업 이후 생긴 다른 변경은 유지','Keep changes made after the task')),
    step(838,404,3,t('결과','Test and result')),list(838,452,400,t('실행 중 9개 지점에서 각각 취소해 테스트','Cancelled at each of 9 points'),t('응답이 유실되면 새 Worker가 이어서 복구','A new worker resumed after a lost response')),result(838,520,400,'',t('9개 지점 모두 복구','All 9 points restored')),note(838,574,400,t('복구 중 AI 호출 0회 / 테스트 환경의 결과','0 AI calls during recovery / test environment')),
    note(46,674,1100,t('위 그림은 개념도 / 기록이 남은 변경만 복구 가능 / 운영 복구율은 미측정','Concept diagram of the order of changes / limited to recorded changes / production recovery rate not measured')));

  slide(t('Fruition / PDF 변환','Fruition / PDF conversion'),t('PDF → Markdown 변환과 문서 복원','Converting each PDF element differently'),t('본인: 변환 방식 비교와 결정, 품질 평가, AI가 작성한 코드 검토','Me: compared and chose conversion methods, evaluated quality, reviewed AI-written code'),'fruition-document',
    head(46,146,t('논문 원본','Original paper')),shot(46,190,356,147,'deck-pdf-original.png',t('논문 원본의 수식','Formula in the paper')),
    head(462,146,t('기존 변환: 수식 누락','Before: formulas lost')),shot(462,190,356,81.6,'deck-pdf-before.png',t('기존 변환을 Fruition 편집기에서 연 화면','Previous output in the Fruition editor')),
    head(878,146,t('변경 후: 수식 복원','After: formulas restored'),'blue'),shot(878,190,356,153,'deck-pdf-after.png',t('바꾼 변환을 Fruition 편집기에서 연 화면','New output in the Fruition editor')),
    note(462,286,356,t('수식 자리에 변환 실패 표시만 남고 글자 깨짐\n논문 4개, 30쪽의 수식 44개 모두 변환 실패','Only a failure marker and broken characters remain\nSame for all 44 formulas in 4 papers, 30 pages')),note(878,357,356,t('같은 논문 4개에서 수식 43개 출력','43 formulas output from the same 4 papers')),
    step(46,452,1,t('문제와 시도한 방법','Attempts to fix broken tables'),380),
    list(46,500,376,t('오류 부분만 AI로 보정: 오류 107개를 찾지 못함','Repair only errors: 107 went undetected'),t('OCR 검사 추가: 정상인 50개를 오류로 판정','Add OCR checks: 50 false alarms'),t('페이지 전체를 AI로 변환: 표, 수식 일치 58.84%','Whole pages: tables, formulas 58.84%')),
    step(462,452,2,t('해결','What I chose'),380),
    at(462,500,390,t(`<b>본문</b> 도구로 추출하고 깨진 글자와 순서만 AI로 보완<br><b style="color:${BLUE}">표와 수식</b> 원본 영역을 잘라 AI로 복원<br><b>이미지</b> 원본 사용<br>값과 기호, 구조는 코드로 검사`,`<b>Body text</b> Extract, AI fixes characters, order<br><b style="color:${BLUE}">Tables, formulas</b> Crop and restore with AI<br><b>Images</b> Keep the original<br>Values and structure rechecked in code`)),
    step(878,452,3,t('결과','Evaluation and result'),350),
    at(878,496,356,`<table class="elements"><tr>${[t('표 셀','Cells'),t('수식','Formulas'),t('제목','Headings'),t('본문','Text'),t('이미지','Images')].map(h=>`<th>${h}</th>`).join('')}</tr><tr><td>99.3%</td><td>100%</td><td>97.6%</td><td>96.1%</td><td>91.3%</td></tr></table>`),
    note(878,566,356,t('법령, 논문, 스캔 등 PDF 15개, 111쪽을 3회씩 변환\n표 12,675칸 중 숫자 오독 1건\n스캔 문서 2개는 페이지 일부 누락\n정답 작성과 판정은 Claude, 사람 검수 X','15 PDFs (law, papers, scans), 111 pages, 3 runs\n1 misread number in 12,675 table cells\nMissing pages remain in 2 scanned PDFs\nReferenced and graded by Claude, no human review')),
    note(46,664,1120,t('출처: Xu et al., IET Electric Power Applications, 2025, 식 (3) (CC BY) / 두 변환의 출력을 Fruition 편집기에서 연 화면, 화면 구현: 팀원\n수식 예시와 03의 수치는 별도 평가 / 01의 시도는 평가 문서와 기준이 각각 다름','Source: Xu et al., IET Electric Power Applications, 2025, Eq. (3) (CC BY) / Both outputs opened in the Fruition editor, frontend: teammate\nThe formula example and 03 are separate evaluations / Attempts in 01 used different documents and criteria, so figures are not comparable')));

  const job=(x,y,s,w=56)=>rect(x,y,w,34,PALE,SKY)+text(x+w/2,y+23,s,16,{anchor:'middle'});
  slide(t('Fruition / 알파 테스트와 처리 시간','Fruition / Alpha test and speed'),t('MCP 연결과 문서 병렬 분석','Connecting your own AI, and parallel analysis'),t('본인: MCP와 Worker 구조 설계, Worker 개수 결정, AI가 작성한 코드 검토','Me: designed MCP and workers, chose the worker count, reviewed AI-written code'),'fruition-mcp',
    step(46,150,1,t('사용하던 AI를 Fruition에 연결','MCP for the AI you already use'),540),step(664,150,2,t('Worker를 늘려 여러 문서를 동시에 분석','Analyze other documents while waiting on AI'),570),
    note(46,198,560,t('Codex에서 Fruition Wiki 검색','Searching the Fruition Wiki from Codex')),
    shot(46,222,560,40,'deck-mcp-question.png',t('Codex에 입력한 질문','Question in Codex')),shot(46,262,560,18.7,'deck-mcp-call.png',t('Fruition MCP 호출','Fruition MCP call')),shot(46,280.6,560,53.3,'deck-mcp-answer.png',t('Wiki 근거로 답변','Answer citing the Wiki')),
    note(46,348,560,t('외부 AI가 보낸 편집안을 Fruition 웹에서 확인','Reviewing an external AI draft on the Fruition web')),
    shot(46,372,560,151,'deck-mcp-diff.png',t('변경 전후 비교','Before and after')),shot(474,523,132,38.2,'deck-mcp-buttons.png',t('거절과 수락 버튼','Reject and accept')),
    note(46,530,400,t('중간 출력은 생략 / 웹 화면 구현: 팀원','Intermediate output omitted / Frontend: teammate')),
    draw(text(664,250,t('Worker 1개','1 worker'),16,{bold:true}),...['A','B','C','D'].map((s,i)=>job(780+i*62,228,s)),text(1046,251,t('282.11초','282.11 s'),19,{fill:GRAY}),
      text(664,346,t('Worker 4개','4 workers'),16,{bold:true}),...['A','B','C','D'].map((s,i)=>job(780,284+i*30,'',56).replace('height="34"','height="25"')+text(808,302+i*30,s,15,{anchor:'middle'})),text(1046,349,t('73.89초','73.89 s'),28,{bold:true,fill:BLUE})),
    list(46,574,580,t('AI 이용 비용이 부담된다는 알파 테스트 의견을 반영해 MCP 구현','Alpha testers found AI costs a burden'),t('수락한 편집안만 저장, Codex와 Claude Code에서 동작 확인','Saved only on accept, checked in Codex and Claude Code')),
    list(664,440,570,t('문서 4개 분석 시간 약 74% 단축','Analysis time for 4 documents cut by about 74%'),t('메모리 사용량 증가(351.7 → 1,401.0MiB)를 고려해 최대 4개로 결정','Memory rose 351.7 → 1,401.0 MiB, so I capped it at 4'),t('생성 결과의 내용 보존 정도에는 차이 있음','How much content was preserved also varied')),
    note(664,530,570,t('조건별 1회 측정 / 저장과 후처리를 제외한 분석 시간 / A–D는 문서 4개','One run each / analysis stage only / A–D are the 4 documents')),
    head(664,574,t('AI 실행 추적','Tracing AI runs')),note(664,604,570,t('평가 과정을 LangGraph로 구성하고 LangSmith로 추적\n사용자 문서를 다루는 Agent는 추적 제외 / 로그의 숫자 개인정보는 마스킹','Evaluation built on LangGraph, traced in LangSmith\nAgents on user documents excluded / numeric personal data masked in logs')));

  slide(t('Pilltip / 부산대학교 캡스톤디자인','Pilltip / PNU capstone design'),t('개인 맞춤 AI 안심 복약 솔루션 - Pilltip','Pilltip, personalized AI medication safety'),t('"내가 이 약/건강기능식품을 먹어도 될까?"에 대한 해답을 알려주는 애플리케이션','An app that answers "Can I take this medicine or supplement?"'),'pilltip-data',
    head(46,156,t('약품 검색과 복약 위험 안내','Drug search and safety warnings')),shot(46,192,560,324,'deck-pilltip-search.png','Pilltip search'),
    head(650,156,t('건강 정보를 반영한 AI 챗봇','AI chatbot using health information')),shot(650,192,483,324,'deck-pilltip-chatbot.png','Pilltip chatbot'),
    note(46,526,1100,t('팀 발표자료의 화면 발췌 / Android 화면: 팀원, 검색 데이터와 API, 챗봇: 본인','From the team presentation / Android UI: teammate, search data, APIs, and chatbot: me')),
    head(46,574,t('담당 범위 / 백엔드 및 AI','My scope / backend and AI'),'blue'),at(46,606,580,br(t('의약품/건강기능식품/복약 금기 DB 설계\n검색과 복약 관리 API, AI 챗봇','Drug, supplement, and contraindication DB\nSearch and medication APIs, AI chatbot'))),note(46,662,580,t('팀원: Android, 로그인과 보안, 디자인 / 4인 팀','Teammates: Android, login and security, design / team of 4')),
    head(650,574,t('개발 환경','Environment')),at(650,606,580,br(t('본인: Java, Spring Boot, JPA, MySQL, Redis, Elasticsearch, Weaviate\n팀: Kotlin, Next.js, Docker','Me: Java, Spring Boot, JPA, MySQL, Redis, Elasticsearch, Weaviate\nTeam: Kotlin, Next.js, Docker'))),note(650,662,520,t('2025.03 — 2025.12 / 전시 피드백을 반영해 건강기능식품까지 확장','2025.03 — 2025.12 / added supplements after exhibition feedback')));
  stack('pilltip','Pilltip','pilltip-data',t('Android 화면과 계정, 로그인, 문진표, 암호화는 팀원 담당','Android UI, accounts, login, questionnaire, and encryption by teammates'));
  architecture('pilltip','Pilltip','pilltip-data',t('의약품 기능과 인증은 같은 Spring Boot 서버에서 담당을 나눠 개발','Medication and login features share one Spring Boot server, split by owner'),
    area(400,150,520,480,'#eef4fd',BLUE),text(904,176,t('백엔드와 AI / 본인 담당','Backend and AI / my scope'),15,{bold:true,fill:BLUE,anchor:'end'}),
    tech(100,212,'android',t('Android 앱','Android app'),'Kotlin'),tech(100,380,'nextjs',t('문진 웹','Questionnaire'),'Next.js'),
    line('142,212 196,212 196,282 242,282',{arrow:true}),line('142,380 196,380 196,310 242,310',{arrow:true}),
    tech(290,296,'nginx','NGINX','HTTPS',{size:76}),line('338,296 440,296',{arrow:true}),
    logo(496,296,88,'spring'),text(496,368,'Spring Boot',19,{bold:true,fill:BLUE,anchor:'middle'}),
    ...t(['약품 검색과 자동완성','복약 위험 안내, 복약 알림','가족 관리','AI 챗봇'],['Drug search, autocomplete','Safety warnings, reminders','Family management','AI chatbot']).map((s,i)=>text(566,262+i*25,s,16)),
    text(566,368,t('로그인, 보안: 팀원','Login, security: teammates'),14,{fill:GRAY}),
    line('496,384 496,430',{color:BLUE,width:2}),line('468,430 852,430',{color:BLUE,width:2}),
    ...[['mysql','MySQL',t('의약품, 가족,\n복약 데이터','Drug, family,\nmedication data')],['redis','Redis',t('복약 금기\n정보 조회','Safety rule\nlookup')],['elasticsearch','Elasticsearch',t('약품 검색\n자동완성','Drug search\nautocomplete')],['weaviate.png','Weaviate',t('챗봇의 의약품\n정보 검색','Chatbot\nretrieval')]]
      .map(([f,n,d],i)=>line(`${468+i*128},430 ${468+i*128},474`,{arrow:true,color:BLUE,width:2})+tech(468+i*128,508,f,n,d,{size:54})),
    line('920,200 1010,200',{arrow:true}),line('920,320 1010,320',{arrow:true}),line('1010,440 926,440',{arrow:true}),
    ...[['openai','OpenAI API',t('챗봇 답변, 약 설명 변환','Chatbot, drug text')],['firebase','Firebase FCM',t('복약 알림 전송','Medication reminders')]].map(([f,n,d],i)=>logo(1046,200+i*120,48,f)+text(1082,196+i*120,n,17,{bold:true})+text(1082,217+i*120,d,14,{fill:GRAY})),
    `<g transform="translate(1027,416) scale(.66)">${doc(0,0)}</g>`,text(1082,436,t('공공데이터 API','Public data API'),17,{bold:true}),text(1082,457,t('식약처, 심평원','MFDS, HIRA'),14,{fill:GRAY}));

  const blocks=(x,y,s)=>[...s].map((v,i)=>rect(x+i%3*86,y+Math.floor(i/3)*23,78,15,+v?BLUE:SKY)).join('');
  slide(t('Pilltip / 의약품 데이터','Pilltip / Drug data'),t('의약품 데이터 정제와 변환 비용 절감','Cutting conversion cost without dropping drugs'),t('본인: 데이터 전처리와 Batch API 변환 담당','Me: preprocessing and Batch API conversion'),'pilltip-data',
    draw(text(46,184,t('원문 약 1GB','Source, about 1 GB'),20,{bold:true}),blocks(46,204,'000100010000010001'),text(46,366,t('약 4만 4천 개 약품','About 44,000 drugs'),15,{fill:GRAY}),arrow(318,452,270,t('같은 내용은 한 번만','Keep one copy')),
      text(470,184,t('중복 제거 후 326MB','326 MB deduplicated'),20,{bold:true}),blocks(470,241,'001110'),text(470,366,t('약품 ID와 블록 ID 보존','Drug and block IDs kept'),15,{fill:GRAY}),arrow(740,874,270,'Batch API'),
      text(892,184,t('쉬운 설명','Plain descriptions'),20,{bold:true}),doc(892,226),doc(970,226),doc(1048,226),text(892,366,t('블록 ID로 원래 약품에 다시 연결','Mapped back by block ID'),15,{fill:GRAY})),
    step(46,412,1,t('문제','Problem')),shot(46,462,388,138,'deck-pilltip-blocks.png','Drug text blocks'),note(46,606,390,t('약품 100개를 확인해 보니 약 70%가 반복','About 70% repeated in the 100 records I read')),
    step(470,412,2,t('해결','Decision')),list(470,460,385,t('전부 변환하면 예상 비용 약 $200','Converting as is: an estimated $200'),t('안내할 약을 빼지 않고 비용을 줄이기 위해\n7일 동안 전처리','Spent 7 days on preprocessing instead of\ndropping drugs to save cost'),t('바로 응답할 필요가 없어 Batch API 사용','No immediate response needed, so Batch API')),
    step(892,412,3,t('결과','Result'),340),note(892,460,340,t('예상 비용과 실제 지출','Estimate and actual spend')),result(892,480,345,t('약 $200','about $200'),'$11.18'),note(892,536,345,t('같은 입력을 두 방식으로 비교한 결과는 아님','Not a same-input comparison')),
    at(892,574,345,`<b>${t('2026년 PySpark로 다시 구현','Rebuilt with PySpark in 2026')}</b>`),note(892,602,345,t('42,714개 품목 744MB → 44.1MB\n주의 문구가 빠지지 않도록 MinHash 기준 0.1로 결정','42,714 products, 744 MB → 44.1 MB\nMinHash threshold 0.1 to keep warnings')),
    note(46,674,1000,t('위 그림은 개념도 / 2026년 구현은 AI 도구 사용, 본인은 실험 설계와 기준 결정','Blocks are conceptual / 2026 code written with AI tools; I designed the experiment and set the threshold')));
  // These project pages share the admin-editable source with the web and detailed PDF.
  for(const name of ['Shopping','Attendance']){
    const p=content.projects.find(p=>p.name===name), c=content.cases.find(c=>c.project===name);
    const screen=p.cover, projectName=p.displayName;
    slide(p.affiliation,projectName,p.description,c.id,
      shot(46,166,730,430,screen.src.split('/').at(-1),screen.alt),
      note(46,610,730,p.gallery.find(g=>g.src===screen.src).caption),
      head(820,166,t('개발 배경','Why I built it')),at(820,204,410,br(p.origin)),
      head(820,302,t('담당 범위','My scope'),'blue'),at(820,340,410,br(p.myRole.split(' | ').at(-1))),
      head(820,440,t('전체 기술','Technology')),at(820,478,410,br(p.team[0][1])),
      ...(c.metrics.length?[note(820,520,410,c.metrics[0][0]),result(820,548,410,...c.metrics[0][1].split('→').map(s=>s.trim()))]:[]),
      note(820,610,410,t('개인 프로젝트 / 프론트엔드와 로직 직접 구현','Personal project / UI and logic by me')));
    const source=await readFile(resolve(dir,'portfolio',c.id+'.html'),'utf8');
    const diagram=source.match(/<figure class="diagram">[\s\S]*?(<svg[\s\S]*?<\/svg>)/)[1];
    slide(projectName,c.short,t('본인: '+p.myRole.split(' | ').at(-1),'Me: '+p.myRole.split(' | ').at(-1)),c.id,
      at(46,150,1188,diagram,'shared-diagram'),
      ...c.designSteps.slice(0,2).flatMap((st,i)=>[
        step(46+i*610,384,i+1,st.title,580),
        list(46+i*610,428,570,st.problem,st.judgment,st.implementation,st.verification)
      ]),note(46,664,1188,c.tradeoff));
  }
  if(slides.length!==PAGES)throw Error(`Submission deck must contain ${PAGES} slides`);

  const css=await readFile('templates/portfolio-summary.css','utf8')+'\n.shared-diagram svg{position:static;width:100%;height:210px}.shared-diagram{height:210px}';
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720});
  const file=`/tmp/portfolio-summary-${lang}.html`;
  await writeFile(file,`<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${css}</style><body>${slides.join('')}</body></html>`);
  await page.goto(pathToFileURL(file).href,{waitUntil:'networkidle0'});
  await page.evaluate(()=>document.fonts.ready);
  if(!await page.evaluate(()=>[...document.fonts].every(f=>f.status==='loaded')))throw Error('Website font failed to load');
  await page.$$eval('img',imgs=>Promise.all(imgs.map(img=>img.decode())));
  // 글자가 쪽 밖으로 나가거나 글자 또는 화면과 겹치면 PDF를 만들지 않는다.
  const errors=await page.evaluate(()=>[...document.querySelectorAll('section')].flatMap((s,i)=>{
    const box=s.getBoundingClientRect(),found=[],rects=[...s.querySelectorAll('img')].map(el=>[el.getBoundingClientRect(),'image']);
    const walker=document.createTreeWalker(s,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){const n=walker.currentNode;if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())rects.push([q,n.textContent.trim().slice(0,18)]);}
    for(const [r,label] of rects)if(r.right>box.right-36||r.bottom>box.bottom-12)found.push(`${i+1}: outside "${label}"`);
    rects.forEach(([a,la],x)=>rects.slice(x+1).forEach(([b,lb])=>{const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>3&&h>Math.min(a.height,b.height)*.4)found.push(`${i+1}: overlap "${la}" / "${lb}"`);}));
    return found;
  }));
  if(errors.length)throw Error(`${lang} submission slides: ${errors.join(', ')}`);
  await page.pdf({path:`${dir}/portfolio.pdf`,width:'1280px',height:'720px',printBackground:true,tagged:true,preferCSSPageSize:true});
  const index=resolve(dir,'portfolio.html'),label=en?'Portfolio summary':'포트폴리오 요약';
  await writeFile(index,(await readFile(index,'utf8')).replaceAll(label+'</a>',label+(en?` (${PAGES} pages)`:` (${PAGES}쪽)`)+'</a>'));
  await writeFile(`artifacts/portfolio-summary-${lang}.html`,await page.content());
  await page.close();
  console.log(`Built ${PAGES}-slide ${dir}/portfolio.pdf`);
}
