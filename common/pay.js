// 김실장 공통 결제 안내 — 유료(프리미엄) 결제 창의 모양과 문구를 서비스마다 똑같이 맞춘다.
// 모양의 기준은 원가 계산기(cost-calculator/index.html 의 #premium-sheet, .premium-*)다. 그쪽을 바꾸면 여기도 같이 바꾼다.
//
// 쓰는 법 (module 스크립트 안):
//   import { payOfferHTML, payWon, payAmount, payPeriodOf } from '/common/pay.js?v=2';
//   title.textContent = '알바 관리';                                 // 창 제목은 서비스 이름만
//   body.innerHTML = payOfferHTML({
//     icon: '/alba/icons/icon-192.png',                              // 그 서비스의 아이콘 (보석 같은 꾸밈 그림은 쓰지 않는다)
//     sub: '무료 플랜은 …까지만 등록할 수 있어요.<br>프리미엄으로 업그레이드하면 …',   // 믿을 수 있는 글자만 (HTML 그대로 들어간다)
//     features: ['알바생 인원 제한 없이 등록'],                       // 마지막 줄 "매월 5,900 원 자동 결제 · 언제든 해지"는 자동으로 붙는다
//     price: 5900, termsUrl: '/terms/#ch2',
//     yearPrice: 59000, period: 'month',                              // yearPrice 를 주면 월간·연간 고르는 칸이 나온다. period 는 지금 고른 쪽
//   });
//   button.textContent = payWon(payAmount({ price: 5900, yearPrice: 59000, period })) + ' 결제하기';
//   // 고르는 칸을 누르면: body.addEventListener('click', (e) => { const p = payPeriodOf(e); if (p) { period = p; 다시 그리기; } });
//   // 서버에는 period ('month' | 'year') 를 그대로 보낸다. 연간을 아직 받지 않으면 yearPrice 를 주지 않는다.
//
// 문구 규칙 (세 서비스 공통):
//   - 창 제목: "<서비스 이름>" (프리미엄은 붙이지 않는다)   - 큰 제목: "프리미엄으로 업그레이드하세요"
//   - 금액: "5,900 원 / 1개월" 한 줄 (연간은 "59,000 원 / 1년", "2개월 무료" 표시)   - 버튼: "5,900 원 결제하기"
//   - 기본 선택은 월간. 연간은 월 요금 10개월 값(2개월 무료)이라는 것을 함께 보여 준다.
//   - "커피 한 잔 값" 같은 비유는 쓰지 않는다.
//   - 결제 버튼 위에는 항상 PAY_NOTE(자동결제·부가세·해지·약관 동의)를 보여 준다.
// 금액의 원본은 cost-calculator/lib/pricing.js. 여기에는 금액을 적어 두지 않는다.

