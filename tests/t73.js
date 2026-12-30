// 70판: 온라인 출고 제품 골라 넣기 · 고치기 · 지우기
const {JSDOM}=require('/tmp/jt/node_modules/jsdom');const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock3.js')();
mock.led['품목'].push(['BE-F','탱크 4단특대 · 블랙 낱개 · 온라인','BE','F','4단',4,10,50,'','탱크 4단특대','사용'],['BE-B','탱크 대 · 블랙 낱개 · 온라인','BE','B','탱크',5,10,50,'','탱크 대','사용'],
 ['GE-B','퍼팩트 대 · 그레이 낱개 · 온라인','GE','B','퍼팩트',5,10,50,'','퍼팩트 대','사용'],['BE-RS','컴팩트 미니 · 블랙 낱개 · 온라인','BE','RS','컴팩트',5,10,50,'','컴팩트 미니','사용'],
 ['E-XL-22','나비 특대 · 낱개 · 탄탄','E','XL','나비',5,10,50,22,'나비 특대','사용'],['E-XL-26','나비 특대 · 낱개 · 탄탄 방송용','E','XL','나비',5,10,50,26,'나비 특대','사용'],['E-XL-28','나비 특대 · 낱개 · 다이소유통','E','XL','나비',5,10,50,28,'나비 특대','사용']);
mock.app['규칙']=[['이름','책','탭','읽기','쓰기','방식','열','입력자 열','시각 열','id 열','키 열','수식 복사 열','자동','메모'],['온라인 출고','app','온라인출고','all','all','append','A:I','G','H','I','','','알림','']];
const H=[['날짜','판매처','품목코드','품목(적은 그대로)','수량','메모','입력자','시각','id']];
mock.app['온라인출고']=H.concat([['2026-12-28','홈앤써(신영)','BE-RS','컴팩트 S',1,'','박은혜','2026-12-28T07:00:00Z','x#0'],['2026-12-29','홈앤써(신영)','BE-RS','컴팩트 S',1,'','박은혜','2026-12-29T07:00:00Z','y#0'],['2026-12-29','홈앤써(신영)','GE-B','GE-B',2,'','박은혜','2026-12-29T07:00:00Z','y#1']]);
const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math,Map,Set,Array,isFinite});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
const P=o=>JSON.parse(ctx.handlePost_(JSON.stringify(o)).t);
P({action:'setpin',who:'지훈',newPin:'1234'});P({action:'setpin',who:'박총무',newPin:'4444',pin:'1234'});P({action:'setRole',pin:'1234',who:'박총무',role:'online'});P({action:'setpin',who:'이준형',newPin:'3333',pin:'1234'});
try{delete mock.cache['master3']}catch{}
const html=fs.readFileSync('/home/user/ismade-field-app/app/src/main/assets/index.html','utf8');
const ok=(n,c,x)=>console.log(c?'통과':'실패 ✗',n,x===undefined?'':x);
function open(pin){let store={'field.pin':pin};
 function run(){let okf,fail;const r={withSuccessHandler(f){okf=f;return r},withFailureHandler(f){fail=f;return r},rpc(m,b){setTimeout(()=>{try{okf(ctx.rpc(m,b))}catch(e){fail(e)}},5)}};return r}
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://n-abc.script.googleusercontent.com/',beforeParse(x){x.google={script:{get run(){return run()}}};x.scrollTo=()=>{};
  Object.defineProperty(x,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}})}});
 dom.window.addEventListener('error',e=>console.log('ERR',e.message));return dom}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const rows=()=>mock.app['온라인출고'].slice(1);
