// 공매 알리미 공통 매칭 (웹·발송 공용)
// cond = { r:[시도], g:'시군구 단어', u:[용도중분류], k:'키워드', a:최저가 최소(만원), b:최대(만원), f:최소 유찰횟수, e:1(지분 제외), l:1(임대 포함) }
const GM_SIDO = { 서울: '서울특별시', 경기: '경기도', 인천: '인천광역시', 부산: '부산광역시', 대구: '대구광역시', 광주: '광주', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 강원: '강원', 충북: '충청북도', 충남: '충청남도', 전북: '전북', 전남: '전남', 경북: '경상북도', 경남: '경상남도', 제주: '제주' };
const GM_USE = { 주거: '주거용건물', 상가: '상가용및업무용건물', 토지: '토지', 복합: '용도복합용건물', 공장: '산업용및기타특수용건물' };
function gmMatch(items, cond, now) {
  const r = (cond.r || []).map(s => GM_SIDO[s] || s), u = (cond.u || []).map(s => GM_USE[s] || s);
  const gs = String(cond.g || '').split(/[,\s]+/).filter(Boolean);
  const ks = String(cond.k || '').split(/[,\s]+/).map(s => s.toLowerCase()).filter(Boolean);
  const a = (+cond.a || 0) * 10000, b = (+cond.b || 0) * 10000, f = +cond.f || 0;
  return items.filter(it => {
    if (it.be && it.be < now) return false;
    if (r.length && !r.some(s => (it.sd || '').includes(s))) return false;
    if (gs.length && !gs.some(g => (it.sg + ' ' + it.t).includes(g))) return false;
    if (u.length && !u.includes(it.u1)) return false;
    if (ks.length && !ks.some(k => `${it.t} ${it.u2} ${it.org}`.toLowerCase().includes(k))) return false;
    if (a && it.lp && it.lp < a) return false;
    if (b && it.lp && it.lp > b) return false;
    if (f && it.uf < f) return false;
    if (cond.e && it.al) return false;
    if (!cond.l && it.dm) return false;
    return true;
  }).sort((x, y) => x.be < y.be ? -1 : 1);
}
function gmDday(c, now) {
  if (!c) return '';
  const d = Math.floor((Date.parse(c.slice(0, 10)) - Date.parse(now.slice(0, 10))) / 86400000);
  return d <= 0 ? '오늘 마감' : 'D-' + d;
}
function gmUrl(it) { return `https://www.onbid.co.kr/op/cltrpbancinf/cltrdtl/CltrDtlController/mvmnCltrDtl.do?onbidCltrno=${it.id}&onbidPbancNo=${it.pb}&pbctNo=${it.pn}&pbctCdtnNo=${it.cn}`; }
function won(p) { if (!p) return '비공개'; return p >= 1e8 ? (p / 1e8).toFixed(p >= 1e10 ? 0 : 1).replace(/\.0$/, '') + '억' : Math.round(p / 1e4).toLocaleString() + '만'; }
function gmRate(it) { return it.ap && it.lp ? Math.round(it.lp / it.ap * 100) + '%' : ''; }
if (typeof module !== 'undefined') module.exports = { gmMatch, gmDday, gmUrl, won, gmRate, GM_SIDO, GM_USE };
