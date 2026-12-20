// 아이에스메이드 현장 입력 앱 저장용 스크립트
// 구글 시트 'is 현장 입력 장부'의 '장부' 탭과 '설정' 탭을 읽고 씁니다.
const SHEET_ID = '1ru-arHrzJ05pcuMcNZ9wZXRfuTllQ78JkcFSPshfKN8';
const COLS = ['id','date','month','type','code','name','dest','destName','qty','unit','boxes','mat','supplier','receiver','memo','by','at','editedAt'];
const NUM = { qty: true, boxes: true };

function book_() { return SpreadsheetApp.openById(SHEET_ID); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function text_(k, v) {
  if (v instanceof Date) {
    if (k === 'date') return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
    if (k === 'month') return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM');
    return v.toISOString();
  }
  return v === null || v === undefined ? '' : v;
}

function readAll_() {
  const b = book_();
  const sh = b.getSheetByName('장부');
  const v = sh.getDataRange().getValues();
  const entries = [];
  for (let i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    const o = {};
    COLS.forEach((k, j) => { o[k] = text_(k, v[i][j]); });
    o.id = String(o.id); o.dest = String(o.dest);
    entries.push(o);
  }
  const cfgV = b.getSheetByName('설정').getDataRange().getValues();
  let cfg = {}, base = {};
  cfgV.forEach(r => {
    try {
      if (r[0] === 'main') cfg = JSON.parse(r[1] || '{}');
      if (r[0] === 'base') base = JSON.parse(r[1] || '{}');
    } catch (e) {}
  });
  return { ok: true, entries: entries, cfg: cfg, base: base };
}

function rowOf_(r) {
  return COLS.map(k => {
    const x = r[k];
    if (x === null || x === undefined) return '';
    if (NUM[k]) return x === '' ? '' : Number(x);
    return String(x);
  });
}

function findRow_(sh, id) {
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return -1;
}

// 앱 화면(HTML)은 '화면' 탭 A열에 나눠 담아 둡니다. 앱이 이걸 받아 설치 없이 화면을 바꿉니다.
function readUi_() {
  const sh = book_().getSheetByName('화면');
  if (!sh || sh.getLastRow() < 1) return { ok: true, html: '', version: 0 };
  const html = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0])).join('');
  const m = html.match(/<meta name="ui-version" content="(\d+)">/);
  return { ok: true, html: html, version: m ? Number(m[1]) : 0 };
}

function doGet(e) {
  if (e && e.parameter && e.parameter.ui) {
    try { return out_(readUi_()); } catch (err) { return out_({ ok: false, error: String(err) }); }
  }
  try { return out_(readAll_()); } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const b = JSON.parse(e.postData.contents);
    const sh = book_().getSheetByName('장부');
    // 날짜·코드가 숫자나 날짜로 바뀌지 않게 글자 칸으로 둡니다.
    sh.getRange('A:H').setNumberFormat('@');
    sh.getRange('J:J').setNumberFormat('@');
    sh.getRange('L:R').setNumberFormat('@');
    if (b.action === 'add') {
      if (findRow_(sh, b.row.id) < 0) sh.appendRow(rowOf_(b.row));
    } else if (b.action === 'update') {
      const n = findRow_(sh, b.row.id);
      if (n > 0) sh.getRange(n, 1, 1, COLS.length).setValues([rowOf_(b.row)]);
    } else if (b.action === 'delete') {
      const n = findRow_(sh, b.id);
      if (n > 0) sh.deleteRow(n);
    } else if (b.action === 'config') {
      const cs = book_().getSheetByName('설정');
      cs.getRange('A2:B3').setValues([['main', JSON.stringify(b.main || {})], ['base', JSON.stringify(b.base || {})]]);
    } else {
      return out_({ ok: false, error: 'unknown action' });
    }
    SpreadsheetApp.flush();
    return out_(readAll_());
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
