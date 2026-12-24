// 15판: 자재 전표·생산 일보·온라인 출고 사진을 바로 읽어 넣기
const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock3.js')();
mock.led['입력함처리']=[['처리일','파일 ID','파일 이름','종류','넣은 줄 수','결과','메모'],['2026-12-21','OLDFILE00000000000000000000','x.pdf','생산',1,'완료','']];
mock.led['자재'].push(['IJ-NABI','나비몸체 세트','','세트','YS'],['IJ-UB','나비 U 받침대','','개','YS']);
mock.led['품목'].push(['E-XL-22','나비 특대 · 낱개 · 탄탄','E','XL','나비',5,10,50,22,'나비 특대','사용'],['BE-B','탱크 대 · 블랙 낱개 · 온라인','BE','B','탱크',4,10,50,'','탱크 대','사용']);
mock.led['BOM'].push(['E-XL-22','IJ-NABI',1],['E-XL-22','IJ-UB',2]);
mock.led['설정'][1][1]=new Date('2026-12-21T00:00:00Z');
mock.app['규칙']=[['이름','책','탭','읽기','쓰기','방식','열','입력자 열','시각 열','id 열','키 열','수식 복사 열','자동','메모'],['온라인 출고','app','온라인출고','all','all','append','A:I','G','H','I','','','알림','']];
mock.app['온라인출고']=[['날짜','판매처','품목코드','품목(적은 그대로)','수량','메모','입력자','시각','id']];
const names={};let nfile=0;const created={};
mock.g.DriveApp.getFolderById=id=>({createFile:b=>{nfile++;const fid='FILEID0000000000000000000'+nfile;names[fid]=b.name;created[fid]=new Date();return{getUrl:()=>'https://drive.google.com/file/d/'+fid+'/view',getId:()=>fid}},getFilesByName:()=>({hasNext:()=>false})});
const ext={};const trashed={};
mock.g.DriveApp.getFileById=id=>({getName:()=>names[id]||'?',getMimeType:()=>ext[id]||'image/jpeg',getDateCreated:()=>created[id]||new Date(Date.now()-3600e3),getOwner:()=>({getEmail:()=>'pjhlove0329@naver.com'}),
  setTrashed:v=>{trashed[id]=v},getBlob:()=>({getBytes:()=>[255,216,255,1],getContentType:()=>ext[id]||'image/jpeg',getDataAsString:()=>'상품,수량\n탱크 대,3'})});
let driveList=[];
mock.g.DriveApp.searchFiles=q=>{const l=driveList.filter(f=>q.indexOf(f.folder)>=0);let i=0;return{hasNext:()=>i<l.length,next:()=>{const f=l[i++];return{getId:()=>f.id,getName:()=>f.name,getMimeType:()=>f.mime,getDateCreated:()=>new Date(Date.now()-120000),getOwner:()=>({getEmail:()=>'pjhlove0329@naver.com'})}}}};
let aiReply=null,aiCalls=[];
mock.g.UrlFetchApp={fetch:(url,o)=>{const body=JSON.parse(o.payload);aiCalls.push(body.messages[0].content.map(c=>c.type).join('+'));
  return{getResponseCode:()=>200,getContentText:()=>JSON.stringify({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(typeof aiReply==='function'?aiReply(body):aiReply)}]})}}};
mock.g.CacheService={getScriptCache:()=>({get:k=>mock.cache[k]??null,put:(k,v)=>mock.cache[k]=v,remove:k=>delete mock.cache[k],removeAll:a=>a.forEach(k=>delete mock.cache[k])})};
mock.g.Utilities.unzip=()=>[];
const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math,Map,Set,Array,isFinite,console});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
const P=o=>JSON.parse(ctx.handlePost_(JSON.stringify(o)).t);
P({action:'setpin',who:'지훈',newPin:'1234'});P({action:'setpin',who:'박부장',newPin:'2222',pin:'1234'});P({action:'setpin',who:'박총무',newPin:'3333',pin:'1234'});
P({action:'setRole',pin:'1234',who:'박총무',role:'online'});
P({action:'setAiKey',pin:'1234',key:'sk-ant-api03-aaaaaaaaaaaaaaaaaaaaaaaa'});delete mock.cache['master3'];
const ok=(name,cond,extra)=>console.log(cond?'통과':'실패 ✗',name,extra===undefined?'':extra);
const matNow=c=>{ctx.SpreadsheetApp.flush();const r=mock.led['자재현황'];return 0}; 
P({action:'setpin',who:'이준형',newPin:'4444',pin:'1234'});P({action:'setpin',who:'아버님',newPin:'5555',pin:'1234'});P({action:'setRole',pin:'1234',who:'아버님',role:'full'});
const D=s=>new Date(s+'T00:00:00Z');
const O=mock.led['주문'];O.length=1;
O.push(['A1',D('2026-12-05'),'SY','BC-F-7',12,'',D('2026-12-10'),'접수',''],   // 명세표로 12 나감 → 닫혀야
       ['A2',D('2026-12-18'),'SY','BC-B-2',10,'',D('2026-12-23'),'접수',''],   // 일부 6만 나감 → 4 남음
       ['A3',D('2026-12-18'),'SY','BC-C-2',20,'',D('2026-12-23'),'접수',''],   // 같은 코드 주문 둘: A3 20, A4 15, 출고 25
       ['A4',D('2026-12-19'),'SY','BC-C-2',15,'',D('2026-12-24'),'접수',''],
       ['A5',D('2026-12-18'),'SY','GC-RB-2',10,'',D('2026-12-23'),'접수',''], // 10 나갔다가 -10 취소 → 그대로 10
       ['A6',D('2026-12-18'),'SY','BC-F-2',32,0,D('2026-12-23'),'출고완료',''],// 앱에서 이미 닫음(주문번호 붙은 출고 32) + 번호 없는 32도 있음
       ['A7',D('2026-12-20'),'SY','BC-F-2',8,'',D('2026-12-26'),'접수',''],    // A6 덕에 번호 없는 32는 A7에 쓰이면 안 됨? (아래 참고)
       ['A8',D('2026-12-22'),'SY','GC-RA-2',10,'',D('2026-12-23'),'접수',''], // 접수일 전 출고만 있음 → 그대로 10
       ['A9',D('2026-12-18'),'SY','GC-RS-2',10,'',D('2026-12-23'),'접수','']);// 코드 고침: +10 잘못 코드 GC-RA-2, -10, +10 GC-RS-2
