/* =========================================================
 * 보장분석 자동화 · KB 보장분석 PDF 해석기
 *  - 모든 처리는 브라우저 안에서만 이루어집니다. (서버 전송 없음)
 *  - pdf.js 로 각 페이지의 글자 위치를 읽어 표 구조를 재구성합니다.
 * =======================================================*/
(function (global) {
  'use strict';

  var BASE_W = 595;               // KB 보장분석지는 A4(595x842) 기준
  var LINE_TOL = 4.2;             // 같은 줄로 묶는 세로 오차(px)

  /* ── 표준담보 37개 → 보장나무 분류 ───────────────────── */
  var GROUPS = [
    { key: 'root',   icon: '🌱', title: '뿌리 · 실손의료비',        sub: '병원 갈 때 가장 먼저 쓰는 바닥 보장',
      names: ['상해입원의료비', '상해통원의료비', '상해약제비(처방조제)', '질병입원의료비', '질병통원의료비', '질병약제비(처방조제)', '3대비급여실손'] },
    { key: 'pillar', icon: '🏛️', title: '기둥 · 암 · 뇌 · 심장', sub: '큰 병에 대한 진단비와 수술·치료비',
      names: ['일반암', '유사암', '고액암', '고액(표적)항암치료비', '뇌혈관질환', '뇌졸중', '뇌출혈',
              '허혈성심장질환', '급성심근경색증', '상해수술비', '질병수술비', '암수술비',
              '뇌혈관질환수술비', '허혈성심장질환수술비', '상해입원일당', '질병입원일당'] },
    { key: 'branch', icon: '🌿', title: '가지 · 운전자 · 상해 · 생활', sub: '사고·운전·일상에서 생기는 지출 보장',
      names: ['교통사고처리지원금', '변호사선임비용', '벌금(대인)', '벌금(대물)', '자동차사고부상',
              '골절진단비', '보철치료비', '가족/일상/자녀배상', '화재벌금'] },
    { key: 'etc',    icon: '🌳', title: '그 밖의 담보 · 사망 · 장해 · 간병', sub: '남은 가족과 간병을 위한 보장',
      names: ['상해사망', '질병사망', '상해80%미만후유장해', '질병80%미만후유장해',
              '장기요양간병비', '경증치매진단', '간병인/간호간병상해일당', '간병인/간호간병질병일당'] }
  ];

  var STD_GROUP = {};      // 표준담보명 → 그룹 key
  var STD_SET = {};        // 표준담보명 set
  GROUPS.forEach(function (g) {
    g.names.forEach(function (n) { STD_GROUP[n] = g.key; STD_SET[n] = true; });
  });

  /* 표(matrix·요약표)에 적힌 표준담보 이름을 맞춥니다.
     - 처방·조제·약제가 든 실손 행은 상해·질병약제비(처방조제)로 따로 분리
       (통원(외래) 행과 절대 합치지 않습니다) */
  function canonStdName(name) {
    var raw = String(name || '').trim();
    var s = raw.replace(/\s+/g, '');
    if (STD_SET[s]) return s;
    if (/(처방|조제|약제)/.test(s) && !/(통원|외래|입원)/.test(s)) {
      if (/상해|재해/.test(s)) return '상해약제비(처방조제)';
      if (/질병/.test(s)) return '질병약제비(처방조제)';
    }
    return raw;
  }

  /* 회사 담보명 → 표준담보명 추정 (규칙 순서가 중요) */
  var RULES = [
    [/고액암|5대암|5대고액/, '고액암'],
    [/항암|표적/, '고액(표적)항암치료비'],
    [/유사암|갑상선암|경계성|제자리/, '유사암'],
    [/암수술|암\s*수술/, '암수술비'],
    [/뇌혈관.*수술|뇌출혈.*수술|뇌졸중.*수술/, '뇌혈관질환수술비'],
    [/허혈성.*수술|심장.*수술|심근경색.*수술/, '허혈성심장질환수술비'],
    [/뇌혈관|뇌\s*혈관/, '뇌혈관질환'],
    [/뇌졸중/, '뇌졸중'],
    [/뇌출혈|뇌손상|뇌손상진단/, '뇌출혈'],
    [/허혈성|협심증/, '허혈성심장질환'],
    [/심근경색/, '급성심근경색증'],
    [/일반암|암진단|암\s*진단|(^|[^가-힣])암($|[^가-힣])/, '일반암'],
    [/장기요양|간병비|치매.*요양/, '장기요양간병비'],
    [/경증치매|치매진단|치매/, '경증치매진단'],
    [/간호간병|간병인.*일당/, null], // 상해/질병에 따라 아래에서 결정
    [/질병.*입원일당|질병입원급부/, '질병입원일당'],
    [/상해.*입원일당|재해입원/, '상해입원일당'],
    [/질병.*수술|질병종수술|성인질환수술/, '질병수술비'],
    [/상해.*수술|재해수술|종수술/, '상해수술비'],
    [/교통사고.*(처리지원금|처리지원)/, '교통사고처리지원금'],
    [/변호사/, '변호사선임비용'],
    [/자동차.*부상|자동차부상|교통상해부상/, '자동차사고부상'],
    [/골절/, '골절진단비'],
    [/보철/, '보철치료비'],
    [/배상/, '가족/일상/자녀배상'],
    [/질병.*사망/, '질병사망'],
    [/상해.*사망|재해.*사망|교통재해사망|익사|추락.*사망/, '상해사망'],
    [/질병.*후유장해|질병.*80%/, '질병80%미만후유장해'],
    [/상해.*후유장해|재해.*장해|80%미만/, '상해80%미만후유장해']
  ];

  function guessStandard(name, kind) {
    var s = String(name || '').replace(/\s+/g, ' ');
    if (STD_SET[s]) return s;
    /* 벌금은 대인·대물을 절대 합산하지 않습니다.
       - 화재벌금은 화재벌금으로
       - 대인만 적혀 있으면 벌금(대인), 대물만 적혀 있으면 벌금(대물)
       - 구분이 없거나(예: 과실치사상 벌금) 둘이 섞인 이름은 어떤 표준으로도 묶지 않고('')
         원문 담보명 그대로 따로 보여 줍니다 */
    if (/벌금/.test(s)) {
      if (/화재/.test(s)) return '화재벌금';
      var hasIn = /대인/.test(s), hasMul = /대물/.test(s);
      if (hasIn && !hasMul) return '벌금(대인)';
      if (hasMul && !hasIn) return '벌금(대물)';
      return '';
    }
    /* 실손(의료비) 담보만 입원·통원 의료비·3대비급여 표준으로 묶습니다.
       - KB 분석지의 구분 '실손'에는 교통사고처리지원금·변호사선임비용·배상책임처럼
         비용을 실비로 보상하는 다른 담보도 있어, 이름에 의료비·처방조제·비급여(도수·주사·MRI)가
         있는 것만 의료비 담보로 봅니다.
       - '재해통원급부금'(정액) · '상해통원수술'(정액) · '골절진단의료비용' 같은 담보는 실손 의료비가 아닙니다.
       - 이름에 '입원+통원'이 함께 있으면(예: 상해의료비(입원+통원)) KB 담보별 현황처럼 입원의료비로 봅니다.
       - 3대비급여(도수·주사·MRI)는 실손 의료비 안에서만 찾습니다. ('3대다빈도질병' 같은 이름 주의) */
    var kindTxt = String(kind || '').trim();
    var silsonName = /실손|의료비|처방조제|약제|외래|비급여|도수|체외충격파|증식|주사|MRI/i.test(s);
    if ((/실손/.test(kindTxt) || !kindTxt) && silsonName) {
      var isIn = /입원/.test(s);
      var isOut = /(통원|외래)/.test(s);
      var isRx = /(처방|조제|약제)/.test(s);
      /* 통원(외래)과 약제비(처방조제)는 절대 합치지 않습니다.
         - 처방·조제·약제가 이름에 든 실손 담보는 상해약제비(처방조제) / 질병약제비(처방조제)로
           따로 분리합니다. (예: 2세대 실손 '외래 25만' + '처방조제 5만' → 두 줄로 각각 표시)
         - 이름 하나에 통원(외래)과 처방·조제·약제가 함께 적힌 담보(예: '통원(외래+처방조제)' 합산 한 줄)는
           임의로 쪼개지 않고 원문 이름 그대로 따로 보여 줍니다('').
         - 상해/질병 구분이 없는 약제비도 임의로 어느 쪽에도 넣지 않고 원문 그대로 둡니다(''). */
      if (isRx && isOut && !isIn) return '';
      if (isRx && !isIn) {
        if (/상해|재해/.test(s)) return '상해약제비(처방조제)';
        if (/질병/.test(s)) return '질병약제비(처방조제)';
        return '';
      }
      var both = isIn && isOut;
      if (both) {
        if (/상해/.test(s)) return '상해입원의료비';
        if (/질병/.test(s)) return '질병입원의료비';
        return '3대비급여실손';
      }
      if (/상해/.test(s) && isOut) return '상해통원의료비';
      if (/상해/.test(s) && isIn) return '상해입원의료비';
      if (/질병/.test(s) && isOut) return '질병통원의료비';
      if (/질병/.test(s) && isIn) return '질병입원의료비';
      if (/비급여|도수|주사|MRI|3대/.test(s)) return '3대비급여실손';
      return '3대비급여실손';
    }
    if (/통원\s*수술/.test(s)) return '';   // 상해통원수술(정액)은 상해수술비 표준과 별개
    for (var i = 0; i < RULES.length; i++) {
      if (!RULES[i][0].test(s)) continue;
      if (RULES[i][1]) return RULES[i][1];
      // 간병인 일당: 상해/질병 구분
      if (/질병/.test(s)) return '간병인/간호간병질병일당';
      if (/상해|재해/.test(s)) return '간병인/간호간병상해일당';
      return '장기요양간병비';
    }
    return '';
  }

  /* ── 금액 파싱/표기 ─────────────────────────────── */
  function parseAmount(text) {
    if (text === null || text === undefined) return 0;
    var t = String(text).replace(/[\s,원]/g, '');
    if (!t || t === '-' || t === '–' || t === '없음') return 0;
    var total = 0, hit = false, m;
    if ((m = t.match(/^(\d+(?:\.\d+)?)억/))) { total += parseFloat(m[1]) * 1e8; t = t.replace(m[0], ''); hit = true; }
    if ((m = t.match(/^(\d+(?:\.\d+)?)만/))) { total += parseFloat(m[1]) * 1e4; t = t.replace(m[0], ''); hit = true; }
    if ((m = t.match(/^(\d+(?:\.\d+)?)$/))) { total += parseFloat(m[1]); hit = true; }
    return hit ? Math.round(total) : 0;
  }

  function fmtAmount(v) {
    v = Math.round(Number(v) || 0);
    if (!v) return '-';
    var neg = v < 0; v = Math.abs(v);
    var eok = Math.floor(v / 1e8), rest = v % 1e8;
    var man = Math.floor(rest / 1e4), won = rest % 1e4;
    var out = [];
    if (eok) out.push(eok.toLocaleString('ko-KR') + '억');
    if (man) out.push(man.toLocaleString('ko-KR') + '만');
    if (won) out.push(out.length ? won.toLocaleString('ko-KR') + '원' : won.toLocaleString('ko-KR') + '원');
    return (neg ? '-' : '') + (out.join(' ') || '0');
  }

  function fmtWon(v) { return (Math.round(Number(v) || 0)).toLocaleString('ko-KR'); }

  /* KB 표준담보 이름 '벌금(대인/스쿨존/대물)' 처럼 대인·대물이 한 이름에 섞여 있는 이름 */
  function isCombinedFineName(nm) {
    nm = String(nm || '');
    return /벌금/.test(nm) && /대인/.test(nm) && /대물/.test(nm);
  }

  /* ── 벌금 합계행 분리 ──────────────────────────────
     KB 표준담보 '벌금(대인/스쿨존/대물)' 행은 대인과 대물을 합쳐 놓은 값입니다.
     상세 담보에 적힌 '벌금(대인)'·'벌금(대물)'을 각각 따로 합산해 두 행으로 나눕니다.
     상세 내역이 없으면 임의로 나누거나 추측하지 않고 원문 표준담보명 그대로 둡니다. */
  function splitFineStandards(standards, contracts) {
    var out = [];
    standards.forEach(function (st) {
      var nm = String(st.name || '');
      var combined = isCombinedFineName(nm);
      if (!combined) { out.push(st); return; }
      var parts = {};
      contracts.forEach(function (c) {
        (c.coverages || []).forEach(function (cv) {
          if (cv.std !== '벌금(대인)' && cv.std !== '벌금(대물)') return;
          if (!(cv.amount > 0)) return;
          var p = parts[cv.std];
          if (!p) p = parts[cv.std] = { name: cv.std, group: 'branch', total: 0, totalText: '', cells: [] };
          var cell = p.cells.filter(function (x) { return x.contractId === c.id; })[0];
          if (!cell) { cell = { contractId: c.id, amount: 0, amountText: '' }; p.cells.push(cell); }
          cell.amount += cv.amount;
          p.total += cv.amount;
        });
      });
      var keys = ['벌금(대인)', '벌금(대물)'].filter(function (k) { return parts[k]; });
      if (!keys.length) { out.push(st); return; }
      keys.forEach(function (k) {
        var p = parts[k];
        p.cells.forEach(function (cell) { cell.amountText = fmtAmount(cell.amount); });
        p.totalText = fmtAmount(p.total);
        out.push(p);
      });
    });
    return out;
  }

  /* ── PDF → 페이지별 줄 ──────────────────────────── */
  function buildLines(items) {
    items.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var lines = [], cur = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (cur && Math.abs(it.y - cur.y) <= LINE_TOL) cur.items.push(it);
      else { cur = { y: it.y, items: [it] }; lines.push(cur); }
    }
    lines.forEach(function (l) {
      l.items.sort(function (a, b) { return a.x - b.x; });
      var txt = '';
      for (var k = 0; k < l.items.length; k++) {
        var t = l.items[k];
        if (k) {
          var prev = l.items[k - 1];
          var gap = t.x - prev.x1;
          var th = Math.max(1.2, 0.16 * (t.size || 10));
          if (gap > th) txt += ' ';
        }
        txt += t.t;
      }
      l.text = txt.replace(/\s{2,}/g, ' ').trim();
    });
    return lines;
  }

  async function readPdf(buffer) {
    if (!global.pdfjsLib) throw new Error('pdf.js를 불러오지 못했습니다.');
    var pdf = await global.pdfjsLib.getDocument({
      data: buffer, isEvalSupported: false, useSystemFonts: true, disableFontFace: false
    }).promise;
    var pages = [];
    for (var p = 1; p <= pdf.numPages; p++) {
      var page = await pdf.getPage(p), vp = page.getViewport({ scale: 1 });
      var tc = await page.getTextContent();
      var items = [];
      for (var i = 0; i < tc.items.length; i++) {
        var it = tc.items[i];
        if (!it.str || !it.str.trim()) continue;
        var tr = it.transform;
        items.push({
          t: it.str.trim(),
          x: tr[4],
          x1: tr[4] + (it.width || 0),
          y: vp.height - tr[5],
          size: Math.abs(tr[3]) || 10
        });
      }
      pages.push({ no: p, w: vp.width, h: vp.height, lines: buildLines(items) });
    }
    return pages;
  }

  /* ── 공통 도구 ─────────────────────────────────── */
  function S(pg) { return pg.w / BASE_W; }

  function cellText(line, x0, x1) {
    var out = '', prevX1 = null;
    for (var i = 0; i < line.items.length; i++) {
      var it = line.items[i];
      var cx = (it.x + it.x1) / 2;
      if (cx < x0 || cx >= x1) continue;
      if (prevX1 !== null && it.x - prevX1 > Math.max(1.2, 0.16 * (it.size || 10))) out += ' ';
      out += it.t;
      prevX1 = it.x1;
    }
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  function itemsIn(line, x0, x1) {
    return line.items.filter(function (it) { var cx = (it.x + it.x1) / 2; return cx >= x0 && cx < x1; });
  }

  function pageText(pg) {
    return pg.lines.map(function (l) { return l.text; }).join(' \n ');
  }

  function isFooterLine(l, pg) {
    if (l.y > pg.h - 40) return true;
    var t = l.text;
    if (/^\d+\s*\/\s*\d+$/.test(t)) return true;               // 2/12
    if (/지점\s*\/.*01\d/.test(t) || /\(\d{6,8}\)\s*\/\s*01\d/.test(t)) return true; // 지점·담당자·연락처 줄
    return false;
  }

  /* 날짜/기간 */
  function parsePeriod(text) {
    var m = String(text).match(/(\d{4})[.\-](\d{2})[.\-](\d{2})\s*~\s*(\d{4})[.\-](\d{2})[.\-](\d{2})/);
    if (!m) return null;
    return {
      start: m[1] + '-' + m[2] + '-' + m[3],
      end: m[4] + '-' + m[5] + '-' + m[6]
    };
  }

  function yearsBetween(a, b) {
    if (!a || !b) return 0;
    var d1 = new Date(a), d2 = new Date(b);
    return Math.round(((d2 - d1) / (365.25 * 24 * 3600 * 1000)) * 10) / 10;
  }

  /* ── 페이지 종류 ───────────────────────────────── */
  function kindOf(pg) {
    var t = pageText(pg);
    if (/상품별\s*가입담보상세/.test(t)) return 'detail';
    if (/상품별\s*가입현황/.test(t)) return 'matrix';
    if (/담보별\s*가입\s*현황/.test(t)) return 'stdmap';
    if (/전체\s*계약리스트/.test(t)) return 'list';
    if (/전체\s*보장현황/.test(t)) return 'summary';
    if (/실효\s*\/?\s*해지/.test(t) || /실효.*해지계약/.test(t)) return 'terminated';
    return 'other';
  }

  /* ── 상세 페이지(계약 1건 + 담보 목록) ─────────── */
  function parseDetailPage(pg) {
    var s = S(pg);
    var head = { company: '', product: '', term: '', period: '', premium: '', regDate: '', owner: '' };
    var cov = [];
    var lines = pg.lines.filter(function (l) { return !isFooterLine(l, pg); });
    var rows = [];

    lines.forEach(function (l) {
      if (l.y < 195 * s) {
        var t = l.text;
        var md = t.match(/가입일자\s*:\s*(\d{4}-\d{2}-\d{2})/);
        if (md) head.regDate = md[1];
        var per = parsePeriod(t);
        if (per) { head.period = per.start + '~' + per.end; head._p = per; }
        if (/보험료미제공/.test(t)) head.premium = '보험료미제공';
        else {
          var mp = t.match(/([\d,]{3,})\s*원/);
          if (mp) head.premium = mp[1].replace(/,/g, '') + '원';
        }
        if (/납입완료/.test(t)) head.paidOff = true;

        if (l.y > 65 * s && l.y < 97 * s) {                       // 보험회사
          var co = cellText(l, 20 * s, 150 * s);
          if (co && !/님의|세\s*,|기준담보/.test(co)) head.company = head.company || co;
        } else if (l.y >= 97 * s && l.y < 133 * s) {              // 상품명
          var prod = cellText(l, 20 * s, 480 * s);
          if (prod && !md) head.product += prod;
        } else if (l.y >= 133 * s && l.y < 160 * s) {             // 계약자 / 납입·만기
          var own = cellText(l, 20 * s, 330 * s);
          if (own && /\//.test(own) && !/\d{4}-\d{2}-\d{2}/.test(own)) head.owner = own;
          var tm = cellText(l, 340 * s, 520 * s);
          if (tm && /\//.test(tm)) head.term = tm;
        }
        return;
      }
      // 담보 행
      var no = cellText(l, 0, 60 * s);
      var amtCell = cellText(l, 500 * s, 9999);
      if (/^\d{1,3}$/.test(no)) {
        var row = {
          no: parseInt(no, 10),
          kind: cellText(l, 58 * s, 92 * s),
          name: cellText(l, 92 * s, 362 * s),
          coName: cellText(l, 362 * s, 500 * s),
          amount: amtCell || ''
        };
        rows.push(row); cov.push(row);
      } else if (amtCell && cov.length && !cov[cov.length - 1].amount) {
        cov[cov.length - 1].amount = amtCell;
      }
    });

    head.product = head.product.replace(/\(\d+\s*\/\s*\d+\)/g, '').replace(/\s{2,}/g, ' ').trim();
    head._period = { start: (head._p && head._p.start) || '', end: (head._p && head._p.end) || '' };
    delete head._p;
    return { head: head, coverages: cov };
  }

  /* ── 상품별 가입현황(계약 행렬) ───────────────── */
  function parseMatrixPage(pg) {
    var s = S(pg);
    var cols = [], startY = null;

    pg.lines.forEach(function (l) {
      if (isFooterLine(l, pg)) return;
      if (startY === null) {
        var hasName = l.items.some(function (it) { return it.x < 80 * s; });
        var hasWide = l.items.some(function (it) { return it.x1 > 300 * s; });
        if (hasName && hasWide && l.y > 60 * s) startY = l.y;
      }
    });
    if (startY === null) return null;

    // 계약 열 머리글 (숫자·금액은 열 오른쪽에 붙어 오므로 it.x1 이 열의 오른쪽 경계)
    pg.lines.forEach(function (l) {
      if (l.y >= startY) return;
      l.items.forEach(function (it) {
        var m = it.t.match(/^\((\d{1,2})\)\s*(.*)$/);
        if (m) cols.push({ n: parseInt(m[1], 10), company: m[2].trim(), cx: (it.x + it.x1) / 2, edge: it.x1 });
      });
    });
    if (!cols.length) return null;
    cols.sort(function (a, b) { return a.n - b.n; });

    var edges = cols.map(function (c) { return c.edge; });
    var colW = cols.length > 1 ? Math.abs(edges[1] - edges[0]) : 88 * s;
    var totalLimit = edges[0] - colW * 0.5;   // 이보다 왼쪽에서 끝나는 숫자는 '합계' 열

    var bounds = [];
    for (var i = 0; i < cols.length; i++) {
      var left = i === 0 ? (cols[i].cx - (cols[1] ? (cols[1].cx - cols[0].cx) : 120 * s) / 2)
                         : (cols[i - 1].cx + cols[i].cx) / 2;
      var right = i === cols.length - 1 ? cols[i].cx + ((cols[i].cx - cols[i - 1].cx) || 120 * s) / 2
                                        : (cols[i].cx + cols[i + 1].cx) / 2;
      bounds.push([left, right]);
    }

    // 머리글 글자 모으기
    cols.forEach(function (c) {
      c.product = ''; c.term = ''; c.period = ''; c.premium = ''; c.paidOff = false;
    });
    pg.lines.forEach(function (l) {
      if (l.y >= startY || isFooterLine(l, pg)) return;
      for (var i = 0; i < cols.length; i++) {
        var txt = cellText(l, bounds[i][0], bounds[i][1]);
        if (!txt) continue;
        var c = cols[i];
        if (/^\(\d+\)/.test(txt) && !c.product) continue;
        var per = parsePeriod(txt);
        if (per) { c.period = per.start + '~' + per.end; continue; }
        if (/보험료미제공/.test(txt)) { c.premium = '보험료미제공'; continue; }
        if (/[\d,]{3,}\s*원/.test(txt)) {
          var mp = txt.match(/([\d,]+)\s*원/);
          if (mp) c.premium = mp[1].replace(/,/g, '') + '원';
          if (/납입완료/.test(txt)) c.paidOff = true;
          continue;
        }
        if (/납입완료/.test(txt)) { c.paidOff = true; continue; }
        if (/만기/.test(txt) && /년납|\/\s*\d+세|^\d+세/.test(txt)) { c.term = txt.replace(/\s+/g, ''); continue; }
        if (/^[^가-힣]*$/.test(txt)) continue;
        c.product += (c.product ? ' ' : '') + txt;
      }
    });

    // 표준담보 행
    var standards = [];
    var last = null;
    pg.lines.forEach(function (l) {
      if (l.y < startY - 1 || isFooterLine(l, pg)) return;
      var name = cellText(l, 50 * s, 165 * s).replace(/\s+/g, '');
      var vals = l.items.filter(function (it) { return it.x1 > 165 * s; });
      if (!vals.length) { if (name && last) last.name += name; return; }
      var totalTxt = '', per = {};
      vals.forEach(function (it) {
        var edge = it.x1;                       // 값은 열 오른쪽 정렬
        if (edge < totalLimit) { totalTxt += (totalTxt ? ' ' : '') + it.t; return; }
        var best = -1, bd = 1e9;
        for (var i = 0; i < cols.length; i++) {
          var d = Math.abs(edge - cols[i].edge);
          if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0 && bd <= colW * 0.6) {
          var key = cols[best].n;               // '(n)' 열 번호 그대로 → 전체 계약 순번
          per[key] = (per[key] ? per[key] + ' ' : '') + it.t;
        }
      });
      if (!name && !totalTxt) return;
      var row = { name: canonStdName(name), raw: totalTxt, cells: per };
      standards.push(row);
      last = row;
    });

    return { cols: cols, standards: standards, startY: startY };
  }

  /* ── 전체 보장현황(회사 구분 합계표) ───────────── */
  function parseSummaryPage(pg) {
    var s = S(pg);
    var rows = [];
    var started = false;
    pg.lines.forEach(function (l) {
      if (isFooterLine(l, pg)) return;
      var name = cellText(l, 70 * s, 200 * s).replace(/\s+/g, '');
      name = canonStdName(name);
      var vals = l.items.filter(function (it) { return it.x > 200 * s && it.x1 < 300 * s; });
      if (!started) {
        if (name && STD_SET[name] && vals.length) started = true;
        else return;
      }
      if (!name && !vals.length) return;
      if (name && !STD_SET[name] && !isCombinedFineName(name)) return;    // 그룹 라벨(사망·장해 등)
      var total = vals.map(function (i) { return i.t; }).join(' ').trim();
      rows.push({ name: name, raw: total });
    });
    return rows;
  }

  /* ── 전체 계약리스트 (보조) ─────────────────────── */
  function parseListPage(pg) {
    var s = S(pg);
    var out = [], cur = null;
    pg.lines.forEach(function (l) {
      if (isFooterLine(l, pg) || l.y < 170) return;
      var no = cellText(l, 0, 40 * s);
      var isNew = /^\d{1,2}$/.test(no);
      if (isNew) {
        cur = { no: parseInt(no, 10), company: '', product: '', date: '', pay: '', term: '', premium: '' };
        out.push(cur);
      }
      if (!cur) return;
      var co = cellText(l, 40 * s, 110 * s);
      var prod = cellText(l, 110 * s, 330 * s);
      var dt = cellText(l, 330 * s, 395 * s);
      var pay = cellText(l, 395 * s, 450 * s);
      var term = cellText(l, 450 * s, 505 * s);
      var prem = cellText(l, 505 * s, 9999);
      if (co) cur.company = (cur.company + ' ' + co).trim();
      if (prod) cur.product = (cur.product + ' ' + prod).trim();
      if (dt) cur.date = dt;
      if (pay) cur.pay = pay;
      if (term) cur.term = term;
      if (prem) cur.premium = prem;
    });
    return out;
  }

  /* ── 실효/해지 ─────────────────────────────────── */
  function parseTerminatedPage(pg) {
    var s = S(pg);
    var rows = [], cur = null;
    var use = pg.lines.filter(function (l) { return !isFooterLine(l, pg) && l.y >= 250; });
    // 행 시작 위치를 먼저 찾아, 위로 넘어온 줄(회사명 줄바꿈)도 제 행에 붙입니다
    var starts = [];
    use.forEach(function (l) {
      var no = cellText(l, 0, 50 * s);
      if (/^\d{1,2}$/.test(no)) starts.push({ y: l.y, no: parseInt(no, 10) });
    });
    function rowOfY(y) {
      var pick = null;
      for (var i = 0; i < starts.length; i++) {
        var top = starts[i].y - 14 * s;
        var bottom = (i + 1 < starts.length) ? starts[i + 1].y - 14 * s : 1e9;
        if (y >= top && y < bottom) { pick = i; break; }
      }
      return pick;
    }
    use.forEach(function (l) {
      var idx = rowOfY(l.y);
      if (idx === null) { if (!rows.length) return; idx = rows.length - 1; }
      while (rows.length <= idx) {
        rows.push({ no: (starts[rows.length] && starts[rows.length].no) || rows.length + 1,
          status: '', company: '', product: '', date: '', pay: '', term: '', premium: '' });
      }
      cur = rows[idx];
      var st = cellText(l, 50 * s, 100 * s);
      var co = cellText(l, 100 * s, 155 * s);
      var prod = cellText(l, 155 * s, 335 * s);
      var dt = cellText(l, 320 * s, 390 * s);
      var pay = cellText(l, 390 * s, 425 * s);
      var term = cellText(l, 425 * s, 460 * s);
      cur.term = cur.term || '';
      var mat = cellText(l, 460 * s, 500 * s);
      var prem = cellText(l, 500 * s, 9999);
      if (st) {
        var mm = st.match(/^(해지\*?|실효\*?)\s*(.*)$/);
        if (mm) { cur.status = (cur.status + ' ' + mm[1]).trim(); if (mm[2]) cur.company = (cur.company + ' ' + mm[2]).trim(); }
        else cur.status = (cur.status + ' ' + st).trim();
      }
      if (co) cur.company = (cur.company + ' ' + co).trim();
      if (prod) {
        var dp = prod.match(/(.*?)(\d{4}-\d{2}-\d{2})\s*$/);
        if (dp) { cur.product = (cur.product + ' ' + dp[1]).trim(); cur.date = dp[2]; }
        else cur.product = (cur.product + ' ' + prod).trim();
      }
      if (dt && /\d{4}-\d{2}-\d{2}/.test(dt)) cur.date = (dt.match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
      if (pay) cur.pay = (cur.pay + ' ' + pay).trim();
      if (term) cur.term = (cur.term + ' ' + term).trim();
      if (mat) cur.mat = (cur.mat ? cur.mat + ' ' : '') + mat;
      if (prem) {
        var pm = prem.match(/([\d,]+)\s*원/);
        if (pm) cur.premium = pm[1].replace(/,/g, '');
        else cur.premium = (cur.premium + ' ' + prem).trim();
      }
    });
    rows.forEach(function (r) {
      r.product = (r.product || '').replace(/\s{2,}/g, ' ').trim();
      r.company = (r.company || '').replace(/\s{2,}/g, ' ').trim();
      r.status = /실효/.test(r.status) ? '실효' : (/해지/.test(r.status) ? '해지' : r.status.trim());
      r.premiumValue = parseInt(r.premium, 10) || 0;
      r.maturity = (r.mat || '').trim();
    });
    return rows;
  }

  /* ── 계약 정보 정리 ─────────────────────────────── */
  function cleanTerm(term) {
    var t = String(term || '').replace(/\s+/g, '');
    if (!t) return { payText: '', payYears: 0, maturityAge: 0, life: false };
    var m = t.match(/(\d+)\s*년납/) || t.match(/\/(\d+)년\//) || t.match(/(\d+)년\//);
    var payYears = m ? parseInt(m[1], 10) : 0;
    var life = /종신/.test(t);
    var payText;
    if (payYears) payText = payYears + '년납';
    else if (/\/0년|0년납/.test(t)) payText = '0년납(갱신)';
    else if (/일시납/.test(t)) payText = '일시납';
    else if (/전기납/.test(t)) payText = '전기납';
    else payText = '월납';
    var ma = t.match(/(\d{2,3})세\s*만기/) || t.match(/\/(\d{2,3})세/);
    var maturityAge = ma ? parseInt(ma[1], 10) : 0;
    return { payText: payText, payYears: payYears, maturityAge: maturityAge, life: life };
  }

  function normProduct(p) {
    return String(p || '').replace(/\(\d+\s*\/\s*\d+\)/g, '').replace(/[\s()\[\]\-_,.]/g, '').replace(/(무배당|무)\(?/g, '');
  }

  /* ── 전체 해석 ─────────────────────────────────── */
  async function analyze(buffer) {
    var pages = await readPdf(buffer);
    var kinds = pages.map(kindOf);
    var meta = { name: '', age: 0, gender: '', baseDate: '' };
    var allText = pages.map(pageText).join(' \n ');

    var mn = allText.match(/([가-힣]{2,6})\s*\(\s*(\d{1,3})\s*세\s*[,·]?\s*(남자|여자)\s*\)/);
    if (mn) { meta.name = mn[1]; meta.age = parseInt(mn[2], 10); meta.gender = mn[3]; }
    var md = allText.match(/(\d{4}-\d{2}-\d{2})\s+\d{2}:\d{2}:\d{2}/);
    if (md) meta.baseDate = md[1];

    var detailContracts = [], matrix = null, summaryRows = [], listRows = [], terminated = [];
    var warnings = [];

    pages.forEach(function (pg, i) {
      try {
        if (kinds[i] === 'detail') {
          var d = parseDetailPage(pg);
          if (d.coverages.length || d.head.product) detailContracts.push(d);
        } else if (kinds[i] === 'matrix') {
          /* 상품별 가입현황은 쪽마다 계약 4개씩 나뉩니다(예: (1)~(4), (5)~(8), (9)~(11)).
             여러 쪽을 모두 합쳐야 계약별 금액·합계가 빠지지 않습니다. */
          var m = parseMatrixPage(pg);
          if (m) {
            if (!matrix) matrix = { cols: [], standards: [] };
            var maxN = 0;
            matrix.cols.forEach(function (c) { if (c.n > maxN) maxN = c.n; });
            var offset = 0;
            if (m.cols.length && maxN && m.cols[0].n <= maxN) offset = maxN;   // 쪽마다 (1)부터 다시 번호를 매기는 양식이면 이어 붙임
            if (offset) {
              m.cols.forEach(function (c) { c.n += offset; });
              m.standards.forEach(function (row) {
                var nc = {};
                Object.keys(row.cells).forEach(function (k) { nc[parseInt(k, 10) + offset] = row.cells[k]; });
                row.cells = nc;
              });
            }
            matrix.cols = matrix.cols.concat(m.cols);
            m.standards.forEach(function (row) {
              if (!row.name) return;
              var ex = null;
              for (var k = 0; k < matrix.standards.length; k++) {
                if (matrix.standards[k].name === row.name) { ex = matrix.standards[k]; break; }
              }
              if (!ex) { ex = { name: row.name, raw: row.raw || '', cells: {} }; matrix.standards.push(ex); }
              else if (!ex.raw && row.raw) ex.raw = row.raw;
              Object.keys(row.cells).forEach(function (n) {
                if (ex.cells[n] === undefined || ex.cells[n] === '-') ex.cells[n] = row.cells[n];
              });
            });
          }
        } else if (kinds[i] === 'summary') {
          summaryRows = summaryRows.concat(parseSummaryPage(pg));
        } else if (kinds[i] === 'list') {
          listRows = listRows.concat(parseListPage(pg));
        } else if (kinds[i] === 'terminated') {
          terminated = terminated.concat(parseTerminatedPage(pg));
        }
      } catch (e) { warnings.push(pg.no + '쪽 해석 중 문제: ' + e.message); }
    });

    /* 계약 합치기 (여러 쪽에 걸친 상품) */
    var contracts = [];
    detailContracts.forEach(function (d) {
      var key = normProduct(d.head.product) + '|' + String(d.head.period || '');
      var found = contracts.filter(function (c) { return c._key === key; })[0];
      if (!found) {
        found = {
          id: contracts.length + 1, _key: key,
          company: d.head.company, product: d.head.product,
          period: d.head.period || '', premium: d.head.premium || '',
          paidOff: !!d.head.paidOff, term: d.head.term || '',
          regDate: d.head.regDate || '', coverages: []
        };
        contracts.push(found);
      }
      d.coverages.forEach(function (cv) {
        found.coverages.push({
          no: cv.no, kind: cv.kind, name: cv.name, coName: cv.coName,
          amountText: cv.amount || '', amount: parseAmount(cv.amount),
          std: guessStandard(cv.name + ' ' + (cv.coName || ''), cv.kind)
        });
      });
      if (!found.period && d.head.period) found.period = d.head.period;
      if (!found.premium && d.head.premium) found.premium = d.head.premium;
    });

    /* 계약 메타 보강 */
    contracts.forEach(function (c) {
      var per = parsePeriod(c.period);
      c.start = per ? per.start : (c.regDate || '');
      c.end = per ? per.end : '';
      var term = cleanTerm(c.term || '');
      c.payText = term.payText;
      c.payYears = term.payYears;
      c.maturityAge = term.maturityAge;
      c.premiumValue = parseInt(String(c.premium).replace(/[^\d]/g, ''), 10) || 0;
      if (!c.start && c.regDate) c.start = c.regDate;
    });

    /* 행렬표가 있고 계약이 비었으면 행렬표 계약 사용 */
    if (!contracts.length && matrix) {
      matrix.cols.slice().sort(function (a, b) { return a.n - b.n; }).forEach(function (c) {
        var term = cleanTerm(c.term);
        var per = parsePeriod(c.period.replace(/\./g, '-'));
        var rawPrem = String(c.premium || '');
        contracts.push({
          id: c.n || (contracts.length + 1), company: c.company, product: c.product,
          period: c.period, premium: rawPrem, paidOff: !!c.paidOff,
          term: c.term, regDate: '', coverages: [],
          start: per ? per.start : '', end: per ? per.end : '',
          payText: term.payText, payYears: term.payYears, maturityAge: term.maturityAge,
          premiumValue: parseInt(rawPrem.replace(/[^\d]/g, ''), 10) || 0
        });
      });
    }
    /* 행렬표 계약 정보로 보강 (기간·보험료) */
    if (matrix && contracts.length) {
      matrix.cols.forEach(function (mc, i) {
        var idx = (mc.n || (i + 1)) - 1;
        var target = contracts[idx];
        if (!target || (mc.company && target.company && normProduct(target.company) !== normProduct(mc.company))) {
          var byProduct = contracts.filter(function (c) {
            return normProduct(c.product) === normProduct(mc.product) ||
                   normProduct(c.product).indexOf(normProduct(mc.product).slice(0, 12)) === 0;
          })[0];
          target = byProduct || target || contracts[i];
        }
        if (!target) return;
        if (!target.period && mc.period) target.period = mc.period;
        if (!target.premium && mc.premium) target.premium = mc.premium;
        if (!target.company && mc.company) target.company = mc.company;
        if (!target.term && mc.term) target.term = mc.term;
        var per = parsePeriod(target.period.replace(/\./g, '-'));
        target.start = target.start || (per ? per.start : '');
        target.end = target.end || (per ? per.end : '');
        var term = cleanTerm(target.term);
        target.payText = target.payText || term.payText;
        target.maturityAge = target.maturityAge || term.maturityAge;
        if (!target.premiumValue && !target.paidOff && mc.premium) {
          target.premiumValue = parseInt(String(mc.premium).replace(/[^\d]/g, ''), 10) || 0;
        }
        if (mc.paidOff) target.paidOff = true;
      });
    }

    /* 표준담보 표 (행렬표 우선, 없으면 요약표) */
    var standards = [];
    if (matrix && matrix.standards.length) {
      matrix.standards.forEach(function (row) {
        var name = row.name || '';
        if (!name) return;
        var cells = [];
        Object.keys(row.cells).forEach(function (k) {
          var idx = parseInt(k, 10) - 1;      // '(n)' 열 번호 → contracts[n-1]
          var txt = row.cells[k];
          cells.push({
            contractId: (contracts[idx] && contracts[idx].id) || (idx + 1),
            contractIdx: idx,
            amountText: txt,
            amount: parseAmount(txt)
          });
        });
        cells.sort(function (a, b) { return a.contractIdx - b.contractIdx; });
        var totalFromCells = cells.reduce(function (a, b) { return a + b.amount; }, 0);
        var totalParsed = parseAmount(row.raw);
        standards.push({
          name: name,
          group: STD_GROUP[name] || 'etc',
          totalText: row.raw || fmtAmount(totalFromCells),
          total: totalParsed || totalFromCells,
          cells: cells
        });
      });
    } else if (summaryRows.length) {
      summaryRows.forEach(function (r) {
        standards.push({
          name: r.name, group: STD_GROUP[r.name] || 'etc',
          totalText: r.raw, total: parseAmount(r.raw), cells: []
        });
      });
    }

    /* 행렬표가 없을 때: 상세 담보에서 표준담보 합산 (표준이 없는 담보는 원문 이름별로 따로) */
    if (!standards.length && contracts.length) {
      var byStd = {};
      contracts.forEach(function (c) {
        c.coverages.forEach(function (cv) {
          var st = cv.std || ('기타:' + (cv.name || '기타 담보'));
          if (!byStd[st]) byStd[st] = { name: st, label: cv.std ? '' : (cv.name || '기타 담보'), group: STD_GROUP[cv.std] || 'etc', total: 0, totalText: '', cells: [] };
          byStd[st].total += cv.amount;
          byStd[st].cells.push({ contractId: c.id, amountText: cv.amountText, amount: cv.amount });
        });
      });
      Object.keys(byStd).forEach(function (k) {
        var r = byStd[k];
        r.totalText = fmtAmount(r.total);
        standards.push(r);
      });
    }

    /* '벌금(대인/스쿨존/대물)' 합계행은 대인·대물을 나눠 따로 표시 */
    standards = splitFineStandards(standards, contracts);

    /* 계약 정보가 아예 없으면 계약리스트로 */
    if (!contracts.length && listRows.length) {
      listRows.forEach(function (r, i) {
        var term = cleanTerm(r.pay + '/' + r.term);
        contracts.push({
          id: i + 1, company: r.company, product: r.product, period: '',
          premium: r.premium, paidOff: false, term: term.payText, regDate: r.date,
          start: r.date, end: '', payText: term.payText, payYears: term.payYears,
          maturityAge: term.maturityAge, premiumValue: parseInt(String(r.premium).replace(/[^\d]/g, ''), 10) || 0,
          coverages: []
        });
      });
    }

    /* 담보가 하나도 없으면 표준담보 표를 담보로 */
    if (!contracts.some(function (c) { return c.coverages.length; }) && standards.length) {
      contracts.forEach(function (c) { c.coverages = []; });
      if (!contracts.length) contracts.push({ id: 1, company: '', product: '보장분석지 요약', coverages: [] });
      standards.forEach(function (st) {
        st.cells.forEach(function (cell) {
          var c = contracts.filter(function (x) { return x.id === cell.contractId; })[0] || contracts[0];
          if (!cell.amount) return;
          c.coverages.push({ no: c.coverages.length + 1, kind: '', name: st.name, coName: st.name,
                             amountText: cell.amountText, amount: cell.amount, std: st.name });
        });
      });
    }

    /* 요약 수치 */
    var active = contracts.filter(function (c) { return !c.paidOff || c.premiumValue; });
    var monthly = contracts.reduce(function (a, c) { return a + (c.paidOff ? 0 : c.premiumValue); }, 0);
    var monthlyAll = contracts.reduce(function (a, c) { return a + c.premiumValue; }, 0);
    var paidOffCount = contracts.filter(function (c) { return c.paidOff; }).length;
    var noPremium = contracts.filter(function (c) { return !c.premiumValue && !c.paidOff; }).length;
    var coverageCount = contracts.reduce(function (a, c) { return a + c.coverages.length; }, 0);
    var filled = standards.filter(function (s) { return s.total > 0; }).length;

    return {
      meta: meta,
      contracts: contracts,
      standards: standards,
      terminated: terminated,
      summary: {
        contractCount: contracts.length,
        monthly: monthly,
        monthlyAll: monthlyAll,
        paidOffCount: paidOffCount,
        noPremium: noPremium,
        coverageCount: coverageCount,
        filledStandards: filled,
        totalStandards: standards.length,
        terminatedCount: terminated.length
      },
      pages: pages.length,
      kinds: kinds,
      warnings: warnings
    };
  }

  global.BojangParser = {
    analyze: analyze,
    parseAmount: parseAmount,
    fmtAmount: fmtAmount,
    fmtWon: fmtWon,
    guessStandard: guessStandard,
    canonStdName: canonStdName,
    splitFineStandards: splitFineStandards,
    parsePeriod: parsePeriod,
    yearsBetween: yearsBetween,
    GROUPS: GROUPS,
    STD_GROUP: STD_GROUP
  };
})(window);
