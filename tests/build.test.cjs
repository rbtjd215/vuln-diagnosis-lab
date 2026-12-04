const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../docs/checks.js'),Items=require('../docs/items.js');
const IDS=Array.from({length:19},(_,i)=>String(i+1).padStart(2,'0'));
test('기본 코드는 01~19 순서이고 학습 항목과 짝이 맞다',()=>{
 assert.deepEqual(S.ids,IDS);assert.deepEqual(Items.IDS,IDS);
 assert.deepEqual(Items.CHAPTERS.flatMap(c=>c.ids),IDS);
 for(const id of IDS){const it=Items.ITEMS[id];
  for(const k of ['title','full','ref','label','goal','risk','scope','meaning','remedy','check'])assert.ok(it[k],`${id}.${k}`);
  assert.ok(it.criteria.length&&it.steps.length&&it.diff.length,id);
  assert.ok(it.quiz.answer>=0&&it.quiz.answer<it.quiz.options.length,id);
  assert.ok(S.defaults[id].includes(it.label),`${id} 결과 문구`);}
});
test('기본 코드는 누락 알림이 없다',()=>{for(const id of IDS)assert.deepEqual(S.lint(id,S.defaults[id]),[],id);});
test('입력값으로 파일명과 07 계정이 바뀐다',()=>{
 const out=S.build('20260001','학생','student');
 assert.equal(out.filename,'20260001-학생.sh');assert.equal(out.resultFilename,'20260001-학생.txt');
 assert.ok(out.script.startsWith('#!'));assert.ok(out.script.includes('CREATE_FILE="20260001-학생.txt"'));
 assert.ok(!out.script.includes('__EXPECTED_USER__')&&!out.script.includes('__STUDENT__'));
 assert.ok(!out.script.includes('\r'));assert.deepEqual(out.edited,[]);
 assert.ok(S.build('1','a','zz9user').script.includes('zz9user'));
 for(const id of IDS)assert.ok(out.script.includes(`========== ${id}.`),id);
});
test('편집한 블록을 알리고 그대로 넣는다',()=>{
 const bodies={...S.defaults,'09':S.defaults['09']+'\n# 메모\r\n'};const out=S.build('a1','kim','user1',bodies);
 assert.deepEqual(out.edited,['09']);assert.ok(out.script.includes('# 메모'));
});
test('잘못된 입력과 흔한 누락을 알린다',()=>{
 assert.throws(()=>S.build('../x','학생','student'));assert.throws(()=>S.build('1','이 름','student'));
 assert.throws(()=>S.build('1','학생','Root'));assert.throws(()=>S.build('1','학생','1abc'));
 assert.ok(S.lint('03','echo hi').length>=3);
 assert.ok(S.lint('03',S.defaults['03'].replace(/^\s*fi\b.*$/m,'')).some(n=>n.includes('fi')));
});
