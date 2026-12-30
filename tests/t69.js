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
(async()=>{let dom=open('4444');let d=dom.window.document,$=i=>d.getElementById(i),W=dom.window;await wait(200);
  $('t-onl').click();await wait(150);
  ok('기본은 제품 골라 넣기',!$('onlPickBox').hidden&&$('onlTextBox').hidden);
  $('onlPick').querySelector('[data-omore]')&&0;const codes=[...$('onlPick').querySelectorAll('[data-oc]')].map(b=>b.dataset.oc);
  ok('자주 나가는 것 먼저(BE-RS, GE-B)',codes[0]==='BE-RS'&&codes[1]==='GE-B',codes.slice(0,4).join(','));
  ok('홈앤써 목록에 -22·-26·-28 없음',!codes.some(c=>/-\d+$/.test(c)));
  ok('보내기 버튼 처음엔 꺼짐',$('onlPickSend').disabled);
  ok('다른 제품은 접혀 있음',!!$('onlPick').querySelector('[data-omore]'));
  const tap=c=>{let b=$('onlPick').querySelector(`[data-oc="${c}"]`);if(!b){$('onlPick').querySelector('[data-omore]').click();b=$('onlPick').querySelector(`[data-oc="${c}"]`)}b.click()};
  tap('BE-F');await wait(20);tap('BE-F');await wait(20);
  {const op=$('onlCart').querySelector('[data-ocopen]');ok('고르는 동안 목록은 한 줄로 접힘',!!op&&/2가지|1가지/.test(op.textContent),op&&op.textContent);if(op)op.click()}
  let inp=()=>$('onlCart').querySelectorAll('[data-oqi]');ok('같은 제품 두 번 → 2개',inp()[0].value==='2');
  inp()[0].value='5';inp()[0].dispatchEvent(new W.Event('input',{bubbles:true}));await wait(20);
  tap('BE-B');await wait(20);$('onlCart').querySelector('[data-oq="1|-1"]').click();await wait(20);
  ok('− 눌러 0이면 줄이 빠짐',inp().length===1);
  tap('GE-B');await wait(20);inp()[1].value='';inp()[1].dispatchEvent(new W.Event('input',{bubbles:true}));await wait(20);
  ok('빈 수량이면 안내',/수량이 빈 줄/.test($("onlCart").textContent));
  $('onlPickSend').click();await wait(30);ok('빈 수량이면 안 올라감',rows().length===3);
  inp()[1].value='3';inp()[1].dispatchEvent(new W.Event('input',{bubbles:true}));await wait(20);
  ok('합계 2가지 8개',/합계 2가지 8개/.test($('onlCart').textContent),$('onlCart').querySelector('.osum').textContent);
  ok('돈 정보 없음',!/원|단가|금액/.test($('v-onl').textContent));
  $('onlPickSend').click();await wait(30);ok('처음 누르면 확인 문구',/한 번 더 누르세요/.test($('onlPickSend').textContent)&&rows().length===3,$('onlPickSend').textContent);
  $('onlPickSend').click();await wait(250);
  const nr=rows().slice(3);ok('두 번째 누르면 2줄 들어감',nr.length===2&&nr[0][2]==='BE-F'&&nr[0][4]==5&&nr[1][2]==='GE-B'&&nr[1][4]==3&&nr[0][6]==='박총무',JSON.stringify(nr.map(r=>r.slice(0,7))));
  ok('목록은 비워짐',!$('onlCart').textContent.trim()&&$('onlPickSend').disabled);
  await wait(200);
  // 고치기
  const T=nr[0][0];let st=$('onlList').querySelector(`[data-oe="${T}|홈앤써(신영)|BE-F"]`);ok('날짜 목록에 BE-F 5개',!!st&&/5/.test(st.textContent));
  st.click();await wait(30);let box=$('onlList').querySelector('[data-oebox]');ok('누르면 고치기 칸',!!box);
  box.querySelector('input').value='4';box.querySelector('[data-oefix]').click();await wait(250);
  ok('고치기 → -1 줄 추가(지우지 않음)',rows().length===6&&rows()[5][4]==-1&&/고침 5→4/.test(rows()[5][5]),JSON.stringify(rows()[5].slice(0,6)));
  st=$('onlList').querySelector(`[data-oe="${T}|홈앤써(신영)|BE-F"]`);ok('목록 4개로 보임',/4/.test(st.querySelector('.v').textContent));
  st.click();await wait(30);box=$('onlList').querySelector('[data-oebox]');const del=box.querySelector('[data-oedel]');del.click();await wait(20);
  ok('지우기 첫 번째는 확인만',/한 번 더/.test(del.textContent)&&rows().length===6);del.click();await wait(250);
  ok('지우기 → -4 줄',rows().length===7&&rows()[6][4]==-4,JSON.stringify(rows()[6].slice(0,6)));
  ok('지운 품목은 목록에서 빠짐',!$('onlList').querySelector(`[data-oe="${T}|홈앤써(신영)|BE-F"]`));
  // 판매처 탄탄
  $('onlSeller').querySelector('[data-s="탄탄 도매링크"]').click();await wait(30);
  const tc=[...$('onlPick').querySelectorAll('[data-oc]')].map(b=>b.dataset.oc);ok('탄탄은 -22·-26만',tc.length&&tc.every(c=>/-(22|26)$/.test(c)),tc.join(','));
  $('onlFind').value='다이소';$('onlFind').dispatchEvent(new W.Event('input'));await wait(20);
  ok('찾기로 다른 코드도 고름',!!$('onlPick').querySelector('[data-oc="E-XL-28"]'));
  $('onlFind').value='없는물건';$('onlFind').dispatchEvent(new W.Event('input'));await wait(20);ok('없으면 안내',/맞는 제품이 없어요/.test($('onlPick').textContent));
  $('onlFind').value='';$('onlFind').dispatchEvent(new W.Event('input'));
  // 글자 모드 그대로
  $('onlMode').querySelector('[data-m="text"]').click();await wait(20);ok('글자로 붙여 넣기 전환',$('onlPickBox').hidden&&!$('onlTextBox').hidden);
  // 장바구니는 앱을 닫아도 남음
  $('onlMode').querySelector('[data-m="pick"]').click();await wait(20);$('onlPick').querySelector('[data-oc]').click();await wait(20);
  const saved=W.localStorage.getItem('field.onlCart');ok('고른 목록은 폰에 저장',/E-XL/.test(saved||''),saved);
  dom=open('3333');d=dom.window.document;await wait(200);d.getElementById('t-onl').click();await wait(150);
  ok('준형님(직원)은 고치기 칸 없음',!d.getElementById('onlList').querySelector('[data-oe]'));
  process.exit(0)})();
