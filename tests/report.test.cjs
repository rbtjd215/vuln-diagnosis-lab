const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../docs/report.js'),Items=require('../docs/items.js');
const IDS=Items.IDS;
test('항목별 가상 예시는 기록된 상태 그대로 읽히고 경고가 없다',()=>{
 let n=0;
 for(const id of IDS)for(const st of ['GOOD','BAD','NO RESULT']){if(!R.canSample(id,st))continue;n++;
  const rep=R.parseReport(R.sample(id,st)),r=R.review(rep,id);
  assert.ok(rep.single,`${id} ${st} 단일`);assert.equal(r.status,st,`${id} ${st}`);
  assert.deepEqual(rep.warnings,[],`${id} ${st} 경고`);assert.deepEqual(r.warnings,[],`${id} ${st} 항목 경고`);
  assert.deepEqual(r.insight.mismatch,[],`${id} ${st} 불일치`);}
 assert.ok(n>=55,String(n));
});
test('19개 전체 예시와 저장된 samples 파일이 같고 집계가 맞다',()=>{
 const text=R.sampleFull();
 assert.equal(fs.readFileSync(path.join(__dirname,'..','docs','samples','fictional-01-19.txt'),'utf8'),text);
 const rep=R.parseReport(text);
 assert.equal(rep.single,false);assert.equal(rep.sections.length,19);assert.ok(rep.ended);assert.ok(rep.meta.Sample);
 assert.equal(rep.counts.GOOD,11);assert.equal(rep.counts.BAD,7);assert.equal(rep.counts['NO RESULT'],1);assert.equal(rep.counts.TOTAL,19);
 assert.deepEqual(rep.warnings,[]);
 for(const x of R.reviewAll(rep)){assert.deepEqual(x.review.insight.mismatch,[],x.id);assert.ok(x.next.command,x.id);}
});
test('CRLF와 BOM이 있어도 같게 읽는다',()=>{
 const text=R.sampleFull(),a=R.parseReport(text),b=R.parseReport('﻿'+text.replace(/\n/g,'\r\n'));
 assert.deepEqual(b.counts,a.counts);
});
test('SUMMARY 차이와 누락 항목은 확인 필요로 알리고 결과를 바꾸지 않는다',()=>{
 const text=R.sampleFull();
 const tampered=R.parseReport(text.replace(/^GOOD : 11$/m,'GOOD : 12'));
 assert.ok(tampered.warnings.length>0);assert.equal(tampered.counts.GOOD,11);
 const start=text.indexOf('========== 13.'),end=text.indexOf('========== 14.');
 assert.ok(start>0&&end>start);
 assert.ok(R.parseReport(text.slice(0,start)+text.slice(end)).warnings.length>0);
});
test('중간과제 형식이나 무관한 TXT는 인식하지 않는다',()=>{
 assert.equal(R.parseReport('[01] Default account\nRESULT: GOOD\n').recognized,false);
});
test('큰 파일·TXT가 아닌 파일·UTF-8이 아닌 파일은 거절한다',()=>{
 assert.throws(()=>R.decodeTxt('a.txt',new Uint8Array(R.MAX_BYTES+1).buffer));
 assert.throws(()=>R.decodeTxt('a.txt',new Uint8Array([0xb0,0xa1,0xff,0xfe]).buffer));
 assert.throws(()=>R.decodeTxt('a.sh',new TextEncoder().encode('x').buffer));
});
