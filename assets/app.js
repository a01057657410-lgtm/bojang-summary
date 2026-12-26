/* =========================================================
 * KB 보장분석 한 장 요약 — 화면 동작 & 한 장 이미지
 *  - 고객 PDF는 브라우저(기기) 안에서만 읽습니다. (서버·외부 전송 없음)
 *  - 분석 결과는 어디에도 저장하지 않습니다. 새로고침하면 사라집니다.
 * =======================================================*/
(function () {
  'use strict';

  var P = window.BojangParser;

  /* ── 색상 테마 4종 (assets/themes.js · assets/themes.css 와 같은 값) ──
     화면 색은 html[data-theme] 로 바뀌고, 사진 저장(PNG)·PDF·인쇄는 PC 팔레트와
     themes.css 의 --pr-* 변수를 함께 바꿉니다. 선택은 이 기기의 localStorage 에만 저장됩니다. */
  var THEMES = window.BojangThemes || { order: ['cream'], themes: { cream: { key: 'cream', label: '크림 골드', swatch: ['#FFF7EC', '#E5C893', '#B5562F'], metaColor: '#FFF7EC', pc: {} } } };
  var THEME_KEY = 'bojang_theme_v1';
  function storedTheme() {
    try { var k = localStorage.getItem(THEME_KEY); return (k && THEMES.themes[k]) ? k : 'cream'; }
    catch (e) { return 'cream'; }
  }
  function saveTheme(k) { try { localStorage.setItem(THEME_KEY, k); } catch (e) {} }
  function applyTheme(key, fromUser) {
    if (!THEMES.themes[key]) key = 'cream';
    var t = THEMES.themes[key];
    document.documentElement.setAttribute('data-theme', key);
    var pc = t.pc || {};
    for (var k in pc) if (Object.prototype.hasOwnProperty.call(pc, k)) PC[k] = pc[k];
    var mt = document.querySelector('meta[name="theme-color"]');
    if (mt && t.metaColor) mt.setAttribute('content', t.metaColor);
    state.theme = key;
    var chips = document.querySelectorAll('#themeChips .tchip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-theme') === key ? 'true' : 'false');
    }
    if (fromUser) {
      saveTheme(key);
      /* 열려 있던 미리보기는 이전 색으로 만든 그림이므로 닫습니다 */
      if (!id('posterModal').hidden) closePosterModal();
      if (!id('pdfModal').hidden) closePdfModal();
      toast(t.label + ' 테마로 바꿨습니다');
    }
  }
  function buildThemeChips() {
    var box = id('themeChips');
    if (!box) return;
    var h = '';
    THEMES.order.forEach(function (k) {
      var t = THEMES.themes[k];
      var sw = t.swatch || ['#FFFFFF', '#CCCCCC', '#555555'];
      h += '<button class="tchip" type="button" data-theme="' + esc(k) + '" aria-pressed="' + (k === state.theme ? 'true' : 'false') + '"' +
        ' style="--s1:' + esc(sw[1]) + ';--s2:' + esc(sw[2]) + ';--s3:' + esc(sw[0]) + '">' +
        '<span class="tswatch" aria-hidden="true"></span>' +
        '<span class="tname">' + esc(t.label) + '</span>' +
      '</button>';
    });
    box.innerHTML = h;
  }

  /* ── 담보 표시 이름 ─────────────────────────────── */
  var DISP = {
    '상해입원의료비': '상해 입원의료비',
    '상해통원의료비': '상해 통원의료비(외래)',
    '상해약제비(처방조제)': '상해 약제비(처방조제)',
    '질병입원의료비': '질병 입원의료비',
    '질병통원의료비': '질병 통원의료비(외래)',
    '질병약제비(처방조제)': '질병 약제비(처방조제)',
    '3대비급여실손': '3대 비급여 실손',
    '일반암': '일반암',
    '유사암': '유사암',
    '고액암': '고액암',
    '고액(표적)항암치료비': '표적항암 치료비',
    '뇌혈관질환': '뇌혈관질환',
    '뇌졸중': '뇌졸중',
    '뇌출혈': '뇌출혈',
    '허혈성심장질환': '허혈성심장질환',
    '급성심근경색증': '급성심근경색',
    '상해수술비': '상해 수술비',
    '질병수술비': '질병 수술비',
    '암수술비': '암 수술비',
    '뇌혈관질환수술비': '뇌혈관질환 수술비',
    '허혈성심장질환수술비': '허혈성심장 수술비',
    '상해입원일당': '상해 입원일당',
    '질병입원일당': '질병 입원일당',
    '장기요양간병비': '장기요양 간병비',
    '경증치매진단': '경증치매 진단비',
    '간병인/간호간병질병일당': '간병인 일당(질병)',
    '간병인/간호간병상해일당': '간병인 일당(상해)',
    '교통사고처리지원금': '교통사고 처리지원금',
    '변호사선임비용': '변호사 선임비용',
    '벌금(대인)': '벌금(대인)',
    '벌금(대물)': '벌금(대물)',
    '벌금(대인/스쿨존/대물)': '벌금(대인/스쿨존/대물)',
    '자동차사고부상': '자동차사고 부상',
    '골절진단비': '골절 진단비',
    '보철치료비': '보철 치료비',
    '가족/일상/자녀배상': '일상생활 배상책임(일배책)',
    '화재벌금': '화재 벌금',
    '상해사망': '상해사망',
    '질병사망': '질병사망',
    '상해80%미만후유장해': '상해 후유장해(80% 미만)',
    '질병80%미만후유장해': '질병 후유장해(80% 미만)'
  };

  /* ── 상해·골절 상세 담보 ───────────────────────────
     PDF 원문에 있는 상해·골절·화상·창상·깁스·인대·탈구·흉터·응급실·CT 같은 특약을
     '그 밖에 가입한 특약'으로 숨기지 않고 '상해 · 골절 · 생활' 칸에 이름 그대로 보여 줍니다.
     자동차사고부상·뇌출혈 등 다른 칸의 기준 담보로 묶인 것은 뺍니다. */
  var INJURY_DETAIL_RE = /골절|화상|창상|봉합|깁스|부목|인대|탈구|연골|힘줄|아킬레스|흉터|성형|응급실|CT검사|외상|상해진단|장기손상|관절|절단|내장손상|특정상해수술|외모|상해수술비?\s*[\(ⅠⅡⅢ]|재해수술/;
  var INJURY_OK_STD = { '': 1, '골절진단비': 1, '상해수술비': 1, '보철치료비': 1 };

  /* 담보 이름에서 붙은 조건 꼬리(1일1회·연간3회한·급여·수술회당지급 등)만 다듬습니다 */
  function cleanCovName(name) {
    var s = String(name || '').trim();
    s = s.replace(/\[기본계약\]/g, ' ').replace(/\[갱신형\]/g, ' ');
    s = s.replace(/1일\s*\d*회/g, ' ').replace(/연간\s*\d+회한/g, ' ').replace(/수술회당지급/g, ' ');
    s = s.replace(/\(([^()]*)\)/g, function (m, inner) {
      var t = inner.replace(/(^|,)\s*(급여|비급여|한도)\s*(?=,|$)/g, '$1');
      t = t.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim();
      return t ? '(' + t + ')' : '';
    });
    s = s.replace(/\s*담보\s*$/, '');
    s = s.replace(/\((?:통합간편가입|간편건강고지|간편심사형?)\)/g, '');
    s = s.replace(/\s{2,}/g, ' ').trim();
    return s;
  }

  function isPlainFine(cv) {
    return !canonStd(cv.std) && /벌금/.test(String(cv.name || '') + ' ' + String(cv.coName || ''));
  }
  function isInjuryCov(cv) {
    if (!INJURY_OK_STD[canonStd(cv.std)]) return false;
    return INJURY_DETAIL_RE.test(String(cv.name || '') + ' ' + String(cv.coName || ''));
  }

  /* 3대 비급여 실손 — 도수·주사·MRI 는 각각 따로 연간 한도라서 합계로 뭉치지 않습니다 */
  function bigyeolCat(name) {
    var s = String(name || '');
    var hits = 0, cat = '';
    if (/도수|체외충격파|증식/.test(s)) { hits++; cat = '도수치료'; }
    if (/주사/.test(s)) { hits++; if (!cat) cat = '주사치료'; }
    if (/MRI/i.test(s)) { hits++; if (!cat) cat = 'MRI 검사'; }
    return hits === 1 ? cat : '';
  }
  var BICYEO_ORDER = ['도수치료', '주사치료', 'MRI 검사'];
  /* 4세대 실손 통원의료비 한도 — 급여·비급여 회당 20만 원(표준약관) */
  var TONGWON_4GEN = 200000;

  /* ── 실손 1~5세대 표준 통원(외래) · 약제비(처방조제) 한도 안내 (2026-12-26 약관 기준 확인) ──
     · 1세대(~2009.9)는 표준화 이전이라 손보·생보 차이도 크고 회사·상품별로 달라 숫자를 고정하지 않습니다.
     · 2세대부터는 손보·생보 공통 표준약관입니다.
     · 통원(외래)과 약제비(처방조제)는 절대 합치지 않고 따로 보여 줍니다. */
  var SILSON_GUIDE_NOTE = '표준약관 참고 기준이며, 실제 한도·공제는 증권과 약관을 따릅니다.';
  var SILSON_GUIDE = [
    { gen: '1세대', span: '~2009.9', memo: '표준화 이전 · 손보·생보 차이 큼',
      main: '표준화 이전(손보·생보 차이 큼) · 회사·상품별 통원 한도 및 약제비 포함 여부 상이 → 증권·약관 확인 필수',
      sub: '', extra: '' },
    { gen: '2세대', span: '2009.10~2017.3', memo: '손보·생보 공통 표준약관',
      main: '통원(외래) 25만 원 / 약제비(처방조제) 5만 원',
      sub: '회당 합산 30만 원 · 연 180회',
      extra: '공제: 외래 1~2만 원, 약국 8천 원 · 표준형은 20%와 큰 금액' },
    { gen: '3세대', span: '2017.4~2021.6', memo: '손보·생보 공통 표준약관',
      main: '통원(외래) 25만 원 / 약제비(처방조제) 5만 원',
      sub: '회당 합산 30만 원 · 연 180회',
      extra: '공제: 외래 1~2만 원·20%, 약국 8천 원·20% · 3대비급여 특약 2만 원·30%' },
    { gen: '4세대', span: '2021.7~2026.5.5', memo: '손보·생보 공통 표준약관',
      main: '급여·비급여 각 회당 10·15·20만 원',
      sub: '외래+약제 합산 한도 · 급여 무제한 / 비급여 연 100회',
      extra: '공제: 급여 1~2만 원·20%, 비급여 3만 원·30%' },
    { gen: '5세대', span: '2026.5.6~', memo: '손보·생보 공통 표준약관',
      main: '급여·중증 1회당 / 비중증 1일당 10·15·20만 원',
      sub: '외래+약제 합산 한도 · 급여 무제한 / 중증 연 100회 · 비중증 연 100일',
      extra: '공제: 급여 1~2만 원·20%·건보본인부담률, 중증 3만 원·30%, 비중증 5만 원·50%' }
  ];

  function silsonGuideHTML(gens) {
    gens = gens || [];
    var h = '<div class="silguide" aria-label="실손 1~5세대 통원 외래 · 약제비 처방조제 기준">' +
      '<div class="sg-head"><span class="sg-ico" aria-hidden="true">📋</span>' +
      '<span class="sg-title">실손 1~5세대 통원(외래) · 약제비(처방조제) 기준</span></div>' +
      '<ol class="sg-list">';
    SILSON_GUIDE.forEach(function (g) {
      var on = gens.indexOf(g.gen) >= 0;
      var common = /손보·생보 공통/.test(g.memo);
      h += '<li class="sg-row' + (on ? ' on' : '') + '">' +
        '<div class="sg-top"><b class="sg-gen">' + esc(g.gen) + '</b>' +
          '<span class="sg-span">' + esc(g.span) + '</span>' +
          (on ? '<span class="sg-now">✔ 내 계약 세대</span>' : '') +
        '</div>' +
        '<div class="sg-memo' + (common ? '' : ' legacy') + '">' + esc(g.memo) + '</div>' +
        '<div class="sg-main">' + esc(g.main) + '</div>' +
        (g.sub ? '<div class="sg-sub">' + esc(g.sub) + '</div>' : '') +
        (g.extra ? '<div class="sg-extra">' + esc(g.extra) + '</div>' : '') +
      '</li>';
    });
    h += '</ol><p class="sg-note">' + esc(SILSON_GUIDE_NOTE) + '</p></div>';
    return h;
  }

  /* 같은 이름의 담보를 계약별로 모아 한 항목으로(금액 큰 순) */
  function collectDetails(contracts, match) {
    var groups = {}, out = [];
    contracts.forEach(function (c) {
      (c.coverages || []).forEach(function (cv) {
        if (!(cv.amount > 0)) return;
        if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
        if (!match(cv)) return;
        var label = cleanCovName(cv.name || cv.coName);
        if (!label) return;
        var g = groups[label];
        if (!g) g = groups[label] = { label: label, total: 0, cids: [] };
        g.total += cv.amount;
        if (g.cids.indexOf(c.id) < 0) g.cids.push(c.id);
      });
    });
    Object.keys(groups).forEach(function (k) { out.push(groups[k]); });
    out.sort(function (a, b) { return (b.total - a.total) || a.label.localeCompare(b.label, 'ko'); });
    return out.map(function (g) {
      return { key: '상세:' + g.label, label: g.label, amountText: P.fmtAmount(g.total), total: g.total, cids: g.cids, depth: 0, detail: true };
    });
  }

  /* ── 뿌리 · 기둥 · 가지 · 그늘 ───────────────────── */
  var CONFIG = [
    { key: 'root', icon: '🌱', title: '뿌리 · 실손의료비', sub: '병원 갈 때 먼저 쓰는 바닥 보장',
      blocks: [
        { key: 'silson', label: '', names: ['상해입원의료비', '상해통원의료비', '상해약제비(처방조제)', '질병입원의료비', '질병통원의료비', '질병약제비(처방조제)', '3대비급여실손'] }
      ] },
    { key: 'pillar', icon: '🏛️', title: '기둥 · 암 · 뇌 · 심장', sub: '큰 병 진단비와 수술 · 간병 · 입원',
      blocks: [
        { key: 'cancer', label: '암', names: ['일반암', '유사암', '고액암', '고액(표적)항암치료비'] },
        { key: 'brain', label: '뇌혈관', hint: '뇌혈관질환 > 뇌졸중 > 뇌출혈', names: ['뇌혈관질환', '뇌졸중', '뇌출혈'] },
        { key: 'heart', label: '허혈성심장', hint: '허혈성심장질환 > 급성심근경색', names: ['허혈성심장질환', '급성심근경색증'] },
        { key: 'surgery', label: '수술비', names: ['상해수술비', '질병수술비', '암수술비', '뇌혈관질환수술비', '허혈성심장질환수술비'] },
        { key: 'care', label: '간병 · 입원', names: ['장기요양간병비', '경증치매진단', '간병인/간호간병질병일당', '간병인/간호간병상해일당', '상해입원일당', '질병입원일당'] }
      ] },
    { key: 'branch', icon: '🌿', title: '가지 · 운전자 · 상해 · 생활', sub: '사고와 일상에서 생기는 지출 보장',
      blocks: [
        { key: 'driver', label: '운전자', names: ['교통사고처리지원금', '변호사선임비용', '벌금(대인)', '벌금(대물)', '벌금(대인/스쿨존/대물)', '자동차사고부상'] },
        { key: 'daily', label: '상해 · 골절 · 생활', names: ['골절진단비', '보철치료비', '가족/일상/자녀배상', '화재벌금'] }
      ] },
    { key: 'etc', icon: '🌳', title: '그늘 · 사망 · 후유장해', sub: '가족을 남기는 든든한 보호',
      blocks: [
        { key: 'life', label: '', names: ['상해사망', '질병사망', '상해80%미만후유장해', '질병80%미만후유장해'] }
      ] }
  ];

  var state = {
    model: null,
    sum: null,
    byId: {},
    sample: false,
    rows: [],
    rowOpen: {},
    insOpen: {},
    insGroups: [],
    view: 'simple',
    theme: 'cream',
    allOpen: false,
    moreOpen: false,
    posterUrl: '',
    posterName: '',
    posterBreaks: [],
    pdfUrl: '',
    pdfName: '',
    mode: 'summary',
    chk: { ans: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null }, timing: null }
  };

  /* ── 작은 도구 ─────────────────────────────────── */
  function id(x) { return document.getElementById(x); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function money(v) { return P.fmtWon(v) + '원'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  var toastTimer = null;
  function toast(msg) {
    var t = id('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function setStatus(msg, isErr) {
    var s = id('uploadStatus');
    s.textContent = msg || '';
    s.classList.toggle('err', !!isErr);
  }

  /* ── 실손 세대 ─────────────────────────────────── */
  function canonStd(name) {
    var s = String(name || '').trim().replace(/\s+/g, ' ');
    if (DISP[s]) return s;
    var ns = s.replace(/\s+/g, '');
    if (ns && DISP[ns]) return ns;
    return s;
  }
  function isWaiverName(name) { return /납입면제/.test(String(name || '')); }

  function silsonGeneration(dateStr) {
    if (!dateStr) return '';
    var d = String(dateStr).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
    if (d < '2009-10-01') return '1세대';
    if (d < '2017-04-01') return '2세대';
    if (d < '2021-07-01') return '3세대';
    if (d < '2026-05-06') return '4세대';
    return '5세대';
  }

  /* ── 계약 정보 도우미 ───────────────────────────── */
  function byStart(a, b) { return String(a.start || a.regDate || '').localeCompare(String(b.start || b.regDate || '')); }
  function premiumText(c) {
    if (c.premiumValue > 0) return money(c.premiumValue);
    if (c.paidOff) return '납입완료';
    return '미표기';
  }
  function dateBits(c) {
    var s = c.start || c.regDate || '';
    var e = c.end || (c.maturityAge ? c.maturityAge + '세 만기' : '');
    return { start: s || '미표기', end: e || '미표기' };
  }

  /* 계약 한 건의 핵심 정보 — 보장분석지에 없거나 비어 있으면 '미표기'로 정직하게 */
  function contractFacts(c) {
    var d = dateBits(c);
    var prem, payState;
    if (c.premiumValue > 0) prem = money(c.premiumValue);
    else if (c.paidOff) prem = '납입완료';
    else prem = '미표기';
    if (c.paidOff) payState = '납입완료';
    else if (c.premiumValue > 0 || c.payText || c.term) payState = '납입 중';
    else payState = '미표기';
    var payTerm = c.payText || '';
    var waiver = hasWaiver(c) ? '있음' : '미표기';
    return {
      company: c.company || '미표기',
      product: c.product || '미표기',
      start: d.start, end: d.end,
      prem: prem, payState: payState,
      payTerm: payTerm || '미표기', waiver: waiver
    };
  }
  function hasWaiver(c) {
    if (/납입면제/.test(String(c.product || ''))) return true;
    return (c.coverages || []).some(function (cv) {
      return /납입면제/.test(String(cv.coName || '') + ' ' + String(cv.name || ''));
    });
  }
  function stateTag(c) {
    if (c.paidOff) return '납입완료';
    return c.payText || '';
  }

  /* 계약 카드 — 누르면 상품명 · 가입일 · 만기 · 월 보험료 · 납입 상태 팝업이 열립니다 */
  function ccHTML(c) {
    var d = dateBits(c);
    var st = stateTag(c);
    return '<button class="cc" type="button" data-cid="' + esc(c.id) + '" aria-label="' + esc((c.company || '보험사') + ' ' + (c.product || '계약') + ' 상세 보기') + '">' +
      '<span class="cc-top">' +
        '<span class="cc-co">' + esc(c.company || '보험사 미표기') + ' <i aria-hidden="true">›</i></span>' +
        (st ? '<span class="cc-state">' + esc(st) + '</span>' : '') +
      '</span>' +
      '<span class="cc-prod">' + esc(c.product || '상품명 미표기') + '</span>' +
      '<span class="cc-money"><span class="cc-label">월 보험료</span><b>' + esc(premiumText(c)) + '</b></span>' +
      '<span class="cc-dates">' +
        '<span class="dt"><small>가입</small> ' + esc(d.start) + '</span>' +
        '<span class="dt"><span class="to">→</span> <small>만기</small> ' + esc(d.end) + '</span>' +
      '</span>' +
      '<span class="cc-waiver"><span class="cc-label">납입면제</span>' +
        (hasWaiver(c) ? '<b class="yes">특약 있음</b>' : '<span class="no">표시 없음</span>') +
      '</span>' +
      '<span class="cc-go">눌러서 상세 보기 <i aria-hidden="true">›</i></span>' +
    '</button>';
  }

  /* ── 분석 결과 → 한 장 요약 모델 ─────────────────── */
  function makeItem(key, s) {
    var cids = [];
    (s.cells || []).forEach(function (cell) {
      if (cell.contractId !== undefined && cids.indexOf(cell.contractId) < 0) cids.push(cell.contractId);
    });
    var amt = P.fmtAmount(s.total);
    if (s.perVisit) amt += ' (회당)';
    return {
      key: key,
      label: DISP[key] || s.label || key,
      amountText: amt,
      total: s.total,
      cids: cids,
      depth: 0
    };
  }

  function applyDepth(items) {
    var cov = {};
    items.forEach(function (it) { cov[it.key] = true; });
    items.forEach(function (it) {
      var d = 0;
      if (it.key === '뇌졸중' && cov['뇌혈관질환']) d = 1;
      if (it.key === '뇌출혈' && cov['뇌혈관질환']) d = cov['뇌졸중'] ? 2 : 1;
      if (it.key === '급성심근경색증' && cov['허혈성심장질환']) d = 1;
      it.depth = d;
    });
  }

  /* 유사암이 일반암의 몇 %인지 — 일반암·유사암 금액이 모두 있을 때만 계산합니다.
     일반암 5,000만 · 유사암 1,000만 → 20% / 일반암 2,800만 · 유사암 400만 → 14% */
  function similarCancerPct(sim, gen) {
    var pct = (sim / gen) * 100;
    var r = Math.round(pct);
    if (r === 0 && pct > 0) {
      var one = Math.round(pct * 10) / 10;
      return one > 0 ? String(one) : '<0.1';
    }
    return String(r);
  }

  function buildSummary(model) {
    /* 변액보험은 정리에서 뺍니다 */
    var contracts = (model.contracts || []).filter(function (c) {
      return !/변액/.test(String(c.product || ''));
    }).slice();
    contracts.sort(byStart);

    var allowed = {}, byId = {};
    contracts.forEach(function (c) { allowed[c.id] = true; byId[c.id] = c; });

    var stdMap = {};
    (model.standards || []).forEach(function (s) {
      if (!s.name || isWaiverName(s.name)) return;
      var key = canonStd(s.name);
      if (!(Number(s.total) > 0) || stdMap[key]) return;
      var cells = (s.cells || []).filter(function (x) { return allowed[x.contractId] && x.amount > 0; });
      var total = cells.length ? cells.reduce(function (a, b) { return a + b.amount; }, 0) : Number(s.total);
      if (!(total > 0)) return;
      stdMap[key] = { key: key, total: total, cells: cells };
    });

    /* 요약표에만 있어 계약별 내역이 비어 있으면 상세 담보에서 채웁니다 */
    Object.keys(stdMap).forEach(function (k) {
      var s = stdMap[k];
      if (s.cells && s.cells.length) return;
      var cells = [];
      contracts.forEach(function (c) {
        var sum = 0;
        (c.coverages || []).forEach(function (cv) {
          if (canonStd(cv.std) !== k || !(cv.amount > 0)) return;
          if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
          sum += cv.amount;
        });
        if (sum > 0) cells.push({ contractId: c.id, amount: sum, amountText: P.fmtAmount(sum) });
      });
      s.cells = cells;
    });

    /* 통원(외래)과 약제비(처방조제) 분리 —
       KB 표준담보 표에는 '질병통원의료비 30만'처럼 외래+처방조제가 합산된 한 줄로 적혀 있지만,
       계약 상세 담보에 '외래의료비 20만'과 '처방조제료 10만'이 따로 적혀 있으면 두 줄을 각각 따로 보여 줍니다.
       상세 담보에 합산 한 줄만 있으면 임의로 쪼개지 않고 그대로 둡니다. */
    var SPLIT_PAIRS = [
      ['상해통원의료비', '상해약제비(처방조제)'],
      ['질병통원의료비', '질병약제비(처방조제)']
    ];
    var detailSplit = {};
    contracts.forEach(function (c) {
      (c.coverages || []).forEach(function (cv) {
        if (!(cv.amount > 0)) return;
        if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
        if (!/실손/.test(String(cv.kind || ''))) return;
        var st = canonStd(cv.std);
        var hit = false;
        SPLIT_PAIRS.forEach(function (pr) { if (pr[0] === st || pr[1] === st) hit = true; });
        if (!hit) return;
        var d = detailSplit[st] || (detailSplit[st] = { total: 0, cells: [] });
        var sc = d.cells.filter(function (x) { return x.contractId === c.id; })[0];
        if (!sc) { sc = { contractId: c.id, amount: 0, amountText: '' }; d.cells.push(sc); }
        sc.amount += cv.amount;
        d.total += cv.amount;
      });
    });
    Object.keys(detailSplit).forEach(function (k) {
      detailSplit[k].cells.forEach(function (sc) { sc.amountText = P.fmtAmount(sc.amount); });
    });
    SPLIT_PAIRS.forEach(function (pr) {
      var dOut = detailSplit[pr[0]], dRx = detailSplit[pr[1]];
      var comb = stdMap[pr[0]];
      var covered = function (d, cid) { return !!d && d.cells.some(function (x) { return x.contractId === cid; }); };
      var allHaveDetail = !comb || (comb.cells || []).every(function (x) { return covered(dOut, x.contractId) || covered(dRx, x.contractId); });
      if (dOut && dRx && allHaveDetail) {
        stdMap[pr[0]] = { key: pr[0], total: dOut.total, cells: dOut.cells };
        stdMap[pr[1]] = { key: pr[1], total: dRx.total, cells: dRx.cells };
      } else if (dOut && !stdMap[pr[0]]) {
        stdMap[pr[0]] = { key: pr[0], total: dOut.total, cells: dOut.cells };
      } else if (dRx && !stdMap[pr[0]] && !stdMap[pr[1]]) {
        stdMap[pr[1]] = { key: pr[1], total: dRx.total, cells: dRx.cells };
      }
    });

    /* 4세대 실손: 통원의료비는 급여·비급여 회당 20만 원(표준약관).
       KB 분석지 표에는 'OO의료비(입원+통원)' 5,000만 원만 적혀 통원 줄이 비어 있어,
       KB 표에 통원 한도가 없을 때만 그 계약의 통원을 회당 20만 원으로 채워 보여 줍니다. */
    contracts.forEach(function (c) {
      if (silsonGeneration(c.start || c.regDate || '') !== '4세대') return;
      var hasSang = false, hasJil = false;
      (c.coverages || []).forEach(function (cv) {
        var nm = String(cv.coName || '') + ' ' + String(cv.name || '');
        if (!/실손/.test(String(cv.kind || '') + ' ' + nm)) return;
        if (nm.replace(/\s+/g, '').indexOf('입원+통원') < 0) return;
        if (/상해/.test(nm)) hasSang = true;
        if (/질병/.test(nm)) hasJil = true;
      });
      if (hasSang && !stdMap['상해통원의료비']) {
        stdMap['상해통원의료비'] = { key: '상해통원의료비', total: TONGWON_4GEN, perVisit: true,
          cells: [{ contractId: c.id, amount: TONGWON_4GEN, amountText: P.fmtAmount(TONGWON_4GEN) }] };
      }
      if (hasJil && !stdMap['질병통원의료비']) {
        stdMap['질병통원의료비'] = { key: '질병통원의료비', total: TONGWON_4GEN, perVisit: true,
          cells: [{ contractId: c.id, amount: TONGWON_4GEN, amountText: P.fmtAmount(TONGWON_4GEN) }] };
      }
    });
    /* 2·3세대 통원(외래)·약제비(처방조제)와 4세대 통원은 '회당' 한도임을 금액 옆에 표시 */
    ['상해통원의료비', '질병통원의료비', '상해약제비(처방조제)', '질병약제비(처방조제)'].forEach(function (k) {
      var s = stdMap[k];
      if (!s) return;
      var cs = (s.cells || []).map(function (x) { return byId[x.contractId]; }).filter(Boolean);
      if (cs.length && cs.every(function (c) {
        var gg = silsonGeneration(c.start || c.regDate || '');
        return gg === '2세대' || gg === '3세대' || gg === '4세대';
      })) s.perVisit = true;
    });

    /* 3대 비급여 실손(도수·주사·MRI): 항목별 연간 한도라서 합계로 뭉치지 않고 따로 보여 줍니다 */
    var bigyeol = [];
    (function () {
      var g = {};
      contracts.forEach(function (c) {
        (c.coverages || []).forEach(function (cv) {
          if (!(cv.amount > 0)) return;
          if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
          if (canonStd(cv.std) !== '3대비급여실손') return;
          if (!/실손/.test(String(cv.kind || ''))) return;
          var cat = bigyeolCat(cv.coName || cv.name);
          if (!cat) return;
          var t = g[cat] || (g[cat] = { cat: cat, total: 0, cids: [] });
          t.total += cv.amount;
          if (t.cids.indexOf(c.id) < 0) t.cids.push(c.id);
        });
      });
      bigyeol = BICYEO_ORDER.filter(function (k) { return g[k]; }).map(function (k) { return g[k]; });
      if (bigyeol.length < 2) bigyeol = [];
    })();

    /* 표준담보 표(KB 분석지의 표준담보 37개)에 없는 상세 담보는
       표준 이름으로 뭉쳐 합산하지 않고(예: 뇌혈관질환·질병 입원일당으로 잘못 합산되는 것 방지)
       원문 담보명 그대로 '그 밖에 가입한 특약'에 모읍니다 */
    var extra = {};
    contracts.forEach(function (c) {
      (c.coverages || []).forEach(function (cv) {
        if (!(cv.amount > 0)) return;
        if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
        if (isInjuryCov(cv) || isPlainFine(cv)) return;   /* 상해·골절 / 일반 벌금 상세는 아래에서 따로 표시 */
        var cs = canonStd(cv.std);
        if (cs && stdMap[cs]) return;                      /* 표준담보 표에 있는 담보는 그쪽에서 보여 줍니다 */
        var label = cleanCovName(cv.name || cv.coName || '기타 담보');
        if (!label) return;
        var key = '상세:' + label;
        if (stdMap[key]) return;
        if (!extra[key]) extra[key] = { key: key, label: label, total: 0, cells: [] };
        var cell = extra[key].cells.filter(function (x) { return x.contractId === c.id; })[0];
        if (!cell) { cell = { contractId: c.id, amount: 0, amountText: '' }; extra[key].cells.push(cell); }
        cell.amount += cv.amount;
        extra[key].total += cv.amount;
      });
    });
    Object.keys(extra).forEach(function (k) {
      var s = extra[k];
      s.cells.forEach(function (cell) { cell.amountText = P.fmtAmount(cell.amount); });
      stdMap[k] = s;
    });

    /* 대인·대물로 나뉘지 않은 일반 벌금(과실치사상 벌금 등)과 상해·골절 상세 담보 */
    var fineExtras = collectDetails(contracts, isPlainFine);
    var injuryExtras = collectDetails(contracts, isInjuryCov);

    var used = {};
    var sections = [];
    var mainCount = 0;
    CONFIG.forEach(function (sec) {
      var blocks = [];
      sec.blocks.forEach(function (bl) {
        var items = [];
        bl.names.forEach(function (name) {
          if (name === '3대비급여실손' && bigyeol.length) {
            used[name] = true;
            bigyeol.forEach(function (b) {
              items.push({
                key: '3대비급여실손:' + b.cat,
                label: '3대 비급여 실손 · ' + b.cat,
                amountText: P.fmtAmount(b.total),
                total: b.total,
                cids: b.cids.slice(),
                depth: 0
              });
            });
            return;
          }
          var s = stdMap[name];
          if (!s) return;
          used[name] = true;
          /* 골절 진단비는 상세 '골절…' 담보를 이름 그대로 다 보여 주므로 기준행을 뺍니다 */
          if (name === '골절진단비' && injuryExtras.length) return;
          items.push(makeItem(name, s));
        });
        if (bl.key === 'driver' && fineExtras.length) {
          fineExtras.forEach(function (it) { items.push(it); });
        }
        if (bl.key === 'daily' && injuryExtras.length) {
          items = injuryExtras.concat(items);
        }
        if (!items.length) return;
        applyDepth(items);
        /* 유사암 행에 '일반암의 OO%' 보조 표기 — 일반암 금액이 없거나 0이면 붙이지 않습니다 */
        if (bl.key === 'cancer') {
          var genIt = null, simIt = null;
          items.forEach(function (it) {
            if (it.key === '일반암') genIt = it;
            if (it.key === '유사암') simIt = it;
          });
          if (genIt && simIt && genIt.total > 0 && simIt.total > 0) {
            simIt.relNote = '일반암의 ' + similarCancerPct(simIt.total, genIt.total) + '%';
          }
        }
        items.forEach(function (it) { if (!it.detail) mainCount += 1; });
        blocks.push({ key: bl.key, label: bl.label, hint: bl.hint, items: items });
      });
      if (blocks.length) sections.push({ key: sec.key, icon: sec.icon, title: sec.title, sub: sec.sub, blocks: blocks });
    });

    var more = [];
    Object.keys(stdMap).forEach(function (k) {
      if (used[k]) return;
      more.push(makeItem(k, stdMap[k]));
    });
    if (more.length) {
      sections.push({ key: 'more', icon: '🧺', title: '그 밖에 가입한 특약', sub: '함께 챙기고 있는 담보', blocks: [{ key: 'more', label: '', items: more }] });
    }

    /* 뿌리(실손) 세대 모으기 — 실손 담보가 있는 계약의 가입 시기로 1~5세대를 가릅니다 */
    var silsonGens = [];
    contracts.forEach(function (c) {
      var isSil = (c.coverages || []).some(function (cv) { return P.STD_GROUP[cv.std] === 'root'; });
      if (!isSil) return;
      var g = silsonGeneration(c.start || c.regDate || '');
      if (g && silsonGens.indexOf(g) < 0) silsonGens.push(g);
    });
    silsonGens.sort();
    sections.forEach(function (sec) {
      if (sec.key === 'root' && silsonGens.length) sec.genNote = silsonGens.join(' · ') + ' 실손';
    });

    var monthly = contracts.reduce(function (a, c) { return a + (c.paidOff ? 0 : (c.premiumValue || 0)); }, 0);
    return {
      contracts: contracts,
      byId: byId,
      sections: sections,
      silsonGens: silsonGens,
      stats: { contractCount: contracts.length, monthly: monthly, stdCount: mainCount, extraCount: more.length }
    };
  }

  /* ── 화면 그리기 ──────────────────────────────── */
  function renderWho() {
    var meta = state.model.meta || {};
    id('whoName').textContent = meta.name || '고객';
    var bits = [];
    if (meta.birth) bits.push(meta.birth);
    if (meta.age) bits.push(meta.age + '세');
    if (meta.gender) bits.push(meta.gender);
    if (meta.baseDate) bits.push('기준일 ' + meta.baseDate);
    if (!bits.length) bits.push('기준일 ' + todayStr());
    id('whoSub').textContent = bits.join(' · ');
  }

  function renderStats() {
    var s = state.sum.stats;
    id('statRow').innerHTML =
      '<div class="stat"><div class="sl">보유 계약</div><div class="sv">' + s.contractCount + '<small>건</small></div></div>' +
      '<div class="stat hi"><div class="sl">월 보험료</div><div class="sv">' + esc(P.fmtWon(s.monthly)) + '<small>원</small></div></div>' +
      '<div class="stat"><div class="sl">핵심 특약</div><div class="sv">' + s.stdCount + '<small>개</small></div></div>';
  }

  function moreHTML(it) {
    var cs = [];
    (it.cids || []).forEach(function (cid) {
      var c = state.byId[cid];
      if (c && cs.indexOf(c) < 0) cs.push(c);
    });
    cs.sort(byStart);
    if (!cs.length) return '<p class="more-note">이 특약의 계약별 내역은 보장분석지에 자세히 표시되어 있지 않습니다.</p>';
    var h = '<p class="more-note">이 특약을 담고 있는 계약입니다 · 카드를 누르면 상세 팝업이 열립니다</p>';
    cs.forEach(function (c) { h += ccHTML(c); });
    return h;
  }

  /* 담보 한 줄에 붙는 보험사 칩 — 누르면 그 계약의 상세 팝업 */
  function coChipsHTML(it) {
    var seen = {}, list = [];
    (it.cids || []).forEach(function (cid) {
      var c = state.byId[cid];
      if (!c || seen[cid]) return;
      seen[cid] = true;
      list.push({ cid: cid, name: c.company || '보험사 미표기' });
    });
    if (!list.length) return '';
    var MAX = 4, h = '';
    list.slice(0, MAX).forEach(function (x) {
      h += '<button class="co-chip" type="button" data-cid="' + esc(x.cid) + '" aria-label="' + esc(x.name + ' 계약 상세 보기') + '">' +
        '<span class="co-chip-nm">' + esc(x.name) + '</span><i aria-hidden="true">›</i></button>';
    });
    if (list.length > MAX) h += '<span class="co-chip-more">외 ' + (list.length - MAX) + '곳</span>';
    return h;
  }

  function renderSections() {
    var sum = state.sum;
    state.rows = [];
    if (!sum.sections.length) {
      id('summarySections').innerHTML = '<section class="card"><p class="sec-sub" style="margin:0">이 보장분석지에서 가입한 특약을 찾지 못했습니다. KB 보장분석지인지 다시 확인해 주세요.</p></section>';
      return;
    }
    var html = '';
    sum.sections.forEach(function (sec) {
      var count = 0;
      sec.blocks.forEach(function (bl) { count += bl.items.length; });
      var body = '';
      sec.blocks.forEach(function (bl) {
        var hint = bl.hint || (sec.key === 'root' ? (sec.genNote || '') : '');
        var showHint = !!hint && (bl.hint ? bl.items.length >= 2 : true);
        var head = '';
        if (bl.label || showHint) {
          head = '<div class="block-head">' +
            (bl.label ? '<span class="block-label">' + esc(bl.label) + '</span>' : '') +
            (showHint ? '<span class="rel-note">' + esc(hint) + '</span>' : '') +
          '</div>';
        }
        var rows = '';
        bl.items.forEach(function (it) {
          var idx = state.rows.length;
          state.rows.push(it);
          var nest = it.depth > 0 ? '<span class="nest" aria-hidden="true">' + new Array(it.depth + 1).join('↳') + '</span>' : '';
          var chips = coChipsHTML(it);
          var cb = covBadgeFor(it);
          rows += '<div class="covwrap">' +
              '<div class="cov' + (it.depth ? ' d' + it.depth : '') + '" role="button" tabindex="0" data-i="' + idx + '" aria-expanded="false">' +
                '<span class="cov-name">' + nest + esc(it.label) + (cb ? '<span class="ck-badge cov-badge ck-' + cb.k + '">' + esc(cb.t) + '</span>' : '') + (it.relNote ? '<span class="cov-rel">(' + esc(it.relNote) + ')</span>' : '') +
                  (chips ? '<span class="cov-cos">' + chips + '</span>' : '') +
                '</span>' +
                '<span class="cov-amt">' + esc(it.amountText) + '</span>' +
                '<span class="cov-caret" aria-hidden="true">▾</span>' +
              '</div>' +
              '<div class="cov-more" id="more-' + idx + '" hidden>' + moreHTML(it) + '</div>' +
            '</div>';
        });
        body += '<div class="block">' + head + rows + '</div>';
      });
      if (sec.key === 'root') body += silsonGuideHTML(sum.silsonGens || []);
      if (sec.key === 'more') {
        html += '<section class="sec sec-more">' +
          '<header class="sec-head">' +
            '<div class="sec-ico" aria-hidden="true">' + sec.icon + '</div>' +
            '<div class="sec-titles"><h2>' + esc(sec.title) + '</h2><p>' + esc(sec.sub) + '</p></div>' +
            '<span class="sec-count">' + count + '개 특약</span>' +
          '</header>' +
          '<button id="btnMore" class="acc-toggle" type="button" aria-expanded="false">👉 그 밖에 가입한 특약 ' + count + '개 펼쳐 보기</button>' +
          '<div class="sec-body" id="moreBody" hidden>' + body + '</div>' +
        '</section>';
      } else {
        html += '<section class="sec sec-' + sec.key + '">' +
          '<header class="sec-head">' +
            '<div class="sec-ico" aria-hidden="true">' + sec.icon + '</div>' +
            '<div class="sec-titles"><h2>' + esc(sec.title) + '</h2><p>' + esc(sec.sub) + '</p></div>' +
            '<span class="sec-count">' + count + '개 특약</span>' +
          '</header>' +
          '<div class="sec-body">' + body + '</div>' +
        '</section>';
      }
    });
    id('summarySections').innerHTML = html;
  }

  /* ════════════════════════════════════════════════
     핵심 보장 한눈에 점검 배지 (참고 기준 · 화면 표시용)
     · 실손의료비 ............ 가입 있으면 '가입 확인' / 없으면 '미가입'
     · 일반암 진단비 ......... 5,000만 원 이상 '충분' / 1~4,999만 '점검' / 0원 '미가입'
     · 유사암 진단비 ......... 1,000만 원 이상 '충분' / 1~999만 '점검' / 0원 '미가입'
     · 뇌혈관·허혈성심장 진단비 . 각 2,000만 원 이상 '충분' / 1~1,999만 '점검' / 0원 '미가입'
     · 질병·상해 수술비 ...... 있으면 '가입 확인' / 없으면 '미가입'
     ════════════════════════════════════════════════ */
  var CORE_HI = { '일반암': 50000000, '유사암': 10000000, '뇌혈관질환': 20000000, '허혈성심장질환': 20000000 };
  var CORE_NAMES = {
    '일반암': '일반암 진단비',
    '유사암': '유사암 진단비',
    '뇌혈관질환': '뇌혈관질환 진단비',
    '허혈성심장질환': '허혈성심장질환 진단비'
  };
  function gradeBadge(total, hi) {
    if (!(total > 0)) return { k: 'none', t: '미가입' };
    if (total >= hi) return { k: 'good', t: '충분' };
    return { k: 'warn', t: '점검' };
  }
  function sumItemsByKey(sum) {
    var map = {};
    (sum.sections || []).forEach(function (sec) {
      (sec.blocks || []).forEach(function (bl) {
        (bl.items || []).forEach(function (it) {
          if (!map[it.key] || (it.total || 0) > (map[it.key].total || 0)) map[it.key] = it;
        });
      });
    });
    return map;
  }
  function coreCheckRows(sum) {
    var map = sumItemsByKey(sum);
    var root = (sum.sections || []).filter(function (s) { return s.key === 'root'; })[0];
    var silCount = 0;
    if (root) (root.blocks || []).forEach(function (bl) { silCount += (bl.items || []).length; });
    var gens = (sum.silsonGens || []).join(' · ');
    var rows = [];
    rows.push({
      name: '실손의료비',
      sub: silCount ? (gens ? gens + ' 실손' : '가입 있음') : '보장분석지에 표시 없음',
      amt: '',
      badge: silCount ? { k: 'info', t: '가입 확인' } : { k: 'none', t: '미가입' }
    });
    function diagRow(key, fallbackKeys, fallbackLabel) {
      var it = map[key];
      var total = it ? (it.total || 0) : 0;
      var useFb = false;
      if (!it && fallbackKeys) {
        fallbackKeys.forEach(function (fk) {
          if (map[fk] && (map[fk].total || 0) > total) { total = map[fk].total || 0; useFb = true; }
        });
      }
      return {
        name: CORE_NAMES[key],
        sub: useFb ? fallbackLabel + ' 기준' : '',
        amt: total > 0 ? P.fmtAmount(total) + '원' : '0원',
        badge: gradeBadge(total, CORE_HI[key])
      };
    }
    rows.push(diagRow('일반암'));
    rows.push(diagRow('유사암'));
    rows.push(diagRow('뇌혈관질환', ['뇌졸중', '뇌출혈'], '뇌졸중·뇌출혈'));
    rows.push(diagRow('허혈성심장질환', ['급성심근경색증'], '급성심근경색'));
    var js = map['질병수술비'] ? (map['질병수술비'].total || 0) : 0;
    var ss = map['상해수술비'] ? (map['상해수술비'].total || 0) : 0;
    var bits = [];
    if (js > 0) bits.push('질병 ' + P.fmtAmount(js) + '원');
    if (ss > 0) bits.push('상해 ' + P.fmtAmount(ss) + '원');
    rows.push({
      name: '질병 · 상해 수술비',
      sub: bits.length ? bits.join(' · ') : '보장분석지에 표시 없음',
      amt: '',
      badge: (js > 0 || ss > 0) ? { k: 'info', t: '가입 확인' } : { k: 'none', t: '미가입' }
    });
    return rows;
  }
  function covBadgeFor(it) {
    if (it.key === '질병수술비' || it.key === '상해수술비') return { k: 'info', t: '가입 확인' };
    if (!CORE_HI[it.key]) return null;
    return gradeBadge(it.total, CORE_HI[it.key]);
  }
  function renderCoreCheck() {
    var box = id('coreCheck');
    if (!box) return;
    var sum = state.sum;
    if (!sum || !sum.sections || !sum.sections.length) { box.hidden = true; return; }
    var rows = coreCheckRows(sum);
    var h = '<h2 class="ck-title"><span aria-hidden="true">🩺</span> 핵심 보장 한눈에 점검</h2>' +
      '<p class="ck-sub">보장분석지에 적힌 가입금액 기준으로 빠르게 표시했습니다</p>' +
      '<ul class="ck-list">';
    rows.forEach(function (r) {
      h += '<li class="ck-row">' +
        '<span class="ck-main"><span class="ck-name">' + esc(r.name) + '</span>' +
          (r.sub ? '<span class="ck-subtxt">' + esc(r.sub) + '</span>' : '') + '</span>' +
        (r.amt ? '<span class="ck-amt">' + esc(r.amt) + '</span>' : '') +
        '<span class="ck-badge ck-' + r.badge.k + '">' + esc(r.badge.t) + '</span>' +
      '</li>';
    });
    h += '</ul><p class="ck-note">※ 점검 배지는 일반적인 상담 참고 기준이며, 실제 적정 보장 금액은 나이·소득·기존 병력에 따라 다릅니다.</p>';
    box.innerHTML = h;
    box.hidden = false;
  }

  /* ════════════════════════════════════════════════
     🩺 청약 전 고지 체크 — 표준체 6문항 · 간편심사 3·0·5 ~ 3·10·5 · 3·10·10 자동 판정
     · 모든 계산은 이 브라우저 메모리에서만 합니다. 저장·전송 0건.
     · 상담 참고용 자가 체크 기준이며, 실제 인수 여부는 보험사 심사 결과를 따릅니다.
     ══════════════════════════════════════════════ */
  var CHK_DISC = '참고용 간이 체크입니다. 보험사·상품마다 세부 고지 문항과 질병 목록(10년 고지·건강고지 포함)이 다르니 청약 전 해당 상품 질문서·약관을 반드시 확인하세요.';
  var CHK_Q = [
    { n: 1, short: '최근 3개월 이내 소견·확정진단·의심소견' },
    { n: 2, short: '최근 1년 이내 질병 추가검사(재검사)' },
    { n: 3, short: '최근 2년 이내 입원·수술(제왕절개 포함)' },
    { n: 4, short: '최근 5년 이내 6~7대 중대질환 진단·입원·수술' },
    { n: 5, short: '최근 5년 이내 7일 이상 치료·30일 이상 투약·입원·수술' },
    { n: 6, short: '최근 6~10년 이내 3대질병(암·뇌졸중·심근경색) 진단·입원·수술' }
  ];
  /* 입원·수술을 가장 최근에 받은 시기 — 8개 큰 버튼 + 「6~10년 이내」를 골랐을 때 정확한 연도(선택) */
  var CHK_TIMING = [
    { key: 'm3', label: '3개월 이내', n: 0.25 },
    { key: 'y1', label: '1년 이내', n: 1 },
    { key: 'y2', label: '2년 이내', n: 2 },
    { key: 'y3', label: '3년 이내', n: 3 },
    { key: 'y4', label: '4년 이내', n: 4 },
    { key: 'y5', label: '5년 이내', n: 5 },
    { key: 'y610', label: '6~10년 이내', n: null, amb: true },
    { key: 'none', label: '10년 내 없음', n: null, none: true }
  ];
  var CHK_TIMING_FINE = [
    { key: 'y6', label: '6년 전', n: 6 },
    { key: 'y7', label: '7년 전', n: 7 },
    { key: 'y8', label: '8년 전', n: 8 },
    { key: 'y9', label: '9년 전', n: 9 },
    { key: 'y10', label: '10년 전', n: 10 }
  ];
  /* 3·N·5 — 가운데 N은 상품이 묻는 '최근 N년 입원·수술' 기간 (N이 짧을수록 문턱이 낮고 보험료는 높은 편) */
  var CHK_SIMPLE = [
    { label: '3·0·5', n: 0, desc: '입원·수술 질문 없음' },
    { label: '3·1·5', n: 1, desc: '최근 1년 입원·수술 질문' },
    { label: '3·2·5', n: 2, desc: '최근 2년 입원·수술 질문' },
    { label: '3·3·5', n: 3, desc: '최근 3년 입원·수술 질문' },
    { label: '3·4·5', n: 4, desc: '최근 4년 입원·수술 질문' },
    { label: '3·5·5', n: 5, desc: '최근 5년 입원·수술 질문' },
    { label: '3·6·5', n: 6, desc: '최근 6년 입원·수술 질문' },
    { label: '3·7·5', n: 7, desc: '최근 7년 입원·수술 질문' },
    { label: '3·8·5', n: 8, desc: '최근 8년 입원·수술 질문' },
    { label: '3·9·5', n: 9, desc: '최근 9년 입원·수술 질문' },
    { label: '3·10·5', n: 10, desc: '최근 10년 입원·수술 질문' }
  ];
  /* 3·10·10 — 입원·수술 10년에 「최근 10년 이내 3대 질병(암·뇌졸중·심근경색)」 질문을 더한 유형 */
  var CHK_TENTEN = { label: '3·10·10', desc: '10년 입원·수술 + 10년 3대질병(암·뇌졸중·심근경색)' };
  function chkTimingByKey(key) {
    var i;
    for (i = 0; i < CHK_TIMING.length; i++) if (CHK_TIMING[i].key === key) return CHK_TIMING[i];
    for (i = 0; i < CHK_TIMING_FINE.length; i++) if (CHK_TIMING_FINE[i].key === key) return CHK_TIMING_FINE[i];
    return null;
  }
  function chkIsSixToTen(tm) { return !!tm && (!!tm.amb || (tm.n !== null && tm.n >= 6 && tm.n <= 10)); }
  function chkInTenYears(tm) { return !!tm && !tm.none && tm.key !== 'm3'; }
  /* 유형별 상태
     ok = 검토 가능 후보 / no = 지금은 해당(주의)
     diff = 상품별 차이 있음(약관 확인) — 6~10년 사이 정확한 시기에 따라 갈림
     unknown = 시기 선택 필요 */
  function chkTypeStatus(n, o) {
    if (o.q4) return 'no';
    if (o.tenten && o.q6) return 'no';
    if (!o.tm) return 'unknown';
    if (o.tm.none) return 'ok';
    if (o.tenten) return chkInTenYears(o.tm) ? 'no' : 'ok';
    if (o.tm.amb) return n <= 5 ? 'ok' : 'diff';
    return o.tm.n > n ? 'ok' : 'no';
  }
  function chkSimpleTypes(a, timingKey) {
    var tm = chkTimingByKey(timingKey);
    var q4 = a[4] === 'y', q6 = a[6] === 'y';
    var out = CHK_SIMPLE.map(function (ty) {
      return {
        label: ty.label, n: ty.n, desc: ty.desc, base: ty.n <= 5,
        st: chkTypeStatus(ty.n, { q4: q4, q6: q6, tm: tm, tenten: false })
      };
    });
    out.push({
      label: CHK_TENTEN.label, n: 10, desc: CHK_TENTEN.desc, base: false, tenten: true,
      st: chkTypeStatus(10, { q4: q4, q6: q6, tm: tm, tenten: true })
    });
    return out;
  }
  function chkHasStatus(types, st) {
    if (!types) return false;
    for (var i = 0; i < types.length; i++) if (types[i].st === st) return true;
    return false;
  }
  function chkEvaluate() {
    var a = state.chk.ans, t = state.chk.timing;
    var done = 0; for (var i = 1; i <= 6; i++) if (a[i]) done++;
    var res = { tone: 'wait', title: '', lines: [], types: null, notes: [] };
    if (done < 6) {
      res.title = '아직 답하지 않은 질문이 ' + (6 - done) + '개 있습니다';
      res.lines = ['6개 질문에 모두 예 / 아니오로 답하면 검토 방향을 바로 보여 드립니다.'];
      return res;
    }
    var q1 = a[1] === 'y', q2 = a[2] === 'y', q3 = a[3] === 'y', q4 = a[4] === 'y', q5 = a[5] === 'y', q6 = a[6] === 'y';
    var tm = chkTimingByKey(t);
    var in10 = chkInTenYears(tm);   /* 시기 선택이 10년 이내(3개월 제외) */
    var y610 = chkIsSixToTen(tm);   /* 6~10년 사이 입원·수술 */
    var within5 = !!tm && !tm.none && tm.n !== null && tm.n <= 5;

    if (q1) {
      res.tone = 'hold';
      res.title = '가입 보류 · 지연 검토';
      res.lines = [
        '최근 3개월 이내 입원·수술·추가검사 필요 소견, 질병 확정진단·의심소견이 있는 경우입니다.',
        '치료·검사 소견이 끝나고 경과를 확인한 뒤 다시 체크해 주세요. 표준체와 간편심사 모두 최근 3개월 항목을 확인합니다.'
      ];
      if (tm && tm.key !== 'm3') res.notes.push('입원·수술 시기를 「' + tm.label + '」으로 고르셨습니다. 3개월 이내 소견 여부는 실제 진료 기록으로 확인해 주세요.');
      return res;
    }
    if (t === 'm3') {
      res.tone = 'hold';
      res.title = '가입 보류 · 지연 검토';
      res.lines = [
        '입원·수술 시기를 「3개월 이내」로 고르셨습니다.',
        '최근 3개월 이내 입원·수술은 표준체·간편심사의 첫 질문에 해당하므로, 경과를 확인한 뒤 다시 체크해 주세요.',
        '1번 질문은 아니오인데 시기 선택은 3개월 이내입니다. 답을 한 번 더 확인해 주세요.'
      ];
      return res;
    }
    if (!q3 && (t === 'y1' || t === 'y2')) {
      res.tone = 'check';
      res.title = '답을 다시 확인해 주세요';
      res.lines = [
        '입원·수술 시기를 「' + tm.label + '」으로 골랐는데, 3번 질문(최근 2년 이내 입원·수술)은 아니오로 답하셨습니다.',
        '두 답 중 맞는 쪽으로 고친 뒤 결과를 확인해 주세요.'
      ];
      return res;
    }
    if (q3 && tm && (tm.none || tm.amb || (tm.n !== null && tm.n > 2))) {
      res.tone = 'check';
      res.title = '답을 다시 확인해 주세요';
      res.lines = [
        '3번 질문(최근 2년 이내 입원·수술)은 예인데, 입원·수술 시기를 「' + tm.label + '」으로 고르셨습니다.',
        '3번 질문은 「최근 2년 이내」 입원·수술을 묻습니다. 2년 이내라면 시기를 「1년 이내」 또는 「2년 이내」로, 2년보다 오래전이라면 3번 질문을 「아니오」로 고쳐 주세요.'
      ];
      return res;
    }

    /* ── 유병자 간편심사형 검토: 입원·수술(10년 이내) · 5년 중대질환 · 6~10년 3대질환 ── */
    if (q3 || q4 || q6 || in10) {
      res.tone = 'simple';
      res.title = '유병자 간편심사형 검토';
      if (q4) {
        res.lines.push('최근 5년 이내 중대질환(6~7대 질병) 이력이 있습니다. 간편심사 3·N·5와 3·10·10 모두 「최근 5년 이내 중대질환」 질문을 확인합니다.');
      }
      if (q6) {
        res.lines.push('6~10년 사이 3대 질병(암·뇌졸중·심근경색) 이력이 있습니다. 3·N·5 계열은 중대질환을 최근 5년만 묻지만, 3·10·10 상품은 「최근 10년 이내 3대 질병」도 묻습니다.');
      }
      if (q3 || within5) {
        res.lines.push(q3
          ? '최근 3개월 이내 소견은 없고, 최근 2년 이내 입원·수술 이력이 있습니다.'
          : '최근 3개월 이내 소견은 없고, 입원·수술이 5년 이내(3~5년 전)에 있었습니다.');
      } else if (y610) {
        res.lines.push(tm.amb
          ? '최근 3개월 이내 소견은 없고, 입원·수술이 6~10년 사이에 있었습니다. 「6~10년 이내 입원·수술」을 묻는 3·6·5 ~ 3·10·5(초경증·10년 고지형)가 새 후보가 됩니다.'
          : '최근 3개월 이내 소견은 없고, 입원·수술이 「' + tm.label + '」에 있었습니다.');
      } else if (tm && tm.none) {
        res.lines.push('10년 내 입원·수술은 없다고 고르셨습니다. 5년 이내 중대질환(또는 6~10년 3대 질병) 이력만 확인된 경우입니다.');
      } else if (!q4 && !q6) {
        res.lines.push('최근 3개월 이내 소견은 없고, 확인이 필요한 입원·수술 이력이 있습니다.');
      }
      res.types = chkSimpleTypes(a, t);
      res.notes.push('「검토 가능 후보」는 그 유형의 질문에 답이 걸리지 않는다는 뜻, 「지금은 해당」은 질문에 ‘예’가 된다는 뜻입니다.');
      if (chkHasStatus(res.types, 'diff')) res.notes.push('「상품별 차이 있음」은 6~10년 사이 어느 해에 있었는지에 따라 ‘후보’와 ‘지금은 해당’이 갈리는 유형입니다. 정확한 시기(6년 전 ~ 10년 전)를 고르거나 해당 상품 질문서·약관으로 확인해 주세요.');
      res.notes.push('3·10·10은 입원·수술 10년에 3대 질병(암·뇌졸중·심근경색) 10년 고지를 더한 유형입니다(예: 현대해상 간편한 3·10·10). 3·N·5·3·10·10 표기는 업계 표기이며, 보험사·상품마다 질문 문구·기간·질병 목록(6대·7대 질병 포함)이 다를 수 있습니다.');
      if (within5) res.notes.push('입원·수술이 5년을 지나면 3·6·5 이상(6~10년 고지형)도 후보가 됩니다. 10년 고지형은 5년 고지형(3·5·5)보다 보험료가 낮은 편입니다.');
      if (!tm) res.notes.push('아래 「입원·수술 시기 확인」에서 가장 최근 입원·수술 시기를 고르면 지금 답이 걸리지 않는 유형을 표시해 드립니다. 3·N·5의 N은 상품이 묻는 입원·수술 기간입니다.');
      if (q2 || q5) res.notes.push('최근 1년 추가검사, 5년 이내 7일 이상 치료·30일 이상 투약 항목은 간편심사 표준 질문에는 없는 항목입니다. 다만 상품에 따라 질문이 다를 수 있습니다.');
      if (within5 && a[5] === 'n') res.notes.push('5번 질문(최근 5년 이내 7일 이상 치료·30일 이상 투약·입원·수술)은 아니오인데, 입원·수술 시기를 5년 이내로 고르셨습니다. 두 답을 한 번 더 확인해 주세요.');
      if ((q4 || q6) && tm && tm.none) res.notes.push('중대질환 이력이 있는데 입원·수술 시기를 「10년 내 없음」으로 고르셨습니다. 진단만 받고 입원·수술은 없었다면 그대로 두셔도 됩니다.');
      return res;
    }

    if (!q2 && !q5) {
      res.tone = 'ok';
      res.title = '표준체(일반심사) 검토 가능';
      res.lines = [
        '6개 질문 모두 해당하지 않습니다. 표준체(일반심사) 상품을 먼저 검토해 보세요.',
        '실제 청약서의 모든 알릴 의무 항목(진찰·검사·투약 등 포함)에는 사실대로 답해야 합니다.'
      ];
      return res;
    }

    res.tone = 'stdcheck';
    res.title = '표준체는 추가 확인 · 간편심사도 검토 가능';
    var hit = [];
    if (q2) hit.push('최근 1년 이내 추가검사');
    if (q5) hit.push('최근 5년 이내 7일 이상 치료·30일 이상 투약');
    res.lines = [
      hit.join(' · ') + ' 항목에 해당(예)가 있습니다. 표준체(일반심사)는 이 항목도 확인하므로 인수 결과가 달라질 수 있습니다.',
      '간편심사 3·N·5 ~ 3·10·5의 표준 질문에는 이 두 항목이 없어, 표준체가 어렵다면 간편심사형도 함께 검토해 보세요.'
    ];
    res.notes.push('상품에 따라 간편심사에서도 이 항목을 물을 수 있으니 청약서 질문을 확인해 주세요.');
    if (tm && tm.none) {
      res.types = chkSimpleTypes(a, t);
      res.notes.push('입원·수술이 10년 내 없다면 3·0·5 ~ 3·10·5는 모두 검토 가능 후보입니다(5년 이내 중대질환·6~10년 3대 질병 없음 기준).');
    } else if (!tm) {
      res.notes.push('아래 「입원·수술 시기 확인」에서 가장 최근 입원·수술 시기를 고르면 3·0·5 ~ 3·10·5 중 후보 유형을 표시해 드립니다.');
    }
    return res;
  }
  function chkStatusText(st) {
    return st === 'ok' ? '검토 가능 후보' : st === 'no' ? '지금은 해당(주의)' : st === 'diff' ? '상품별 차이 있음' : '시기 선택 필요';
  }
  function renderCheck() {
    var btns = document.querySelectorAll('#panelCheck .qbtn');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.setAttribute('aria-pressed', state.chk.ans[b.getAttribute('data-q')] === b.getAttribute('data-v') ? 'true' : 'false');
    }
    var tbtns = document.querySelectorAll('#panelCheck .tbtn');
    for (var j = 0; j < tbtns.length; j++) {
      tbtns[j].setAttribute('aria-pressed', state.chk.timing === tbtns[j].getAttribute('data-t') ? 'true' : 'false');
    }
    var tmSel = chkTimingByKey(state.chk.timing);
    var fine = id('timingFine');
    if (fine) fine.hidden = !(tmSel && (tmSel.amb || (tmSel.n !== null && tmSel.n >= 6 && tmSel.n <= 10)));
    var box = id('chkResult');
    if (!box) return;
    var r = chkEvaluate();
    var h = '<div class="cres cres-' + r.tone + '">' +
      '<span class="cres-kick">자동 판정 · 상담 참고용</span>' +
      '<h3>' + esc(r.title) + '</h3>' +
      '<div class="cres-body">';
    r.lines.forEach(function (l) { h += '<p>' + esc(l) + '</p>'; });
    h += '</div>';
    if (r.types) {
      h += '<ul class="simplist" aria-label="간편심사 3·N·5 ~ 3·10·5 · 3·10·10 유형별 확인">';
      r.types.forEach(function (ty) {
        if (ty.label === '3·6·5') h += '<li class="simp-head">10년 고지형 · 초경증 (최근 6~10년 입원·수술)</li>';
        if (ty.tenten) h += '<li class="simp-head">10년 질환 고지형 (질병 고지 10년)</li>';
        h += '<li class="simprow ' + ty.st + '">' +
          '<span class="simp-ty">' + esc(ty.label) + '</span>' +
          '<span class="simp-desc">' + esc(ty.desc) + '</span>' +
          '<span class="simp-st">' + esc(chkStatusText(ty.st)) + '</span>' +
        '</li>';
      });
      h += '</ul>';
    }
    if (r.notes.length) {
      h += '<div class="notes">';
      r.notes.forEach(function (n) { h += '<p>※ ' + esc(n) + '</p>'; });
      h += '</div>';
    }
    h += '</div>';
    box.innerHTML = h;
  }
  function chkText() {
    var a = state.chk.ans, r = chkEvaluate();
    var lines = ['[청약 전 고지 체크 결과]'];
    CHK_Q.forEach(function (q) {
      var v = a[q.n];
      lines.push('• ' + q.short + ': ' + (v === 'y' ? '예' : v === 'n' ? '아니오' : '미응답'));
    });
    var tm = chkTimingByKey(state.chk.timing);
    lines.push('• 입원·수술 시기(선택): ' + (tm ? tm.label : '선택 안 함'));
    lines.push('');
    lines.push('▶ ' + r.title);
    r.lines.forEach(function (l) { lines.push('- ' + l); });
    if (r.types) {
      lines.push('');
      r.types.forEach(function (ty) { lines.push('· ' + ty.label + ' (' + ty.desc + '): ' + chkStatusText(ty.st)); });
    }
    if (r.notes.length) {
      lines.push('');
      r.notes.forEach(function (n) { lines.push('※ ' + n); });
    }
    lines.push('');
    lines.push(CHK_DISC);
    return lines.join('\n');
  }
  function copyText(txt, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? okMsg : '복사가 안 되면 결과를 길게 눌러 직접 복사해 주세요');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg); }, fallback);
    } else {
      fallback();
    }
  }
  function setMode(m) {
    var chk = m === 'check';
    state.mode = chk ? 'check' : 'summary';
    id('panelSummary').hidden = chk;
    id('panelCheck').hidden = !chk;
    var b1 = id('modeSummary'), b2 = id('modeCheck');
    b1.classList.toggle('on', !chk); b2.classList.toggle('on', chk);
    b1.setAttribute('aria-selected', !chk ? 'true' : 'false');
    b2.setAttribute('aria-selected', chk ? 'true' : 'false');
    window.scrollTo(0, 0);
  }

  /* ── 보험사별로 보기 ─────────────────────────── */
  function groupByInsurer() {
    var byCo = {};
    state.sum.contracts.forEach(function (c) {
      var k = c.company || '보험사 미표기';
      if (!byCo[k]) byCo[k] = { name: k, contracts: [], prem: 0 };
      byCo[k].contracts.push(c);
      byCo[k].prem += c.paidOff ? 0 : (c.premiumValue || 0);
    });
    var groups = Object.keys(byCo).map(function (k) { return byCo[k]; });
    groups.sort(function (a, b) { return (b.prem - a.prem) || a.name.localeCompare(b.name, 'ko'); });
    groups.forEach(function (g) { g.contracts.sort(byStart); });
    return groups;
  }

  /* 계약 한 건의 주요 담보 — 금액이 큰 순서로 n개 */
  function topCoverages(c, n) {
    var g = {}, out = [];
    (c.coverages || []).forEach(function (cv) {
      if (!(cv.amount > 0)) return;
      if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
      var label = cleanCovName(cv.name || cv.coName || '');
      if (!label) return;
      if (!g[label]) g[label] = { label: label, total: 0 };
      g[label].total += cv.amount;
    });
    Object.keys(g).forEach(function (k) { out.push(g[k]); });
    out.sort(function (a, b) { return (b.total - a.total) || a.label.localeCompare(b.label, 'ko'); });
    return { items: out.slice(0, n), more: Math.max(0, out.length - n), count: out.length };
  }

  /* 보험사별로 보기 카드 — 상품명 · 월 보험료 · 가입일 · 만기 · 납입 상태 · 주요 담보 */
  function ccInsHTML(c) {
    var f = contractFacts(c);
    var top = topCoverages(c, 4);
    var chips = '';
    top.items.forEach(function (it) {
      chips += '<span class="maincov"><span>' + esc(it.label) + '</span><b>' + esc(P.fmtAmount(it.total)) + '</b></span>';
    });
    if (top.more) chips += '<span class="maincov more">외 ' + top.more + '개</span>';
    var payLine = f.payState + ((f.payTerm !== '미표기' && f.payState !== '미표기') ? ' · ' + f.payTerm : '');
    return '<button class="cc icc" type="button" data-cid="' + esc(c.id) + '" aria-label="' + esc(f.company + ' ' + f.product + ' 상세 보기') + '">' +
      '<span class="cc-top">' +
        '<span class="cc-co">' + esc(f.company) + ' <i aria-hidden="true">›</i></span>' +
        (f.waiver === '있음' ? '<span class="cc-state">납입면제 특약 있음</span>' : '') +
      '</span>' +
      '<span class="cc-prod">' + esc(f.product) + '</span>' +
      '<span class="icc-facts">' +
        '<span class="icc-fact hi"><small>월 보험료</small><b>' + esc(f.prem) + '</b></span>' +
        '<span class="icc-fact"><small>가입일</small><b>' + esc(f.start) + '</b></span>' +
        '<span class="icc-fact"><small>만기</small><b>' + esc(f.end) + '</b></span>' +
        '<span class="icc-fact"><small>납입 상태</small><b>' + esc(payLine) + '</b></span>' +
      '</span>' +
      '<span class="icc-covs"><span class="icc-covs-k">주요 담보</span>' +
        (chips || '<span class="maincov more">표시된 담보 없음</span>') +
      '</span>' +
      '<span class="cc-go">눌러서 상세 보기 <i aria-hidden="true">›</i></span>' +
    '</button>';
  }

  function renderInsurers() {
    var groups = groupByInsurer();
    state.insGroups = groups;

    var html = '';
    groups.forEach(function (g) {
      html += '<div class="insgrp">' +
        '<div class="insgrp-head">' +
          '<span class="insgrp-ico" aria-hidden="true">🏢</span>' +
          '<span class="insgrp-name">' + esc(g.name) + '</span>' +
          '<span class="insgrp-meta">' + g.contracts.length + '건' + (g.prem ? ' · 월 ' + esc(P.fmtWon(g.prem)) + '원' : '') + '</span>' +
        '</div>' +
        g.contracts.map(ccInsHTML).join('') +
      '</div>';
    });
    id('insurerList').innerHTML = html || '<p class="sec-sub" style="margin:0">표시할 계약이 없습니다.</p>';
  }

  function renderAllContracts() {
    var cs = state.sum.contracts.slice().sort(byStart);
    var ac = id('allCount');
    if (ac) ac.textContent = '(' + cs.length + '건)';
    var html = '';
    cs.forEach(function (c) { html += ccHTML(c); });
    id('allList').innerHTML = html || '<p class="more-note">표시할 계약이 없습니다.</p>';
  }

  function setAllOpen(open) {
    state.allOpen = !!open;
    id('allList').hidden = !state.allOpen;
    var btn = id('btnAll');
    btn.setAttribute('aria-expanded', state.allOpen ? 'true' : 'false');
    var n = state.sum ? state.sum.contracts.length : 0;
    /* 안쪽 allCount 칸을 지우지 않도록 HTML로 다시 씁니다(다음 PDF를 올렸을 때 오류 방지) */
    btn.innerHTML = '👉 전체 보유 계약 <span id="allCount">(' + n + '건)</span> ' + (state.allOpen ? '접기' : '펼쳐 보기');
  }

  function setMoreOpen(open) {
    state.moreOpen = !!open;
    var btn = id('btnMore'), body = id('moreBody');
    if (!btn || !body) return;
    body.hidden = !state.moreOpen;
    btn.setAttribute('aria-expanded', state.moreOpen ? 'true' : 'false');
    var more = state.sum && state.sum.sections.filter(function (s) { return s.key === 'more'; })[0];
    var n = 0;
    if (more) more.blocks.forEach(function (bl) { n += bl.items.length; });
    btn.textContent = state.moreOpen ? ('👉 그 밖에 가입한 특약 ' + n + '개 접기') : ('👉 그 밖에 가입한 특약 ' + n + '개 펼쳐 보기');
  }

  function renderResult() {
    renderWho();
    renderStats();
    renderCoreCheck();
    renderSections();
    renderInsurers();
    renderAllContracts();
    setAllOpen(false);
    setMoreOpen(false);
    setView(state.view);
    state.rowOpen = {};
    state.insOpen = {};
  }

  /* ── 간단히 / 보험사별로 전환 ──────────────────── */
  function setView(v) {
    var ins = v === 'insurer';
    state.view = ins ? 'insurer' : 'simple';
    id('viewSimple').hidden = ins;
    id('viewInsurer').hidden = !ins;
    id('tabSimple').classList.toggle('on', !ins);
    id('tabInsurer').classList.toggle('on', ins);
    id('tabSimple').setAttribute('aria-selected', !ins ? 'true' : 'false');
    id('tabInsurer').setAttribute('aria-selected', ins ? 'true' : 'false');
  }

  /* ── 결과 보이기 / 되돌리기 ─────────────────────── */
  function showModel(model, sample) {
    state.model = model;
    state.sample = !!sample;
    state.sum = buildSummary(model);
    state.byId = state.sum.byId;
    state.view = 'simple';
    id('sampleNote').hidden = !state.sample;
    renderResult();
    id('uploadView').hidden = true;
    id('resultView').hidden = false;
    window.scrollTo(0, 0);
  }

  function resetToUpload() {
    state.model = null;
    state.sum = null;
    state.byId = {};
    id('resultView').hidden = true;
    id('uploadView').hidden = false;
    setStatus('');
    window.scrollTo(0, 0);
  }

  function loadSample() {
    if (!window.BojangSample) { setStatus('예시 데이터를 불러오지 못했습니다.', true); return; }
    var model = window.BojangSample.build(P);
    showModel(model, true);
  }

  /* ── 파일 받기 ───────────────────────────────── */
  async function handleFile(file) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') {
      setStatus('PDF 파일만 올릴 수 있습니다.', true);
      return;
    }
    var dz = id('dropzone');
    dz.classList.add('busy');
    setStatus('PDF를 읽는 중입니다… (' + file.name + ')');
    try {
      var buf = await file.arrayBuffer();
      var model = await P.analyze(buf);
      if (!model.contracts.length && !model.standards.length) {
        throw new Error('이 PDF에서 보장분석 표를 찾지 못했습니다. KB 보장분석지인지 확인해 주세요.');
      }
      model.fileName = file.name;
      showModel(model, false);
      toast('보장분석 한 장 정리를 만들었습니다');
    } catch (err) {
      console.error(err);
      setStatus('읽지 못했습니다: ' + (err && err.message ? err.message : err), true);
    } finally {
      dz.classList.remove('busy');
    }
  }

  function bindUpload() {
    var dz = id('dropzone'), input = id('fileInput');
    id('btnPick').addEventListener('click', function (e) { e.stopPropagation(); input.click(); });
    id('btnSample').addEventListener('click', function (e) { e.stopPropagation(); loadSample(); });
    dz.addEventListener('click', function (e) { if (e.target.closest('button')) return; input.click(); });
    dz.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) handleFile(input.files[0]);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('drag'); });
    });
    dz.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) {
      if (id('resultView').hidden === false) return;
      e.preventDefault();
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && (/pdf$/i.test(f.name + '') || f.type === 'application/pdf')) handleFile(f);
    });
  }

  /* ── 펼치기 / 접기 ───────────────────────────── */
  function toggleCov(idx, btn) {
    var open = !state.rowOpen[idx];
    state.rowOpen[idx] = open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var box = id('more-' + idx);
    if (box) box.hidden = !open;
  }

  /* ── 보험사 · 계약 상세 팝업 ─────────────────────── */
  function syncModalOpen() {
    var open = !id('posterModal').hidden || !id('coModal').hidden || !id('pdfModal').hidden;
    document.body.classList.toggle('modal-open', open);
  }
  function openCoModal(cid) {
    var c = state.byId[cid];
    if (!c) c = state.byId[String(cid)];
    if (!c) c = state.byId[parseInt(cid, 10)];
    if (!c) return;
    var f = contractFacts(c);
    id('coModalCo').textContent = f.company;
    id('coModalState').textContent = f.payState === '미표기' ? '' : f.payState;
    id('coModalTitle').textContent = f.product;
    id('coStart').textContent = f.start;
    id('coEnd').textContent = f.end;
    id('coPrem').textContent = f.prem;
    id('coPay').textContent = f.payState;
    id('coPayTerm').textContent = f.payTerm;
    id('coWaiver').textContent = f.waiver;

    /* 이 계약에 담긴 담보 — 금액 큰 순서 */
    var g = {}, list = [];
    (c.coverages || []).forEach(function (cv) {
      if (!(cv.amount > 0)) return;
      if (isWaiverName((cv.coName || '') + ' ' + (cv.name || ''))) return;
      var label = cleanCovName(cv.name || cv.coName || '');
      if (!label) return;
      if (!g[label]) g[label] = { label: label, total: 0 };
      g[label].total += cv.amount;
    });
    Object.keys(g).forEach(function (k) { list.push(g[k]); });
    list.sort(function (a, b) { return (b.total - a.total) || a.label.localeCompare(b.label, 'ko'); });
    id('coCovCount').textContent = '(' + list.length + '개)';
    var ul = '';
    list.forEach(function (it) {
      ul += '<li><span class="co-cov-name">' + esc(it.label) + '</span><b class="co-cov-amt">' + esc(P.fmtAmount(it.total)) + '</b></li>';
    });
    id('coCovList').innerHTML = ul || '<li class="co-empty">이 계약에 표시된 담보가 없습니다</li>';

    id('coModal').hidden = false;
    syncModalOpen();
  }
  function closeCoModal() {
    id('coModal').hidden = true;
    syncModalOpen();
  }
  function closePdfModal() {
    id('pdfModal').hidden = true;
    syncModalOpen();
  }
  function closeAnyModal() {
    if (!id('coModal').hidden) { closeCoModal(); return; }
    if (!id('pdfModal').hidden) { closePdfModal(); return; }
    if (!id('posterModal').hidden) closePosterModal();
  }

  /* ── 한 장 이미지 (canvas) — 한눈에 보는 대시보드형 ─────────
     참고 이미지(한 장 대시보드) 구조:
       헤더 → 실손 요약 바 → 왼쪽 세로 흐름 축(진단→치료→간병·입원→생활·운전자)
       + 오른쪽 4단 카드 대시보드(+ 상해·골절·생활 상세) → 하단 명판 바
     1440px 고해상도 캔버스 · 크림·피치·샴페인 골드 · 큰 글씨 · 높이는 자동 확장 */
  var PW = 1440, PPAD = 56;
  var F_KR = '"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
  var PC = {
    bg: '#FFF9F2', card: '#FFFDF9', subcard: '#FFF8EE',
    ink: '#33251A', ink2: '#5C4635', sub: '#7A6353',
    brand: '#B5562F', brandDeep: '#8E4423', brandDark: '#5A2D12',
    peach: '#FFE1CA', peachLight: '#FFE9D6', peachSoft: '#FFF1E2', apricot: '#FFD9BE',
    gold: '#F7E9CF', goldLine: '#E5C893', goldInk: '#7A5320',
    line: '#EAD5BD', hair: '#F3E4D2', boxLine: '#EFDCC5', barBg: '#F6E5D2'
  };
  var AXIS_W = 180, AXIS_GAP = 24;
  var CARD_X = PPAD + AXIS_W + AXIS_GAP;      /* 260 */
  var CARD_W = PW - PPAD - CARD_X;            /* 1124 */
  var CARD_R = 30, CARD_PAD = 28, CARD_GAP = 30;
  var INNER_X = CARD_X + CARD_PAD;            /* 288 */
  var INNER_W = CARD_W - CARD_PAD * 2;        /* 1068 */
  var AXIS_CX = PPAD + AXIS_W / 2;            /* 146 */

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* 글씨 크기를 칸 너비에 맞춰 줄이고, 그래도 넘치면 말줄임 */
  function fitSize(ctx, text, weight, maxW, start, min) {
    var s = start;
    ctx.font = weight + ' ' + s + 'px ' + F_KR;
    while (s > min && ctx.measureText(text).width > maxW) {
      s -= 1;
      ctx.font = weight + ' ' + s + 'px ' + F_KR;
    }
    return s;
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    text = String(text || '');
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (cur && ctx.measureText(cur + ch).width > maxW) {
        lines.push(cur); cur = ch;
      } else cur += ch;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
      lines[maxLines - 1] = last + '…';
    }
    return lines;
  }

  function fitLine(ctx, text, weight, maxW, start, min) {
    var size = start;
    ctx.font = weight + ' ' + size + 'px ' + F_KR;
    while (size > min && ctx.measureText(text).width > maxW) {
      size -= 1;
      ctx.font = weight + ' ' + size + 'px ' + F_KR;
    }
    var out = text;
    if (ctx.measureText(out).width > maxW) out = wrapLines(ctx, out, maxW, 1)[0];
    return { text: out, size: size };
  }

  /* 이름(왼쪽) + 금액(오른쪽) 한 줄 — 길면 글씨를 줄이고, 그래도 길면 두 줄 */
  function rowPlan(ctx, label, amt, w, opt) {
    opt = opt || {};
    var amtFont = opt.amtFont || 42;
    ctx.font = '900 ' + amtFont + 'px ' + F_KR;
    var amtW = ctx.measureText(amt).width;
    var avail = Math.max(70, w - amtW - 14);
    var size = opt.size || 34, minSize = opt.minSize || 24;
    var fitted = false;
    while (size >= minSize) {
      ctx.font = '900 ' + size + 'px ' + F_KR;
      if (ctx.measureText(label).width <= avail) { fitted = true; break; }
      size -= 2;
    }
    var lines = [label];
    if (!fitted) {
      size = opt.wrapSize || Math.max(22, minSize - 2);
      ctx.font = '900 ' + size + 'px ' + F_KR;
      lines = wrapLines(ctx, label, avail, opt.maxLines || 2);
    }
    var lineH = Math.round(size * 1.28);
    var baseH = opt.h || 64;
    return {
      size: size, lines: lines, lineH: lineH,
      amtFont: amtFont, amtW: amtW, baseH: baseH,
      h: baseH + (lines.length - 1) * lineH
    };
  }

  function drawRowPlan(ctx, x, y, w, plan, amt, opt) {
    opt = opt || {};
    var cy = y + plan.baseH / 2;
    ctx.textAlign = 'left';
    ctx.font = '900 ' + plan.size + 'px ' + F_KR;
    ctx.fillStyle = PC.ink;
    for (var i = 0; i < plan.lines.length; i++) {
      ctx.fillText(plan.lines[i], x, cy + i * plan.lineH);
    }
    ctx.textAlign = 'right';
    ctx.font = '900 ' + plan.amtFont + 'px ' + F_KR;
    ctx.fillStyle = PC.brandDeep;
    ctx.fillText(amt, x + w, cy);
    if (opt.hair !== false) {
      ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + plan.h - 1); ctx.lineTo(x + w, y + plan.h - 1); ctx.stroke();
    }
  }

  function cardBg(ctx, x, y, w, h, fill, radius) {
    var r = radius === undefined ? CARD_R : radius;
    ctx.save();
    ctx.shadowColor = PC.cardShadow;
    ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = fill || PC.card; ctx.fill();
    ctx.restore();
    rr(ctx, x, y, w, h, r);
    ctx.strokeStyle = PC.line; ctx.lineWidth = 3; ctx.stroke();
  }

  /* 블록 이름표(둥근 알약) — note 는 옆에 작게 */
  function colHead(ctx, x, y, colW, label, note, fontPx, pillH) {
    fontPx = fontPx || 40; pillH = pillH || 58;
    ctx.font = '900 ' + fontPx + 'px ' + F_KR;
    var tw = ctx.measureText(label).width;
    var pw = tw + 44;
    rr(ctx, x, y, pw, pillH, 18);
    ctx.fillStyle = PC.peach; ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = PC.brandDeep;
    ctx.fillText(label, x + 22, y + pillH / 2 + 1);
    if (note) {
      var maxW = colW - pw - 14;
      if (maxW > 40) {
        var nl = fitLine(ctx, note, 800, maxW, 26, 18);
        ctx.font = '800 ' + nl.size + 'px ' + F_KR;
        ctx.fillStyle = PC.sub;
        ctx.fillText(nl.text, x + pw + 14, y + pillH / 2 + 1);
      }
    }
    return pw;
  }

  function drawCountPill(ctx, rightX, y, text, fontPx, h) {
    fontPx = fontPx || 26; h = h || 44;
    ctx.font = '900 ' + fontPx + 'px ' + F_KR;
    var w = ctx.measureText(text).width + 38;
    rr(ctx, rightX - w, y, w, h, h / 2);
    ctx.fillStyle = PC.gold; ctx.fill();
    ctx.strokeStyle = PC.goldLine; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PC.goldInk;
    ctx.fillText(text, rightX - w / 2, y + h / 2 + 1);
    return w;
  }

  function dashLabelOf(it) {
    var m = { '뇌혈관질환': '뇌혈관', '허혈성심장질환': '허혈성심장' };
    return m[it.key] || it.label;
  }

  function shortBigyeol(cat) {
    if (/도수/.test(cat)) return '도수';
    if (/주사/.test(cat)) return '주사';
    if (/MRI/i.test(cat)) return 'MRI';
    return cat;
  }

  /* ── 헤더 띠 ─────────────────────────────────── */
  function drawHeader(ctx, meta, stats) {
    var g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, PC.headA);
    g.addColorStop(0.62, PC.headB);
    g.addColorStop(1, PC.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PW, 360);

    ctx.textAlign = 'center';
    var tag = 'KB 보장분석 · 한 장 요약';
    ctx.font = '800 27px ' + F_KR;
    var tw = ctx.measureText(tag).width;
    var pw = tw + 64, ph = 52;
    rr(ctx, PW / 2 - pw / 2, 34, pw, ph, 26);
    ctx.fillStyle = PC.tagBg; ctx.fill();
    ctx.fillStyle = PC.tagInk;
    ctx.fillText(tag, PW / 2, 34 + ph / 2 + 1);

    var title = '한눈에 보는 내 보장분석';
    var tSize = fitSize(ctx, title, 900, PW - PPAD * 2, 96, 60);
    ctx.font = '900 ' + tSize + 'px ' + F_KR;
    ctx.fillStyle = PC.ink;
    ctx.fillText(title, PW / 2, 146);

    var bits = [];
    if (meta.name) bits.push(meta.name + ' 님');
    if (meta.birth) bits.push(meta.birth);
    if (meta.age) bits.push(meta.age + '세');
    if (meta.gender) bits.push(meta.gender);
    bits.push('기준일 ' + (meta.baseDate || todayStr()));
    var sub = bits.join(' · ');
    var sSize = fitSize(ctx, sub, 800, PW - PPAD * 2, 32, 22);
    ctx.font = '800 ' + sSize + 'px ' + F_KR;
    ctx.fillStyle = PC.ink2;
    ctx.fillText(sub, PW / 2, 222);

    /* 요약 칩 — 보유 계약 · 월 보험료 */
    var chips = ['보유 계약 ' + stats.contractCount + '건', '월 보험료 ' + P.fmtWon(stats.monthly) + '원'];
    ctx.font = '800 27px ' + F_KR;
    var cws = chips.map(function (t) { return ctx.measureText(t).width + 52; });
    var totalW = cws[0] + cws[1] + 16;
    var cx0 = PW / 2 - totalW / 2;
    chips.forEach(function (t, i) {
      rr(ctx, cx0, 262, cws[i], 50, 25);
      ctx.fillStyle = PC.gold; ctx.fill();
      ctx.strokeStyle = PC.goldLine; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = PC.goldInk;
      ctx.fillText(t, cx0 + cws[i] / 2, 262 + 25 + 1);
      cx0 += cws[i] + 16;
    });
    return 360;
  }

  /* ── 실손 요약 바 ─────────────────────────────── */
  function collectSilson(sum) {
    var root = null;
    sum.sections.forEach(function (s) { if (s.key === 'root') root = s; });
    if (!root) return null;
    var out = { gen: root.genNote || '', sangIn: '', sangTong: '', sangRx: '', jilIn: '', jilTong: '', jilRx: '', bigyeol: [] };
    root.blocks.forEach(function (bl) {
      bl.items.forEach(function (it) {
        if (it.key === '상해입원의료비') out.sangIn = it.amountText;
        else if (it.key === '질병입원의료비') out.jilIn = it.amountText;
        else if (it.key === '상해통원의료비') out.sangTong = it.amountText;
        else if (it.key === '질병통원의료비') out.jilTong = it.amountText;
        else if (it.key === '상해약제비(처방조제)') out.sangRx = it.amountText;
        else if (it.key === '질병약제비(처방조제)') out.jilRx = it.amountText;
        else if (it.key.indexOf('3대비급여실손:') === 0) out.bigyeol.push({ label: shortBigyeol(it.key.split(':')[1]), amt: it.amountText });
        else out.bigyeol.push({ label: it.label, amt: it.amountText });
      });
    });
    if (!out.sangIn && !out.jilIn && !out.sangTong && !out.jilTong && !out.sangRx && !out.jilRx && !out.bigyeol.length) return null;
    return out;
  }

  function drawSilson(ctx, top, sil) {
    var padIn = 24, badgeW = 190;
    var cardX = PPAD, cardW = PW - PPAD * 2;
    var innerX = cardX + padIn, innerW = cardW - padIn * 2;
    var rightX = innerX + badgeW + 26;
    var rightW = innerX + innerW - rightX;
    var gens = (state.sum && state.sum.silsonGens) || [];

    /* 값 줄 — 상해 / 질병 두 줄 × (입원 | 통원(외래) | 약제비(처방조제))
       통원(외래)과 약제비(처방조제)는 절대 합치지 않고 각 칸에 따로 표시합니다. */
    var colLabels = ['입원', '통원(외래)', '약제비(처방조제)'];
    var rows = [
      { kind: '상해', vals: [sil.sangIn, sil.sangTong, sil.sangRx] },
      { kind: '질병', vals: [sil.jilIn, sil.jilTong, sil.jilRx] }
    ].filter(function (r) { return r.vals.some(function (v) { return !!v; }); });
    var rowH = 94, rowGap = 6, kindW = 88;
    var valsH = rows.length ? rows.length * rowH + (rows.length - 1) * rowGap : 0;
    var extraH = sil.bigyeol.length ? 76 : 0;
    var topContentH = Math.max(valsH + extraH, 150);

    /* 안내표(1~5세대) 줄 높이 미리 재기 */
    var gTextW = innerW - 44;
    var gLayout = SILSON_GUIDE.map(function (g) {
      ctx.font = '900 34px ' + F_KR;
      var linesMain = wrapLines(ctx, g.main, gTextW, 3);
      ctx.font = '800 27px ' + F_KR;
      var linesSub = g.sub ? wrapLines(ctx, g.sub, gTextW, 2) : [];
      ctx.font = '800 25px ' + F_KR;
      var linesExtra = g.extra ? wrapLines(ctx, g.extra, gTextW, 2) : [];
      var h = 14 + 50 + linesMain.length * 46 + (linesSub.length ? 4 + linesSub.length * 36 : 0) +
              (linesExtra.length ? linesExtra.length * 34 : 0) + 12;
      return { g: g, on: gens.indexOf(g.gen) >= 0, main: linesMain, sub: linesSub, extra: linesExtra, h: h };
    });
    var guideHeadH = 52, guideNoteH = 52, guideGap = 8;
    var guideH = 14 + guideHeadH + gLayout.reduce(function (a, r) { return a + r.h + guideGap; }, 0) + guideNoteH;
    var dividerGap = 20;
    var cardH = padIn + topContentH + dividerGap + guideH + padIn;
    cardBg(ctx, cardX, top, cardW, cardH, PC.card, 30);

    /* 왼쪽 실손 뱃지 + 세대 배지 */
    var bx = innerX, by = top + padIn, bw = badgeW, bh = topContentH;
    var g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, PC.silA);
    g.addColorStop(1, PC.silB);
    rr(ctx, bx, by, bw, bh, 26);
    ctx.fillStyle = g; ctx.fill();
    ctx.textAlign = 'center';
    var hasGen = !!sil.gen;
    var genPillH = 40;
    var genY = by + bh - 14 - genPillH;
    ctx.font = '900 58px ' + F_KR;
    ctx.fillStyle = PC.silInk;
    ctx.fillText('실손', bx + bw / 2, hasGen ? (by + genY) / 2 + 2 : by + bh / 2 + 2);
    if (hasGen) {
      var gen = sil.gen;
      var genSize = fitSize(ctx, gen, 800, bw - 28, 24, 15);
      ctx.font = '800 ' + genSize + 'px ' + F_KR;
      var gw = Math.min(bw - 16, ctx.measureText(gen).width + 30), gh = genPillH;
      var gx = bx + bw / 2 - gw / 2, gy = by + bh - 14 - genPillH;
      rr(ctx, gx, gy, gw, gh, 20);
      ctx.fillStyle = PC.genBg; ctx.fill();
      ctx.fillStyle = PC.genInk;
      ctx.textAlign = 'center';
      ctx.fillText(gen, bx + bw / 2, gy + gh / 2 + 1);
    }

    /* 값 줄 */
    if (rows.length) {
      var colAreaX = rightX + kindW + 8;
      var colW = (rightX + rightW - colAreaX) / 3;
      rows.forEach(function (r, ri) {
        var ry = top + padIn + ri * (rowH + rowGap);
        if (ri > 0) {
          ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(rightX, ry - rowGap / 2); ctx.lineTo(rightX + rightW, ry - rowGap / 2); ctx.stroke();
        }
        ctx.font = '900 34px ' + F_KR;
        rr(ctx, rightX, ry + rowH / 2 - 26, 80, 52, 18);
        ctx.fillStyle = PC.peach; ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = PC.brandDeep;
        ctx.fillText(r.kind, rightX + 40, ry + rowH / 2 + 1);
        for (var ci = 0; ci < 3; ci++) {
          var cx = colAreaX + ci * colW + colW / 2;
          if (ci > 0) {
            ctx.strokeStyle = PC.line; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(colAreaX + ci * colW, ry + 10);
            ctx.lineTo(colAreaX + ci * colW, ry + rowH - 10);
            ctx.stroke();
          }
          ctx.textAlign = 'center';
          ctx.font = '800 27px ' + F_KR;
          ctx.fillStyle = PC.sub;
          ctx.fillText(colLabels[ci], cx, ry + 24);
          var val = r.vals[ci] || '-';
          var vs = fitSize(ctx, val, 900, colW - 22, 48, 24);
          ctx.font = '900 ' + vs + 'px ' + F_KR;
          ctx.fillStyle = val === '-' ? PC.sub : PC.brandDeep;
          ctx.fillText(val, cx, ry + rowH - 26);
        }
      });
    }

    /* 아랫줄 칩 — 3대 비급여(도수 · 주사 · MRI) */
    if (sil.bigyeol.length) {
      var chipY = top + padIn + valsH + (rows.length ? 12 : 0);
      var chipH = 64;
      var cx0 = rightX;
      sil.bigyeol.forEach(function (b) {
        ctx.font = '800 30px ' + F_KR;
        var lw = ctx.measureText(b.label).width;
        ctx.font = '900 36px ' + F_KR;
        var vw = ctx.measureText(b.amt).width;
        var chipW = 26 + lw + 12 + vw + 26;
        if (cx0 + chipW > rightX + rightW) return;
        rr(ctx, cx0, chipY, chipW, chipH, 20);
        ctx.fillStyle = PC.peachSoft; ctx.fill();
        ctx.strokeStyle = PC.chipLine; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'left';
        ctx.font = '800 30px ' + F_KR; ctx.fillStyle = PC.sub;
        ctx.fillText(b.label, cx0 + 26, chipY + chipH / 2 + 1);
        ctx.font = '900 36px ' + F_KR; ctx.fillStyle = PC.brandDeep;
        ctx.fillText(b.amt, cx0 + 26 + lw + 12, chipY + chipH / 2 + 1);
        cx0 += chipW + 14;
      });
    }

    /* 구분선 */
    var gy = top + padIn + topContentH + dividerGap;
    ctx.strokeStyle = PC.line; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(innerX, gy - dividerGap / 2); ctx.lineTo(innerX + innerW, gy - dividerGap / 2); ctx.stroke();

    /* 안내표 제목 */
    ctx.textAlign = 'left';
    ctx.font = '900 38px ' + F_KR;
    ctx.fillStyle = PC.ink;
    ctx.fillText('실손 1~5세대 통원(외래) · 약제비(처방조제) 기준', innerX, gy + 22);
    gy += 14 + guideHeadH;

    gLayout.forEach(function (r) {
      var x = innerX, w = innerW, h = r.h;
      rr(ctx, x, gy, w, h, 22);
      ctx.fillStyle = r.on ? PC.gold : PC.subcard; ctx.fill();
      ctx.strokeStyle = r.on ? PC.brand : PC.boxLine;
      ctx.lineWidth = r.on ? 4 : 2; ctx.stroke();

      /* 첫 줄: 세대 알약 · 기간 · 약관 구분 · 내 계약 배지 */
      var ty = gy + 14 + 25;
      ctx.font = '900 30px ' + F_KR;
      var genT = r.g.gen;
      var tw = ctx.measureText(genT).width + 40;
      rr(ctx, x + 22, ty - 23, tw, 46, 18);
      ctx.fillStyle = r.on ? PC.brandDeep : PC.peach; ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = r.on ? PC.silInk : PC.brandDeep;
      ctx.fillText(genT, x + 22 + tw / 2, ty + 1);
      ctx.textAlign = 'left';
      ctx.font = '800 27px ' + F_KR;
      ctx.fillStyle = PC.sub;
      var metaT = r.g.span + ' · ' + r.g.memo;
      ctx.fillText(metaT, x + 22 + tw + 16, ty + 1);
      if (r.on) {
        ctx.font = '900 26px ' + F_KR;
        var badgeT = '✔ 내 계약 세대';
        var bw2 = ctx.measureText(badgeT).width + 32;
        rr(ctx, x + w - 22 - bw2, ty - 21, bw2, 42, 21);
        ctx.fillStyle = PC.brandDeep; ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = PC.silInk;
        ctx.fillText(badgeT, x + w - 22 - bw2 / 2, ty + 1);
        ctx.textAlign = 'left';
      }

      var yy = gy + 14 + 50;
      ctx.font = '900 34px ' + F_KR;
      ctx.fillStyle = r.on ? PC.brandDeep : PC.ink;
      r.main.forEach(function (ln, i) { ctx.fillText(ln, x + 22, yy + i * 46 + 23); });
      yy += r.main.length * 46;
      if (r.sub.length) {
        yy += 4;
        ctx.font = '800 27px ' + F_KR;
        ctx.fillStyle = PC.ink2;
        r.sub.forEach(function (ln, i) { ctx.fillText(ln, x + 22, yy + i * 36 + 18); });
        yy += r.sub.length * 36;
      }
      if (r.extra.length) {
        ctx.font = '800 25px ' + F_KR;
        ctx.fillStyle = PC.sub;
        r.extra.forEach(function (ln, i) { ctx.fillText(ln, x + 22, yy + i * 34 + 17); });
        yy += r.extra.length * 34;
      }
      gy += h + guideGap;
    });

    ctx.textAlign = 'left';
    ctx.font = '800 26px ' + F_KR;
    ctx.fillStyle = PC.sub;
    ctx.fillText(SILSON_GUIDE_NOTE, innerX + 4, gy + 24);

    return cardH;
  }

  /* ── 카드 1 · 진단 (암 · 뇌 · 심) ──────────────── */
  function drawDiagRow(ctx, x, y, w, it, max) {
    var cy = y + 24;
    ctx.font = '900 42px ' + F_KR;
    var amtW = ctx.measureText(it.amountText).width;
    var avail = w - amtW - 14;
    var nm = fitLine(ctx, it.disp, 900, avail, 34, 24);
    ctx.textAlign = 'left';
    ctx.font = '900 ' + nm.size + 'px ' + F_KR;
    ctx.fillStyle = PC.ink;
    ctx.fillText(nm.text, x, cy);

    ctx.textAlign = 'right';
    ctx.font = '900 42px ' + F_KR;
    ctx.fillStyle = PC.brandDeep;
    ctx.fillText(it.amountText, x + w, cy);

    var barY = y + 52;
    if (it.relNote) {
      var rl = fitLine(ctx, '(' + it.relNote + ')', 700, w, 27, 22);
      ctx.textAlign = 'left';
      ctx.font = '700 ' + rl.size + 'px ' + F_KR;
      ctx.fillStyle = PC.sub;
      ctx.fillText(rl.text, x, y + 60);
      barY = y + 86;
    }
    var bh = 13;
    rr(ctx, x, barY, w, bh, bh / 2);
    ctx.fillStyle = PC.barBg; ctx.fill();
    var frac = max > 0 ? Math.min(1, (it.total || 0) / max) : 0;
    if (frac > 0) {
      var fw = Math.max(bh, w * frac);
      var g = ctx.createLinearGradient(x, 0, x + fw, 0);
      g.addColorStop(0, PC.barA);
      g.addColorStop(1, PC.barB);
      rr(ctx, x, barY, fw, bh, bh / 2);
      ctx.fillStyle = g; ctx.fill();
    }
    var rowH = it.relNote ? 120 : 86;
    ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + rowH - 1); ctx.lineTo(x + w, y + rowH - 1); ctx.stroke();
  }

  function drawDiagCard(ctx, top, cols) {
    var colGap = 26;
    var n = cols.length;
    var colW = (INNER_W - colGap * (n - 1)) / n;
    var headH = 58;
    cols.forEach(function (col) {
      col.items.forEach(function (it) { it.disp = dashLabelOf(it); });
      col.rowsH = col.items.reduce(function (a, it) { return a + (it.relNote ? 120 : 86); }, 0);
      col.contentH = headH + 14 + col.rowsH;
    });
    var contentH = Math.max.apply(null, cols.map(function (c) { return c.contentH; }));
    var cardH = CARD_PAD * 2 + contentH;
    cardBg(ctx, CARD_X, top, CARD_W, cardH);

    cols.forEach(function (col, i) {
      var x = INNER_X + i * (colW + colGap);
      if (i > 0) {
        ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - colGap / 2, top + CARD_PAD + 4);
        ctx.lineTo(x - colGap / 2, top + cardH - CARD_PAD - 4);
        ctx.stroke();
      }
      colHead(ctx, x, top + CARD_PAD, colW, col.label, '', 42, headH);
      var ry = top + CARD_PAD + headH + 14;
      var max = col.items.reduce(function (a, it) { return Math.max(a, it.total || 0); }, 0) || 1;
      col.items.forEach(function (it) {
        drawDiagRow(ctx, x, ry, colW, it, max);
        ry += (it.relNote ? 120 : 86);
      });
    });
    return cardH;
  }

  /* ── 카드 2 · 치료 (수술비 | 치료비) ───────────── */
  function drawTreatCard(ctx, top, surgeryItems, treatItems) {
    var colGap = 26;
    var wS = Math.round((INNER_W - colGap) * 0.40);
    var wT = INNER_W - colGap - wS;
    var headH = 58;

    var sPlans = surgeryItems.map(function (it) {
      return rowPlan(ctx, it.label, it.amountText, wS, { amtFont: 42, size: 34, minSize: 26, h: 66, maxLines: 1 });
    });
    var tPlans = treatItems.map(function (it) {
      return rowPlan(ctx, it.label, it.amountText, wT, { amtFont: 38, size: 32, minSize: 24, h: 60, maxLines: 2, wrapSize: 26 });
    });
    function sumPlans(plans) { return plans.reduce(function (a, p) { return a + p.h + 4; }, 0); }
    var sRowsH = sumPlans(sPlans), tRowsH = sumPlans(tPlans);
    var contentH = headH + 16 + Math.max(sRowsH, tRowsH, 66);
    var cardH = CARD_PAD * 2 + contentH;
    cardBg(ctx, CARD_X, top, CARD_W, cardH);

    colHead(ctx, INNER_X, top + CARD_PAD, wS, '수술비', '(반복 지급)', 38, headH);
    colHead(ctx, INNER_X + wS + colGap, top + CARD_PAD, wT, '치료비', '', 38, headH);

    var sepx = INNER_X + wS + colGap / 2;
    ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sepx, top + CARD_PAD + 4);
    ctx.lineTo(sepx, top + cardH - CARD_PAD - 4);
    ctx.stroke();

    var ry = top + CARD_PAD + headH + 16;
    sPlans.forEach(function (p, i) {
      drawRowPlan(ctx, INNER_X, ry, wS, p, surgeryItems[i].amountText, { amtFont: 42 });
      ry += p.h + 4;
    });
    ry = top + CARD_PAD + headH + 16;
    tPlans.forEach(function (p, i) {
      drawRowPlan(ctx, INNER_X + wS + colGap, ry, wT, p, treatItems[i].amountText, { amtFont: 38 });
      ry += p.h + 4;
    });
    return cardH;
  }

  /* ── 카드 3 · 간병·입원 (입원일당 | 간병인 | 상해·사망) ── */
  function drawCareCard(ctx, top, cols) {
    var colGap = 20;
    var n = cols.length;
    var totalW = cols.reduce(function (a, c) { return a + c.w; }, 0);
    var avail = INNER_W - colGap * (n - 1);
    var boxPad = 22, headH = 54;

    cols.forEach(function (c) {
      c.bw = Math.round(avail * c.w / totalW);
      c.rowW = c.bw - boxPad * 2;
      c.plans = c.items.map(function (it) {
        if (c.stacked) {
          return {
            nm: fitLine(ctx, it.label, 800, c.rowW, 29, 20),
            vs: fitSize(ctx, it.amountText, 900, c.rowW, 46, 26),
            h: 100
          };
        }
        return rowPlan(ctx, it.label, it.amountText, c.rowW, { amtFont: 40, size: 32, minSize: 24, h: 62, maxLines: 2, wrapSize: 26 });
      });
      c.rowsH = c.plans.reduce(function (a, p) { return a + p.h + (c.stacked ? 0 : 4); }, 0);
      c.contentH = boxPad * 2 + headH + (c.note ? 34 : 0) + 6 + c.rowsH;
    });
    var boxH = Math.max.apply(null, cols.map(function (c) { return c.contentH; }));
    var cardH = CARD_PAD * 2 + boxH;
    cardBg(ctx, CARD_X, top, CARD_W, cardH);

    var bx = INNER_X;
    cols.forEach(function (c) {
      var by = top + CARD_PAD;
      rr(ctx, bx, by, c.bw, boxH, 24);
      ctx.fillStyle = PC.subcard; ctx.fill();
      ctx.strokeStyle = PC.boxLine; ctx.lineWidth = 2; ctx.stroke();

      var hx = bx + boxPad, hy = by + boxPad;
      ctx.textAlign = 'left';
      ctx.font = '900 36px ' + F_KR;
      var tw = ctx.measureText(c.label).width;
      var pw = Math.min(c.rowW, tw + 40);
      rr(ctx, hx, hy, pw, headH, 18);
      ctx.fillStyle = PC.peach; ctx.fill();
      ctx.fillStyle = PC.brandDeep;
      ctx.fillText(c.label, hx + 20, hy + headH / 2 + 1);

      var ry = hy + headH + 6;
      if (c.note) {
        var nl = fitLine(ctx, c.note, 800, c.rowW, 24, 18);
        ctx.font = '800 ' + nl.size + 'px ' + F_KR;
        ctx.fillStyle = PC.sub;
        ctx.fillText(nl.text, hx, ry + 14);
        ry += 34;
      }
      c.plans.forEach(function (p, i) {
        var it = c.items[i];
        if (c.stacked) {
          ctx.textAlign = 'left';
          ctx.font = '800 ' + p.nm.size + 'px ' + F_KR;
          ctx.fillStyle = PC.ink2;
          ctx.fillText(p.nm.text, hx, ry + 26);
          ctx.textAlign = 'right';
          ctx.font = '900 ' + p.vs + 'px ' + F_KR;
          ctx.fillStyle = PC.brandDeep;
          ctx.fillText(it.amountText, hx + c.rowW, ry + 70);
          ctx.strokeStyle = PC.hair; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(hx, ry + p.h - 1); ctx.lineTo(hx + c.rowW, ry + p.h - 1); ctx.stroke();
          ry += p.h;
        } else {
          drawRowPlan(ctx, hx, ry, c.rowW, p, it.amountText, { amtFont: 40 });
          ry += p.h + 4;
        }
      });
      bx += c.bw + colGap;
    });
    return cardH;
  }

  /* ── 2열 상세 그리드 (상해·골절·생활 상세 / 그 밖의 특약) ── */
  function gridRows(ctx, items, cellW) {
    var plans = items.map(function (it) {
      return rowPlan(ctx, it.label, it.amountText, cellW, { amtFont: 34, size: 28, minSize: 22, h: 60, maxLines: 2, wrapSize: 24 });
    });
    var pairs = [];
    for (var i = 0; i < plans.length; i += 2) {
      pairs.push(Math.max(plans[i].h, plans[i + 1] ? plans[i + 1].h : 0) + 4);
    }
    return { plans: plans, pairs: pairs, total: pairs.reduce(function (a, b) { return a + b; }, 0) };
  }

  function drawGridRows(ctx, x, y, cellW, gap, items, gr) {
    var ry = y;
    for (var i = 0; i < gr.plans.length; i += 2) {
      var hRow = gr.pairs[i / 2];
      for (var k = 0; k < 2; k++) {
        var idx = i + k;
        if (idx >= gr.plans.length) break;
        drawRowPlan(ctx, x + k * (cellW + gap), ry, cellW, gr.plans[idx], items[idx].amountText, { hair: true });
      }
      ry += hRow;
    }
  }

  /* ── 카드 4 · 생활·운전자 (+ 상해·골절·생활 상세) ── */
  function drawLifeCard(ctx, top, mainItems, detailItems) {
    var cellGap = 16, cellH = 104;
    var cellW = (INNER_W - cellGap * 2) / 3;
    var mainRows = Math.ceil(mainItems.length / 3);
    var mainH = mainRows ? mainRows * cellH + (mainRows - 1) * cellGap : 0;

    var subPad = 24, dGap = 20;
    var dCellW = (INNER_W - subPad * 2 - dGap) / 2;
    var gr = detailItems.length ? gridRows(ctx, detailItems, dCellW) : null;
    var subH = detailItems.length ? (subPad * 2 + 58 + gr.total) : 0;
    var contentH = mainH + (mainH && subH ? 22 : 0) + subH;
    var cardH = CARD_PAD * 2 + contentH;
    cardBg(ctx, CARD_X, top, CARD_W, cardH);

    var y0 = top + CARD_PAD;
    mainItems.forEach(function (it, i) {
      var r = Math.floor(i / 3), c = i % 3;
      var x = INNER_X + c * (cellW + cellGap);
      var cy = y0 + r * (cellH + cellGap);
      rr(ctx, x, cy, cellW, cellH, 20);
      ctx.fillStyle = PC.cellBg; ctx.fill();
      ctx.strokeStyle = PC.boxLine; ctx.lineWidth = 2; ctx.stroke();
      var nm = fitLine(ctx, it.label, 800, cellW - 36, 28, 20);
      ctx.textAlign = 'left';
      ctx.font = '800 ' + nm.size + 'px ' + F_KR;
      ctx.fillStyle = PC.ink2;
      ctx.fillText(nm.text, x + 18, cy + 34);
      var vs = fitSize(ctx, it.amountText, 900, cellW - 36, 42, 26);
      ctx.font = '900 ' + vs + 'px ' + F_KR;
      ctx.fillStyle = PC.brandDeep;
      ctx.fillText(it.amountText, x + 18, cy + 76);
    });

    if (detailItems.length) {
      var sy = y0 + mainH + (mainH ? 22 : 0);
      rr(ctx, INNER_X, sy, INNER_W, subH, 24);
      ctx.fillStyle = PC.subBg; ctx.fill();
      ctx.strokeStyle = PC.boxLine; ctx.lineWidth = 2; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 38px ' + F_KR;
      ctx.fillStyle = PC.ink;
      ctx.fillText('상해 · 골절 · 생활 상세', INNER_X + subPad, sy + subPad + 22);
      drawCountPill(ctx, INNER_X + INNER_W - subPad, sy + subPad + 1, detailItems.length + '개 항목', 26, 44);

      drawGridRows(ctx, INNER_X + subPad, sy + subPad + 58, dCellW, dGap, detailItems, gr);
    }
    return cardH;
  }

  /* 그 밖에 가입한 특약 — 치료비로 못 담은 특약 (실제 PDF에서만 표시) */
  function drawExtraCard(ctx, top, items) {
    var subPad = 24, dGap = 20;
    var dCellW = (INNER_W - subPad * 2 - dGap) / 2;
    var gr = gridRows(ctx, items, dCellW);
    var cardH = subPad * 2 + 58 + gr.total;
    cardBg(ctx, CARD_X, top, CARD_W, cardH);

    ctx.textAlign = 'left';
    ctx.font = '900 38px ' + F_KR;
    ctx.fillStyle = PC.ink;
    ctx.fillText('그 밖에 가입한 특약', INNER_X + subPad, top + subPad + 22);
    drawCountPill(ctx, INNER_X + INNER_W - subPad, top + subPad + 1, items.length + '개 특약', 26, 44);

    drawGridRows(ctx, INNER_X + subPad, top + subPad + 58, dCellW, dGap, items, gr);
    return cardH;
  }

  /* ── 왼쪽 세로 흐름 축 (↓) ─────────────────────── */
  function drawArrow(ctx, cx, y0, y1) {
    if (y1 - y0 < 30) return;
    var head = 22, hw = 15;
    ctx.strokeStyle = PC.arrowA; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, y0 + 10);
    ctx.lineTo(cx, y1 - head - 4);
    ctx.stroke();
    ctx.fillStyle = PC.arrowB;
    ctx.beginPath();
    ctx.moveTo(cx, y1 - 2);
    ctx.lineTo(cx - hw, y1 - head - 2);
    ctx.lineTo(cx + hw, y1 - head - 2);
    ctx.closePath(); ctx.fill();
  }

  function nodeHeight(r) {
    if (r.lines.length > 1) return r.sub ? 152 : 126;
    return r.sub ? 112 : 96;
  }

  function drawNode(ctx, x, y, w, h, lines, sub) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, PC.nodeA);
    g.addColorStop(1, PC.nodeB);
    ctx.save();
    ctx.shadowColor = PC.nodeShadow;
    ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    rr(ctx, x, y, w, h, 26);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = PC.silInk;
    if (lines.length === 1) {
      ctx.font = '900 52px ' + F_KR;
      ctx.fillText(lines[0], x + w / 2, sub ? y + h * 0.40 : y + h / 2 + 1);
      if (sub) {
        var sl = fitLine(ctx, sub, 800, w - 22, 24, 16);
        ctx.font = '800 ' + sl.size + 'px ' + F_KR;
        ctx.fillStyle = PC.nodeSub;
        ctx.fillText(sl.text, x + w / 2, y + h - 26);
      }
    } else {
      ctx.font = '900 46px ' + F_KR;
      var start = sub ? y + 24 : y + (h - lines.length * 50) / 2 + 25;
      lines.forEach(function (ln, i) { ctx.fillText(ln, x + w / 2, start + i * 50); });
      if (sub) {
        var sl2 = fitLine(ctx, sub, 800, w - 22, 22, 14);
        ctx.font = '800 ' + sl2.size + 'px ' + F_KR;
        ctx.fillStyle = PC.nodeSub;
        ctx.fillText(sl2.text, x + w / 2, y + h - 22);
      }
    }
  }

  function drawAxis(ctx, rects, silBottom) {
    rects.forEach(function (r) {
      r.nodeH = nodeHeight(r);
      r.cy = r.top + 84;
      r.ny = r.cy - r.nodeH / 2;
    });
    if (!rects.length) return;
    if (silBottom > 0) drawArrow(ctx, AXIS_CX, silBottom, rects[0].ny - 2);
    rects.forEach(function (r, i) {
      drawNode(ctx, PPAD, r.ny, AXIS_W, r.nodeH, r.lines, r.sub);
      if (i < rects.length - 1) drawArrow(ctx, AXIS_CX, r.ny + r.nodeH + 10, rects[i + 1].ny - 4);
    });
  }

  /* ── 맨 아래 안내 띠 (개인 명판 없이 약관 안내만) ── */
  function drawFooter(ctx, top) {
    var h = 120;
    var g = ctx.createLinearGradient(0, top, 0, top + h);
    g.addColorStop(0, PC.nameA);
    g.addColorStop(1, PC.nameB);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, PW, h);
    ctx.fillStyle = PC.nameLine;
    ctx.fillRect(0, top, PW, 4);
    ctx.textAlign = 'center';
    ctx.font = '800 34px ' + F_KR;
    ctx.fillStyle = PC.nameNote;
    ctx.fillText('※ 가입 증권·약관 기준으로 최종 확인해 주세요', PW / 2, top + 62);
    return h + 28;
  }

  /* ── 화면 요약 → 대시보드 부품 ─────────────────── */
  function gatherParts(sum) {
    var sec = {};
    sum.sections.forEach(function (s) { sec[s.key] = s; });
    function blockItems(secKey, blKey) {
      var s = sec[secKey];
      if (!s) return [];
      for (var i = 0; i < s.blocks.length; i++) {
        if (s.blocks[i].key === blKey) return s.blocks[i].items.slice();
      }
      return [];
    }
    var cancerAll = blockItems('pillar', 'cancer');
    var brain = blockItems('pillar', 'brain');
    var heart = blockItems('pillar', 'heart');
    var surgery = blockItems('pillar', 'surgery');
    var care = blockItems('pillar', 'care');
    var driver = blockItems('branch', 'driver');
    var daily = blockItems('branch', 'daily');
    var life = blockItems('etc', 'life');
    var more = blockItems('more', 'more');

    /* 1. 진단 — 암(일반암·유사암·고액암), 뇌, 심 */
    var cancerDiag = cancerAll.filter(function (it) { return ['일반암', '유사암', '고액암'].indexOf(it.key) >= 0; });
    var diagCols = [];
    if (cancerDiag.length) diagCols.push({ label: '암', items: cancerDiag });
    if (brain.length) diagCols.push({ label: '뇌', items: brain });
    if (heart.length) diagCols.push({ label: '심', items: heart });

    /* 2. 치료 — 수술비 / 치료비(표적항암 + 치료 관련 특약) */
    var treat = [];
    var treatSeen = {};
    cancerAll.forEach(function (it) {
      if (it.key === '고액(표적)항암치료비') {
        treat.push({ label: it.label, amountText: it.amountText });
        treatSeen[it.label] = 1;
      }
    });
    var treatRe = /치료비|치료보험금|약제|항암|방사선|용해|주요치료/;
    var extrasRest = [];
    more.forEach(function (it) {
      if (treatRe.test(it.label) && !/수술/.test(it.label) && !treatSeen[it.label]) {
        treat.push({ label: it.label, amountText: it.amountText });
        treatSeen[it.label] = 1;
      } else {
        extrasRest.push({ label: it.label, amountText: it.amountText });
      }
    });

    /* 3. 간병·입원 — 입원일당 / 간병인 / 상해·사망 */
    var inDang = [], ganbyeongTmp = [], ganbyeongExtra = [], sanghaeSarmang = [];
    care.forEach(function (it) {
      if (it.key === '질병입원일당') inDang.push({ label: '질병', amountText: it.amountText });
      else if (it.key === '상해입원일당') inDang.push({ label: '상해', amountText: it.amountText });
      else if (it.key === '간병인/간호간병질병일당') ganbyeongTmp.push({ label: '질병', amountText: it.amountText });
      else if (it.key === '간병인/간호간병상해일당') ganbyeongTmp.push({ label: '상해', amountText: it.amountText });
      else ganbyeongExtra.push({ label: it.label, amountText: it.amountText });
    });
    var ganbyeong = ganbyeongTmp.concat(ganbyeongExtra);
    var AM_LIFE = {
      '질병80%미만후유장해': '질병 후유장해',
      '상해80%미만후유장해': '상해 후유장해',
      '질병사망': '질병 사망',
      '상해사망': '상해 사망'
    };
    ['질병80%미만후유장해', '상해80%미만후유장해', '질병사망', '상해사망'].forEach(function (k) {
      var hit = life.filter(function (x) { return x.key === k; })[0];
      if (hit) sanghaeSarmang.push({ label: AM_LIFE[k], amountText: hit.amountText });
    });
    life.forEach(function (it) {
      if (!AM_LIFE[it.key]) sanghaeSarmang.push({ label: it.label, amountText: it.amountText });
    });
    var careCols = [];
    if (inDang.length) careCols.push({ key: '입원일당', label: '입원일당', w: 0.27, items: inDang, stacked: false });
    if (ganbyeong.length) careCols.push({ key: '간병인', label: '간병인', w: 0.41, items: ganbyeong, stacked: false });
    if (sanghaeSarmang.length) careCols.push({ key: '상해·사망', label: '상해·사망', note: '후유장해 80% 미만', w: 0.32, items: sanghaeSarmang, stacked: true });

    /* 4. 생활·운전자 + 상해·골절·생활 상세 */
    var mainItems = [];
    driver.forEach(function (it) { mainItems.push({ label: it.label, amountText: it.amountText }); });
    var detailItems = [];
    daily.forEach(function (it) {
      if (it.detail) detailItems.push({ label: it.label, amountText: it.amountText });
      else mainItems.push({ label: it.label, amountText: it.amountText });
    });

    return {
      diagCols: diagCols,
      surgery: surgery.map(function (it) { return { label: it.label, amountText: it.amountText }; }),
      treatment: treat,
      careCols: careCols,
      mainItems: mainItems,
      detailItems: detailItems,
      extraItems: extrasRest
    };
  }

  function drawPoster(ctx) {
    var model = state.model, sum = state.sum;
    var meta = model.meta || {};
    state.posterBreaks = [];
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PC.bg;
    ctx.fillRect(0, 0, PW, ctx.canvas.height);

    var y = drawHeader(ctx, meta, sum.stats);

    /* 맨 위 실손 요약 바 */
    var sil = collectSilson(sum);
    var silH = sil ? drawSilson(ctx, y, sil) : -1;
    var silBottom = silH > 0 ? y + silH : -1;
    if (silH > 0) state.posterBreaks.push(y + silH);
    y += (silH > 0 ? silH : 0) + 30;

    var parts = gatherParts(sum);
    var rects = [];

    if (parts.diagCols.length) {
      var h1 = drawDiagCard(ctx, y, parts.diagCols);
      rects.push({ top: y, bottom: y + h1, lines: ['진단'], sub: '최초 1회' });
      state.posterBreaks.push(y + h1);
      y += h1 + CARD_GAP;
    }
    if (parts.surgery.length || parts.treatment.length) {
      var h2 = drawTreatCard(ctx, y, parts.surgery, parts.treatment);
      rects.push({ top: y, bottom: y + h2, lines: ['치료'], sub: '수술 · 치료비' });
      state.posterBreaks.push(y + h2);
      y += h2 + CARD_GAP;
    }
    if (parts.careCols.length) {
      var h3 = drawCareCard(ctx, y, parts.careCols);
      rects.push({ top: y, bottom: y + h3, lines: ['간병', '입원'], sub: '' });
      state.posterBreaks.push(y + h3);
      y += h3 + CARD_GAP;
    }
    if (parts.mainItems.length || parts.detailItems.length) {
      var h4 = drawLifeCard(ctx, y, parts.mainItems, parts.detailItems);
      rects.push({ top: y, bottom: y + h4, lines: ['생활', '운전자'], sub: '' });
      state.posterBreaks.push(y + h4);
      y += h4 + CARD_GAP;
    }
    if (parts.extraItems.length) {
      var h5 = drawExtraCard(ctx, y, parts.extraItems);
      state.posterBreaks.push(y + h5);
      y += h5 + CARD_GAP;
    }

    /* 왼쪽 세로 흐름 축 — 실손 → 진단 → 치료 → 간병·입원 → 생활·운전자 */
    drawAxis(ctx, rects, silBottom);

    /* 맨 아래 안내 띠 */
    y = y - CARD_GAP + 44;
    y += drawFooter(ctx, y);
    state.posterBreaks.push(y);
    return y;
  }

  function posterFileName() {
    var meta = (state.model && state.model.meta) || {};
    var nm = String(meta.name || '고객').replace(/[\\/:*?"<>|\s]/g, '');
    var dt = (meta.baseDate || todayStr()).replace(/[^0-9]/g, '');
    return '보장한장요약_' + nm + '_' + dt + '.png';
  }

  function buildPosterCanvas() {
    var tmp = document.createElement('canvas');
    tmp.width = PW;
    tmp.height = 9000;
    var ctx = tmp.getContext('2d');
    var used = drawPoster(ctx);
    if (used > tmp.height) {
      tmp = document.createElement('canvas');
      tmp.width = PW;
      tmp.height = Math.ceil(used) + 40;
      ctx = tmp.getContext('2d');
      used = drawPoster(ctx);
    }
    var out = document.createElement('canvas');
    out.width = PW;
    out.height = Math.min(Math.ceil(used), tmp.height);
    out.getContext('2d').drawImage(tmp, 0, 0);
    return out;
  }

  function openPosterModal(url, fname) {
    id('posterImg').src = url;
    id('posterSave').href = url;
    id('posterSave').download = fname;
    id('posterModal').hidden = false;
    syncModalOpen();
  }
  function closePosterModal() {
    id('posterModal').hidden = true;
    syncModalOpen();
  }

  /* data: URL · blob: URL을 <a download>로 바로 내려받기 */
  function triggerDownload(url, fname) {
    var a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 1500);
  }

  function savePoster() {
    if (!state.model || !state.sum) return;
    var canvas;
    try {
      canvas = buildPosterCanvas();
    } catch (e) {
      console.error(e);
      toast('이미지를 만들지 못했습니다. 다시 한 번 눌러 주세요.');
      return;
    }
    var url = canvas.toDataURL('image/png');
    var fname = posterFileName();
    state.posterUrl = url;
    state.posterName = fname;

    /* 휴대폰에서는 저장 시트가, PC에서는 파일 내려받기가 바로 뜹니다 */
    try { triggerDownload(url, fname); } catch (e) { /* 미리보기 모달에서 길게 눌러 저장하면 됩니다 */ }

    openPosterModal(url, fname);
  }

  /* ── PDF로 저장 (100% 기기 안 · 외부 전송 0) ─────────
     한 장 요약표 캔버스를 A4 비율로 나눠 JPEG로 담고, 아주 작은 PDF 파일을
     직접 만들어 data:application/pdf 로 내려받습니다. 네트워크 요청 없음. */
  function b64ToBytes(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function bytesToB64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }

  function makePdfBytes(jpegs, pw, ph) {
    var enc = new TextEncoder();
    var parts = [], total = 0;
    function add(u8) { parts.push(u8); total += u8.length; }
    function addStr(s) { add(enc.encode(s)); }

    /* %PDF-1.4 + 이진 주석 줄 */
    add(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    var n = jpegs.length;
    var offsets = [];
    function beginObj(idn) { offsets[idn] = total; addStr(idn + ' 0 obj\n'); }
    function endObj() { addStr('\nendobj\n'); }

    var pageIds = [], contIds = [], imgIds = [];
    for (var i = 0; i < n; i++) { pageIds.push(3 + i * 3); contIds.push(4 + i * 3); imgIds.push(5 + i * 3); }

    beginObj(1);
    addStr('<< /Type /Catalog /Pages 2 0 R >>');
    endObj();

    beginObj(2);
    addStr('<< /Type /Pages /Kids [' + pageIds.map(function (x) { return x + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>');
    endObj();

    for (var i = 0; i < n; i++) {
      var jp = jpegs[i];
      beginObj(pageIds[i]);
      addStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] ' +
        '/Resources << /XObject << /Im0 ' + imgIds[i] + ' 0 R >> /ProcSet [/PDF /ImageC] >> ' +
        '/Contents ' + contIds[i] + ' 0 R >>');
      endObj();

      var cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
      beginObj(contIds[i]);
      addStr('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      endObj();

      beginObj(imgIds[i]);
      addStr('<< /Type /XObject /Subtype /Image /Width ' + jp.w + ' /Height ' + jp.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp.bytes.length + ' >>\nstream\n');
      add(jp.bytes);
      addStr('\nendstream');
      endObj();
    }

    var maxId = 2 + n * 3;
    var xref = total;
    var x = 'xref\n0 ' + (maxId + 1) + '\n0000000000 65535 f \n';
    for (var k = 1; k <= maxId; k++) {
      x += ('0000000000' + offsets[k]).slice(-10) + ' 00000 n \n';
    }
    x += 'trailer\n<< /Size ' + (maxId + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    addStr(x);

    var out = new Uint8Array(total), p = 0;
    for (var q = 0; q < parts.length; q++) { out.set(parts[q], p); p += parts[q].length; }
    return out;
  }

  /* A4 한 장 비율(1440×2037)로 나누되, 카드 경계(posterBreaks)에서 끊어 깔끔하게 */
  function posterSlices(canvas) {
    var pageH = Math.round(canvas.width * 297 / 210);
    var H = canvas.height;
    var breaks = (state.posterBreaks || []).slice().sort(function (a, b) { return a - b; });
    var out = [], y = 0, guard = 0;
    while (y < H - 1 && guard++ < 40) {
      if (H - y <= pageH) { out.push({ y0: y, y1: H }); break; }
      var limit = y + pageH, pick = 0;
      for (var i = 0; i < breaks.length; i++) {
        var b = breaks[i];
        if (b > y + pageH * 0.45 && b <= limit) pick = b;
      }
      if (!(pick > y)) pick = limit;
      pick = Math.min(pick, H);
      out.push({ y0: y, y1: pick });
      y = pick;
    }
    return out;
  }

  function buildPdfBundle() {
    var canvas = buildPosterCanvas();
    var pageH = Math.round(canvas.width * 297 / 210);
    var slices = posterSlices(canvas);
    var jpegs = [], preview = '';
    slices.forEach(function (s) {
      var pc = document.createElement('canvas');
      pc.width = canvas.width;
      pc.height = pageH;
      var cx = pc.getContext('2d');
      cx.fillStyle = PC.bg;
      cx.fillRect(0, 0, pc.width, pc.height);
      cx.drawImage(canvas, 0, s.y0, canvas.width, s.y1 - s.y0, 0, 0, canvas.width, s.y1 - s.y0);
      var jpg = pc.toDataURL('image/jpeg', 0.92);
      if (!preview) preview = jpg;
      jpegs.push({ bytes: b64ToBytes(jpg.slice(jpg.indexOf(',') + 1)), w: pc.width, h: pc.height });
    });
    var bytes = makePdfBytes(jpegs, 595.28, 841.89);
    return { url: 'data:application/pdf;base64,' + bytesToB64(bytes), pages: jpegs.length, preview: preview, size: bytes.length };
  }

  function openPdfModal(bundle) {
    id('pdfSave').href = bundle.url;
    id('pdfSave').download = state.pdfName;
    id('pdfModalHint').innerHTML = 'A4 용지 <b>' + bundle.pages + '장</b> 분량입니다. 저장이 안 되면 아래 <b>PDF 다시 저장</b>을 눌러 주세요.';
    id('pdfPreview').src = bundle.preview;
    id('pdfModal').hidden = false;
    syncModalOpen();
  }

  function savePDF() {
    if (!state.model || !state.sum) return;
    var bundle;
    try { bundle = buildPdfBundle(); }
    catch (e) { console.error(e); toast('PDF를 만들지 못했습니다. 다시 한 번 눌러 주세요.'); return; }
    var fname = posterFileName().replace(/\.png$/i, '.pdf');
    state.pdfUrl = bundle.url;
    state.pdfName = fname;
    try { triggerDownload(bundle.url, fname); } catch (e) { /* 모달의 버튼으로 다시 저장 */ }
    openPdfModal(bundle);
  }

  /* ── 인쇄 (A4 @media print) ───────────────────── */
  function contractMetaLine(c) {
    var f = contractFacts(c);
    var bits = ['가입 ' + f.start, '만기 ' + f.end, '월 보험료 ' + f.prem];
    if (f.payState !== '미표기') bits.push(f.payState + (f.payTerm !== '미표기' ? ' (' + f.payTerm + ')' : ''));
    bits.push('납입면제 특약 ' + f.waiver);
    return bits.join(' · ');
  }

  /* 인쇄용 실손 1~5세대 안내표 — 감지된 세대는 강조 */
  function buildPrintGuide() {
    var gens = (state.sum && state.sum.silsonGens) || [];
    var h = '<section class="pr-sec pr-guide"><h2>📋 실손 1~5세대 통원(외래) · 약제비(처방조제) 기준</h2>';
    SILSON_GUIDE.forEach(function (g) {
      var on = gens.indexOf(g.gen) >= 0;
      h += '<div class="pr-grow' + (on ? ' on' : '') + '">' +
        '<div class="pr-gtop"><b>' + esc(g.gen) + '</b><span>' + esc(g.span) + ' · ' + esc(g.memo) + '</span>' +
        (on ? '<em>✔ 내 계약 세대</em>' : '') + '</div>' +
        '<div class="pr-gmain">' + esc(g.main) + '</div>' +
        (g.sub ? '<div class="pr-gsub">' + esc(g.sub) + '</div>' : '') +
        (g.extra ? '<div class="pr-gsub">' + esc(g.extra) + '</div>' : '') +
      '</div>';
    });
    h += '<p class="pr-fine">' + esc(SILSON_GUIDE_NOTE) + '</p></section>';
    return h;
  }

  function buildPrintArea() {
    var meta = state.model.meta || {};
    var st = state.sum.stats;
    var who = [(meta.name || '고객') + ' 님'];
    if (meta.birth) who.push(meta.birth);
    if (meta.age) who.push(meta.age + '세');
    if (meta.gender) who.push(meta.gender);
    who.push('기준일 ' + (meta.baseDate || todayStr()));

    var h = '<div class="pr-head">' +
      '<div class="pr-kicker">KB 보장분석 · 한 장 요약</div>' +
      '<h1>한눈에 보는 내 보장분석</h1>' +
      '<p class="pr-who">' + esc(who.join(' · ')) + '</p>' +
      '<p class="pr-stats">보유 계약 ' + st.contractCount + '건 · 월 보험료 ' + esc(P.fmtWon(st.monthly)) + '원 · 핵심 특약 ' + st.stdCount + '개</p>' +
    '</div>';

    state.sum.sections.forEach(function (sec) {
      h += '<section class="pr-sec"><h2>' + esc(sec.icon + ' ' + sec.title) + '</h2>';
      sec.blocks.forEach(function (bl) {
        var hint = bl.hint || '';
        var head = '';
        if (bl.label) head += esc(bl.label);
        if (hint) head += '<span class="pr-hint">' + esc(hint) + '</span>';
        h += '<div class="pr-block">' + (head ? '<h3>' + head + '</h3>' : '');
        bl.items.forEach(function (it) {
          h += '<div class="pr-row"><span class="pr-name">' + esc(it.label) +
            (it.relNote ? '<span class="pr-rel">(' + esc(it.relNote) + ')</span>' : '') + '</span>' +
            '<span class="pr-amt">' + esc(it.amountText) + '</span></div>';
        });
        h += '</div>';
      });
      h += '</section>';
    });

    h += '<section class="pr-sec pr-ins"><h2>🏢 보험사별 계약</h2>';
    (state.insGroups || []).forEach(function (g) {
      h += '<div class="pr-block"><h3>' + esc(g.name) + '<span class="pr-hint">' + g.contracts.length + '건' +
        (g.prem ? ' · 월 ' + esc(P.fmtWon(g.prem)) + '원' : '') + '</span></h3>';
      g.contracts.forEach(function (c) {
        h += '<div class="pr-cc">' +
          '<div class="pr-cc-prod">' + esc(c.product || '상품명 미표기') + '</div>' +
          '<div class="pr-cc-meta">' + esc(contractMetaLine(c)) + '</div>' +
        '</div>';
      });
      h += '</div>';
    });
    h += '</section>';

    h += buildPrintGuide();

    h += '<p class="pr-fine">※ 표시된 금액은 보장분석지에 적힌 가입금액이며, 실제 보험금 지급 여부·금액은 약관을 따릅니다.</p>';
    id('printArea').innerHTML = h;
  }

  function printSummary() {
    if (!state.model || !state.sum) return;
    try { buildPrintArea(); }
    catch (e) { console.error(e); }
    if (typeof window.print !== 'function') {
      toast('이 화면에서는 인쇄 창을 열 수 없습니다. PDF로 저장을 눌러 주세요.');
      return;
    }
    try {
      toast('인쇄 창이 안 뜨면 PDF로 저장을 눌러 주세요');
      window.print();
    } catch (e) {
      toast('인쇄 창을 열지 못했습니다. PDF로 저장을 눌러 주세요.');
    }
  }

  /* ── 이벤트 연결 ─────────────────────────────── */
  function boot() {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    }
    bindUpload();

    /* 색상 테마 — 저장해 둔 선택으로 시작 */
    state.theme = storedTheme();
    buildThemeChips();
    applyTheme(state.theme);
    var chipsBox = id('themeChips');
    if (chipsBox) chipsBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.tchip') : null;
      if (b) applyTheme(b.getAttribute('data-theme'), true);
    });

    id('btnAnother').addEventListener('click', function () { id('fileInput').click(); });
    id('btnSample2').addEventListener('click', function () { loadSample(); });
    id('btnPoster').addEventListener('click', savePoster);
    id('btnPoster2').addEventListener('click', savePoster);
    id('btnPdf').addEventListener('click', savePDF);
    id('btnPdf2').addEventListener('click', savePDF);
    id('btnPrint').addEventListener('click', printSummary);
    id('btnPrint2').addEventListener('click', printSummary);
    id('btnAll').addEventListener('click', function () { setAllOpen(!state.allOpen); });
    id('tabSimple').addEventListener('click', function () { setView('simple'); });
    id('tabInsurer').addEventListener('click', function () { setView('insurer'); });

    /* 기능 탭: 📋 보장분석 요약 | 🩺 청약 전 고지 체크 */
    id('modeSummary').addEventListener('click', function () { setMode('summary'); });
    id('modeCheck').addEventListener('click', function () { setMode('check'); });
    var chkPanel = id('panelCheck');
    if (chkPanel) chkPanel.addEventListener('click', function (e) {
      var qb = e.target.closest ? e.target.closest('.qbtn') : null;
      if (qb) {
        state.chk.ans[qb.getAttribute('data-q')] = qb.getAttribute('data-v');
        renderCheck();
        return;
      }
      var tb = e.target.closest ? e.target.closest('.tbtn') : null;
      if (tb) { state.chk.timing = tb.getAttribute('data-t'); renderCheck(); return; }
    });
    id('chkCopy').addEventListener('click', function () { copyText(chkText(), '결과를 복사했습니다'); });
    id('chkReset').addEventListener('click', function () {
      state.chk = { ans: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null }, timing: null };
      renderCheck();
      toast('결과를 초기화했습니다');
    });
    renderCheck();
    id('posterClose').addEventListener('click', closePosterModal);
    id('posterModal').addEventListener('click', function (e) { if (e.target === id('posterModal')) closePosterModal(); });
    id('coClose').addEventListener('click', closeCoModal);
    id('coModal').addEventListener('click', function (e) { if (e.target === id('coModal')) closeCoModal(); });
    id('pdfClose').addEventListener('click', closePdfModal);
    id('pdfModal').addEventListener('click', function (e) { if (e.target === id('pdfModal')) closePdfModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeAnyModal(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('cov')) {
        e.preventDefault();
        toggleCov(parseInt(e.target.getAttribute('data-i'), 10), e.target);
      }
    });

    document.addEventListener('click', function (e) {
      var moreBtn = e.target.closest('#btnMore');
      if (moreBtn) { setMoreOpen(!state.moreOpen); return; }
      var chip = e.target.closest('.co-chip');
      if (chip) { openCoModal(chip.getAttribute('data-cid')); return; }
      var cc = e.target.closest('button.cc');
      if (cc) { openCoModal(cc.getAttribute('data-cid')); return; }
      var cov = e.target.closest('.cov');
      if (cov) { toggleCov(parseInt(cov.getAttribute('data-i'), 10), cov); return; }
    });

    /* 검수용 손잡이 */
    window.__bojangOnepage = {
      state: state,
      buildSummary: buildSummary,
      buildPosterCanvas: buildPosterCanvas,
      loadSample: loadSample,
      showModel: showModel,
      setView: setView,
      openCoModal: openCoModal,
      buildPdfBundle: buildPdfBundle,
      buildPrintArea: buildPrintArea,
      applyTheme: applyTheme,
      themes: THEMES,
      guide: SILSON_GUIDE,
      setMode: setMode,
      renderCheck: renderCheck,
      chkEvaluate: chkEvaluate,
      chkText: chkText,
      chkSimpleTypes: chkSimpleTypes,
      chkStatusText: chkStatusText,
      coreCheckRows: coreCheckRows
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