const key=(W,el,k,sh)=>el.dispatchEvent(new W.KeyboardEvent('keydown',{key:k,shiftKey:!!sh,bubbles:true,cancelable:true}));
const type=(W,el,v)=>{el.value=v;el.dispatchEvent(new W.Event('input',{bubbles:true}))};
(async()=>{let dom=open('4444');let d=dom.window.document,$=i=>d.getElementById(i),W=dom.window;await wait(200);
  $('t-onl').click();await wait(150);
  const tap=c=>{let b=$('onlPick').querySelector(`[data-oc="${c}"]`);if(!b){$('onlPick').querySelector('[data-omore]').click();b=$('onlPick').querySelector(`[data-oc="${c}"]`)}b.click()};
  for(const c of ['BE-RS','GE-B','BE-F','BE-B','BE-RS'])tap(c);await wait(20);
  const tin=c=>$('onlPick').querySelector(`[data-oc="${c}"]`).closest('.otile').querySelector('[data-oqi]');
  ok('제품 5번 눌러 4가지 5개',/4가지 5개/.test($('onlPickSend').textContent),$('onlPickSend').textContent);
  ok('고른 제품 카드에 수량 칸',!!tin('BE-RS')&&tin('BE-RS').value==='2'&&tin('BE-RS').getAttribute('inputmode')==='numeric');
  ok('안 고른 제품엔 수량 칸 없음',![...$('onlPick').querySelectorAll('.otile:not(.on) [data-oqi]')].length);
  let i1=tin('GE-B');i1.focus();await wait(5);ok('누르면 있던 숫자 전체 선택',d.activeElement===i1&&i1.selectionStart===0&&i1.selectionEnd===i1.value.length,i1.selectionStart+'-'+i1.selectionEnd);
  type(W,i1,'14');ok('14를 치면 합계 바로 바뀜',/4가지 18개/.test($('onlPickSend').textContent)&&/14개/.test(i1.closest('.otile').textContent),$('onlPickSend').textContent);
  ok('쳐도 칸이 그대로(다시 그리지 않음)',d.activeElement===i1);
  key(W,i1,'Enter');ok('Enter면 다음 제품 수량 칸',d.activeElement===tin('BE-F'),d.activeElement&&d.activeElement.dataset.oqi);
  key(W,d.activeElement,'Tab');ok('Tab도 다음 수량 칸',d.activeElement===tin('BE-B'),d.activeElement.closest('.otile')&&d.activeElement.closest('.otile').querySelector('[data-oc]').dataset.oc);
  key(W,d.activeElement,'Tab',true);ok('Shift+Tab은 앞 칸',d.activeElement.dataset.oqi===tin('BE-F').dataset.oqi);
  type(W,tin('BE-F'),'120');type(W,tin('BE-B'),'1');
  ok('1·14·120 넣고 합계',/4가지 137개/.test($('onlPickSend').textContent),$('onlPickSend').textContent);
  let saved=JSON.parse(W.localStorage.getItem('field.onlCart'));ok('친 숫자도 폰에 저장',JSON.stringify(saved).includes('"q":120'));
  type(W,tin('BE-B'),'');ok('지우면 빈칸 표시',/빈 줄/.test($('onlCart').textContent)||/\?개/.test(tin('BE-B').closest('.otile').textContent));
  type(W,tin('BE-B'),'7');ok('지우고 다시 치기',/4가지 143개/.test($('onlPickSend').textContent),$('onlPickSend').textContent);
  type(W,tin('BE-B'),'1.5');ok('소수는 정수로 + 안내',tin('BE-B').value==='1'&&/소수/.test($('toastMsg').textContent),tin('BE-B').value+' '+$('toastMsg').textContent);
  type(W,tin('BE-B'),'-3');ok('음수는 빼고 안내',tin('BE-B').value==='3'&&/음수/.test($('toastMsg').textContent),tin('BE-B').value);
  type(W,tin('BE-B'),'abc');ok('글자는 빈칸',tin('BE-B').value==='');
  type(W,tin('BE-B'),'1,000');ok('쉼표 숫자',tin('BE-B').value==='1000'&&/300개 넘는/.test($('onlCart').textContent+$('onlCart').innerHTML)||tin('BE-B').value==='1000',tin('BE-B').value);
  type(W,tin('BE-B'),'0');const n0=rows().length;$('onlPickSend').click();await wait(30);
  ok('0이 있으면 안 올리고 목록 펼쳐 그 칸으로',rows().length===n0&&!!$('onlCart').querySelector('.ocart')&&d.activeElement&&d.activeElement.value==='0',$('toastMsg').textContent);
  const ci=k=>$('onlCart').querySelectorAll('[data-oqi]')[k];
  type(W,ci(3),'5');ok('목록 칸에서 쳐도 카드 칸이 같이 바뀜',tin('BE-B').value==='5'&&/4가지 141개/.test($("onlPickSend").textContent),tin("BE-B").value+' '+$('onlPickSend').textContent);
  tin('BE-F').closest('.otile').querySelector('[data-oq$="|-1"]').click();await wait(5);ok('카드 − 하나 빼기',tin('BE-F').value==='119'&&/140개/.test($('onlPickSend').textContent));
  tin('BE-F').closest('.otile').querySelector('[data-oq$="|1"]').click();ok('카드 + 하나 더',tin('BE-F').value==='120');
  tap('BE-F');await wait(5);ok('제품 다시 누르면 1 더',tin('BE-F').value==='121');
  const sum=$('onlCart').querySelector('.osum').textContent;ok('합계 줄 맞음',/4가지 142개/.test(sum),sum);
  // 거래처 바꾸기
  $('onlSeller').querySelector('button:not([aria-pressed=true])').click();await wait(20);
  ok('다른 거래처는 빈 목록',$('onlPickSend').hidden);
  $('onlSeller').querySelector('button').click();await wait(20);ok('돌아오면 목록 그대로',/4가지 142개/.test($('onlPickSend').textContent),$('onlPickSend').textContent);
  // 새로고침 (같은 저장소로 다시 열기)
  const keep=W.localStorage.getItem('field.onlCart');
  // 빼기로 비우기
  while($('onlCart').querySelector('[data-orm]')||$('onlCart').querySelector('[data-ocopen]')){const o=$('onlCart').querySelector('[data-ocopen]');if(o){o.click();continue}$('onlCart').querySelector('[data-orm]').click()}
  ok('빼기로 다 비움',$('onlPickSend').hidden&&!JSON.parse(W.localStorage.getItem('field.onlCart'))['홈앤써(신영)'].length);
  ok('올라간 줄 없음',rows().length===n0);
  // 다시 열기
  dom=new (require('/tmp/jt/node_modules/jsdom').JSDOM)('<p>',{});
  process.exit(0)})();
