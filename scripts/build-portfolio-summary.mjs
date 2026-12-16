import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// 소개 페이지에서 내려받는 제출용 포트폴리오. 배치와 문구는 제출본(지마켓, 카카오뱅크, SK증권)을 따른다.
// 본문은 1280x720 좌표에 직접 배치하고, 겹침과 넘침은 빌드할 때 검사한다.
export async function buildPortfolioSummary(browser, lang) {
  const PAGES=14;
  const en=lang==='en', t=(ko,enText)=>en?enText:ko;
  const dir=en?'site/en':'site';
  const base=`https://martinel2.github.io/${en?'en/':''}`;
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
  const shot=(x,y,w,h,file,alt)=>`<img src="${pathToFileURL(resolve('site/assets/projects',file))}" alt="${esc(alt)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`;

  const text=(x,y,s,size=16,{fill=INK,bold=false,anchor='start'}={})=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${bold?' font-weight="700"':''}>${esc(s)}</text>`;
  const line=(points,{color=INK,arrow=false,dash=false,width=1.6}={})=>`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}"${dash?' stroke-dasharray="5 4"':''}${arrow?` marker-end="url(#${color===BLUE?'blue':'ink'})"`:''}/>`;
  const arrow=(x1,x2,y,label='')=>line(`${x1},${y} ${x2},${y}`,{arrow:true})+(label?text((x1+x2)/2,y-13,label,15,{fill:GRAY,anchor:'middle'}):'');
  const rect=(x,y,w,h,fill='#fff',stroke='none',width=1.5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle=(x,y,r,color=INK)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${color}" stroke-width="2.4"/>`;
  const doc=(x,y,lines=`<path d="M11 32h34M11 44h34M11 56h22" stroke="${INK}" stroke-width="2.2"/>`)=>`<g transform="translate(${x},${y})"><path d="M0 0h40l16 16v58H0z" fill="#fff" stroke="${INK}" stroke-width="2.4"/><path d="M40 0v16h16" fill="none" stroke="${INK}" stroke-width="2.4"/>${lines}</g>`;
  const folder=(x,y)=>`<path transform="translate(${x},${y})" d="M0 0h24l8 10h40v52H0z" fill="#fff" stroke="${INK}" stroke-width="2.4"/>`;
  const check=(x,y,color=INK)=>circle(x,y,32,color)+`<path d="M${x-14} ${y+1}l10 11 19-23" fill="none" stroke="${color}" stroke-width="3"/>`;
  const marks=[['ink',INK],['blue',BLUE]].map(([id,c])=>`<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L9 5L0 9z" fill="${c}"/></marker>`).join('');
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
  const architecture=(key,name,id,sub)=>{
    const spec=projects[key];
    const wrap=(s,max)=>String(s).split('\n').flatMap(l=>{const out=[];let row='';for(const w of l.split(' ')){if(row&&(row+' '+w).length>max){out.push(row);row=w;}else row+=(row?' ':'')+w;}return row?[...out,row]:out;});
    const nodes=spec.nodes.map(([x,y,w,h,title,description],i)=>{
      const own=spec.owned.includes(title),[label,body]=en?spec.nodesEn[i]:[title,description];
      return rect(x,y,w,h,'#fff',own?BLUE:LINE,own?2:1.4)+text(x+13,y+25,label,18,{bold:true,fill:own?BLUE:INK})+wrap(body,Math.floor((w-22)/(en?7.4:9))).map((s,j)=>text(x+13,y+46+j*18,s,14,{fill:GRAY})).join('');
    });
    slide(t(`${name} / 전체 구조`,`${name} / Architecture`),t(`${name} 전체 서비스 구조`,`${name} service architecture`),sub,id,
      draw(`<g transform="translate(40,10)">`,...spec.edges.map(p=>line(p.map(v=>v.join(',')).join(' '),{arrow:true,width:1.4})),...nodes,'</g>'),
      at(46,674,900,`${t('파란 선: 본인 담당 / 주요 연결을 단순화한 도식','Blue: my scope / main connections only')} &nbsp; <u><a class="inline" href="${esc(spec.source)}">${t('원본 아키텍처 ↗','Original architecture ↗')}</a></u>`,'note'));
  };

  const links=[[base,'briefcase',t('소개 페이지','Website')],['https://github.com/Martinel2','github','GitHub'],['https://www.linkedin.com/in/%EC%9E%AC%ED%98%95-%EA%B9%80-b75920345/','linkedin','LinkedIn'],['https://velog.io/@kkuldangi3/posts','file-text','Velog']]
    .map(([url,icon,label])=>`<a class="button" href="${url}"><img src="${pathToFileURL(resolve('site/assets/icons',`${icon}.svg`))}" alt="">${label}</a>`).join('');
  slides.push(`<section class="cover"><aside><b>${t('김재형','Jaehyeong Kim')}</b><p>${t('AI / 백엔드 엔지니어','AI / Backend Engineer')}</p></aside><div style="left:90px;bottom:70px"><p class="lead">${t('AI를 통제하며 함께 구현하고','Building with AI under control,')}</p><h1>${t('검증하는 엔지니어','and verifying it')}</h1><p class="links">${br(t('Java와 Spring Boot로 백엔드를 개발했습니다.\nFruition에서는 AI가 생성한 코드를 검토하고,\n성능 비교와 운영 오류 추적 후 해결까지 해봤습니다!','I built backends with Java and Spring Boot.\nOn Fruition, I reviewed AI-generated code,\ncompared performance, and traced production errors to a fix.'))}</p><nav>${links}</nav></div></section>`);

  slide(t('Fruition / AI SW마에스트로 17기','Fruition / AI SW Maestro, 17th cohort'),t('LLM Wiki 기반 AI 지식 관리 워크스페이스 Fruition','Fruition, an AI knowledge workspace built on an LLM Wiki'),
    t('문서의 필요한 정보를 찾거나 정리하는 수고를 줄이고자 문서를 Wiki로 만들어 지식을 축적하고 이를 통해 검색과 편집을 돕는 서비스','Turns documents into a Wiki to cut the effort of finding and organizing information, then uses it for search and editing'),'fruition-agent',
    head(46,156,t('Wiki로 연결한 개념과 원문','Concepts linked to their sources')),shot(46,192,482,338,'deck-fruition-wiki.png','Wiki graph'),
    head(664,156,t('인용을 눌러 원문으로 이동','Click a citation to open its source')),shot(664,192,517,338,'deck-fruition-query.png','Citation'),draw(arrow(544,648,360)),
    note(46,540,900,t('화면 구현: 팀원 / Wiki 생성과 검색, 답변: 본인','Frontend: teammate / Wiki generation, search, and answers: me')),
    head(46,584,t('담당 범위 / AI 파트 리드','My scope / AI lead'),'blue'),at(46,616,580,esc(t('PDF 변환, Wiki 생성 및 유지보수, AI Agent, AI 검증 및 평가, MCP','PDF conversion, Wiki upkeep, AI agents, AI evaluation, MCP'))),
    note(46,644,590,t('팀원: Spring 백엔드, 프론트엔드, DevOps / 외주 디자이너 협업','Teammates: Spring backend, frontend, DevOps / external designer')),
    head(664,584,t('개발 환경','Environment')),at(664,616,560,br(t('본인: Python, FastAPI, LangGraph, PostgreSQL, Kafka\n팀: Spring Boot, Next.js, Redis, Docker, AWS EKS','Me: Python, FastAPI, LangGraph, PostgreSQL, Kafka\nTeam: Spring Boot, Next.js, Redis, Docker, AWS EKS'))),
    note(664,671,500,t('2026.04 — 2026.12 / 약 30명 대상 알파 테스트','2026.04 — 2026.12 / alpha test with about 30 users')));
  stack('fruition','Fruition','fruition-agent',t('MSA 경계는 팀원, 멘토와 함께 설계 / AI 파트는 AI 코딩 도구로 구현하고 설계, 코드 검토와 평가 담당','Service boundaries designed with teammates and mentors / AI part built with coding tools; I designed, reviewed, and evaluated'));
  architecture('fruition','Fruition','fruition-agent',t('오래 걸리는 AI 작업은 Kafka로 전달해 요청 처리와 분리','Long AI jobs go through Kafka, apart from request handling'));

  slide(t('Fruition / Wiki 검색','Fruition / Wiki search'),t('Top-8에서 누락되던 정답 근거 찾기','Finding evidence that the top 8 missed'),t('본인: 평가셋 작성, 근거 선택 방식 결정, AI가 작성한 코드 검토','Me: wrote the evaluation set, chose the selection method, reviewed AI-written code'),'fruition-jev-evidence',
    step(46,158,1,t('문제 상황','Problem')),step(468,158,2,t('판단과 선택 이유','Decision')),step(892,158,3,t('검증 방법과 결과','Evaluation and result'),340),
    draw(...Array.from({length:11},(_,i)=>rect(60,222+i*21,150,15,i<8?PALE:'#fff',i===9?BLUE:i<8?SKY:LINE,i===9?2.2:1.5)),line('46,387 216,387',{dash:true}),text(224,392,'Top-8',15),text(220,424,t('정답 근거','Evidence'),16,{fill:BLUE,bold:true}),
      `<path d="M222 254C340 254 390 310 476 318M222 317C340 317 390 322 476 324" fill="none" stroke="${LINE}" stroke-width="1.6"/><path d="M306 418C390 418 400 330 476 330" fill="none" stroke="${BLUE}" stroke-width="2" marker-end="url(#blue)"/>`,
      circle(522,324,44),text(522,331,'Jev',21,{bold:true,anchor:'middle'}),arrow(572,884,324,t('질문에 필요한 근거만 전달','Only what the question needs')),doc(900,286,`<path d="M11 32h34" stroke="${INK}" stroke-width="2.2"/><path d="M11 44h34M11 56h22" stroke="${BLUE}" stroke-width="3.2"/>`),text(974,318,t('답변과 인용','Answer and citations'),19,{bold:true}),text(974,343,t('인용을 눌러 원문 확인','Click to see the source'),15,{fill:GRAY})),
    list(46,478,390,t('90문항 중 76문항에서 발생','Happened in 76 of 90 questions'),t('정답 근거가 후보에는 있지만 8등 안에 들지 못함','The evidence was retrieved, but ranked below 8'),t('가중치와 RRF를 바꿔도 점수가 비슷함','Tuning weights and RRF barely helped')),
    list(468,478,390,t('분야마다 표현이 달라 하나의 가중치로 해결 X','Wording differs by field, so one weighting failed'),t('검색 순위 대신 Jev로 필요한 근거 선택','Let Jev pick the evidence instead of rank'),t('라우팅 비교에서 같은 선택지를 준 GPT는\n비용이 약 2.5배','In a routing test with the same choices,\nGPT cost about 2.5×')),
    list(892,478,340,t('11개 문서로 만든 질문 100개','100 questions from 11 documents'),t('팀원 검수 후 3회씩 측정','Reviewed by teammates, 3 runs each')),
    note(892,546,340,t('최종 답변 정답률','Final answer accuracy')),result(892,566,340,'71.7%','93.0%'),note(892,622,340,t('근거 적합성 70.0% → 95.4%','Evidence suitability 70.0% → 95.4%')),
    note(46,674,900,t('답변과 채점 모델은 gpt-6-luna로 통일 / 왼쪽 목록은 근거를 고르는 방식을 설명하는 개념도','gpt-6-luna for both answers and grading / the list on the left is a concept diagram')));

  const PX=n=>110+(300-n)*1.9, PY=v=>(0.9-v)*1350+250;
  const recall=[[300,.873],[200,.868],[150,.849],[100,.808]];
  slide(t('Fruition / Wiki 검색','Fruition / Wiki search'),t('정답률을 높이며 늘어난 비용 줄이기','Cutting the cost that came with accuracy'),t('Jev 적용 후 1,000회당 추정 비용이 $0.19–0.35에서 약 $2.7로 증가 / 본인: 측정과 후보 수 결정','With Jev, the estimated cost per 1,000 requests rose from $0.19–0.35 to about $2.7 / Me: measurement and candidate count'),'fruition-jev-evidence',
    step(46,158,1,t('후보를 300개에서 200개로 축소','From 300 candidates to 200'),520),step(664,158,2,t('요청 크기를 두 번 계산하던 오류 수정','Fixed request size being counted twice'),560),
    draw(text(46,224,t('정답 인용문 재현율','Citation recall'),15,{fill:GRAY}),line('92,400 520,400',{color:LINE}),line(recall.map(([n,v])=>`${PX(n)},${PY(v)}`).join(' '),{color:BLUE,width:2.4}),
      ...recall.map(([n,v])=>`<circle cx="${PX(n)}" cy="${PY(v)}" r="${n===200?9:5.5}" fill="${n===200?BLUE:'#fff'}" stroke="${BLUE}" stroke-width="2.2"/>`+text(PX(n),PY(v)-18,v.toFixed(3),n===200?19:16,{bold:n===200,fill:n===200?BLUE:INK,anchor:'middle'})+text(PX(n),424,n,16,{bold:n===200,fill:n===200?BLUE:GRAY,anchor:'middle'})),
      text(520,424,t('후보 수','Count'),15,{fill:GRAY}),
      text(664,236,t('수정 전: 불필요하게 잘게 나눠 호출','Before: split into needlessly small calls'),16,{bold:true}),...Array.from({length:14},(_,i)=>rect(664+i*36,252,28,34,PALE,SKY)),
      text(664,344,t('수정 후: 한도까지 묶어서 호출','After: bundled up to the limit'),16,{bold:true}),...Array.from({length:7},(_,i)=>rect(664+i*72,360,64,34,BLUE))),
    list(46,462,520,t('150개부터 재현율이 떨어져 200개로 결정','Recall dropped from 150, so I chose 200'),t('근거 적합성은 95.0% → 95.4%로 유지','Evidence suitability held, 95.0% → 95.4%')),note(46,562,500,t('후보 수에 비례하는 비용','Cost tied to candidate count')),result(46,582,560,'',t('약 3분의 1 감소','about a third less')),
    note(664,420,560,t('위 칸은 요청을 묶는 방식을 설명하는 개념도','Concept diagram of how requests are bundled')),
    list(664,462,560,t('별도 20문항을 3회씩 실행해 전후 비교','Compared on a separate 20 questions, 3 runs each'),t('입력 토큰 713만 → 525만','Input tokens 7.13M → 5.25M'),t('근거 충족 94.1% → 100%','Evidence sufficiency 94.1% → 100%')),
    note(664,562,560,t('AI 호출 횟수','AI calls')),result(664,582,560,t('460회','460'),t('227회','227')));

  const flow=[[90,t('Skill 작성','Write a Skill')],[330,t('권한, 위험 문구 검사','Check permissions, text')],[570,t('검토 후 게시','Review and publish')],[810,t('Agent 실행','Run the agent')],[1060,t('승인 후 저장','Save on approval')]];
  slide(t('Fruition / Skill과 문서 편집','Fruition / Skills and editing'),t('반복 작업은 Skill로, 문서 반영은 승인 후에','Repeated work as Skills, changes only after approval'),t('본인: Skill 작성과 검사 흐름 설계, 평가셋 작성, AI가 작성한 코드 검토','Me: designed the Skill and inspection flow, wrote the evaluation set, reviewed AI-written code'),'fruition-agent',
    draw(doc(62,166),`<g transform="translate(302,166)"><path d="M0 0h56v74H0z" fill="#fff" stroke="${INK}" stroke-width="2.4"/><path d="M10 20l5 5 8-10M10 43l5 5 8-10M30 21h16M30 44h16M12 62h34" fill="none" stroke="${INK}" stroke-width="2.2"/></g>`,check(570,203),
      circle(810,203,34),`<path d="M800 191l-12 12 12 12M820 191l12 12-12 12" fill="none" stroke="${INK}" stroke-width="2.8"/>`,check(1060,203,BLUE),
      ...flow.map(([x,s],i)=>text(x,270,s,17,{bold:true,anchor:'middle',fill:i===4?BLUE:INK})),arrow(134,286,203),arrow(374,522,203),arrow(618,760,203,t('버전 고정','Fixed version')),arrow(860,1012,203,t('편집안','Draft'))),
    head(46,318,t('수락을 눌러야 문서에 반영','Nothing is saved until you accept')),shot(46,354,560,269,'deck-fruition-approval.png','Edit proposal'),note(46,630,560,t('알파 테스트의 편집 제안 화면 / 화면 구현: 팀원','Edit proposal in the alpha test / Frontend: teammate')),
    step(664,316,1,t('문제 상황','Problem')),list(664,362,570,t('사용자마다 반복 작업과 문서 양식이 다름','Each user has different repeated tasks and formats'),t('정상적인 표도 평가에서 실패로 처리','The evaluation failed valid tables')),
    step(664,434,2,t('판단과 검증 방법','Decision and evaluation')),list(664,480,570,t('승인 범위를 벗어난 변경은 저장 전에 다시 검사','Changes outside the approved scope are rechecked'),t('평가 기준 수정 후 팀원이 검수한 요청 30개를 3회씩 측정','Fixed the criteria, then ran 30 reviewed requests 3 times'),t('코드 검사와 Claude 블라인드 채점을 모두 통과해야 성공','Must pass both code checks and blind Claude grading')),
    note(664,570,300,t('편집 요청 성공','Successful edits')),result(664,590,400,'77/90','80/90'));

  const X=[250,430,610,790],names=[t('폴더 변경','Folder'),t('문서 수정','Edit'),t('문서 이동','Move'),t('문서 수정','Edit')];
  slide(t('Fruition / 작업 취소','Fruition / Cancellation'),t('작업을 취소해도 남는 변경 복구','Undoing changes left by a cancelled task'),t('본인: 실행 기록과 복구 방식 설계, AI가 작성한 코드 검토','Me: designed execution records and recovery, reviewed AI-written code'),'fruition-rollback',
    draw(text(46,220,t('작업 전','Before'),18,{bold:true}),text(46,244,t('폴더 2개, 문서 6개','2 folders, 6 docs'),15,{fill:GRAY}),arrow(184,242,214),
      ...X.map((x,i)=>(i?doc(x+10,176):folder(x,184))+text(x+38,276,names[i],17,{bold:true,anchor:'middle'})+(i<3?arrow(x+84,x+176,214):'')),arrow(874,946,214),
      circle(984,214,30),`<path d="M973 203l22 22M995 203l-22 22" stroke="${INK}" stroke-width="2.6"/>`,text(1030,210,t('취소','Cancel'),19,{bold:true}),text(1030,234,t('새 쓰기를 막고 대기','Block new writes'),15,{fill:GRAY}),
      line('984,252 984,346 110,346 110,264',{color:BLUE,arrow:true,width:2.4}),...X.map((x,i)=>line(`${x+38},288 ${x+38},328`,{dash:true})+circle(x+38,346,15,BLUE)+text(x+38,352,4-i,16,{bold:true,fill:BLUE,anchor:'middle'})),
      text(1004,340,t('기록한 값으로','Restore recorded'),17,{bold:true,fill:BLUE}),text(1004,364,t('역순 복구','values in reverse'),17,{bold:true,fill:BLUE})),
    step(46,404,1,t('문제 상황','Problem')),list(46,452,330,t('실행만 멈추면 저장된 변경은 그대로 남음','Stopping leaves the saved changes behind'),t('DB 2개와 객체 저장소를 함께 복구해야 함','Two databases and object storage must be restored together')),
    step(420,404,2,t('판단과 선택 이유','Decision')),list(420,452,370,t('AI에게 반대 작업을 시키면 원래 값을\n보장할 수 없음','Asking AI to reverse it cannot guarantee\nthe original values'),t('변경 전후 값과 승인 범위를 기록해 복구','Record before/after values and approved scope'),t('작업 이후 생긴 다른 변경은 유지','Keep changes made after the task')),
    step(838,404,3,t('검증 방법과 결과','Test and result')),list(838,452,400,t('실행 중 9개 지점에서 각각 취소해 테스트','Cancelled at each of 9 points'),t('응답 유실 후 새 Worker가 이어서 복구','A new worker resumed after a lost response')),result(838,520,400,'',t('9개 지점 모두 복구','All 9 points restored')),note(838,574,400,t('복구 중 AI 호출 0회 / 테스트 환경의 결과','0 AI calls during recovery / test environment')),
    note(46,674,1100,t('위 그림은 변경 순서를 설명하는 개념도 / 기록이 남은 범위까지만 복구 가능 / 운영 복구율은 측정하지 않음','Concept diagram of the order of changes / limited to recorded changes / production recovery rate not measured')));

  const tries=[[t('오류가 난 부분만 AI로 보정','Repair only the errors with AI'),'85/96',t('대상 통과','targets passed'),t('찾지 못한 오류 107개가 남음','107 undetected errors remained')],[t('OCR로 검사 강화','Add OCR checks'),'97.53%',t('검사 통과','checks passed'),t('정상인데 오류로 본 경우 50개','50 false alarms')],[t('페이지 전체를 AI로 변환','Convert whole pages with AI'),'91.92%',t('내용 통과','content passed'),t('표와 수식 일치는 58.84%','Tables and formulas: 58.84%')]];
  const scores=[[t('본문','Body text'),'96.1%'],[t('표 셀','Table cells'),'99.3%'],[t('제목','Headings'),'97.6%'],[t('수식','Formulas'),'100%'],[t('이미지','Images'),'91.3%']];
  const branch=(y,h,s,own)=>arrow(624,664,y)+text(674,y-5,h,18,{bold:true,fill:own?BLUE:INK})+text(674,y+18,s,14,{fill:GRAY});
  slide(t('Fruition / PDF 변환','Fruition / PDF conversion'),t('PDF 요소마다 변환 방법을 다르게 적용','Converting each PDF element differently'),t('본인: 변환 방식 비교와 결정, 품질 평가, AI가 작성한 코드 검토','Me: compared and chose conversion methods, evaluated quality, reviewed AI-written code'),'fruition-document',
    step(46,158,1,t('깨진 표와 수식을 고치려 한 시도','Attempts to fix broken tables'),380),step(468,158,2,t('선택한 방법','What I chose')),step(926,158,3,t('검증 방법과 결과','Evaluation and result'),310),
    ...tries.flatMap(([h,n,label,s],i)=>[at(46,220+i*112,270,`<b>${esc(h)}</b>`),note(46,247+i*112,270,s),at(286,212+i*112,120,`${n}<br><small>${esc(label)}</small>`,'count')]),
    draw(...[0,1].map(i=>line(`60,${280+i*112} 60,${312+i*112}`,{arrow:true})),arrow(406,456,408),
      rect(468,222,150,290,'#fff',INK,2.2),...[248,262,276].map(y=>line(`486,${y} 600,${y}`,{color:'#80858e'})),rect(486,312,114,66,PALE,BLUE,2.2),line('486,334 600,334',{color:BLUE}),line('486,356 600,356',{color:BLUE}),line('524,312 524,378',{color:BLUE}),rect(486,414,114,74,'#eef1f5'),line('486,488 526,442 550,468 568,450 600,488',{color:'#80858e'}),
      branch(262,t('본문','Body text'),t('AnyDoc 추출 후 보정','Extract, then correct')),branch(345,t('표와 수식','Tables, formulas'),t('원본 영역을 잘라 AI로 복원','Crop and restore with AI'),true),branch(451,t('이미지','Images'),t('원본 이미지를 그대로 사용','Keep the original'))),
    list(468,536,420,t('값과 기호, 구조를 코드로 검사','Values, symbols, structure checked in code'),t('본문은 글자 깨짐과 읽는 순서만 AI로 보완','In body text, AI fixes only characters and order')),
    list(926,218,310,t('법령, 논문, 스캔 등 PDF 15개','15 PDFs: law, papers, scans, more'),t('111쪽을 3회씩 변환','111 pages, 3 runs each')),
    at(926,292,290,`<table class="scores">${scores.map(([h,n])=>`<tr><td>${esc(h)}</td><td>${n}</td></tr>`).join('')}</table>`),
    note(926,516,310,t('숫자 오독은 표 12,675칸 중 1건\n스캔 문서 2개에서 페이지 누락이 남음\n정답 작성과 판정은 Claude, 사람 검수 X','1 misread number in 12,675 table cells\nMissing pages remain in 2 scanned PDFs\nReferenced and graded by Claude, no human review')),
    note(46,674,1100,t('01의 시도마다 평가 문서와 기준이 달라 수치를 서로 비교하지 않음 / OCR 검사는 12분 35초 소요','Attempts in 01 used different documents and criteria, so figures are not comparable / OCR checks took 12 min 35 s')));

  const job=(x,y,s,w=56)=>rect(x,y,w,34,PALE,SKY)+text(x+w/2,y+23,s,16,{anchor:'middle'});
  const node=(x,y,w,h,own)=>rect(x,y,w,52,'#fff',own?BLUE:INK,own?2.4:1.8)+text(x+w/2,y+33,h,17,{bold:true,fill:own?BLUE:INK,anchor:'middle'});
  slide(t('Fruition / 알파 테스트와 처리 시간','Fruition / Alpha test and speed'),t('사용하던 AI 연결과 문서 병렬 분석','Connecting your own AI, and parallel analysis'),t('본인: MCP와 Worker 구조 설계, Worker 개수 결정, AI가 작성한 코드 검토','Me: designed MCP and workers, chose the worker count, reviewed AI-written code'),'fruition-mcp',
    step(46,158,1,t('사용하던 AI를 연결하는 MCP','MCP for the AI you already use'),540),step(664,158,2,t('외부 AI 응답을 기다리는 동안 다른 문서도 분석','Analyze other documents while waiting on AI'),570),
    draw(node(46,232,140,'Codex'),node(46,318,140,'Claude Code'),line('186,258 218,258 218,301'),line('186,344 218,344 218,301'),line('218,301 250,301',{arrow:true}),node(256,275,104,'MCP',true),line('360,301 452,301',{arrow:true}),text(404,289,t('편집안','Draft'),15,{fill:GRAY,anchor:'middle'}),node(458,275,118,'Fruition'),text(517,350,t('승인 후 저장','Save on approval'),15,{fill:GRAY,anchor:'middle'}),
      text(664,250,t('Worker 1개','1 worker'),16,{bold:true}),...['A','B','C','D'].map((s,i)=>job(780+i*62,228,s)),text(1046,251,t('282.11초','282.11 s'),19,{fill:GRAY}),
      text(664,346,t('Worker 4개','4 workers'),16,{bold:true}),...['A','B','C','D'].map((s,i)=>job(780,284+i*30,'',56).replace('height="34"','height="25"')+text(808,302+i*30,s,15,{anchor:'middle'})),text(1046,349,t('73.89초','73.89 s'),28,{bold:true,fill:BLUE})),
    list(46,440,560,t('AI 이용 비용이 부담된다는 알파 테스트 의견 반영','Alpha testers found AI costs a burden'),t('사용하던 Codex와 Claude Code로 검색과 편집 가능','Search and edit from Codex or Claude Code'),t('AI가 작업한 내용은 승인 창에서 승인을 누르면 저장','Changes are saved only after approval on the web'),t('두 AI에서 동작 확인, 테스트 39개 작성','Checked in both, with 39 tests')),
    list(664,440,570,t('문서 4개 분석 시간 약 74% 단축','Analysis time for 4 documents cut by about 74%'),t('메모리 351.7 → 1,401.0MiB 증가를 감당할 수 있는 최대 4개로 결정','Memory rose 351.7 → 1,401.0 MiB, so I capped it at 4'),t('생성 내용의 보존 정도에도 차이가 있음','How much content was preserved also varied')),
    note(664,548,570,t('조건별 1회 측정 / 저장과 후처리를 제외한 분석 단계 / A–D는 문서 4개','One run each / analysis stage only / A–D are the 4 documents')),
    head(46,600,t('AI 실행 추적','Tracing AI runs')),at(46,632,1140,esc(t('평가 과정은 LangGraph로 나누고 LangSmith로 추적 / 사용자 문서를 다루는 Agent는 추적 제외 / 로그의 숫자 개인정보는 마스킹','Evaluation built on LangGraph, traced in LangSmith / agents on user documents excluded / numeric personal data masked in logs'))));

  slide(t('Pilltip / 부산대학교 캡스톤디자인','Pilltip / PNU capstone design'),t('개인 맞춤 AI 안심 복약 솔루션 Pilltip','Pilltip, personalized AI medication safety'),t('"내가 이 약/건강기능식품을 먹어도 될까?"에 대한 해답을 알려주는 애플리케이션','An app that answers "Can I take this medicine or supplement?"'),'pilltip-data',
    head(46,156,t('약품 검색과 복약 위험 안내','Drug search and safety warnings')),shot(46,192,560,324,'deck-pilltip-search.png','Pilltip search'),
    head(650,156,t('건강 정보를 반영한 AI 챗봇','AI chatbot using health information')),shot(650,192,483,324,'deck-pilltip-chatbot.png','Pilltip chatbot'),
    note(46,526,1100,t('팀 발표자료의 화면 발췌 / Android 화면: 팀원, 검색 데이터와 API, 챗봇: 본인','From the team presentation / Android UI: teammate, search data, APIs, and chatbot: me')),
    head(46,574,t('담당 범위 / 백엔드 및 AI','My scope / backend and AI'),'blue'),at(46,606,580,br(t('의약품/건강기능식품/복약 금기 DB 설계\n검색과 복약 관리 API, AI 챗봇','Drug, supplement, and contraindication DB\nSearch and medication APIs, AI chatbot'))),note(46,662,580,t('팀원: Android, 로그인과 보안, 디자인 / 4인 팀','Teammates: Android, login and security, design / team of 4')),
    head(650,574,t('개발 환경','Environment')),at(650,606,580,br(t('본인: Java, Spring Boot, JPA, MySQL, Redis, Elasticsearch, Weaviate\n팀: Kotlin, Next.js, Docker','Me: Java, Spring Boot, JPA, MySQL, Redis, Elasticsearch, Weaviate\nTeam: Kotlin, Next.js, Docker'))),note(650,662,520,t('2025.03 — 2025.12 / 전시 피드백을 반영해 건강기능식품까지 확장','2025.03 — 2025.12 / added supplements after exhibition feedback')));
  stack('pilltip','Pilltip','pilltip-data',t('Android 화면과 계정, 로그인, 문진표, 암호화는 팀원 담당','Android UI, accounts, login, questionnaire, and encryption by teammates'));
  architecture('pilltip','Pilltip','pilltip-data',t('의약품 기능과 인증은 같은 Spring Boot 서버에서 담당을 나눠 개발','Medication and login features share one Spring Boot server, split by owner'));

  const blocks=(x,y,s)=>[...s].map((v,i)=>rect(x+i%3*86,y+Math.floor(i/3)*23,78,15,+v?BLUE:SKY)).join('');
  slide(t('Pilltip / 의약품 데이터','Pilltip / Drug data'),t('약품 수를 줄이지 않고 변환 비용 줄이기','Cutting conversion cost without dropping drugs'),t('본인: 데이터 전처리와 Batch API 변환 담당','Me: preprocessing and Batch API conversion'),'pilltip-data',
    draw(text(46,184,t('원문 약 1GB','Source, about 1 GB'),20,{bold:true}),blocks(46,204,'000100010000010001'),text(46,366,t('약 4만 4천 개 약품','About 44,000 drugs'),15,{fill:GRAY}),arrow(318,452,270,t('같은 내용은 한 번만','Keep one copy')),
      text(470,184,t('중복 제거 후 326MB','326 MB deduplicated'),20,{bold:true}),blocks(470,241,'001110'),text(470,366,t('약품 ID와 블록 ID 보존','Drug and block IDs kept'),15,{fill:GRAY}),arrow(740,874,270,'Batch API'),
      text(892,184,t('쉬운 설명','Plain descriptions'),20,{bold:true}),doc(892,226),doc(970,226),doc(1048,226),text(892,366,t('블록 ID로 원래 약품에 다시 연결','Mapped back by block ID'),15,{fill:GRAY})),
    step(46,412,1,t('문제 상황','Problem')),shot(46,462,388,138,'deck-pilltip-blocks.png','Drug text blocks'),note(46,606,390,t('약품 100개를 읽어 보니 약 70%가 반복','About 70% repeated in the 100 records I read')),
    step(470,412,2,t('판단과 선택 이유','Decision')),list(470,460,385,t('그대로 변환하면 예상 비용 약 $200','Converting as is: an estimated $200'),t('비용 때문에 안내할 약을 빼지 않도록\n7일 동안 전처리','Spent 7 days on preprocessing instead of\ndropping drugs to save cost'),t('바로 응답할 필요가 없어 Batch API 사용','No immediate response needed, so Batch API')),
    step(892,412,3,t('결과','Result'),340),note(892,460,340,t('예상 비용과 실제 지출','Estimate and actual spend')),result(892,480,345,t('약 $200','about $200'),'$11.18'),note(892,536,345,t('같은 입력을 두 방식으로 비교한 결과는 아님','Not a same-input comparison')),
    at(892,574,345,`<b>${t('2026년 PySpark로 다시 구현','Rebuilt with PySpark in 2026')}</b>`),note(892,602,345,t('42,714개 품목 744MB → 44.1MB\n주의 문구를 지키도록 MinHash 기준 0.1로 결정','42,714 products, 744 MB → 44.1 MB\nMinHash threshold 0.1 to keep warnings')),
    note(46,674,1000,t('위 블록은 중복 제거 방식을 설명하는 개념도 / 2026년 구현은 AI 도구 사용, 본인은 실험 설계와 기준 결정','Blocks are conceptual / 2026 code written with AI tools; I designed the experiment and set the threshold')));
  if(slides.length!==PAGES)throw Error(`Submission deck must contain ${PAGES} slides`);

  const css=await readFile('templates/portfolio-summary.css','utf8');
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
  await page.close();
  console.log(`Built ${PAGES}-slide ${dir}/portfolio.pdf`);
}
