(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./items.js'),require('./script-data.js'));else root.Report=factory(root.Items,root.ScriptData);})(typeof globalThis!=='undefined'?globalThis:this,function(I,DATA){
 'use strict';
 // 최종 교안형 스크립트의 TXT를 읽는다. 기록된 GOOD/BAD를 새 판정으로 바꾸지 않고,
 // 사이트가 계산한 교안 기준 대조는 “참고”로 따로 보여 준다.
 const STATES=['GOOD','BAD','NO RESULT'];
 const MAX_BYTES=1024*1024,MAX_LINES=30000;
 const IDS=I.IDS,ITEMS=I.ITEMS;
 const HEADS=Object.fromEntries(IDS.map(id=>{const m=DATA.blocks[id].match(new RegExp(`========== ${id}\\. (.*?) START ==========`));return [id,m?m[1]:id];}));
 const RE={
  header:/^={3,}\s*(\d{2})\.\s*(.*?)\s+START\s*={3,}\s*$/,
  summary:/^={3,}\s*Check Result SUMMARY\s*={3,}\s*$/i,
  end:/^-{3,}\s*\[END\]\s*-{3,}\s*$/,
  result:/^(.*?Result)\s*:\s*(GOOD|BAD)\s*$/,
  detail:/^(su PAM|wheel member\b.*?|Shadow p38 pattern)\s+Check Result\s*:/i,
  pass:/^(PASS_MIN_LEN|PASS_MAX_DAYS|PASS_MIN_DAYS):\s*(GOOD|BAD)\b(.*)$/,
  notFound:/^(\S.*?)\s+file not found\s*$/i,
  badPath:/^BAD:\s*(\S.*)$/
 };
 function decodeTxt(name,bytes){
  if(!/\.txt$/i.test(name))throw new Error('TXT 파일만 선택할 수 있습니다. SH 파일은 입력받지 않습니다.');
  if(bytes.byteLength>MAX_BYTES)throw new Error('파일 크기는 1 MB 이하여야 합니다.');
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Error('UTF-8로 읽을 수 없습니다. 원본은 그대로 두고 UTF-8 TXT 사본으로 저장해주세요.');}
  if(/\u0000/.test(text))throw new Error('텍스트로 읽을 수 없는 NUL 문자가 있습니다.');
  return text;
 }
 function parseReport(input){
  if(typeof input!=='string'||new TextEncoder().encode(input).length>MAX_BYTES)throw new Error('TXT는 1 MB 이하의 텍스트여야 합니다.');
  const raw=input.replace(/^﻿/,'').replace(/\r\n?/g,'\n');
  const lines=raw.split('\n');
  if(lines.length>MAX_LINES)throw new Error('행 수가 너무 많습니다. 30,000행 이하의 TXT를 선택해주세요.');
  const warnings=[],sections=[],meta={},notes=[];
  let current=null,summary=null,inSummary=false,summaryHeaders=0;const stray=[];
  lines.forEach((text,index)=>{
   const line=index+1,h=text.match(RE.header);
   if(h){
    if(current&&!current.closed)warnings.push(`${current.id}번 구간이 [END] 없이 ${line}행에서 끝났습니다.`);
    if(inSummary)warnings.push(`${line}행: SUMMARY 뒤에 항목이 있습니다.`);
    current={id:h[1],title:h[2],start:line,end:null,closed:false,lines:[],mains:[],details:[],notFound:[],badPaths:[]};sections.push(current);inSummary=false;return;
   }
   if(RE.summary.test(text)){
    if(current&&!current.closed)warnings.push(`${current.id}번 구간이 [END] 없이 끝났습니다.`);
    summaryHeaders++;inSummary=true;current=null;summary={line,closed:false,rows:[],counts:{}};return;
   }
   if(RE.end.test(text)){
    if(inSummary&&summary){summary.closed=true;summary.end=line;inSummary=false;return;}
    if(current&&!current.closed){current.closed=true;current.end=line;current=null;return;}
    warnings.push(`${line}행: 짝이 없는 [END] 줄입니다.`);return;
   }
   if(inSummary){
    const m=text.match(/^(GOOD|BAD|NO RESULT(?: \(file not found\))?|TOTAL)\s*:\s*(-?\d+)\s*$/);
    if(m){const key=m[1].startsWith('NO RESULT')?'NO RESULT':m[1];summary.counts[key]=Number(m[2]);summary.rows.push({line,text});}
    else if(text.trim())warnings.push(`${line}행: SUMMARY 안의 알 수 없는 줄입니다.`);
    return;
   }
   if(current){
    const rec={line,text};current.lines.push(rec);
    const r=text.match(RE.result);
    if(r){if(RE.detail.test(text))current.details.push({...rec,label:r[1],status:r[2]});else current.mains.push({...rec,label:r[1],status:r[2]});return;}
    const p=text.match(RE.pass);if(p){current.details.push({...rec,label:p[1],status:p[2],note:p[3].replace(/^\s*--\s*/,'').trim()});return;}
    const n=text.match(RE.notFound);if(n){current.notFound.push({...rec,path:n[1]});return;}
    const b=text.match(RE.badPath);if(b){current.badPaths.push({...rec,path:b[1].trim()});}
    return;
   }
   const m=text.match(/^(Time|User):\s*(.*)$/);
   if(m){if(Object.hasOwn(meta,m[1]))warnings.push(`${line}행: ${m[1]} 정보가 중복되었습니다.`);else meta[m[1]]=m[2];return;}
   if(/^WARNING:/i.test(text)){notes.push({line,text});return;}
   if(/^FICTIONAL\b/.test(text)){meta.Sample=text;return;}
   if(text.trim())stray.push({line,text});
  });
  if(current&&!current.closed)warnings.push(`${current.id}번 구간의 [END]가 없습니다. 실행이 중간에 끝났을 수 있습니다.`);
  if(inSummary&&summary&&!summary.closed)warnings.push('SUMMARY 구간의 [END]가 없습니다.');
  for(const s of sections){
   if(s.mains.length===1){s.status=s.mains[0].status;if(s.notFound.length)warnings.push(`${s.id}번에 결과 줄과 file not found가 함께 있습니다. 원문을 확인해주세요.`);}
   else if(!s.mains.length&&s.notFound.length)s.status='NO RESULT';
   else s.status=null;
  }
  const single=sections.length===1&&!summaryHeaders;
  const expected=single?[sections[0].id]:IDS.slice();
  const occ=new Map();sections.forEach(s=>occ.set(s.id,(occ.get(s.id)||0)+1));
  for(const id of expected){const n=occ.get(id)||0;if(!n)warnings.push(`${id}번 항목이 없습니다.`);if(n>1)warnings.push(`${id}번 항목이 ${n}번 나옵니다. 집계에서 제외했습니다.`);}
  const counts={GOOD:0,BAD:0,'NO RESULT':0,UNREAD:0,TOTAL:expected.length};
  for(const s of sections){
   if(!IDS.includes(s.id)){warnings.push(`${s.id}번은 1~19 범위 밖의 항목입니다.`);continue;}
   if(s.mains.length>1)warnings.push(`${s.id}번에 최종 결과 줄이 ${s.mains.length}개 있습니다. 어느 줄이 최종인지 확정하지 않았습니다.`);
   if(!s.mains.length&&!s.notFound.length)warnings.push(`${s.id}번에 결과 줄도 file not found도 없습니다.`);
   const expLabel=ITEMS[s.id].label;
   if(s.mains.length===1&&s.mains[0].label!==expLabel)warnings.push(`${s.id}번 결과 문구가 기본 코드(“${expLabel}”)와 다릅니다: “${s.mains[0].label}”. 코드를 고쳤다면 정상일 수 있습니다.`);
  }
  for(const id of expected){if(occ.get(id)===1){const s=sections.find(x=>x.id===id);if(s.status)counts[s.status]++;else counts.UNREAD++;}else counts.UNREAD++;}
  if(!sections.length)warnings.push('“========== 01. … START ==========” 형식의 항목 구간을 찾지 못했습니다. 최종 스크립트로 만든 TXT인지 확인해주세요.');
  if(!single){
   if(summaryHeaders!==1)warnings.push(`SUMMARY 구간이 ${summaryHeaders}개입니다.`);
   else{
    const sc=summary.counts;
    for(const k of ['GOOD','BAD','NO RESULT','TOTAL'])if(sc[k]===undefined)warnings.push(`SUMMARY에 ${k} 줄이 없습니다.`);
    if(sc.GOOD!==undefined&&sc.GOOD!==counts.GOOD)warnings.push(`SUMMARY의 GOOD ${sc.GOOD}개와 항목별로 읽은 GOOD ${counts.GOOD}개가 다릅니다.`);
    if(sc.BAD!==undefined&&sc.BAD!==counts.BAD)warnings.push(`SUMMARY의 BAD ${sc.BAD}개와 항목별로 읽은 BAD ${counts.BAD}개가 다릅니다.`);
    if(sc['NO RESULT']!==undefined&&sc['NO RESULT']!==counts['NO RESULT'])warnings.push(`SUMMARY의 NO RESULT ${sc['NO RESULT']}개와 항목별로 읽은 NO RESULT ${counts['NO RESULT']}개가 다릅니다. 스크립트는 19에서 GOOD·BAD를 뺀 값으로 계산합니다.`);
    if(sc.TOTAL!==undefined&&sc.TOTAL!==19)warnings.push(`SUMMARY의 TOTAL이 ${sc.TOTAL}입니다. 최종 스크립트는 19를 출력합니다.`);
   }
  }
  const lastLine=lines.reduce((last,t,i)=>t.trim()?i+1:last,0);
  const ended=single?(sections[0].closed&&sections[0].end===lastLine):!!(summary&&summary.closed&&summary.end===lastLine);
  if(!ended)warnings.push('마지막 줄이 [END]가 아닙니다. 파일이 잘렸거나 뒤에 다른 내용이 붙었을 수 있습니다.');
  if(stray.length)warnings.push(`항목 구간 밖에 알 수 없는 줄이 ${stray.length}개 있습니다(첫 줄: ${stray[0].line}행).`);
  if(!meta.User)warnings.push('User 줄이 없습니다.');
  else if(meta.User!=='root'&&!notes.length)warnings.push(`User가 ${meta.User}인데 root 경고 줄이 없습니다.`);
  return {raw,lines,sections,meta,notes,summary,counts,expected,single,ended,warnings,stray,recognized:sections.length>0};
 }

 // ---- 참고 대조용 도우미: ls 한 줄을 읽는다 ----
 function parseLs(text){
  const m=text.match(/^([-bcdlps])([r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-])(\S*)\s+(\d+)\s+(\S+)\s+(\S+)\s+(.*)$/);
  if(!m)return null;
  const tail=m[7],pathMatch=tail.match(/(\/\S*)(?:\s+->\s+\S+)?\s*$/);
  return {type:m[1],perms:m[2],field1:m[1]+m[2]+m[3],owner:m[5],group:m[6],path:pathMatch?pathMatch[1]:'',mode:modeOf(m[2]),special:specialOf(m[2]),otherWrite:m[2][7]==='w',groupWrite:m[2][4]==='w'};
 }
 function modeOf(p){const d=i=>(p[i]==='r'?4:0)+(p[i+1]==='w'?2:0)+(/[xst]/.test(p[i+2])?1:0);return `${d(0)}${d(3)}${d(6)}`;}
 function specialOf(p){const s=[];if(/[sS]/.test(p[2]))s.push('SetUID');if(/[sS]/.test(p[5]))s.push('SetGID');if(/[tT]/.test(p[8]))s.push('Sticky');return s;}
 function codeMatch(pattern,field1){return new RegExp(pattern).test(field1);}
 function homeOwner(path){let m=path.match(/^\/home\/([^/]+)\//);if(m)return m[1];if(/^\/root\//.test(path))return 'root';return null;}
 const yes=(b)=>b===null||b===undefined?'확인 불가':b?'충족':'미충족';

 function permRows(id,section){
  const conf=ITEMS[id].perm,rows=[];
  for(const rec of section.lines){
   const ls=parseLs(rec.text);if(!ls)continue;
   let owner=null;
   if(conf.owners){if(conf.owners[0]==='self'){const want=homeOwner(ls.path);owner=want?ls.owner===want:null;}else owner=conf.owners.includes(ls.owner);}
   const crit=conf.otherWrite?!ls.otherWrite:(conf.mode?ls.mode===conf.mode:null);
   const row={line:rec.line,path:ls.path,field1:ls.field1,mode:ls.mode,owner:ls.owner,ownerOk:owner,critOk:crit,code:codeMatch(conf.pattern,ls.field1),link:ls.type==='l'};
   if(conf.extra)row.extra=codeMatch(conf.extra.pattern,ls.field1);
   rows.push(row);
  }
  return rows;
 }
 // 항목별 참고 대조: {table:{head,rows}, notes:[], mismatch:[]}
 function insights(id,section){
  const out={table:null,notes:[],mismatch:[]},it=ITEMS[id],status=section.status;
  const text=section.lines.map(r=>r.text);
  const passwdRows=section.lines.filter(r=>/^[^:\s]+:[^:]*:\d+:\d+:[^:]*:[^:]*:[^:]*$/.test(r.text));
  const ruleNote=it.perm?(it.perm.otherWrite?'교안 기준: 다른 사용자 쓰기 없음':`교안 기준: 권한 ${it.perm.mode}`):'';
  if(['03','04','08','11','13','14','15','12','17'].includes(id)){
   const rows=permRows(id,section);
   const head=['TXT 행','경로','권한','소유자',ruleNote.replace('교안 기준: ','교안 ')+' ',it.perm.owners?(it.perm.owners[0]==='self'?'본인 소유':'소유자 '+it.perm.owners.join('/')):null,`코드 패턴 ${it.perm.pattern}`].filter(Boolean);
   if(it.perm.extra)head.push(`${it.perm.extra.label} ${it.perm.extra.pattern}`);
   out.table={head,rows:rows.map(r=>{const c=[`${r.line}`,r.path,`${r.field1} (${r.mode})`,r.owner,yes(r.critOk)];if(it.perm.owners)c.push(yes(r.ownerOk));c.push(r.code?'일치':'불일치');if(it.perm.extra)c.push(r.extra?'일치':'불일치');return c;})};
   if(!rows.length&&status!=='NO RESULT')out.notes.push('TXT에서 ls 형식의 줄을 찾지 못했습니다.');
   if(['03','04','11','13','14','15'].includes(id)&&rows.length===1&&status&&status!=='NO RESULT'){
    const expect=rows[0].code?'GOOD':'BAD';if(expect!==status)out.mismatch.push(`사이트가 같은 패턴(${it.perm.pattern})으로 다시 계산하면 ${expect}인데 TXT에는 ${status}로 기록돼 있습니다. 실행한 코드가 기본 코드와 다를 수 있습니다.`);
   }
   if(id==='08'&&rows.length===1){
    const r=rows[0],p38=section.details.find(d=>/p38/i.test(d.label));
    if(p38&&(r.extra?'GOOD':'BAD')!==p38.status)out.mismatch.push(`p38 패턴을 다시 계산하면 ${r.extra?'GOOD':'BAD'}인데 TXT에는 ${p38.status}입니다.`);
    out.notes.push('최종 판정은 소유자 root · 권한 .r-------- · passwd 두 번째 필드 x 세 조건입니다. passwd 조건은 TXT에 근거가 출력되지 않아 사이트가 확인할 수 없습니다.');
   }
   if((id==='12'||id==='17')&&status&&status!=='NO RESULT'){
    const anyBad=rows.some(r=>!r.code);
    if(id==='12'&&(anyBad?'BAD':'GOOD')!==status)out.mismatch.push(`출력된 파일을 ...------ 패턴으로 다시 보면 ${anyBad?'BAD':'GOOD'}인데 TXT에는 ${status}입니다.`);
    if(id==='17'){
     const codeBad=rows.filter(r=>!r.code).map(r=>r.path),listed=section.badPaths.map(b=>b.path);
     const missing=codeBad.filter(p=>!listed.includes(p));if(missing.length)out.mismatch.push(`패턴에 맞지 않는데 BAD 목록에 없는 경로: ${missing.join(', ')}`);
     const crit=rows.filter(r=>!r.code&&r.critOk);if(crit.length)out.notes.push(`코드는 BAD지만 다른 사용자 쓰기는 없는 파일 ${crit.length}개: ${crit.map(r=>r.path).join(', ')}. 그룹 쓰기 등으로 패턴에 맞지 않은 경우입니다.`);
    }
   }
   if(id==='12')out.notes.push('“본인 소유”는 경로가 /home/사용자/ 또는 /root/일 때만 사이트가 추정합니다. 그 밖의 홈은 확인 불가로 둡니다.');
  }
  if(id==='16'){
   const dirs=section.lines.map(r=>({r,ls:parseLs(r.text)})).filter(x=>x.ls);
   const listed=section.badPaths.map(b=>b.path);
   const rows=dirs.map(({r,ls})=>[`${r.line}`,ls.path,`${ls.field1} (${ls.mode})`,ls.owner,yes(!ls.otherWrite),codeMatch(ITEMS['16'].perm.pattern,ls.field1)?'일치':'불일치',listed.includes(ls.path)?'있음':'없음']);
   const shown=new Set(dirs.map(x=>x.ls.path));
   for(const p of listed.filter(p=>!shown.has(p)))rows.push(['-',p,'현황 줄 없음','-','확인 불가','-','있음']);
   out.table={head:['TXT 행','경로','권한','소유자','교안 다른 사용자 쓰기 없음','코드 패턴 .....--.--','BAD 목록'],rows};
   const linkish=listed.filter(p=>!shown.has(p));
   if(linkish.length)out.notes.push(`현황에 없는데 BAD인 경로: ${linkish.join(', ')}. 현황은 d로 시작하는 줄만 보여 주므로 디렉터리를 가리키는 링크일 가능성이 있습니다(ls -dal은 링크 자체 권한을 보여 줌). 실행 환경에서 ls -dal로 확인해주세요.`);
   const critOnly=dirs.filter(({ls})=>!ls.otherWrite&&!codeMatch(ITEMS['16'].perm.pattern,ls.field1));
   if(critOnly.length)out.notes.push(`다른 사용자 쓰기가 없는데 패턴 때문에 BAD인 디렉터리 ${critOnly.length}개(예: ${critOnly.slice(0,3).map(x=>x.ls.path+' '+x.ls.mode).join(', ')}). 교안 기준 위반과 코드 BAD를 구분합니다.`);
   const realBad=dirs.filter(({ls})=>ls.otherWrite);
   if(realBad.length)out.notes.push(`다른 사용자 쓰기가 있는 디렉터리: ${realBad.map(x=>x.ls.path+' '+x.ls.mode).join(', ')}. 교안 기준에서도 보완 대상입니다.`);
   const codeBad=dirs.filter(({ls})=>!codeMatch(ITEMS['16'].perm.pattern,ls.field1)).map(x=>x.ls.path).filter(p=>!listed.includes(p));
   if(codeBad.length)out.mismatch.push(`패턴에 맞지 않는데 BAD 목록에 없는 경로: ${codeBad.join(', ')}`);
  }
  if(id==='01'){
   if(passwdRows.length)out.notes.push(`검색된 계정: ${passwdRows.map(r=>r.text.split(':')[0]).join(', ')} (${passwdRows.length}행).`);
   if(status==='GOOD'&&passwdRows.length)out.mismatch.push('GOOD인데 계정 행이 출력돼 있습니다.');
   if(status==='BAD'&&!passwdRows.length)out.mismatch.push('BAD인데 검색된 계정 행이 없습니다.');
  }
  if(id==='02'){
   const acc=section.lines.map(r=>r.text.match(/^(\S+)\s*->\s*UID=0\s*$/)).filter(Boolean).map(m=>m[1]);
   const cnt=section.lines.map(r=>r.text.match(/^UID 0 record count:\s*(\d+)/)).find(Boolean);
   if(acc.length)out.notes.push(`UID 0 계정: ${acc.join(', ')}${cnt?` · 기록된 개수 ${cnt[1]}`:''}.`);
   const extra=acc.filter(a=>a!=='root');if(extra.length)out.notes.push(`root가 아닌 UID 0 계정: ${extra.join(', ')}. 교안 기준에서 정리 또는 UID 변경 검토 대상입니다.`);
   if(status&&status!=='NO RESULT'&&acc.length&&(acc.length===1?'GOOD':'BAD')!==status)out.mismatch.push(`UID 0 목록이 ${acc.length}개인데 ${status}로 기록돼 있습니다.`);
  }
  if(id==='05'){
   const vals={};for(const t of text){const m=t.match(/^\s*(PASS_MIN_LEN|PASS_MAX_DAYS|PASS_MIN_DAYS)\s+(\S+)\s*$/);if(m)(vals[m[1]]=vals[m[1]]||[]).push(m[2]);}
   const rule={PASS_MIN_LEN:['≥ 8',v=>v>=8],PASS_MAX_DAYS:['≤ 70',v=>v<=70],PASS_MIN_DAYS:['≥ 7',v=>v>=7]};
   out.table={head:['설정','TXT 현황 값','교안 기준','기준 대조','TXT 세부 결과'],rows:Object.keys(rule).map(k=>{const v=vals[k]||[],d=section.details.find(x=>x.label===k);const one=v.length===1&&/^\d+$/.test(v[0]);return [k,v.join(', ')||'(줄 없음)',rule[k][0],one?yes(rule[k][1](Number(v[0]))):'확인 불가',d?d.status+(d.note?' · '+d.note:''):'(없음)'];})};
   for(const k of Object.keys(rule))if(section.details.filter(x=>x.label===k).length!==1&&status!=='NO RESULT')out.mismatch.push(`${k} 세부 결과가 없거나 중복입니다.`);
   const anyBad=section.details.some(d=>d.status==='BAD');if(status&&status!=='NO RESULT'&&(anyBad?'BAD':'GOOD')!==status)out.mismatch.push(`세부 결과에 BAD가 ${anyBad?'있는데':'없는데'} 최종 결과는 ${status}입니다.`);
  }
  if(id==='06'){
   const left=passwdRows.filter(r=>!/false|nologin/.test(r.text));
   out.notes.push(`현황 ${passwdRows.length}행 중 nologin·false가 없는 행 ${left.length}개${left.length?': '+left.map(r=>r.text.split(':')[0]+'('+r.text.split(':').pop()+')').join(', '):''}.`);
   if(status&&status!=='NO RESULT'&&(left.length?'BAD':'GOOD')!==status)out.mismatch.push(`남은 행이 ${left.length}개인데 ${status}로 기록돼 있습니다.`);
  }
  if(id==='07'){
   const active=text.filter(t=>!/^#/.test(t)&&!/trust/.test(t)&&/pam_wheel\.so/.test(t)&&/use_uid/.test(t));
   const wheel=text.find(t=>/^wheel:/.test(t));
   out.notes.push(active.length?`주석이 아닌 pam_wheel.so use_uid 줄: ${active.map(t=>t.replace(/\s+/g,' ')).join(' / ')}`:'주석이 아닌 pam_wheel.so … use_uid 줄이 없습니다(su PAM BAD의 원인).');
   if(wheel){const members=(wheel.split(':')[3]||'').split(',').filter(Boolean);out.notes.push(`wheel 구성원: ${members.length?members.join(', '):'(없음)'}. 코드는 입력한 본인 계정 하나뿐인지 봅니다.`);}
   const pam=section.details.find(d=>/^su PAM/i.test(d.label)),wh=section.details.find(d=>/^wheel member/i.test(d.label));
   if(pam&&(active.length?'GOOD':'BAD')!==pam.status)out.mismatch.push(`PAM 줄을 다시 보면 ${active.length?'GOOD':'BAD'}인데 TXT에는 su PAM ${pam.status}입니다.`);
   if(pam&&wh&&status&&status!=='NO RESULT'&&((pam.status==='GOOD'&&wh.status==='GOOD')?'GOOD':'BAD')!==status)out.mismatch.push('두 세부 결과와 최종 SU 결과가 맞지 않습니다.');
  }
  if(id==='09'){
   const rows=text.filter(t=>/umask/i.test(t)).map(t=>{const active=!t.includes('#'),f2=t.split('0')[1];const pass=active&&f2!==undefined&&f2>='22';return [t.trim(),active?'판정 대상':'# 포함 · 제외',active?JSON.stringify(f2===undefined?'':f2):'-',active?(pass?'통과':'불통과'):'-'];});
   out.table={head:['현황 줄','판정 포함','awk -F"0"의 $2','$2 >= "22"'],rows};
   const n=rows.filter(r=>r[3]==='통과').length;
   if(status&&status!=='NO RESULT'&&(n>0?'GOOD':'BAD')!==status)out.mismatch.push(`현황 줄로 다시 계산하면 통과 ${n}개(${n>0?'GOOD':'BAD'})인데 ${status}입니다. 현황은 /etc/profile의 umask 줄 전체를 보여 줍니다.`);
  }
  if(id==='10'){
   const rows=section.lines.map(r=>({r,ls:parseLs(r.text)})).filter(x=>x.ls);
   out.table={head:['TXT 행','경로','권한','소유자','특수권한'],rows:rows.map(({r,ls})=>[`${r.line}`,ls.path,ls.field1,ls.owner,ls.special.join('·')||'-'])};
   if(status&&(rows.length?'BAD':'GOOD')!==status)out.mismatch.push(`특수권한 파일 ${rows.length}개가 출력됐는데 ${status}입니다.`);
   out.notes.push('목록에 있지만 시스템에 없는 파일은 TXT에 아무 기록도 남지 않습니다.');
  }
  if(id==='18'){
   const p=text.map(t=>t.match(/^PATH:\s?(.*)$/)).find(Boolean);
   if(p){const parts=p[1].split(':');const dots=parts.map((v,i)=>v==='.'?i:-1).filter(i=>i>=0),empty=parts.map((v,i)=>v===''?i:-1).filter(i=>i>=0);
    out.notes.push(`PATH 항목 ${parts.length}개. “.” 위치: ${dots.length?dots.map(i=>i===parts.length-1?'맨 끝':i===0?'맨 앞':`${i+1}번째`).join(', '):'없음'}${empty.length?` · 빈 항목 ${empty.length}개(현재 디렉터리로 해석될 수 있으나 코드가 찾지 않음)`:''}.`);
    const hit=/\.:/.test(p[1]);if(status&&(hit?'BAD':'GOOD')!==status)out.mismatch.push(`PATH에 “.:”이 ${hit?'있는데':'없는데'} ${status}입니다.`);}
   out.notes.push('PATH는 스크립트를 실행한 셸의 값입니다. sudo와 su - 로 실행했을 때 결과가 다를 수 있습니다.');
  }
  if(id==='19'){
   const shown=text.filter(t=>/tmout/i.test(t));
   out.notes.push(shown.length?`출력된 TMOUT 줄: ${shown.join(' / ')}`:'출력된 TMOUT 줄이 없습니다. /etc/profile에 TMOUT과 =가 함께 든 줄이 없다는 뜻입니다.');
   out.notes.push('현황은 =가 있는 줄만 보여 주므로 “export TMOUT”처럼 =가 없는 줄은 TXT에 나오지 않습니다. ③ export 조건은 TXT만으로 확인하지 못합니다.');
  }
  if(status==='NO RESULT')out.notes.push(`파일이 없어 판정하지 않았습니다: ${section.notFound.map(n=>n.path).join(', ')}. 사이트가 실행 환경의 파일 유무를 직접 확인한 것은 아닙니다.`);
  return out;
 }
 const MEANING={GOOD:'최종 코드의 조건을 충족했다고 기록되어 있습니다. 시스템 전체가 안전하다는 뜻은 아닙니다.',BAD:'최종 코드의 조건을 충족하지 못했다고 기록되어 있습니다. 학생 코드가 틀렸다는 뜻은 아닙니다.','NO RESULT':'점검 대상 파일이 없어 판정 줄 없이 file not found만 기록되어 있습니다.'};
 function review(report,id){
  const it=ITEMS[id],found=report.sections.filter(s=>s.id===id);
  const base={id,status:null,section:null,evidence:[],details:[],insight:{table:null,notes:[],mismatch:[]},warnings:[],message:''};
  if(!found.length)return {...base,message:'이 항목의 구간이 TXT에 없습니다.'};
  if(found.length>1)return {...base,message:`이 항목이 ${found.length}번 나와 하나로 확정하지 않았습니다.`};
  const s=found[0],warnings=[];
  if(!s.closed)warnings.push('이 구간의 [END]가 없습니다.');
  if(s.mains.length>1)warnings.push(`최종 결과 줄이 ${s.mains.length}개입니다.`);
  if(!s.mains.length&&!s.notFound.length)warnings.push('결과 줄과 file not found가 모두 없습니다. 실행 중 오류가 있었는지 원문을 확인해주세요.');
  if(s.mains.length===1&&s.mains[0].label!==it.label)warnings.push(`결과 문구가 기본 코드와 다릅니다: “${s.mains[0].label}”`);
  if(it.details&&s.status&&s.status!=='NO RESULT')for(const d of it.details)if(!s.details.some(x=>x.label.toLowerCase().startsWith(d.toLowerCase())))warnings.push(`세부 결과 “${d}” 줄이 없습니다.`);
  const used=new Set([...s.mains,...s.details,...s.notFound,...s.badPaths].map(r=>r.line));
  const evidence=s.lines.filter(r=>!used.has(r.line));
  const insight=insights(id,s);
  const message=s.status?MEANING[s.status]:'최종 결과를 하나로 확정하지 못했습니다. 원문을 확인해주세요.';
  return {...base,status:s.status,section:s,evidence,details:s.details,badPaths:s.badPaths,notFound:s.notFound,insight,warnings,message};
 }
 function next(r,id){
  const it=ITEMS[id];
  const title={GOOD:'GOOD가 확인한 범위를 다시 읽습니다',BAD:'BAD의 근거 줄과 기준을 대조합니다','NO RESULT':'파일이 없는 이유부터 확인합니다'}[r.status]||'구간과 결과 줄부터 확인합니다';
  const steps=r.status==='NO RESULT'?[`실행 환경에 ${it.files.join(', ')} 파일이 있는지 확인합니다. 패키지가 설치되지 않은 경우일 수 있습니다.`,'파일이 원래 없어야 하는 환경이면 그 사실을 기록하고, 있어야 한다면 경로를 확인합니다.','같은 스크립트를 다시 실행해 새 TXT와 비교합니다.']
   :r.status?[`원문 근거 줄과 결과 줄을 함께 읽습니다.`,'학습 화면의 “교안 보안기준”과 “최종 코드가 검사하는 범위”를 나란히 비교합니다.',r.status==='BAD'?'아래 조회 명령으로 실행 환경의 현재 상태를 확인합니다. 조치는 관리자 검토 아래에서만 진행합니다.':'GOOD여도 코드가 보지 않는 조건(소유자·정확한 권한·실제 적용 등)은 아래 조회로 따로 확인합니다.','보완했다면 같은 스크립트를 다시 실행해 새 TXT와 비교합니다.']
   :['TXT에서 이 항목의 START 줄과 [END] 줄이 한 번씩 있는지 확인합니다.','결과 줄이 없거나 두 개면 실행 중 오류나 코드 수정 여부를 확인합니다.','CentOS에서 다시 실행해 새 TXT를 가져옵니다.'];
  return {title,context:it.remedy,steps,command:it.check,note:'조회 명령 예시입니다. 사이트는 명령을 실행하지 않으며, 설정을 바꾸는 명령은 넣지 않았습니다.'};
 }
 function reviewAll(report){return report.expected.map(id=>{const r=review(report,id);return {id,title:ITEMS[id].title,review:r,next:next(r,id)};});}

 // ---- 가상 예시: 실제 서버 결과가 아님 ----
 const D='Jan  1 12:00';
 const FRAG={
  '01':{GOOD:['Default account Check Result : GOOD'],BAD:['lp:x:4:7:lp:/var/spool/lpd:/sbin/nologin','Default account Check Result : BAD']},
  '02':{GOOD:['root privilege Check Result : GOOD','root -> UID=0'],BAD:['UID 0 record count: 2','root -> UID=0','extra -> UID=0','root privilege Check Result : BAD']},
  '03':{GOOD:[`-rw-r--r--. 1 root root 2000 ${D} /etc/passwd`,'Passwd file permission check Result : GOOD'],BAD:[`-rw-rw-rw-. 1 root root 2000 ${D} /etc/passwd`,'Passwd file permission check Result : BAD']},
  '04':{GOOD:[`-rw-r--r--. 1 root root 800 ${D} /etc/group`,'Group file permission check Result : GOOD'],BAD:[`-rw-rw-r--. 1 root root 800 ${D} /etc/group`,'Group file permission check Result : BAD']},
  '05':{GOOD:['PASS_MIN_LEN 9','PASS_MAX_DAYS 70','PASS_MIN_DAYS 7','','PASS_MIN_LEN: GOOD','PASS_MAX_DAYS: GOOD','PASS_MIN_DAYS: GOOD','Password rule Check Result : GOOD'],BAD:['PASS_MIN_LEN 8','PASS_MAX_DAYS 90','PASS_MIN_DAYS 3','','PASS_MIN_LEN: GOOD','PASS_MAX_DAYS: BAD','PASS_MIN_DAYS: BAD','Password rule Check Result : BAD']},
  '06':{GOOD:['bin:x:1:1:bin:/bin:/sbin/nologin','daemon:x:2:2:daemon:/sbin:/sbin/nologin','nobody:x:65534:65534:Kernel Overflow User:/:/sbin/nologin','shell check Result : GOOD'],BAD:['bin:x:1:1:bin:/bin:/sbin/nologin','daemon:x:2:2:daemon:/sbin:/bin/bash','shell check Result : BAD']},
  '07':{GOOD:['#%PAM-1.0','auth\t\tsufficient\tpam_rootok.so','auth\t\trequired\tpam_wheel.so use_uid','auth\t\tsubstack\tsystem-auth','wheel:x:10:student','su PAM Check Result : GOOD','wheel member (student only) Check Result : GOOD','SU Check Result : GOOD'],BAD:['#%PAM-1.0','auth\t\tsufficient\tpam_rootok.so','#auth\t\trequired\tpam_wheel.so use_uid','auth\t\tsubstack\tsystem-auth','wheel:x:10:student','su PAM Check Result : BAD','wheel member (student only) Check Result : GOOD','SU Check Result : BAD']},
  '08':{GOOD:[`-r--------. 1 root root 1000 ${D} /etc/shadow`,'Shadow p38 pattern Check Result : GOOD','Shadow file permission check Result : GOOD'],BAD:[`----------. 1 root root 1000 ${D} /etc/shadow`,'Shadow p38 pattern Check Result : GOOD','Shadow file permission check Result : BAD']},
  '09':{GOOD:['    # Default umask example (fictional comment)','    umask 022','UMASK Check Result : GOOD'],BAD:['    umask 002','UMASK Check Result : BAD']},
  '10':{GOOD:['SetUID Check Result : GOOD'],BAD:[`-rwsr-xr-x. 1 root root 50000 ${D} /usr/bin/at`,'SetUID Check Result : BAD']},
  '11':{GOOD:[`-rw-------. 1 root root 300 ${D} /etc/xinetd.conf`,'xinetd.conf Check Result : GOOD'],BAD:[`-rw-rw-rw-. 1 root root 300 ${D} /etc/xinetd.conf`,'xinetd.conf Check Result : BAD']},
  '12':{GOOD:[`-rw-------. 1 student student 300 ${D} /home/student/.bash_history`,`-rw-------. 1 root root 1500 ${D} /root/.bash_history`,'History Check Result : GOOD'],BAD:[`-rw-r--r--. 1 student student 300 ${D} /home/student/.bash_history`,`-rw-------. 1 root root 1500 ${D} /root/.bash_history`,'History Check Result : BAD']},
  '13':{GOOD:[`-rw-r--r--. 1 root root 1900 ${D} /etc/profile`,'profile permission Check Result : GOOD'],BAD:[`-rwxr-xr-x. 1 root root 1900 ${D} /etc/profile`,'profile permission Check Result : BAD']},
  '14':{GOOD:[`-rw-r--r--. 1 root root 158 ${D} /etc/hosts`,'hosts permission Check Result : GOOD'],BAD:[`-rw-rw-rw-. 1 root root 158 ${D} /etc/hosts`,'hosts permission Check Result : BAD']},
  '15':{GOOD:[`-rw-r--r--. 1 root root 23 ${D} /etc/issue`,'issue permission Check Result : GOOD'],BAD:[`-rw-rw-r--. 1 root root 23 ${D} /etc/issue`,'issue permission Check Result : BAD']},
  '16':{GOOD:[`drwx------. 3 student student 99 ${D} /home/student`,`drwx------. 5 root root 200 ${D} /root`,'Home directory permission Check Result : GOOD'],BAD:[`dr-xr-xr-x. 18 root root 235 ${D} /`,`drwxrwxrwx. 3 student student 99 ${D} /home/student`,`drwx------. 5 root root 200 ${D} /root`,'Home directory permission Check Result : BAD','BAD: /','BAD: /bin','BAD: /home/student']},
  '17':{GOOD:[`-rw-r--r--. 1 student student 141 ${D} /home/student/.bash_profile`,`-rw-r--r--. 1 student student 492 ${D} /home/student/.bashrc`,'Home configuration Check Result : GOOD'],BAD:[`-rw-r--r--. 1 student student 141 ${D} /home/student/.bash_profile`,`-rw-rw-rw-. 1 student student 492 ${D} /home/student/.bashrc`,'Home configuration Check Result : BAD','BAD: /home/student/.bashrc']},
  '18':{GOOD:['PATH: /usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin','PATH Check Result : GOOD'],BAD:['PATH: .:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin','PATH Check Result : BAD']},
  '19':{GOOD:['TMOUT=300','Session Time Out Check Result : GOOD'],BAD:['Session Time Out Check Result : BAD']}
 };
 const NOTFOUND={'01':['/etc/passwd'],'02':['/etc/passwd'],'03':['/etc/passwd'],'04':['/etc/group'],'05':['/etc/login.defs'],'06':['/etc/passwd'],'07':['/etc/pam.d/su'],'08':['/etc/shadow'],'09':['/etc/profile'],'11':['/etc/xinetd.conf'],'12':['/etc/passwd'],'13':['/etc/profile'],'14':['/etc/hosts'],'15':['/etc/issue'],'16':['/etc/passwd'],'17':['/etc/passwd'],'19':['/etc/profile']};
 function canSample(id,status){return status==='NO RESULT'?!!NOTFOUND[id]:!!FRAG[id]?.[status];}
 function section(id,status){const body=status==='NO RESULT'?NOTFOUND[id].map(p=>`${p} file not found`):FRAG[id][status];return [`========== ${id}. ${HEADS[id]} START ==========`,...body,'--------------------[END]--------------------'];}
 const PREAMBLE=['FICTIONAL EDUCATIONAL SAMPLE - NOT A REAL HOST','Time: 2026-01-01 12:00:00 +0900','User: root'];
 function sample(id,status){if(!canSample(id,status))throw new Error('이 항목에는 해당 예시가 없습니다.');return [...PREAMBLE,...section(id,status)].join('\n')+'\n';}
 const FULL_PLAN={'01':'BAD','02':'GOOD','03':'GOOD','04':'GOOD','05':'BAD','06':'GOOD','07':'BAD','08':'BAD','09':'GOOD','10':'BAD','11':'NO RESULT','12':'GOOD','13':'GOOD','14':'GOOD','15':'GOOD','16':'BAD','17':'GOOD','18':'GOOD','19':'BAD'};
 function sampleFull(){
  const out=[...PREAMBLE];const c={GOOD:0,BAD:0};
  for(const id of IDS){out.push(...section(id,FULL_PLAN[id]));if(c[FULL_PLAN[id]]!==undefined)c[FULL_PLAN[id]]++;}
  out.push('========== Check Result SUMMARY ==========',`GOOD : ${c.GOOD}`,`BAD : ${c.BAD}`,`NO RESULT (file not found) : ${19-c.GOOD-c.BAD}`,'TOTAL : 19','--------------------[END]--------------------');
  return out.join('\n')+'\n';
 }
 return {STATES,MAX_BYTES,HEADS,decodeTxt,parseReport,parseLs,modeOf,review,next,reviewAll,insights,sample,sampleFull,canSample};
});
