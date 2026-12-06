// 공매 알리미: 온비드 부동산 물건목록(입찰 예정·진행) 수집 → data/items.json
// env: DATA_GO_KR_KEY
import fs from 'node:fs';
const KEY = process.env.DATA_GO_KR_KEY;
if (!KEY) { console.error('DATA_GO_KR_KEY 없음'); process.exit(1); }
const URL0 = 'https://apis.data.go.kr/B010003/OnbidRlstListSrvc2/getRlstCltrList2';
const PRPT = '0007,0010,0005,0002,0003,0006,0008,0011,0013';
const ROWS = 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const kst = () => new Date(Date.now() + 9 * 3600e3);
const nowStr = kst().toISOString().slice(0, 16).replace(/[-T:]/g, '');           // YYYYMMDDHHMM
const limit = new Date(Date.now() + 9 * 3600e3 + 35 * 86400e3).toISOString().slice(0, 10).replace(/-/g, '') + '2359';

async function call(q, page) {
  const u = `${URL0}?serviceKey=${encodeURIComponent(KEY)}&pageNo=${page}&numOfRows=${ROWS}&resultType=json&prptDivCd=${encodeURIComponent(PRPT)}&${q}`;
  for (let i = 0; i < 4; i++) {
    try {
      const t = await (await fetch(u)).text(); const j = JSON.parse(t);
      if (!j.body) throw new Error(t.slice(0, 150));
      const it = j.body.items?.item; return { total: +j.body.totalCount || 0, items: it ? [].concat(it) : [] };
    } catch (e) { console.log('retry', q, page, e.message.slice(0, 100)); await sleep(2500 * (i + 1)); }
  }
  throw new Error('call failed');
}
const n = v => { const x = Number(String(v ?? '').replace(/[^\d.]/g, '')); return isFinite(x) && x > 0 ? x : 0; };
const dt = s => s && s.length >= 12 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}` : '';
function slim(x) {
  return {
    id: x.onbidCltrno, pb: x.onbidPbancNo, cn: x.pbctCdtnNo, pn: x.pbctNo,
    pd: x.prptDivNm || '', dm: x.dspsMthodCd === '0002' ? 1 : 0,
    t: x.onbidCltrNm || '', u1: x.cltrUsgMclsCtgrNm || '', u2: x.cltrUsgSclsCtgrNm || '',
    sd: x.lctnSdnm || '', sg: x.lctnSggnm || '',
    ap: n(x.apslEvlAmt), lp: n(x.lowstBidPrcIndctCont), uf: +x.usbdNft || 0,
    bs: dt(x.cltrBidBgngDt), be: dt(x.cltrBidEndDt),
    la: x.landSqms || 0, ba: x.bldSqms || 0, org: x.orgNm || '',
    pv: x.pvctTrgtYn === 'Y' ? 1 : 0, al: x.alcYn === 'Y' ? 1 : 0
  };
}
(async () => {
  fs.mkdirSync('data', { recursive: true });
  const prev = fs.existsSync('data/items.json') ? JSON.parse(fs.readFileSync('data/items.json', 'utf8')) : { items: [] };
  const seen = Object.fromEntries((prev.items || []).map(b => [b.id, b.seen]));
  const store = new Map(); let calls = 0, got = 0;
  for (const q of ['pvctTrgtYn=N&dspsMthodCd=0001', 'pvctTrgtYn=N&dspsMthodCd=0002', 'pvctTrgtYn=Y&dspsMthodCd=0001', 'pvctTrgtYn=Y&dspsMthodCd=0002']) {
    for (let p = 1; p <= 60; p++) {
      const { total, items } = await call(q, p); calls++;
      for (const x of items) {
        got++;
        const e = x.cltrBidEndDt || '';
        if (!e || e < nowStr || e > limit) continue;                 // 마감 지났거나 2999 같은 미정 일정 제외
        if (/취소|낙찰|유찰|마감/.test(x.pbctStatNm || '')) continue;
        const b = slim(x); const o = store.get(b.id);
        if (!o || b.be < o.be) store.set(b.id, b);              // 같은 물건 여러 회차면 가장 가까운 회차만
      }
      if (p * ROWS >= total || !items.length) break;
      await sleep(250);
    }
  }
  const t0 = kst().toISOString().slice(0, 10);
  const items = [...store.values()].map(b => (b.seen = seen[b.id] || t0, b)).sort((a, b) => a.be < b.be ? -1 : 1);
  fs.writeFileSync('data/items.json', JSON.stringify({ updatedAtKST: kst().toISOString().slice(0, 16).replace('T', ' '), source: '한국자산관리공사 온비드 부동산 물건목록(공공데이터포털)', total: items.length, items }));
  console.log(`호출 ${calls}회, 받은 물건 ${got}건, 35일 안에 입찰 마감인 물건 ${items.length}건 저장`);
})();
