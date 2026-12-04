(function(){
 'use strict';
 const {CHAPTERS,ITEMS,IDS,chapterOf}=window.Items,S=window.FinalScript,R=window.Report;
 const $=id=>document.getElementById(id);
 const bodies={...S.defaults};
 let part='01',reviewPart='01',reviewMode='all',currentReport=null,fileRequest=0,generated=null;
 function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;return n;}
 const badgeClass=s=>s==='NO RESULT'?'NORESULT':(s||'');
 const title=id=>ITEMS[id].title;
 const account=()=>$('expected-user').value.trim()||'student';

 // ---- 목차와 선택 상자 ----
 (function buildNav(){
  const nav=$('part-nav'),picker=$('part-picker'),rp=$('review-part');
  rp.append(new Option('전체 리뷰','all'));
  for(const ch of CHAPTERS){
   nav.append(el('p',ch.title,'sidebar-caption'));
   const og=document.createElement('optgroup');og.label=ch.title;const og2=og.cloneNode();
   for(const id of ch.ids){
    const a=el('a',undefined,'course');a.href='#learn';a.dataset.part=id;a.append(el('span',id),el('strong',title(id)));
    a.addEventListener('click',()=>setPart(id));nav.append(a);
    og.append(new Option(`${id} ${title(id)}`,id));og2.append(new Option(`${id} ${title(id)}`,id));
   }
   picker.append(og);rp.append(og2);
  }
 })();
 $('part-picker').addEventListener('change',()=>{setPart($('part-picker').value);location.hash='learn';});

 // ---- 학습 화면 ----
 function lessonSection(number,heading,...content){const n=el('article',undefined,'card lesson-section');const head=el('div',undefined,'lesson-section-heading');head.append(el('span',number,'lesson-number'),el('h3',heading));n.append(head,...content);return n;}
 function list(tag,items,cls){const n=el(tag,undefined,cls);items.forEach(t=>n.append(el('li',t)));return n;}
 function renderHeader(){
  const it=ITEMS[part],ch=chapterOf(part);
  $('chapter-number').textContent=part;$('chapter-name').textContent=ch.title;$('part-title').textContent=it.title;$('part-goal').textContent=it.goal;
  document.querySelector('.eyebrow').textContent=`CHAPTER ${part} / ${ch.en}`;
  document.querySelector('.chapter-stamp').replaceChildren(document.createTextNode(part),el('span','읽고, 쓰고, 확인하기'));
  document.querySelectorAll('[data-part]').forEach(a=>{const on=a.dataset.part===part;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('part-picker').value=part;document.title=`${part} ${it.title} · 취약점 진단 실습실`;
 }
 function renderLesson(){
  const it=ITEMS[part],root=$('lesson-content');root.replaceChildren();
  const heading=el('div',undefined,'section-heading'),h2=el('h2',`${part} ${it.full}`);h2.id='learn-title';h2.tabIndex=-1;
  heading.append(el('span',`${part} / LEARN`,'section-num'),h2,el('p','교안의 보안기준과 최종 코드가 실제로 검사하는 조건을 나눠 읽고, 마지막 한 문제로 확인합니다.'));
  const flow=el('div',undefined,'lesson-flow');
  const ref=el('p',it.ref,'source-reference');
  const code=el('pre',S.defaults[part].split('__EXPECTED_USER__').join(account()),'light-code lesson-code');
  const quiz=lessonSection('07','한 문제로 확인하기'),choices=el('div',undefined,'quiz-options'),feedback=el('p','답을 선택하면 설명을 볼 수 있습니다.','small');feedback.setAttribute('role','status');
  quiz.append(el('h4',it.quiz.q));
  it.quiz.options.forEach((text,i)=>{const b=el('button',text);b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>{choices.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));feedback.textContent=(i===it.quiz.answer?'맞습니다. ':'다시 살펴보세요. ')+it.quiz.why;});choices.append(b);});
  quiz.append(choices,feedback);
  flow.append(
   lessonSection('01','무엇을 확인하고, 왜 필요한가',el('p',it.risk)),
   lessonSection('02','교안 보안기준',list('ul',it.criteria,'lesson-criteria'),ref),
   lessonSection('03','최종 코드가 검사하는 범위',el('p',it.scope)),
   lessonSection('04','코드 읽기',code,list('ol',it.steps,'lesson-reading-steps')),
   lessonSection('05','교안 예제와 달라진 점',list('ul',it.diff,'lesson-criteria')),
   lessonSection('06','결과 해석과 다음 확인',el('p',it.meaning),el('p',it.remedy)),
   quiz);
  const bottom=el('div',undefined,'panel-bottom'),prev=el('a','← 이전 항목','text-button'),next=el('a','코드 작성·저장 →','button primary');
  const idx=IDS.indexOf(part);prev.href='#learn';prev.hidden=idx===0;prev.addEventListener('click',()=>setPart(IDS[idx-1]));next.href='#write';
  const nextItem=el('a',idx<IDS.length-1?`다음 항목 ${IDS[idx+1]} →`:'','button secondary');nextItem.href='#learn';nextItem.hidden=idx===IDS.length-1;nextItem.addEventListener('click',()=>setPart(IDS[idx+1]));
  const actions=el('div',undefined,'actions');actions.append(nextItem,next);bottom.append(prev,actions);
  root.append(heading,flow,bottom);
 }
 function renderGuide(){
  const it=ITEMS[part],n=$('code-guide');
  n.replaceChildren(el('h3',`${part} 코드 읽기 도움말`),el('p',it.scope),list('ol',it.steps),el('p',`결과 줄 문구: “${it.label} : GOOD/BAD”. 문구를 바꾸면 리뷰에서 “기본 코드와 다른 문구”로 알려 줍니다.`,'small'));
 }
 function setPart(id){
  if(!ITEMS[id])return;
  bodies[part]=$('code-editor').value;part=id;
  if(reviewMode==='item'||!currentReport){reviewPart=id;}
  $('code-editor').value=bodies[id];$('editor-label').textContent=`${id} ${title(id)} · 코드 블록`;
  renderHeader();renderLesson();renderGuide();updateCode();syncReviewSelection();
  if(currentReport&&reviewMode==='item')renderItemReview();
 }
 $('theme-toggle').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';const t=dark?'밝은 화면':'어두운 화면';$('theme-toggle').textContent=t;$('theme-toggle').setAttribute('aria-label',t+'으로 전환');});
 function navigate(){const req=location.hash.slice(1)||'learn';const active=['learn','write','run','review'].includes(req)?req:'learn';document.querySelectorAll('.panel').forEach(n=>n.hidden=n.id!==active);document.querySelectorAll('[data-step]').forEach(n=>{if(n.dataset.step===active)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');});if(active==='run')updateCode();if(location.hash){const t=$(active+'-title');if(t)t.focus({preventScroll:true});}}
 window.addEventListener('hashchange',navigate);

 // ---- 코드 작성·저장 ----
 function updateCode(){
  bodies[part]=$('code-editor').value;
  const notes=S.lint(part,bodies[part]),box=$('lint-box');box.replaceChildren();box.hidden=!notes.length;
  if(notes.length){box.append(el('strong',`${part}번 블록 확인`));box.append(list('ul',notes));}
  try{
   generated=S.build($('student-id').value.trim(),$('student-name').value.trim(),$('expected-user').value.trim(),bodies);
   $('script-preview').textContent=generated.script;
   $('syntax-command').textContent=`bash -n -- '${generated.filename}'\necho $?`;
   $('execute-command').textContent=`su -\ncd ~${account()}/diagnosis-final   # 1단계에서 SH를 둔 폴더\nbash -- '${generated.filename}'\ncat -- '${generated.resultFilename}'`;
   $('result-filename').textContent=generated.resultFilename;
   $('download-sh').disabled=false;
   $('code-message').textContent=`저장 파일: ${generated.filename} · UTF-8 / LF · 01~19 포함 · ${generated.edited.length?`편집한 항목 ${generated.edited.join(', ')}`:'모두 기본 코드'} · 자동 채점 없음`;
  }catch(e){generated=null;$('download-sh').disabled=true;$('script-preview').textContent='입력값을 먼저 확인해주세요.';$('syntax-command').textContent='코드 작성 화면의 입력값을 확인해주세요.';$('execute-command').textContent='유효한 파일명을 만든 뒤 안내가 표시됩니다.';$('result-filename').textContent='학번-이름.txt';$('code-message').textContent=e.message;}
 }
 ['student-id','student-name','code-editor'].forEach(id=>$(id).addEventListener('input',updateCode));
 $('expected-user').addEventListener('input',()=>{updateCode();renderLesson();});
 $('reset-code').addEventListener('click',()=>{if($('code-editor').value!==S.defaults[part]&&!confirm(`${part}번 코드를 기본 코드로 되돌릴까요? 필요한 내용은 먼저 저장해주세요.`))return;$('code-editor').value=S.defaults[part];updateCode();});
 $('download-sh').addEventListener('click',()=>{updateCode();if(!generated)return;const url=URL.createObjectURL(new Blob([generated.script],{type:'text/x-shellscript;charset=utf-8'})),a=el('a');a.href=url;a.download=generated.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('code-message').textContent=`${generated.filename} 저장을 요청했습니다. 미리보기와 같은 내용입니다.`;});

 // ---- 결과 리뷰 ----
 function showWarning(id,messages,headline='확인 필요'){const n=$(id);n.replaceChildren();n.hidden=!messages.length;if(messages.length){n.append(el('strong',headline),list('ul',messages));}}
 function syncReviewSelection(){
  const all=reviewMode==='all';$('review-part').value=all&&currentReport?'all':reviewPart;$('learn-current').hidden=all&&!!currentReport;
  document.querySelectorAll('[data-sample]').forEach(b=>b.disabled=!R.canSample(reviewPart,b.dataset.sample));
  $('sample-label').textContent=`가상 예시 · ${reviewPart} ${title(reviewPart)}`;
 }
 function setReviewMode(mode){reviewMode=mode;$('all-review').hidden=mode!=='all';$('item-review').hidden=mode!=='item';document.querySelectorAll('[data-review-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.reviewView===mode)));syncReviewSelection();}
 document.querySelectorAll('[data-review-view]').forEach(b=>b.addEventListener('click',()=>{if(!currentReport)return;if(b.dataset.reviewView==='item'){if(!currentReport.expected.includes(reviewPart))reviewPart=currentReport.expected[0];renderItemReview();}setReviewMode(b.dataset.reviewView);}));
 function openItem(id){reviewPart=id;renderItemReview();setReviewMode('item');$('result-item-title').scrollIntoView({block:'center'});}
 function insightBlock(r){
  const wrap=el('div',undefined,'insight-block'),ins=r.insight;
  if(ins.table&&ins.table.rows.length){
   wrap.append(el('h4','참고 대조 · 사이트 계산(판정 아님)'));
   const scroll=el('div',undefined,'table-scroll'),t=el('table',undefined,'insight-table'),hr=el('tr');ins.table.head.forEach(h=>hr.append(el('th',h)));const th=el('thead');th.append(hr);const tb=el('tbody');
   ins.table.rows.forEach(row=>{const tr=el('tr');row.forEach(c=>{const td=el('td',c);if(c==='미충족'||c==='불일치')td.className='cell-no';tr.append(td);});tb.append(tr);});
   t.append(th,tb);scroll.append(t);wrap.append(scroll);
  }
  if(ins.notes.length){wrap.append(el('h4','읽을 때 참고'));wrap.append(list('ul',ins.notes,'insight-notes'));}
  return wrap;
 }
 function resultLines(r){if(!r.section)return '구간 없음';const rows=[...r.section.mains,...r.section.notFound].sort((a,b)=>a.line-b.line);return rows.map(l=>`${l.line}행 | ${l.text}`).join('\n')||'결과 줄 없음';}
 function renderItemReview(){
  const id=reviewPart,r=R.review(currentReport,id),nx=R.next(r,id);
  $('result-item-title').textContent=`${id} ${ITEMS[id].full}`;$('result-badge').textContent=r.status||'확인 필요';$('result-badge').className=`badge ${badgeClass(r.status)}`;
  $('result-meaning').textContent=r.message;$('original-result').textContent=resultLines(r);
  const ev=$('evidence');ev.replaceChildren();
  if(r.details&&r.details.length){ev.append(el('h4','세부 결과 · 집계와 별도'));ev.append(el('pre',r.details.map(d=>`${d.line}행 | ${d.text}`).join('\n'),'light-code'));}
  if(r.badPaths&&r.badPaths.length){ev.append(el('h4',`BAD 경로 ${r.badPaths.length}개`));ev.append(el('pre',r.badPaths.map(d=>`${d.line}행 | ${d.text}`).join('\n'),'light-code'));}
  ev.append(el('h4','현황 원문'));
  if(!r.evidence.length)ev.append(el('p','결과 줄 외에 출력된 현황이 없습니다. 이 항목에서 그 자체가 의미가 있을 수 있습니다(예: 19번은 TMOUT 줄이 없음).','small'));
  else{const pre=el('pre',r.evidence.map(l=>`${l.line}행 | ${l.text}`).join('\n'),'light-code evidence-pre');ev.append(pre);}
  $('insight').replaceChildren(insightBlock(r));
  showWarning('evidence-warnings',[...r.warnings,...r.insight.mismatch]);
  $('next-title').textContent=nx.title;$('next-context').textContent=nx.context;$('next-steps').replaceChildren(...nx.steps.map(t=>el('li',t)));$('next-query').textContent=nx.command;$('next-query-help').textContent=nx.note;
  syncReviewSelection();
 }
 function renderAllReview(){
  const root=$('all-review'),items=R.reviewAll(currentReport);root.replaceChildren();
  const ov=el('article',undefined,'card all-review-overview');ov.append(el('h3','전체 결과 한눈에'));
  const scroll=el('div',undefined,'table-scroll'),t=el('table'),hr=el('tr');['항목','결과','근거','참고','보기'].forEach(h=>hr.append(el('th',h)));const th=el('thead');th.append(hr);const tb=el('tbody');
  let chapter=null;
  for(const x of items){
   const ch=chapterOf(x.id);if(ch!==chapter&&!currentReport.single){chapter=ch;const cr=el('tr',undefined,'chapter-row');const cd=el('td',ch.title);cd.colSpan=5;cr.append(cd);tb.append(cr);}
   const r=x.review,tr=el('tr'),badge=el('span',r.status||'확인 필요',`badge ${badgeClass(r.status)}`),bc=el('td');bc.append(badge);
   const extra=[r.details&&r.details.length?`세부 ${r.details.length}`:'',r.badPaths&&r.badPaths.length?`BAD 경로 ${r.badPaths.length}`:''].filter(Boolean).join(' · ');
   const flags=[r.warnings.length+r.insight.mismatch.length?`확인 필요 ${r.warnings.length+r.insight.mismatch.length}`:'',r.insight.notes.length?`참고 ${r.insight.notes.length}`:''].filter(Boolean).join(' · ');
   const btnCell=el('td'),btn=el('button',`${x.id} 자세히`,'text-button');btn.addEventListener('click',()=>openItem(x.id));btnCell.append(btn);
   tr.append(el('td',`${x.id} ${x.title}`),bc,el('td',`현황 ${r.evidence.length}줄${extra?' · '+extra:''}`),el('td',flags||'-'),btnCell);tb.append(tr);
  }
  t.append(th,tb);scroll.append(t);ov.append(scroll,el('p','GOOD는 전체 안전을, BAD는 학생 코드 오류를 뜻하지 않습니다. 결과는 TXT에 기록된 그대로이며, 참고 대조는 사이트가 교안 기준과 비교한 설명입니다.','small'));root.append(ov);
  const listRoot=el('div',undefined,'all-review-list');
  for(const x of items){
   const r=x.review,n=el('article',undefined,'card all-review-item'),h=el('div',undefined,'result-heading');h.append(el('span',r.status||'확인 필요',`badge ${badgeClass(r.status)}`),el('h3',`${x.id} ${ITEMS[x.id].full}`));
   n.append(h,el('p',r.message),el('pre',resultLines(r),'light-code'));
   if(r.details&&r.details.length)n.append(el('pre',r.details.map(d=>`${d.line}행 | ${d.text}`).join('\n'),'light-code'));
   if(r.insight.notes.length)n.append(list('ul',r.insight.notes,'insight-notes'));
   const warn=[...r.warnings,...r.insight.mismatch];if(warn.length)n.append(list('ul',warn,'review-warnings'));
   const more=el('details',undefined,'wide-details'),body=el('div',undefined,'details-body');more.append(el('summary','교안 기준 · 코드 범위 · 다음 확인'));
   body.append(el('h4','교안 보안기준'),list('ul',ITEMS[x.id].criteria),el('h4','최종 코드가 검사하는 범위'),el('p',ITEMS[x.id].scope),el('h4','다음 확인'),list('ol',x.next.steps),el('pre',x.next.command,'light-code'));more.append(body);n.append(more);
   const b=el('button',`${x.id} 근거 자세히 보기 →`,'text-button');b.addEventListener('click',()=>openItem(x.id));n.append(b);
   listRoot.append(n);
  }
  root.append(listRoot);
 }
 function renderPrint(){
  const root=$('print-all');root.replaceChildren(el('h2',currentReport.single?`${currentReport.expected[0]}번 항목 리뷰`:'01~19 전체 항목 리뷰'));
  for(const x of R.reviewAll(currentReport)){
   const r=x.review,n=el('section',undefined,'print-item');n.append(el('h3',`${x.id} ${ITEMS[x.id].full} · ${r.status||'확인 필요'}`),el('p',r.message),el('pre',resultLines(r)));
   if(r.details&&r.details.length)n.append(el('pre',r.details.map(d=>`${d.line}행 | ${d.text}`).join('\n')));
   if(r.badPaths&&r.badPaths.length)n.append(el('pre',r.badPaths.map(d=>`${d.line}행 | ${d.text}`).join('\n')));
   if(r.evidence.length)n.append(el('pre',r.evidence.map(l=>`${l.line}행 | ${l.text}`).join('\n')));
   for(const t of [...r.insight.notes,...r.warnings,...r.insight.mismatch])n.append(el('p',t));
   n.append(el('p','교안 보안기준: '+ITEMS[x.id].criteria.join(' ')),el('p','다음 확인: '+x.next.context),el('pre',x.next.command));
   root.append(n);
  }
 }
 function renderReport(raw,name){
  const report=R.parseReport(raw);currentReport=report;
  if(!report.expected.includes(reviewPart))reviewPart=report.expected[0];
  $('review-output').hidden=false;$('review-file').textContent=name;
  $('review-report-title').textContent=report.single?`${report.expected[0]}번 단일 항목 리뷰`:'01~19 전체 결과 리뷰';
  const meta=[`Time: ${report.meta.Time||'미기록'}`,`User: ${report.meta.User||'미기록'}`,report.ended?'끝 표식: [END] 확인':'끝 표식: 확인 필요'];
  if(report.meta.Sample)meta.unshift('가상 예시 · 실제 실행 결과 아님');
  $('report-meta').replaceChildren(...meta.map(t=>el('span',t)),...report.notes.map(n=>el('span',n.text,'meta-warning')));
  const counts=$('report-counts');counts.replaceChildren();
  for(const key of ['GOOD','BAD','NO RESULT','TOTAL']){const box=el('div',undefined,'count-box');box.append(el('span',key),el('strong',String(report.counts[key])));counts.append(box);}
  if(report.counts.UNREAD){const box=el('div',undefined,'count-box');box.append(el('span','확인 필요'),el('strong',String(report.counts.UNREAD)));counts.append(box);}
  const sw=[...report.warnings];
  if(report.summary&&!report.single)sw.length||counts.append(el('p',`원문 SUMMARY(${report.summary.line}행)와 항목별 집계가 일치합니다.`,'small summary-ok'));
  showWarning('report-warnings',sw);
  $('raw-report').textContent=report.raw.split('\n').map((l,i)=>`${String(i+1).padStart(4,' ')} | ${l}`).join('\n');
  renderAllReview();renderItemReview();renderPrint();setReviewMode(report.single?'item':'all');
  $('file-message').textContent=`${name} · ${report.recognized?`항목 ${report.sections.length}개를 읽었습니다.`:'지원 형식을 확인해주세요.'} 기록된 결과를 새 판정으로 바꾸지 않습니다.`;
 }
 function resetReview(clearInput=true){currentReport=null;fileRequest++;$('review-output').hidden=true;if(clearInput)$('txt-file').value='';$('print-all').classList.remove('preview-open');['review-file','raw-report','original-result','result-meaning'].forEach(id=>$(id).textContent='');['report-meta','report-counts','report-warnings','evidence','insight','evidence-warnings','all-review','print-all'].forEach(id=>$(id).replaceChildren());$('file-message').textContent='결과를 지웠습니다. 새 TXT 또는 가상 예시를 선택해주세요.';reviewMode='all';syncReviewSelection();}
 $('clear-review').addEventListener('click',()=>resetReview());
 $('review-part').addEventListener('change',()=>{const v=$('review-part').value;if(v==='all'){if(currentReport)setReviewMode('all');else{$('review-part').value=reviewPart;}return;}reviewPart=v;if(currentReport){if(!currentReport.expected.includes(v)){$('file-message').textContent=`현재 TXT에는 ${v}번이 없습니다. 아래 가상 예시를 열거나 다른 TXT를 선택해주세요.`;syncReviewSelection();return;}renderItemReview();setReviewMode('item');}else syncReviewSelection();});
 $('learn-current').addEventListener('click',()=>{setPart(reviewPart);location.hash='learn';});
 $('learn-link').addEventListener('click',()=>setPart(reviewPart));
 document.querySelectorAll('[data-sample]').forEach(b=>b.addEventListener('click',()=>{const id=reviewPart;fileRequest++;$('txt-file').value='';reviewPart=id;renderReport(R.sample(id,b.dataset.sample),`가상 ${id} 예시 · ${b.dataset.sample} · 실제 실행 아님`);}));
 $('sample-full').addEventListener('click',()=>{fileRequest++;$('txt-file').value='';renderReport(R.sampleFull(),'가상 19개 전체 예시 · 실제 실행 아님');});
 $('txt-file').addEventListener('change',async()=>{const file=$('txt-file').files[0];if(!file)return;resetReview(false);const req=fileRequest;$('file-message').textContent=`${file.name} 읽는 중…`;try{if(file.size>R.MAX_BYTES)throw new Error('파일 크기는 1 MB 이하여야 합니다.');const bytes=await file.arrayBuffer();if(req!==fileRequest)return;renderReport(R.decodeTxt(file.name,bytes),file.name);}catch(e){if(req===fileRequest)$('file-message').textContent=e.message;}});
 // 인쇄·PDF
 const printPreview=el('button','인쇄용 전체 내용 보기','button secondary');printPreview.id='print-preview';printPreview.setAttribute('aria-expanded','false');$('print-review').before(printPreview);
 printPreview.addEventListener('click',()=>{if(!currentReport)return;renderPrint();const open=$('print-all').classList.toggle('preview-open');printPreview.textContent=open?'인쇄용 전체 내용 접기':'인쇄용 전체 내용 보기';printPreview.setAttribute('aria-expanded',String(open));if(open)$('print-all').scrollIntoView({block:'start'});});
 const pdfButton=el('button','전체 리뷰 PDF 직접 저장','button secondary');pdfButton.id='save-pdf';$('print-review').before(pdfButton);
 const pdfMessage=el('p','PDF는 브라우저 안에서 만들며, 한글을 포함한 페이지 이미지 형식입니다(텍스트 검색 불가).','small');pdfMessage.id='pdf-message';pdfMessage.setAttribute('role','status');document.querySelector('.review-top').after(pdfMessage);
 pdfButton.addEventListener('click',async()=>{if(!currentReport)return;renderPrint();pdfButton.disabled=true;pdfMessage.textContent='브라우저 안에서 PDF를 만드는 중…';try{const blocks=[{text:'취약점 진단 · 01~19 TXT 결과 리뷰',heading:true},{text:$('review-file').textContent+'\n'+Array.from($('report-meta').children).map(n=>n.textContent).join('\n')+'\n'+['GOOD','BAD','NO RESULT','TOTAL'].map(k=>`${k}=${currentReport.counts[k]}`).join('  ')},{text:'TXT에 기록된 결과를 그대로 보존합니다. GOOD는 전체 안전, BAD는 코드 오류를 뜻하지 않습니다. 참고 대조는 사이트가 교안 기준과 비교한 설명입니다.'}];if(!$('report-warnings').hidden)blocks.push({text:$('report-warnings').innerText});for(const item of $('print-all').querySelectorAll('.print-item')){blocks.push({text:item.querySelector('h3').textContent,heading:true,newPage:true});for(const node of Array.from(item.children).slice(1))blocks.push({text:node.textContent});}const pages=await window.saveReviewPdf(blocks);pdfMessage.textContent=`diagnosis-review.pdf 저장을 요청했습니다. ${pages}페이지 · 한글 페이지 이미지 형식`;}catch(e){pdfMessage.textContent='PDF 저장 실패: '+e.message;}finally{pdfButton.disabled=false;}});
 $('print-review').addEventListener('click',()=>{if(currentReport){renderPrint();window.print();}});

 $('code-editor').value=bodies['01'];$('editor-label').textContent='01 Default 계정 · 코드 블록';
 renderHeader();renderLesson();renderGuide();updateCode();setReviewMode('all');navigate();
})();
