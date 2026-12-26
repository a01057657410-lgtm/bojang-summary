/* =========================================================
 * 체험용 가상 예시 데이터 — 100% 지어낸 인물·계약·금액입니다.
 * 실제 고객 이름·생년월일·연락처·증권 정보와 무관합니다.
 * =======================================================*/
(function (global) {
  'use strict';

  var contracts = [
    {
      company: 'KB손해보험',
      product: '(무)KB손보 실손의료비보장보험(4세대)(갱신형)',
      start: '2022-05-10', end: '2052-05-10', term: '0년납/80세만기', premium: '16500',
      paidOff: false, coverages: [
        ['실손', '질병(전체질병)입원의료비', '질병입원의료비', '5,000만'],
        ['실손', '질병(전체질병)통원의료비', '질병통원의료비', '20만'],
        ['실손', '상해(전체상해)입원의료비', '상해입원의료비', '5,000만'],
        ['실손', '상해(전체상해)통원의료비', '상해통원의료비', '20만'],
        ['실손', '비급여 도수·체외충격파·증식치료', '3대비급여실손', '350만'],
        ['실손', '비급여 주사제', '3대비급여실손', '250만'],
        ['실손', '비급여 MRI 검사', '3대비급여실손', '300만']
      ]
    },
    {
      company: '삼성화재',
      product: '무배당 삼성화재 다이렉트 운전자보험(무2401)',
      start: '2024-03-11', end: '2044-03-11', term: '20년납/73세만기', premium: '18900',
      paidOff: false, coverages: [
        ['실손', '교통사고처리지원금', '교통사고처리지원금', '2억'],
        ['실손', '자동차사고 변호사선임비용', '변호사선임비용', '5,000만'],
        ['실손', '교통사고 벌금(대인)', '벌금(대인)', '3,000만'],
        ['실손', '교통사고 벌금(대물)', '벌금(대물)', '500만'],
        ['정액', '자동차사고부상(1-7급)', '자동차사고부상', '3,000만'],
        ['정액', '골절진단비', '골절진단비', '100만'],
        ['정액', '보험료납입면제대상(운전자)담보', '', '10만']
      ]
    },
    {
      company: '한화손해보험',
      product: '무배당 한화 상해보험(가상)',
      start: '2023-03-20', end: '2043-03-20', term: '20년납/70세만기', premium: '12000',
      paidOff: false, coverages: [
        ['정액', '골절진단비(치아파절 포함)', '', '50만'],
        ['정액', '골절진단비(치아파절 제외)', '', '50만'],
        ['정액', '5대골절 진단비', '', '500만'],
        ['정액', '골절수술비', '', '100만'],
        ['정액', '창상봉합술(안면부)', '', '100만'],
        ['정액', '창상봉합술(기타)', '', '50만'],
        ['정액', '화상진단비', '', '100만'],
        ['정액', '화상수술비', '', '100만'],
        ['정액', '깁스치료비', '', '30만'],
        ['정액', '상해흉터복원수술비', '', '100만'],
        ['정액', '응급실내원비', '', '10만'],
        ['정액', '인대파열진단비', '', '30만'],
        ['정액', '탈구진단비', '', '30만'],
        ['정액', '상해수술비(5종)', '', '500만']
      ]
    },
    {
      company: '한화생명',
      product: '무배당 한화생명 통합보험(간편가입)',
      start: '2021-08-02', end: '2071-08-02', term: '20년납/100세만기', premium: '46300',
      paidOff: false, coverages: [
        ['정액', '일반암진단비', '일반암', '5,000만'],
        ['정액', '유사암진단비', '유사암', '1,000만'],
        ['정액', '고액암진단비', '고액암', '3,000만'],
        ['정액', '표적항암치료비', '고액(표적)항암치료비', '5,000만'],
        ['정액', '뇌혈관질환진단비', '뇌혈관질환', '3,000만'],
        ['정액', '뇌졸중진단비', '뇌졸중', '3,000만'],
        ['정액', '뇌출혈진단비', '뇌출혈', '3,000만'],
        ['정액', '허혈성심장질환진단비', '허혈성심장질환', '3,000만'],
        ['정액', '급성심근경색진단비', '급성심근경색증', '3,000만'],
        ['정액', '암수술비', '암수술비', '300만'],
        ['정액', '질병수술비', '질병수술비', '100만'],
        ['정액', '상해수술비', '상해수술비', '100만'],
        ['정액', '질병입원일당', '질병입원일당', '3만']
      ]
    },
    {
      company: '메리츠화재',
      product: '무배당 메리츠 간병보험(갱신형)',
      start: '2023-11-20', end: '2033-11-20', term: '10년납/62세만기', premium: '21700',
      paidOff: false, coverages: [
        ['정액', '장기요양간병비', '장기요양간병비', '3,000만'],
        ['정액', '경증치매진단비', '경증치매진단', '1,000만'],
        ['정액', '간병인/간호간병 질병일당', '간병인/간호간병질병일당', '10만'],
        ['정액', '간병인/간호간병 상해일당', '간병인/간호간병상해일당', '10만']
      ]
    },
    {
      company: '교보생명',
      product: '무배당 교보종신보험(보장형)',
      start: '2015-05-14', end: '2066-05-14', term: '20년납/종신', premium: '33000',
      paidOff: false, coverages: [
        ['정액', '질병사망보험금', '질병사망', '1억'],
        ['정액', '상해사망보험금', '상해사망', '5,000만'],
        ['정액', '재해장해급부금', '상해80%미만후유장해', '5,000만'],
        ['정액', '질병후유장해(80%미만)', '질병80%미만후유장해', '5,000만']
      ]
    }
  ];

  function build(parser) {
    var model = {
      meta: { name: '김가상', birth: '1985-05-15', age: 41, gender: '여자', baseDate: '2026-12-25' },
      contracts: [], standards: [], terminated: [], pages: 12,
      summary: {}, warnings: [], isSample: true
    };

    contracts.forEach(function (c, ci) {
      var row = {
        id: ci + 1,
        company: c.company,
        product: c.product,
        start: c.start,
        end: c.end,
        period: c.start + '~' + c.end,
        term: c.term,
        premium: c.premium,
        premiumValue: parseInt(c.premium, 10) || 0,
        paidOff: !!c.paidOff,
        regDate: c.start,
        payText: (c.term.match(/(\d+년납)/) || ['', ''])[1],
        maturityAge: parseInt((c.term.match(/\/(\d{2,3})세/) || ['', '0'])[1], 10) || 0,
        coverages: []
      };
      c.coverages.forEach(function (cv, i) {
        row.coverages.push({
          no: i + 1, kind: cv[0], coName: cv[1], name: cv[1],
          amountText: cv[3], amount: parser.parseAmount(cv[3]), std: cv[2]
        });
      });
      model.contracts.push(row);
    });

    /* 표준담보 합산 — 가입한 담보만(금액이 있는 것만) */
    var order = [];
    parser.GROUPS.forEach(function (g) { g.names.forEach(function (n) { order.push(n); }); });
    var byStd = {};
    model.contracts.forEach(function (c) {
      c.coverages.forEach(function (cv) {
        if (!cv.std) return;                       // 납입면제 특약 등 담보 외 항목
        if (/납입면제/.test(cv.coName || '')) return;
        if (!byStd[cv.std]) byStd[cv.std] = { name: cv.std, group: parser.STD_GROUP[cv.std] || 'etc', cells: [] };
        var cell = byStd[cv.std].cells.filter(function (x) { return x.contractId === c.id; })[0];
        if (!cell) { cell = { contractId: c.id, amount: 0, amountText: '' }; byStd[cv.std].cells.push(cell); }
        cell.amount += cv.amount;
      });
    });
    order.forEach(function (n) {
      var s = byStd[n];
      if (!s) return;
      s.cells.forEach(function (c) { c.amountText = parser.fmtAmount(c.amount); });
      s.total = s.cells.reduce(function (a, b) { return a + b.amount; }, 0);
      if (!(s.total > 0)) return;
      s.totalText = parser.fmtAmount(s.total);
      model.standards.push(s);
    });

    model.summary = {
      contractCount: model.contracts.length,
      monthly: model.contracts.reduce(function (a, c) { return a + (c.paidOff ? 0 : c.premiumValue); }, 0),
      coverageCount: model.contracts.reduce(function (a, c) { return a + c.coverages.length; }, 0),
      filledStandards: model.standards.length,
      terminatedCount: 0
    };
    return model;
  }

  global.BojangSample = { build: build };
})(window);
