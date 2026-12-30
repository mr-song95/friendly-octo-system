const {JSDOM}=require('/tmp/jt/node_modules/jsdom');const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock2.js')();const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
ctx.handlePost_(JSON.stringify({action:'setpin',who:'지훈',newPin:'1234'}));ctx.handlePost_(JSON.stringify({action:'setpin',who:'박부장',newPin:'2222',pin:'1234'}));
let calls=[];vm.runInContext("mailAlerts_=function(){return [{id:'m1',kind:'mail',title:'새 발주 메일: 대동',body:'발주서'}]};dueAlerts_=function(){return [{id:'d1',kind:'due',title:'납기일 확인 필요',body:'주문'}]};ruleAlerts_=function(){return [1,2,3].map(n=>({id:'r'+n,kind:'rules',title:'온라인 출고 · 박은혜',body:'줄 '+n}))};",ctx);
const html=fs.readFileSync('/home/user/ismade-field-app/app/src/main/assets/index.html','utf8');
async function open(pin){let store={'field.pin':pin};
function run(){let ok,fail;const r={withSuccessHandler(f){ok=f;return r},withFailureHandler(f){fail=f;return r},rpc(m,b){calls.push(JSON.parse(b).action);setTimeout(()=>{try{ok(ctx.rpc(m,b))}catch(e){fail(e)}},5)}};return r}
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://n-abc.script.googleusercontent.com/',beforeParse(x){x.google={script:{get run(){return run()}}};x.scrollTo=()=>{};
  Object.defineProperty(x,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}})}});
dom.window.addEventListener('error',e=>console.log('ERR',e.message));await new Promise(r=>setTimeout(r,150));return {d:dom.window.document,store}}
const ok=(n,c,x)=>console.log(c?'통과':'실패 ✗',n,x===undefined?'':x);
(async()=>{let {d,store}=await open('1234');const $=i=>d.getElementById(i);await new Promise(r=>setTimeout(r,300));
 const rows=[...d.querySelectorAll('#webAlList .alrow')].map(r=>r.textContent);
 ok('할 일 알림이 맨 앞',/발주 메일/.test(rows[0]||'')&&/확인 필요/.test(rows[1]||''),rows.slice(0,2).join(' / '));
 ok('확인 버튼은 보이는 2개만',$('webAlOk').textContent==='위 2개 확인했어요',$('webAlOk').textContent);
 ok('더 보기 버튼',$('webAlMore')&&!$('webAlMore').hidden&&/3개/.test($('webAlMore').textContent),$('webAlMore')&&$('webAlMore').textContent);
 $('webAlOk').click();const seen1=JSON.parse(store['field.seenAl']||'[]');
 ok('보인 2개만 확인됨',seen1.length===2&&seen1.includes('m1')&&seen1.includes('d1'),JSON.stringify(seen1));
 ok('나머지 3개 남음',!$('webAl').hidden&&d.querySelectorAll('#webAlList .alrow').length===3);
 $('webAlMore').click();ok('펼치면 그냥 확인했어요',$('webAlOk').textContent==='확인했어요');
 $('webAlOk').click();ok('다 확인하면 닫힘',$('webAl').hidden&&JSON.parse(store['field.seenAl']).length===5);
 process.exit(0)})();
