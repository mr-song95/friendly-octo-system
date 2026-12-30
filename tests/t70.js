// 28판: 옛 코드 GC-F-2를 GC-FW-2로 바꾸던 것 없애기(쿠팡 로켓 퍼팩트 4단특대는 옷걸이 없음), AI 품목 목록에 -26/-27/-28
const fs=require('fs');const vm=require('vm');
const mock=require('./gasmock3.js')();
const ctx=vm.createContext({...mock.g,JSON,String,Number,Date,Object,Math,Map,Set,Array,isFinite,console});
vm.runInContext(fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8'),ctx);
const ok=(n,c,x)=>console.log(c?'통과':'실패 ✗',n,x===undefined?'':x);
const nc=vm.runInContext('newCode_',ctx);
ok('GC-F-2는 그대로',nc('GC-F-2')==='GC-F-2',nc('GC-F-2'));
ok('옛 GC-FW-2는 GC-F-2로',nc('gc-fw-2')==='GC-F-2',nc('gc-fw-2'));
ok('GC-CW-2 건드리지 않음',nc('GC-C-2')==='GC-CW-2'&&nc('GC-CW-2')==='GC-CW-2');
const src=fs.readFileSync('/home/user/ismade-field-app/apps-script/Code.gs','utf8');
const i0=src.lastIndexOf('const items = m.items.filter(')+'const items = m.items.filter('.length;const i1=src.indexOf(').map(x => x[0]',i0);
const f=eval('('+src.slice(i0,i1)+')');
const L=[['E-H-26','x','','','','사용'],['E-H-27','x','','','','사용'],['E-H-28','x','','','','사용'],['E-H-22','x','','','','사용'],['E-H-25','x','','','','사용'],['BE-B','x','','','','사용'],['GC-FW-2','x','','','','안 씀'],['E-H-26b','x','','','','안 씀']];
const got=L.filter(f).map(x=>x[0]).join(',');
ok('AI 목록: 22·26·27·28·끝번호 없음만, 안 씀 빼기',got==='E-H-26,E-H-27,E-H-28,E-H-22,BE-B',got);
