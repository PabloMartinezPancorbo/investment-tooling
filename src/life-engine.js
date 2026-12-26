/* Lives one financial plan through every market since 1871.
   Everything is in today's money. Each year starts in January: spend first, then twelve months of real market returns. */
(function (root) {
'use strict';
const UK = { // 2026/27, England, Wales and Northern Ireland
  allowance: 12570, basicBand: 37700, additional: 125140, taper: 100000,
  statePension: 12547.6, lumpSum: 268275, isaLimit: 20000, pensionLimit: 60000,
  dividendAllowance: 500, cgtExempt: 3000, dividendBasic: .1075, cgtBasic: .18
};
const FROM = 1871, NEXT = 2027, END = 95;
const DEFAULTS = { age: 60, pot: 400000, spend: 2200, retire: 65, save: 500, pension: 60, stocks: 60, state: 100, fee: .4 };
const LIMITS = { age: [18, 85], pot: [0, 5e6], spend: [100, 20000], retire: [18, 85], save: [0, 5000], pension: [0, 100], stocks: [0, 100], state: [0, 100], fee: [0, 3] };

function incomeTax(income) {
  const free = Math.max(0, UK.allowance - Math.max(0, income - UK.taper) / 2), t = Math.max(0, income - free);
  return .2 * Math.min(t, UK.basicBand) + .4 * Math.max(0, Math.min(t, UK.additional) - UK.basicBand) + .45 * Math.max(0, t - UK.additional);
}
// Whole years only, so anyone whose date falls part-way gets the later age.
const statePensionAge = age => age <= 49 ? 68 : age <= 65 ? 67 : 66;
// Private pensions open at 55 until April 2028, then at 57.
const pensionOpen = (age, year) => age >= (year < 2028 ? 55 : 57);

function clean(p) {
  const o = {};
  for (const k in DEFAULTS) { const v = Number(p && p[k] !== undefined ? p[k] : DEFAULTS[k]), [lo, hi] = LIMITS[k]; if (!Number.isFinite(v)) throw Error('Not a number: ' + k); o[k] = Math.min(hi, Math.max(lo, v)); if (k !== 'fee') o[k] = Math.round(o[k]) }
  o.retire = Math.max(o.age, o.retire); return o;
}

/* One year's income. Order: State Pension, pension up to the tax-free band, ISA, then more pension. */
function drawIncome({ need, state, pen, isa, open, lump }) {
  const net = w => { const free = Math.min(w * .25, lump); return state + w - incomeTax(state + w - free) };
  const base = net(0); let want = Math.max(0, need - base), w = 0, i = 0;
  if (open && want > 0) {
    const room = Math.max(0, UK.allowance - state), whole = room / .75 * .25 <= lump ? room / .75 : room + lump;
    w = Math.min(pen, want, whole); want = Math.max(0, need - net(w));
  }
  i = Math.min(isa, want); want -= i;
  if (open && want > .5 && pen > w) {
    if (net(pen) + i <= need) w = pen; else { let lo = w, hi = pen; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; net(m) + i < need ? lo = m : hi = m } w = hi }
  }
  const free = Math.min(w * .25, lump), tax = incomeTax(state + w - free), got = state + w - tax + i;
  return { pen: w, isa: i, state, tax, lump: free, got, short: Math.max(0, need - got) };
}

function make(history) {
  const S = history.stocks, B = history.bonds, months = S.length, lastStart = FROM + Math.floor((months - 1) / 12);

  /* Live the plan from January of one year. detail also keeps every month and every year's income. */
  function live(plan, start, detail) {
    const p = plan, spa = statePensionAge(p.age), years = END - p.age, mix = p.stocks / 100, keep = Math.pow(1 - p.fee / 100, 1 / 12);
    let pen = p.pot * p.pension / 100, isa = p.pot - pen, lump = UK.lumpSum, failAge = null, why = null;
    const pots = [p.pot], monthly = detail ? [p.pot] : null, index = detail ? [1] : null, income = [], m0 = (start - FROM) * 12;
    const yearSave = p.save * 12; let toPen = Math.min(UK.pensionLimit, yearSave * p.pension / 100), toIsa = Math.min(UK.isaLimit, yearSave - yearSave * p.pension / 100); toPen = Math.min(UK.pensionLimit, yearSave - toIsa);
    let k = 0, m = m0;
    for (; k < years && m < months; k++) {
      const age = p.age + k, working = age < p.retire;
      if (!working) {
        const y = drawIncome({ need: p.spend * 12, state: age >= spa ? UK.statePension * p.state / 100 : 0, pen, isa, open: pensionOpen(age, NEXT + k), lump });
        pen -= y.pen; isa -= y.isa; lump -= y.lump;
        if (y.short > 1 && failAge === null) { failAge = age; why = pen > 1 ? 'locked' : 'empty' }
        if (detail) income.push({ age, year: start + k, ...y });
      }
      for (let j = 0; j < 12 && m < months; j++, m++) {
        const g = (1 + (mix * S[m] + (1 - mix) * B[m]) / 1e5) * keep;
        pen *= g; isa *= g; if (working) { pen += toPen / 12; isa += toIsa / 12 }
        if (detail) { monthly.push(pen + isa); index.push(index[index.length - 1] * g) }
      }
      pots.push(pen + isa);
    }
    const complete = m0 + years * 12 <= months;
    return { start, pots, monthly, index, income, failAge, why, complete, end: pen + isa, state: failAge !== null ? 'failed' : complete ? 'lasted' : 'open' };
  }

  function all(plan) {
    const p = clean(plan), runs = []; for (let y = FROM; y <= lastStart; y++) runs.push(live(p, y));
    const full = runs.filter(r => r.complete), lasted = full.filter(r => r.failAge === null).length;
    return { plan: p, runs, total: full.length, lasted, rate: full.length ? lasted / full.length : 0 };
  }
  function rate(plan) { const p = clean(plan); let n = 0, ok = 0; for (let y = FROM; (y - FROM + END - p.age) * 12 <= months; y++) { n++; if (live(p, y).failAge === null) ok++ } return { total: n, lasted: ok, rate: n ? ok / n : 0 } }

  /* The smallest single change that reaches the goal, or null when that change alone can't do it. */
  function rescue(plan, goal) {
    const p = clean(plan), good = q => rate(q).rate >= goal - 1e-9;
    const least = (key, lo, hi, step, dir) => { // the first step that works, by halving, then checked
      let a = 0, b = Math.floor((hi - lo) / step); if (b < 1 || !good({ ...p, [key]: p[key] + dir * b * step })) return null;
      while (b - a > 1) { const c = (a + b) >> 1; good({ ...p, [key]: p[key] + dir * c * step }) ? b = c : a = c } return p[key] + dir * b * step
    };
    let later = null; for (let a = p.retire + 1; a <= Math.min(80, LIMITS.retire[1]); a++) if (good({ ...p, retire: a })) { later = a; break }
    return { retire: later, spend: least('spend', 100, p.spend, 25, -1), save: p.age < p.retire ? least('save', p.save, LIMITS.save[1], 25, 1) : null };
  }
  /* The other way round: the furthest each single change can go while still reaching the goal. */
  function spare(plan, goal) {
    const p = clean(plan), good = q => rate(q).rate >= goal - 1e-9;
    if (!good(p)) return { retire: null, spend: null, save: null };
    const most = (key, limit, step, dir) => { let a = 0, b = Math.floor(Math.abs(limit - p[key]) / step); while (a < b) { const c = (a + b + 1) >> 1; good({ ...p, [key]: p[key] + dir * c * step }) ? a = c : b = c - 1 } return a ? p[key] + dir * a * step : null };
    let sooner = null; for (let a = p.retire - 1; a >= p.age && good({ ...p, retire: a }); a--) sooner = a;
    return { retire: sooner, spend: most('spend', LIMITS.spend[1], 25, 1), save: p.age < p.retire ? most('save', 0, 25, -1) : null };
  }
  /* The money after some years, across every start in history that has that many years. */
  function range(plan, years) {
    const p = clean(plan), v = [];
    for (let y = FROM; (y - FROM + years) * 12 <= months; y++) v.push({ year: y, money: live(p, y).pots[years] });
    v.sort((a, b) => a.money - b.money);
    return { n: v.length, low: v[0], mid: v[v.length >> 1], high: v[v.length - 1] };
  }
  /* Every big fall of this mix since 1871, and what moving out of shares for a while would have done.
     A fall starts at a high and ends when that high is reached again. Selling moves everything to bonds. */
  function falls(plan, size = .2, waits = [12, 36, 60], after = 120) {
    const p = clean(plan), mix = p.stocks / 100, keep = Math.pow(1 - p.fee / 100, 1 / 12);
    const grow = (i, m) => (1 + (m * S[i] + (1 - m) * B[i]) / 1e5) * keep, list = [];
    let now = 1, high = 1, at = 0, fall = null;
    for (let i = 0; i < months; i++) {
      now *= grow(i, mix);
      if (now >= high) { if (fall) { list.push({ ...fall, years: (i + 1 - fall.from) / 12 }); fall = null } high = now; at = i + 1; continue }
      if (!fall && 1 - now / high >= size) fall = { from: at, hit: i + 1 };
    }
    if (fall) list.push({ ...fall, years: null });
    const tested = list.filter(f => f.hit + after <= months), sold = waits.map(wait => {
      let worse = 0;
      for (const f of tested) { let stay = 1, sell = 1; for (let i = f.hit; i < f.hit + after; i++) { stay *= grow(i, mix); sell *= grow(i, i < f.hit + wait ? 0 : mix) } if (sell < stay) worse++ }
      return { wait, worse, n: tested.length };
    });
    const back = list.filter(f => f.years !== null).map(f => f.years);
    return { count: list.length, recovered: back.length, shortest: back.length ? Math.min(...back) : null, longest: back.length ? Math.max(...back) : null, sold };
  }
  /* Monte Carlo: made-up futures from today, built by shuffling five-year pieces of history.
     The same seed gives the same pieces, so two plans or two scenarios face the same luck.
     lower takes that much off every year's return. crash drops shares by that much in the last year of work. */
  function futures(plan, { runs = 1000, block = 60, seed = 1, lower = 0, crash = 0 } = {}) {
    const p = clean(plan), length = (END - p.age) * 12, cut = lower / 12 * 1e5, hit = Math.max(0, p.retire - p.age - 1) * 12, down = (Math.pow(1 - crash, 1 / 12) - 1) * 1e5;
    let a = seed >>> 0;
    const random = () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
    const stocks = new Float64Array(length), bonds = new Float64Array(length), one = make({ stocks, bonds }), all = [];
    let lasted = 0;
    for (let n = 0; n < runs; n++) {
      for (let i = 0, j = 0; i < length; i++, j++) { if (i % block === 0) j = Math.floor(random() * months); const m = j % months; stocks[i] = S[m] - cut; bonds[i] = B[m] - cut }
      if (crash) for (let i = hit; i < Math.min(length, hit + 12); i++) stocks[i] = down;
      const r = one.live(p, FROM); if (r.failAge === null) lasted++; all.push(r.pots);
    }
    const low = [], mid = [], high = [];
    for (let k = 0; k <= END - p.age; k++) { const v = all.map(x => x[k]).sort((x, y) => x - y), q = f => v[Math.round(f * (v.length - 1))]; low.push(q(.1)); mid.push(q(.5)); high.push(q(.9)) }
    return { runs, lasted, low, mid, high, some: all.slice(0, 12) };
  }
  /* The most that could have been spent each month and still reached the goal. */
  function safeSpend(plan, goal = 1) {
    const p = clean(plan); let a = 0, b = LIMITS.spend[1] / 25;
    while (a < b) { const c = (a + b + 1) >> 1; rate({ ...p, spend: c * 25 }).rate >= goal - 1e-9 ? a = c : b = c - 1 }
    return a * 25 < LIMITS.spend[0] ? 0 : a * 25;
  }
  /* A few everyday changes, ranked by how much each adds to that safe monthly spending. */
  function helps(plan, goal = 1) {
    const p = clean(plan), base = safeSpend(p, goal), tries = [];
    if (p.age < p.retire && p.retire < LIMITS.retire[1]) tries.push(['retire', { retire: p.retire + 1 }]);
    if (p.age < p.retire && p.save + 200 <= LIMITS.save[1]) tries.push(['save', { save: p.save + 200 }]);
    if (p.fee >= .2) tries.push(['fee', { fee: Math.round((p.fee - .2) * 100) / 100 }]);
    return { safe: base, changes: tries.map(([key, change]) => ({ key, change, gain: safeSpend({ ...p, ...change }, goal) - base })).sort((a, b) => b.gain - a.gain) };
  }
  function pick(result) { // the hardest and the most middling of the finished histories
    const full = result.runs.filter(r => r.complete); if (!full.length) return { worst: null, middle: null };
    const score = r => r.failAge !== null ? r.failAge - 1000 : r.end, s = [...full].sort((a, b) => score(a) - score(b)); return { worst: s[0].start, middle: s[s.length >> 1].start };
  }
  return { live: (plan, start, detail) => live(clean(plan), start, detail), all, rate, rescue, spare, range, falls, futures, safeSpend, helps, pick, lastStart, months };
}

/* A plan as a short, readable link: plan-60-400000-2200-65-500-60-60-100-40 */
const KEYS = Object.keys(DEFAULTS);
const encode = plan => { const p = clean(plan); return 'plan-' + KEYS.map(k => k === 'fee' ? Math.round(p.fee * 100) : p[k]).join('-') };
function decode(text) { const m = /^#?plan((?:-\d{1,8}){9})$/.exec(text || ''); if (!m) return null; const v = m[1].slice(1).split('-').map(Number), p = {}; KEYS.forEach((k, i) => p[k] = k === 'fee' ? v[i] / 100 : v[i]); return clean(p) }

/* A taxable account for a basic-rate taxpayer: dividend tax each year, capital gains tax only when sold. */
function taxable({ initial, yearly, years, rate, dividend = .02 }) {
  let v = initial, cost = initial; const d = Math.max(0, Math.min(dividend, rate)), out = [initial];
  for (let y = 0; y < years; y++) { const paid = v * d, tax = Math.max(0, paid - UK.dividendAllowance) * UK.dividendBasic; v = v * (1 + rate) - tax + yearly; cost += paid - tax + yearly; out.push(v - Math.max(0, v - cost - UK.cgtExempt) * UK.cgtBasic) }
  return out;
}
const api = { UK, FROM, NEXT, END, DEFAULTS, LIMITS, incomeTax, statePensionAge, pensionOpen, drawIncome, clean, make, encode, decode, taxable };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.InvestIQLife = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
