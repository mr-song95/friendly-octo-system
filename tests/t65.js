// 화면 45판: 올린 사진 바로 읽기 카드(돌아가는 표시 → 몇 줄 넣음 / 확인 필요 고쳐 넣기)
const {JSDOM}=require('/tmp/jt/node_modules/jsdom');const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock3.js')();
mock.led['입력함처리']=[['처리일','파일 ID','파일 이름','종류','넣은 줄 수','결과','메모']];
mock.led['자재'].push(['IJ-NABI','나비몸체 세트','','세트','YS']);mock.led['설정'][1][1]=new Date('2026-12-21T00:00:00Z');
mock.g.GmailApp={search:()=>[],getMessageById:()=>null,getAliases:()=>[]};
mock.g.CacheService={getScriptCache:()=>({get:k=>mock.cache[k]??null,put:(k,v)=>mock.cache[k]=v,remove:k=>delete mock.cache[k],removeAll:a=>a.forEach(k=>delete mock.cache[k])})};
const names={};let nf=0;mock.g.DriveApp.getFolderById=id=>({createFile:b=>{nf++;const f='FILEID0000000000000000000'+nf;names[f]=b.name;return{getUrl:()=>'https://drive.google.com/file/d/'+f+'/view'}}});
const trashed={};mock.g.DriveApp.getFileById=id=>({setTrashed:v=>{trashed[id]=v},getName:()=>names[id]||'?',getMimeType:()=>'image/jpeg',getDateCreated:()=>new Date(),getBlob:()=>({getBytes:()=>[1,2],getContentType:()=>'image/jpeg'})});
let aiReply;mock.g.UrlFetchApp={fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(aiReply)}]})})};
const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math,Map,Set,Array,isFinite,console});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
const P=o=>JSON.parse(ctx.handlePost_(JSON.stringify(o)).t);
P({action:'setpin',who:'지훈',newPin:'1234'});P({action:'setpin',who:'박부장',newPin:'2222',pin:'1234'});P({action:'setAiKey',pin:'1234',key:'sk-ant-api03-aaaaaaaaaaaaaaaaaaaaaaaa'});
const ok=(name,cond,extra)=>console.log(cond?'통과':'실패 ✗',name,extra===undefined?'':extra);
const html=fs.readFileSync('/home/user/ismade-field-app/app/src/main/assets/index.html','utf8');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const T=new Date().toISOString().slice(0,10);
async function open(store,delay){let w;const calls=[];const Native={getUrl:()=>'u',setUrl(){},copy(){},share(){},checkUi(){},setAlerts(j){calls.push({native:JSON.parse(j)})},request(id,m,body){const b=JSON.parse(body);calls.push(b);setTimeout(()=>{const r=ctx.doPost({postData:{contents:body}});w.__resp(id,true,r.t)},b.action==='readRun'?delay*3:delay)}};
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://localhost/',beforeParse(x){w=x;x.Native=Native;x.scrollTo=()=>{};x.CSS={escape:q=>q};Object.defineProperty(x,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}})}});
  dom.window.addEventListener('error',e=>console.log('ERR',e.message));return {dom,w,calls,d:dom.window.document}}
const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
mock.led['방송']=[['방송일','품목코드','예상 출고','메모','넣은 사람'],[new Date(day(2)+'T00:00:00Z'),'E-S-26',50,'',''],[new Date(day(2)+'T00:00:00Z'),'E-L-26',40,'','']];
const real=ctx.stock_;ctx.stock_=()=>{const s=real();s.bc=ctx.broadcasts_(mock.led['방송'].slice(1),[['E-S-26','',45],['E-L-26','',10]]);return s};
(async()=>{
 const a=await open({'field.pin':'2222','field.by':'박부장'},20);await wait(900);
 const tab=[...a.d.querySelectorAll('button,[data-tab],.tab')].find(e=>/재고|생산/.test(e.textContent));if(tab)tab.click();await wait(300);a.w.renderStock&&a.w.renderStock();
 const t=a.d.getElementById('plan').textContent;console.log(t.slice(0,300));
 ok('박부장 화면: 방송 날짜·몇 개 중 몇 개',new RegExp('방송 '+day(2).slice(5).replace('-','/')).test(t)&&/E-L-26 36개 중 10개 있음 · 26개 더/.test(t)&&/E-S-26 45개 중 45개 있음 · 다 만듦/.test(t));
 ok('돈 글자 없음',!/원/.test(t));
 process.exit(0)})();
