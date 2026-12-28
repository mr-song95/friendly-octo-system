// 서버 27 / 화면 68: 자재 전표 확인 화면 — 줄 빼기·직접 넣기·목록에 없는 자재, 겹친 줄만 빼고 넣기, '겹쳐도 그대로 넣기' 없음
const {JSDOM}=require('/tmp/jt/node_modules/jsdom');const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock3.js')();
mock.led['입력함처리']=[['처리일','파일 ID','파일 이름','종류','넣은 줄 수','결과','메모']];
mock.led['자재'].push(['IJ-B1619','흑16×19 세트','','세트','YS',682],['IJ-B1619-1','흑16×19 1번 (1포=200개)','1포 200개','개','YS'],['IJ-B19C','흑 19코너','','개','YS',106],['IJ-12IN','12인서트','','개','YS',10]);
mock.led['설정'][1][1]=new Date('2026-12-21T00:00:00Z');
mock.g.GmailApp={search:()=>[],getMessageById:()=>null,getAliases:()=>[]};
mock.g.CacheService={getScriptCache:()=>({get:k=>mock.cache[k]??null,put:(k,v)=>mock.cache[k]=v,remove:k=>delete mock.cache[k],removeAll:a=>a.forEach(k=>delete mock.cache[k])})};
const names={};mock.g.DriveApp.getFileById=id=>({setTrashed(){},getName:()=>names[id]||'?',getMimeType:()=>'image/jpeg',getDateCreated:()=>new Date(),getBlob:()=>({getBytes:()=>[1,2],getContentType:()=>'image/jpeg'})});
let aiReply;mock.g.UrlFetchApp={fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(aiReply)}]})})};
const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math,Map,Set,Array,isFinite,console});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
const P=o=>JSON.parse(ctx.handlePost_(JSON.stringify(o)).t);
P({action:'setpin',who:'지훈',newPin:'1234'});P({action:'setpin',who:'박부장',newPin:'2222',pin:'1234'});P({action:'setAiKey',pin:'1234',key:'sk-ant-api03-aaaaaaaaaaaaaaaaaaaaaaaa'});
const ok=(name,cond,extra)=>console.log(cond?'통과':'실패 ✗',name,extra===undefined?'':extra);
const html=fs.readFileSync('/home/user/ismade-field-app/app/src/main/assets/index.html','utf8');const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function open(store,delay){let w;const Native={getUrl:()=>'u',setUrl(){},copy(){},share(){},checkUi(){},setAlerts(){},request(id,m,body){setTimeout(()=>{const r=ctx.doPost({postData:{contents:body}});w.__resp(id,true,r.t)},delay)}};
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://localhost/',beforeParse(x){w=x;x.Native=Native;x.scrollTo=()=>{};x.CSS={escape:q=>q};Object.defineProperty(x,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}})}});
  dom.window.addEventListener('error',e=>console.log('ERR',e.message));return {dom,w,d:dom.window.document}}