const S=mock.led['출고'];S.length=1;
const sh=(d,code,q,no)=>S.push([d,'신영 출고','SY-x','SY',code,q,'','','','','',no||'','']);
sh('2026-12-09','BC-F-7',12);
sh('2026-12-22','BC-B-2',6);
sh('2026-12-22','BC-C-2',25);
sh('2026-12-22','GC-RB-2',10);sh('2026-12-22','GC-RB-2',-10);
sh('2026-12-22','BC-F-2',32,'A6');
sh('2026-12-20','GC-RA-2',5);
sh('2026-12-22','GC-RA-2',10);sh('2026-12-22','GC-RA-2',-10);sh('2026-12-22','GC-RS-2',10);
const op=()=>{const m=new Map();ctx.orders_().forEach(o=>m.set(o[0],o));return m};
let m=op();
ok('명세표로 나간 주문 닫힘',!m.has('A1'));
ok('일부 출고: 4 남음, 일부 출고 표시',m.get('A2')&&m.get('A2')[5]===4&&m.get('A2')[7]==='일부 출고',JSON.stringify(m.get('A2')));
ok('같은 코드 주문 둘: 먼저 것 닫힘',!m.has('A3'));
ok('같은 코드 주문 둘: 뒤 것 10 남음',m.get('A4')&&m.get('A4')[5]===10,JSON.stringify(m.get('A4')));
ok('나갔다 취소(-)면 그대로',m.get('A5')&&m.get('A5')[5]===10);
ok('앱에서 닫은 주문은 그대로 닫힘',!m.has('A6'));
ok('앱에서 번호 붙여 닫은 출고가 다른 주문을 또 빼지 않음',m.get('A7')&&m.get('A7')[5]===8,JSON.stringify(m.get('A7')));
ok('접수일 전 출고는 안 셈',m.get('A8')&&m.get('A8')[5]===10,JSON.stringify(m.get('A8')));
ok('코드 고침(빼기 줄) 뒤 맞는 코드로 닫힘',!m.has('A9'));
O.push(['B1',D('2026-12-20'),'SY','BE-B',5,3,D('2026-12-23'),'일부 출고','']);
m=op();ok('시트에 적힌 미출고(3)보다 늘리지 않음',m.get('B1')&&m.get('B1')[5]===3);
const due=ctx.dueAlerts_().map(a=>a.body);
ok('납기 알림에 닫힌 주문 없음',!due.some(b=>/BC-F-7|BC-C-2\) |GC-RS-2/.test(b))&&due.some(b=>/BC-B-2/.test(b)),JSON.stringify(due));
const row=n=>mock.led['주문'].find(r=>r[0]===n);
ok('주문 탭에 바로 적힘: A1 0·출고완료',row('A1')[5]===0&&row('A1')[7]==='출고완료'&&/납품완료/.test(row('A1')[8]),JSON.stringify(row('A1')));
ok('주문 탭: A2 4·일부 출고',row('A2')[5]===4&&row('A2')[7]==='일부 출고');
ok('주문 탭: A7 그대로',row('A7')[5]===''&&row('A7')[7]==='접수');
const before=JSON.stringify(mock.led['주문']);op();ok('다시 읽어도 두 번 안 빼짐',JSON.stringify(mock.led['주문'])===before);
// 명세표 사진(보내기 대기)만 있고 출고 줄은 아직 없음
O.push(['C1',D('2026-12-23'),'SY','BC-A-2',15,'',D('2026-12-26'),'접수',''],['C2',D('2026-12-23'),'SY','BC-B-1',5,'',D('2026-12-26'),'접수','']);
ctx.sendRows_=()=>[{status:'보내기 대기',date:'2026-12-24',lines:[{code:'BC-A-2',qty:15},{code:'GE-M',qty:9,online:true}]},{status:'확인 필요',date:'2026-12-24',lines:[{code:'BC-B-1',qty:5}]}];
m=op();ok('사진 확인 끝난 명세표면 화면·알림에서 바로 닫힘',!m.has('C1'));
ok('확인 필요 명세표는 아직 안 닫음',m.has('C2'));
ok('사진만으로는 주문 탭에 안 적음(출고 줄 들어오면 적음)',row('C1')[7]==='접수');
sh('2026-12-24','BC-A-2',15);m=op();ok('출고 줄 들어오면 주문 탭에 적고 두 번 안 뺌',!m.has('C1')&&row('C1')[7]==='출고완료'&&row('C1')[5]===0);
