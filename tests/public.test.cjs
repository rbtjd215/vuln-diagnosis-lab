const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createServer,BASE}=require('../server.cjs');
const ROOT=path.resolve(__dirname,'..');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{if(['.git','node_modules'].includes(e.name))return [];const p=path.join(dir,e.name);return e.isDirectory()?walk(p):[p];});}
// 개인 정보·실제 실행 흔적이 공개 파일에 남지 않았는지 확인한다(문자열은 조각으로 나눠 이 파일 자체가 걸리지 않게 함).
const PRIVATE=[['2231','7013'],['박','규성'],['rbt','jd'],['Gyu','seong'],['kon','yang'],['audit','peer'],['audit','uid0'],['audit','weak'],['C:','\\Users'],['/c/','Users']].map(p=>p.join(''));
test('공개 파일에 개인 정보·로컬 경로가 없다',()=>{
 for(const file of walk(ROOT)){const text=fs.readFileSync(file).toString('utf8');for(const s of PRIVATE)assert.ok(!text.includes(s),`${path.relative(ROOT,file)}에 비공개 문자열이 있습니다.`);}
});
test('공개 폴더에 교안·녹음·실제 결과 형식 파일이 없다',()=>{
 for(const file of walk(ROOT)){const rel=path.relative(ROOT,file).replace(/\\/g,'/');assert.ok(!/\.(pdf|pptx?|srt|sh|zip|hwp|docx|png|jpe?g)$/i.test(rel),rel);}
});
test('samples는 모두 가상 예시 표시를 가진다',()=>{
 const dir=path.join(ROOT,'docs','samples');const files=fs.readdirSync(dir);assert.ok(files.length>0);
 for(const f of files)assert.match(fs.readFileSync(path.join(dir,f),'utf8').split('\n')[0],/^FICTIONAL EDUCATIONAL SAMPLE/);
});
test('index.html이 부르는 파일은 모두 docs에 있고 id가 겹치지 않는다',()=>{
 const html=fs.readFileSync(path.join(ROOT,'docs','index.html'),'utf8');
 assert.match(html,/Content-Security-Policy/);assert.match(html,/connect-src 'none'/);
 const refs=[...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m=>m[1]);
 assert.ok(refs.length>=8);for(const r of refs)assert.ok(fs.existsSync(path.join(ROOT,'docs',r)),r);
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'중복 id');
});
test('app.js가 찾는 id가 index.html에 있다',()=>{
 const html=fs.readFileSync(path.join(ROOT,'docs','index.html'),'utf8'),app=fs.readFileSync(path.join(ROOT,'docs','app.js'),'utf8');
 const created=new Set([...app.matchAll(/\.id='([^']+)'/g)].map(m=>m[1]));
 for(const m of app.matchAll(/\$\('([a-z0-9-]+)'\)/g)){if(created.has(m[1]))continue;assert.ok(html.includes(`id="${m[1]}"`),m[1]);}
});
function request(server,method,url){return new Promise((resolve,reject)=>{const {port}=server.address();const req=require('node:http').request({host:'127.0.0.1',port,method,path:url},res=>{res.resume();res.on('end',()=>resolve(res));});req.on('error',reject);req.end();});}
test('하위 경로 서버는 허용 파일만 제공한다',async()=>{
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  assert.equal((await request(server,'GET',BASE)).statusCode,200);
  for(const f of ['app.js','items.js','report.js','checks.js','script-data.js','styles.css','samples/fictional-01-19.txt'])assert.equal((await request(server,'GET',BASE+f)).statusCode,200,f);
  assert.equal((await request(server,'GET','/')).statusCode,302);
  assert.equal((await request(server,'GET',BASE+'..%2Fserver.cjs')).statusCode,404);
  assert.equal((await request(server,'GET',BASE+'missing.js')).statusCode,404);
  assert.equal((await request(server,'GET','/other/index.html')).statusCode,404);
  assert.equal((await request(server,'POST',BASE)).statusCode,405);
 }finally{server.close();}
});