delete mock.cache['master3'];
const IN=()=>mock.led['입고'].slice(1);
const mk=(f,date,lines,by)=>{names[f]=f+'.jpg';aiReply={kind:'자재전표',date,supplier:'유성사출',supCode:'YS',unclear:'',lines};const q=ctx.readQueue_({kind:'in',fileId:f,name:f+'.jpg',by:by||'박부장',date,from:'앱'});ctx.readRun_(q.id,false);return q.id};
const st=id=>ctx.readFind_(id);
const D1='2026-12-27',D2='2026-12-26';
// 1) 겹친 줄만 빼고 나머지는 바로 들어감
mock.led['입고'].push([D1,'YS','IJ-B19C',800,'','','','','먼저 넣은 것']);
const A=mk('FA',D1,[{name:'흑.16x19',code:'IJ-B1619',qty:200,price:682,amount:136400,unclear:false,note:''},{name:'19코너',code:'IJ-B19C',qty:800,price:106,amount:84800,unclear:false,note:''},{name:'회 12인서트',code:'IJ-12IN',qty:10000,price:10,amount:100000,unclear:false,note:''}]);
ok('1) 겹친 19코너만 빼고 나머지 2줄은 바로 넣음',st(A).status==='넣음'&&IN().filter(x=>x[0]===D1).length===3&&IN().filter(x=>x[2]==='IJ-B19C').length===1,st(A).status+' '+JSON.stringify(IN()));
ok('1) 이미 들어가 있어요 안내',(st(A).check.info||[]).some(t=>/이미 들어가 있어요/.test(t)));
// 2) 다른 매입처 같은 코드는 겹침 아님 / 취소해 0이 된 기록도 겹침 아님
mock.led['입고'].push([D2,'DY','IJ-12IN',50,'','','','','다른 매입처'],[D2,'YS','IJ-B1619',200,'','','','','앱 입력'],[D2,'YS','IJ-B1619',-200,'','','','','앱 입력 취소']);
const B=mk('FB',D2,[{name:'회 12인서트',code:'IJ-12IN',qty:100,price:10,amount:1000,unclear:false,note:''},{name:'흑.16x19',code:'IJ-B1619',qty:200,price:682,amount:136400,unclear:false,note:''}]);
ok('2) 다른 매입처·취소된 기록은 겹침 아님 → 넣음',st(B).status==='넣음',JSON.stringify(st(B).check.problems));
// 3) 줄이 모두 겹치면 '이미 있음'
const C=mk('FC',D1,[{name:'19코너',code:'IJ-B19C',qty:800,price:106,amount:84800,unclear:false,note:''}]);
ok('3) 모두 겹치면 이미 있음, 장부 그대로',st(C).status==='이미 있음'&&IN().filter(x=>x[2]==='IJ-B19C').length===1);
// 4) 실제 12/28 모양: 못 읽은 줄 때문에 확인 필요 → 박부장 화면에서 빼기·직접 넣기·목록에 없는 자재
const D3='2026-12-25';
const R=mk('FR',D3,[{name:'흑.16x19',code:'IJ-B1619',qty:200,price:682,amount:136400,unclear:false,note:''},{name:'채반 大(?)',code:'',qty:200,price:524,amount:104800,unclear:true,note:''},{name:'흑.16x19 1번',code:'',qty:null,price:null,amount:null,unclear:true,note:''}]);
ok('4) 처음엔 확인 필요',st(R).status==='확인 필요');
(async()=>{
 const a=await open({'field.pin':'2222','field.by':'박부장'},20);await wait(1200);const d=a.d;
 const html0=d.getElementById('readList')?d.getElementById('readList').innerHTML:'';
 ok('4) 박부장 화면에 단가·금액 안 보임',!/682|136,?400|104,?800/.test(html0));
 ok('4) 겹쳐도 그대로 넣기 버튼 없음',!/겹쳐도/.test(d.body.textContent)&&!d.querySelector(`[data-rforce="${R}"]`));
 const drops=[...d.querySelectorAll(`[data-rdrop^="${R}|"]`)];ok('4) 줄마다 빼기 버튼',drops.length===3,drops.length);
 // 채반 줄 빼기
 drops[1].click();await wait(50);ok('4) 뺀 줄은 줄 그어 보임',d.querySelectorAll('tr.rdrop').length===1);
 // 1번 줄: 코드 고르기 + 수량
 let sel=d.querySelector(`[data-rc="${R}|2"]`);sel.value='IJ-B1619-1';sel.dispatchEvent(new a.w.Event('change',{bubbles:true}));await wait(50);
 let q=d.querySelector(`[data-rq="${R}|2"]`);q.value='200';q.dispatchEvent(new a.w.Event('input',{bubbles:true}));
 // 빠진 자재 직접 넣기: 목록에 없는 자재
 d.querySelector(`[data-radd="${R}"]`).click();await wait(50);
 sel=d.querySelector(`[data-rc="${R}|a0"]`);ok('4) 직접 넣기 줄 생김',!!sel);sel.value='__name__';sel.dispatchEvent(new a.w.Event('change',{bubbles:true}));await wait(50);
 const nm=d.querySelector(`[data-rn="${R}|a0"]`);ok('4) 목록에 없음 고르면 이름 칸 나옴',!!nm);nm.value='흑 채반 고무발';nm.dispatchEvent(new a.w.Event('input',{bubbles:true}));
 q=d.querySelector(`[data-rq="${R}|a0"]`);q.value='30';q.dispatchEvent(new a.w.Event('input',{bubbles:true}));
 // 하나 더 넣었다 빼기
 d.querySelector(`[data-radd="${R}"]`).click();await wait(50);d.querySelector(`[data-rdrop="${R}|a1"]`).click();await wait(50);
 ok('4) 직접 넣은 줄도 빼기 됨',!d.querySelector(`[data-rc="${R}|a1"]`));
 d.querySelector(`[data-redit="${R}"]`).click();await wait(1500);
 const r=st(R);const rows=IN().filter(x=>x[0]===D3);
 ok('4) 고친 대로 넣기 → 넣음',r.status==='넣음',r.status+' '+JSON.stringify(r.check.problems));
 ok('4) 장부엔 세트·1번 200·이름만 자재 30 (채반 빠짐)',rows.length===3&&rows.some(x=>x[2]==='IJ-B1619-1'&&x[3]===200)&&rows.some(x=>x[2]===''&&x[3]===30)&&!rows.some(x=>x[3]===200&&x[2]===''),JSON.stringify(rows));
 const ent=mock.app['장부'].slice(1).find(x=>x[3]==='in'&&x[13]===undefined||x[3]==='in'&&String(x[11]).indexOf('고무발')>=0);
 ok('4) 앱 기록에 이름으로 남음',mock.app['장부'].slice(1).some(x=>x[3]==='in'&&String(x[11])==='흑 채반 고무발'));
 // 5) 날짜 바꾸면 그 날짜로 겹침을 다시 봄
 const S=mk('FS','2026-12-28',[{name:'19코너',code:'IJ-B19C',qty:800,price:106,amount:84800,unclear:true,note:''}]);
 let j=P({action:'readEdit',pin:'2222',id:S,lines:[{code:'IJ-B19C',name:'19코너',qty:800}],date:D1});
 ok('5) 날짜를 겹치는 날로 바꾸면 이미 있음',j.read&&j.read.status==='이미 있음'||st(S).status==='이미 있음',st(S).status);
 // 6) 생산: 겹칠 때만 '이미 있어도 더 넣기'
 mock.led['품목'].push(['E-S','나비 소 · 낱개','E','S','나비',5,10,50,'','나비 소','사용']);delete mock.cache['master3'];
 mock.led['생산'].push(['2026-12-27','E-S',10,'먼저']);
 names['FP']='FP.jpg';aiReply={kind:'생산일보',date:'2026-12-27',supplier:'',supCode:'',unclear:'',lines:[{name:'나비 소',code:'E-S',qty:10,price:null,amount:null,unclear:false,note:''}]};
 const qp=ctx.readQueue_({kind:'prod',fileId:'FP',name:'FP.jpg',by:'박부장',date:'2026-12-27',from:'앱'});ctx.readRun_(qp.id,false);
 const b=await open({'field.pin':'2222','field.by':'박부장'},20);await wait(1200);
 const fb=b.d.querySelector(`[data-rforce="${qp.id}"]`);ok('6) 생산 겹침엔 이미 있어도 더 넣기',st(qp.id).status==='확인 필요'&&fb&&/이미 있어도 더 넣기/.test(fb.textContent),fb&&fb.textContent);
 // 7) 자재 force는 서버에서도 안 먹음
 const F=mk('FF','2026-12-24',[{name:'19코너',code:'',qty:800,price:106,amount:84800,unclear:true,note:''}]);
 j=P({action:'readEdit',pin:'2222',id:F,lines:[{code:'',name:'19코너',qty:800}],force:true});
 ok('7) 자재는 코드 없으면 force로도 안 들어감',st(F).status==='확인 필요');
 process.exit(0)})();
