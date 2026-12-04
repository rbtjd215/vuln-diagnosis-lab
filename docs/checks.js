(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./script-data.js'));else root.FinalScript=factory(root.ScriptData);})(typeof globalThis!=='undefined'?globalThis:this,function(DATA){
 'use strict';
 // 최종 교안형 19개 통합 스크립트를 학생 정보로 다시 조립한다.
 // 기본 조각은 실제 CentOS에서 실행한 최종 스크립트와 같은 코드이며, 학번-이름과 07 계정만 입력값으로 바뀐다.
 const ids=DATA.ids.slice();
 const defaults=Object.fromEntries(ids.map(id=>[id,DATA.blocks[id]]));
 function validate(studentId,studentName,account){
  if(!/^[A-Za-z0-9_-]{1,32}$/.test(studentId))throw new Error('학번은 영문·숫자·밑줄·하이픈 1~32자로 입력해주세요.');
  if(!/^[가-힣A-Za-z0-9_-]{1,24}$/.test(studentName))throw new Error('이름은 한글·영문·숫자·밑줄·하이픈 1~24자로 입력해주세요.');
  if(!/^[a-z_][a-z0-9_-]{0,31}$/.test(account))throw new Error('07 본인 Linux 계정은 소문자·숫자·밑줄·하이픈으로 입력해주세요. 첫 글자는 소문자 또는 밑줄입니다.');
 }
 function normalize(text){return String(text).replace(/\r\n?/g,'\n').replace(/\s+$/,'');}
 function block(id,account,body){return normalize(body===undefined?defaults[id]:body).split('__EXPECTED_USER__').join(account);}
 function build(studentId,studentName,account,bodies=defaults){
  validate(studentId,studentName,account);
  const base=`${studentId}-${studentName}`;
  const header=DATA.header.split('__STUDENT__').join(base);
  const script=header+'\n\n'+ids.map(id=>block(id,account,bodies[id])).join('\n\n')+'\n\n'+DATA.footer;
  const edited=ids.filter(id=>bodies[id]!==undefined&&normalize(bodies[id])!==normalize(defaults[id]));
  return {filename:base+'.sh',resultFilename:base+'.txt',script,edited};
 }
 // 편집한 블록에서 흔히 생기는 누락을 알려준다. 문법 검사·채점이 아니다.
 function lint(id,body){
  const text=normalize(body),notes=[];
  if(!text.includes(`========== ${id}.`))notes.push(`${id}번 시작 머리글(========== ${id}. … START)이 보이지 않습니다. 결과 리뷰에서 항목을 찾지 못할 수 있습니다.`);
  if(!text.includes('[END]'))notes.push('[END] 줄이 보이지 않습니다. 결과 리뷰에서 구간 끝을 확인하지 못합니다.');
  if(!/Result : GOOD/.test(text)||!/Result : BAD/.test(text))notes.push('“Result : GOOD”와 “Result : BAD” 출력 줄이 모두 있어야 마지막 집계가 이 항목을 셉니다.');
  const ifs=(text.match(/^\s*if\b/gm)||[]).length,fis=(text.match(/^\s*fi\b/gm)||[]).length;
  if(ifs!==fis)notes.push(`if ${ifs}개, fi ${fis}개입니다. 짝이 맞는지 확인하고 CentOS에서 bash -n으로 검사해주세요.`);
  const dos=(text.match(/^\s*do\b/gm)||[]).length,dones=(text.match(/^\s*done\b/gm)||[]).length;
  if(dos!==dones)notes.push(`do ${dos}개, done ${dones}개입니다. 반복문의 짝을 확인해주세요.`);
  return notes;
 }
 return {ids,defaults,build,lint,validate};
});