const CSS = `
.ksjp{font-family:Pretendard,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1a1a2e}
.ksjp-hero{text-align:center;padding:4px 0 18px}
.ksjp-icon{width:56px;height:56px;border-radius:14px;margin:0 auto 12px;display:block}
.ksjp-title{font-size:22px;font-weight:800;letter-spacing:-.02em;margin-bottom:6px}
.ksjp-sub{font-size:14px;color:#4a4a6a;line-height:1.55}
.ksjp-features{background:#eef2ff;border-radius:14px;padding:18px 20px;margin:4px 0 18px}
.ksjp-row{display:flex;align-items:center;gap:10px;font-size:14px;line-height:1.55;padding:6px 0;text-align:left}
.ksjp-check{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#3b5fff;color:#fff;font-size:13px;flex-shrink:0}
.ksjp-price{border:2px solid #3b5fff;border-radius:16px;padding:18px 20px;display:flex;align-items:baseline;gap:10px;justify-content:center;margin-bottom:6px}
.ksjp-price-val{font-size:28px;font-weight:800;color:#3b5fff;letter-spacing:-.02em}
.ksjp-price-unit{font-size:14px;color:#4a4a6a}
.ksjp-plans{display:flex;gap:8px;margin-bottom:6px}
.ksjp-plan{flex:1;min-width:0;border:2px solid #e3e6ef;border-radius:16px;padding:14px 10px;background:#fff;text-align:center;cursor:pointer;font:inherit;color:inherit;position:relative}
.ksjp-plan.on{border-color:#3b5fff;background:#f5f7ff}
.ksjp-plan-name{font-size:13px;font-weight:700;color:#4a4a6a;margin-bottom:4px}
.ksjp-plan-price{font-size:19px;font-weight:800;letter-spacing:-.02em;white-space:nowrap}
.ksjp-plan.on .ksjp-plan-price{color:#3b5fff}
.ksjp-plan-price small{font-size:12px;font-weight:500;color:#4a4a6a}
.ksjp-plan-sub{font-size:12px;color:#9096a8;margin-top:3px;min-height:16px}
.ksjp-plan-tag{position:absolute;top:-10px;right:10px;background:#3b5fff;color:#fff;font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px}
.ksjp-note{text-align:center;font-size:12px;color:#9096a8;line-height:1.6;margin-top:10px}
.ksjp-note a{color:inherit;text-decoration:underline}
`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 금액 표시: 5900 → "5,900 원" */
export const payWon = (n) => Number(n || 0).toLocaleString('ko-KR') + ' 원';
export const PAY_HERO_TITLE = '프리미엄으로 업그레이드하세요';
export const PAY_UNIT = '/ 1개월';
export const PAY_UNIT_YEAR = '/ 1년';
/** 지금 고른 쪽의 결제 금액 */
export const payAmount = ({ price, yearPrice, period } = {}) => (period === 'year' && yearPrice ? yearPrice : price);
/** 자동결제 한 줄 (기능 목록의 마지막 줄) */
export const payBillingLine = (price, period) => `${period === 'year' ? '매년' : '매월'} ${payWon(price)} 자동 결제 · 언제든 해지`;
/** 결제 버튼 위 안내. termsUrl 은 우리 약관 주소만 넣는다 */
export const payNoteHTML = (termsUrl, period) => `카드를 등록하면 바로 결제되고, ${period === 'year' ? '365일마다 자동으로 결제돼요. 다음 결제 7일 전에 메일로 알려 드려요.' : '30일마다 자동으로 결제돼요.'}<br>부가세 포함이고 언제든 해지할 수 있어요. 결제하면 <a href="${esc(termsUrl)}" target="_blank" rel="noopener">이용약관</a>의 정기결제·환불 조건에 동의하는 것으로 봐요.`;
/** 월간·연간 칸을 눌렀으면 'month' | 'year', 아니면 '' */
export const payPeriodOf = (e) => { const b = e && e.target && e.target.closest ? e.target.closest('[data-ksjp-period]') : null; return b ? b.dataset.ksjpPeriod : ''; };

let cssDone = false;
export function payOfferHTML({ icon, sub = '', features = [], price, yearPrice = 0, period = 'month', termsUrl = '/terms/#ch2' } = {}) {
  if (!cssDone && typeof document !== 'undefined') { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
  const per = yearPrice && period === 'year' ? 'year' : 'month';
  const amount = payAmount({ price, yearPrice, period: per });
  const rows = [...features.map(esc), payBillingLine(amount, per)];
  const freeMonths = yearPrice ? Math.round(12 - yearPrice / price) : 0;
  const priceBox = yearPrice
    ? `<div class="ksjp-plans" role="radiogroup" aria-label="결제 주기">
        <button type="button" class="ksjp-plan${per === 'month' ? ' on' : ''}" data-ksjp-period="month" role="radio" aria-checked="${per === 'month'}"><div class="ksjp-plan-name">월간</div><div class="ksjp-plan-price">${payWon(price)} <small>${PAY_UNIT}</small></div><div class="ksjp-plan-sub"></div></button>
        <button type="button" class="ksjp-plan${per === 'year' ? ' on' : ''}" data-ksjp-period="year" role="radio" aria-checked="${per === 'year'}">${freeMonths > 0 ? `<span class="ksjp-plan-tag">${freeMonths}개월 무료</span>` : ''}<div class="ksjp-plan-name">연간</div><div class="ksjp-plan-price">${payWon(yearPrice)} <small>${PAY_UNIT_YEAR}</small></div><div class="ksjp-plan-sub">한 달 ${Math.round(yearPrice / 12).toLocaleString('ko-KR')}원꼴</div></button>
      </div>`
    : `<div class="ksjp-price"><div class="ksjp-price-val">${payWon(price)}</div><div class="ksjp-price-unit">${PAY_UNIT}</div></div>`;
  return `<div class="ksjp">
    <div class="ksjp-hero">
      ${icon ? `<img class="ksjp-icon" src="${esc(icon)}" alt="" width="56" height="56">` : ''}
      <div class="ksjp-title">${PAY_HERO_TITLE}</div>
      <div class="ksjp-sub">${sub}</div>
    </div>
    <div class="ksjp-features">${rows.map((r) => `<div class="ksjp-row"><span class="ksjp-check">✓</span> ${r}</div>`).join('')}</div>
    ${priceBox}
    <div class="ksjp-note">${payNoteHTML(termsUrl, per)}</div>
  </div>`;
}
