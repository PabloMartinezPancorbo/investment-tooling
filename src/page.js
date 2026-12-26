const L = window.InvestIQLife, $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, KEY = 'investiq-plan';
const NF = n => Math.round(n).toLocaleString('en-GB'), near = n => { const a = Math.abs(n); return a >= 1e6 ? '£' + (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + ' million' : a >= 1e4 ? '£' + NF(Math.round(n / 1e3) * 1e3) : '£' + NF(Math.round(n / 100) * 100) };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], when = (start, m) => MONTHS[m % 12] + ' ' + (start + Math.floor(m / 12)), pct = x => Math.round(x * 100) + '%';
const EXAMPLE = { ...L.DEFAULTS, spend: 2700 };
const PAST = { 1929: 'Shares have boomed for years. The Wall Street Crash is nine months away.', 1973: 'An oil shock and years of high inflation are about to begin.', 2008: 'Banks are about to fail around the world.' };

const E = L.make(await (await fetch('data/history.json')).json()), store = { get() { try { return localStorage.getItem(KEY) } catch { return null } }, set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY) } catch { } } };
let mine = L.decode(location.hash) || L.decode(store.get()), base = mine || L.clean(EXAMPLE), plan = base, res = E.all(plan), picks = E.pick(res), sel = picks.worst ?? 1929, custom = null, land = null, flights = [];

// ---------- the landscape
try { const { landscape } = await import('./landscape.js'); land = window.LAND = landscape($('land'), res.runs.length, L.FROM, calm); land.scale(res.runs); land.set(res); land.reveal = 1 } catch (e) { console.warn(e); document.body.classList.add('nogl') }

// ---------- applying a plan
const fill = () => { $('q-age').value = base.age; $('q-pot').value = NF(base.pot); $('q-spend').value = NF(base.spend); $('note').textContent = mine ? 'These are your numbers. They stay on this device.' : 'These are example numbers. Use yours: they stay on this device.' };
const link = () => location.href.split('#')[0] + '#' + L.encode(plan);
function use(p, { own = true, fresh = false } = {}) {
  plan = L.clean(p); res = E.all(plan); picks = E.pick(res); if (fresh) { base = plan; custom = null; sel = picks.worst ?? 1929; land?.scale(res.runs) } land?.set(res);
  if (own) { mine = base; store.set(L.encode(plan)); history.replaceState(null, '', '#' + L.encode(plan)) } draw()
}

// ---------- the verdict, and one year at a time
const run = y => res.runs[y - L.FROM];
function outcome(r) { const end = r.start + r.pots.length - 1; return r.state === 'failed' ? r.why === 'locked' ? `you can’t pay the bills at ${r.failAge}: the rest is locked in your pension.` : `your money runs out at ${r.failAge}.` : r.state === 'lasted' ? `you reach ${L.END} with ${near(r.end)} left.` : `you’d have ${near(r.end)} today. That history isn’t finished, so it isn’t counted.` }
function bars() {
  const c = $('bars'), d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const n = res.runs.length, s = (w - 26) / (n - 1);
  res.runs.forEach((r, i) => { const x = 13 + i * s, on = r.start === sel, tall = r.state === 'failed' ? .35 + .55 * (r.failAge - plan.age) / (L.END - plan.age) : .92; g.fillStyle = r.state === 'failed' ? '#c42f19' : r.state === 'lasted' ? '#00796d' : '#a9bcc0'; const bw = on ? 5 : Math.max(1, s * .62); g.fillRect(x - bw / 2, on ? 0 : h * (1 - tall), bw, on ? h : h * tall) })
}
function year() { const r = run(sel); $('scrubtext').textContent = `If today were January ${sel}, ${outcome(r)}`; $('year').setAttribute('aria-valuetext', $('scrubtext').textContent); $('fly').textContent = `Fly through ${sel}`; if (land) { land.sel = scene === 'verdict' ? sel - L.FROM : -1; land.dirty = 1 } bars() }

// ---------- flights
function story(y) {
  const r = E.live(plan, y, true), m = r.monthly, ix = r.index, n = m.length - 1, stop = r.failAge === null ? n : (r.failAge - plan.age) * 12, age = i => plan.age + Math.floor(i / 12), out = []; let peak = 0, best = { fall: 0 };
  for (let i = 0; i <= stop; i++) { if (ix[i] > ix[peak]) peak = i; const f = 1 - ix[i] / ix[peak]; if (f > best.fall) best = { fall: f, i, peak } } // the deepest market fall, before any spending
  out.push({ at: .02, text: PAST[y] || (r.state === 'failed' && y === picks.worst ? 'This is the hardest finished history for your plan.' : 'You don’t know what’s coming. Nobody did.') });
  if (best.fall > .1) { out.push({ at: best.i / n, text: `By ${when(y, best.i)} your investments have lost ${pct(best.fall)} after inflation. You’re ${age(best.i)}, with ${near(m[best.i])} left.` }); let back = -1; for (let i = best.i; i <= stop; i++) if (ix[i] >= ix[best.peak]) { back = i; break } if (back > 0) out.push({ at: back / n, text: `Markets take until ${when(y, back)} to win that back.` }); else if (r.state === 'failed') out.push({ at: Math.min(.96, (best.i / n + stop / n) / 2), text: 'You’re still spending while they’re down, so the recovery comes too late.' }) }
  const spa = L.statePensionAge(plan.age), f = r.failAge; let end;
  if (r.state === 'failed') end = r.why === 'locked' ? `In ${y + f - plan.age} you’re ${f} and can’t pay the bills. The rest is locked in your pension until 57.` : `In ${y + f - plan.age}, at ${f}, the money runs out. ${f >= spa ? 'From here you’d have only the State Pension.' : `Your State Pension doesn’t start until ${spa}.`}`;
  else if (r.state === 'lasted') end = `You reach ${L.END} with ${near(r.end)} left.`; else end = `By ${when(y, n)} you’re ${age(n)}, with ${near(m[n])}. This one isn’t finished.`;
  out.push({ at: r.state === 'failed' ? Math.min(.985, stop / n) : .97, text: end, end: r.state }); return { r, beats: out.sort((a, b) => a.at - b.at) }
}
const years = () => [...new Set([1929, 1973, 2008, custom ?? picks.worst ?? 1966])];
function buildFlights() {
  const ys = years(); if (flights.map(f => f.y).join() !== ys.join()) { $('flights').innerHTML = ys.map(y => `<section class="flight" data-scene="flight" data-y="${y}"><div><h2>If today were January ${y}</h2><div></div></div></section>`).join(''); flights = [...$('flights').children].map(el => ({ el, y: +el.dataset.y })) }
  for (const f of flights) { Object.assign(f, story(f.y)); const box = f.el.querySelector('div>div'); box.innerHTML = ''; for (const b of f.beats) { const p = document.createElement('p'); p.className = 'beat ' + (b.end ? 'end ' + b.end : ''); p.textContent = b.text; box.append(p); b.p = p } }
}

// ---------- what saves you
const SL = [['retire', 'Retire at', () => plan.age, () => Math.max(75, plan.age), 1, v => v], ['spend', 'Monthly spend', () => 500, () => Math.max(6000, base.spend * 1.5), 25, v => '£' + NF(v)], ['save', 'Monthly saving', () => 0, () => Math.max(3000, base.save), 25, v => '£' + NF(v)], ['stocks', 'In shares', () => 0, () => 100, 5, v => v + '%']];
const UKSL = [['pension', 'Share held in pensions, not ISAs', () => 0, () => 100, 5, v => v + '%'], ['state', 'Share of the full State Pension I’ll get', () => 0, () => 100, 5, v => v + '%'], ['fee', 'Yearly fees', () => 0, () => 2, .1, v => v.toFixed(1) + '%']];
for (const [box, list] of [['sliders', SL], ['ukset', UKSL]]) for (const [k, name, , , step] of list) { const l = document.createElement('label'); l.className = 'sl'; l.innerHTML = `<span>${name} <b></b></span><input type="range" step="${step}" id="s-${k}">`; $(box).append(l); l.lastChild.addEventListener('input', e => { const v = +e.target.value; use({ ...plan, [k]: v }, { own: !!mine }); }) }
function levers() {
  for (const [k, , lo, hi, , f] of [...SL, ...UKSL]) { const i = $('s-' + k); i.min = lo(); i.max = hi(); i.value = plan[k]; i.previousElementSibling.lastChild.textContent = f(plan[k]); i.setAttribute('aria-valuetext', f(plan[k])); if (k === 'save') i.parentNode.hidden = plan.age >= plan.retire }
  $('l-n').textContent = `${res.lasted} of ${res.total}`; $('l-of').textContent = 'histories last to 95'; $('levers').classList.toggle('poor', res.rate < .8); $('undo').hidden = L.encode(plan) === L.encode(base); clearTimeout(levers.t); levers.t = setTimeout(rescue, 120)
}
function rescue() {
  const box = $('rescue'); box.innerHTML = ''; const p = document.createElement('p'), d = document.createElement('div'); box.append(p, d); if (res.rate === 1) { p.textContent = 'Your plan survives every finished history. Try spending more, or stopping sooner.'; return }
  const goal = res.rate < .95 ? .95 : 1, r = E.rescue(plan, goal), opts = []; if (r.retire) opts.push([`Retire at ${r.retire}`, { retire: r.retire }]); if (r.spend) opts.push([`Spend £${NF(plan.spend - r.spend)} less a month`, { spend: r.spend }]); if (r.save) opts.push([`Save £${NF(r.save - plan.save)} more a month`, { save: r.save }]);
  p.textContent = opts.length ? `${opts.length > 1 ? 'Any one of these' : 'This one change'} would have been enough in ${goal === 1 ? 'every finished history' : 'at least 95 of every 100 histories'}:` : 'No single change is enough here. Try combining a few.'; d.tabIndex = -1; for (const [t, c] of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { use({ ...plan, ...c }, { own: !!mine }); $('levers').querySelector('h2').scrollIntoView({ block: 'nearest' }) }; d.append(b) }
}
$('undo').onclick = () => use(base, { own: !!mine });

// ---------- UK income
const PARTS = [['state', 'State Pension', '#ffd166'], ['pen', 'Your pension', '#5fd0c0'], ['isa', 'Your ISA', '#9db8ff'], ['tax', 'Income tax paid', '#ff8a75'], ['short', 'Missing', '#ffffff40']];
$('key').innerHTML = PARTS.map(([, n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
function uk() {
  const s = $('hist'), was = +s.value, opts = [[picks.middle, 'a middling history'], [picks.worst, 'the hardest finished history'], ...years().map(y => [y, PAST[y] ? { 1929: 'the Wall Street Crash', 1973: 'the oil shock', 2008: 'the financial crisis' }[y] : 'your choice'])].filter(([y], i, a) => y && a.findIndex(o => o[0] === y) === i); s.innerHTML = opts.map(([y, n]) => `<option value="${y}">January ${y}, ${n}</option>`).join(''); if (opts.some(o => o[0] === was)) s.value = was; incomeChart()
}
function incomeChart() {
  const y = +$('hist').value, r = E.live(plan, y, true), svg = $('income'), w = svg.clientWidth, h = svg.clientHeight, a0 = plan.retire, n = L.END - a0, x0 = 52, bw = (w - x0) / n, need = plan.spend * 12;
  const rows = r.income.map(i => { const gross = i.state + i.pen + i.isa, own = i.state + i.pen - i.tax; let state = Math.min(i.state, own), pen = Math.max(0, own - state); return { age: i.age, state, pen, isa: i.isa, tax: i.tax, short: i.short > 1 ? i.short : 0, lump: gross } }), max = Math.max(need * 1.12, ...rows.map(i => i.state + i.pen + i.isa + i.tax + i.short)) * 1.04, Y = v => h - 28 - v / max * (h - 44); let out = '';
  for (const v of [0, need]) out += `<line x1="${x0}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ffffff${v ? '88' : '55'}" ${v ? 'stroke-dasharray="4 5"' : ''}/>`; out += `<text x="0" y="${Y(need) + 4}">£${need >= 1e4 ? Math.round(need / 1e3) + 'k' : NF(need)}</text>`;
  rows.forEach((i, k) => { let v = 0; for (const [key, , c] of PARTS) { if (i[key] <= 0) continue; const t = Y(v + i[key]); out += `<rect x="${x0 + k * bw + .75}" width="${Math.max(1, bw - 1.5)}" y="${t}" height="${Math.max(0, Y(v) - t)}" fill="${c}"/>`; v += i[key] } });
  const step = n > 24 ? (w < 600 ? 10 : 5) : n > 12 ? 5 : 2; for (let a = a0; a < L.END; a++) if (a === a0 || a % step === 0 && a - a0 >= step * .5) out += `<text x="${x0 + (a - a0 + .5) * bw}" y="${h - 8}" text-anchor="middle">${a === a0 ? 'Age ' + a : a}</text>`; svg.innerHTML = out;
  const spa = L.statePensionAge(plan.age), open = L.pensionOpen(plan.age, L.NEXT) && (plan.age >= 57 || plan.age === 56), tax = r.income.reduce((s, i) => s + i.tax, 0), last = r.income.length;
  const facts = [[spa <= plan.age ? 'Now' : 'Age ' + spa, spa <= plan.age ? 'You’ve reached State Pension age' : 'Your State Pension starts, under current law'], [plan.age >= 57 ? 'Open' : 'Age 57', plan.age >= 57 ? 'You can already use your private pension' : plan.age >= 55 ? 'You could take pension money now, but the age rises to 57 in April 2028' : 'Your private pension opens'], [near(tax), `Income tax over ${last} ${last === 1 ? 'year' : 'years'} of retirement in this history`]]; $('facts').innerHTML = facts.map(([b, t]) => `<p><b>${b}</b>${t}</p>`).join('');
  const al = $('ukalert'); al.hidden = r.failAge === null; if (r.failAge !== null) al.textContent = r.why === 'locked' ? `At ${r.failAge} your ISA is empty and your pension is still locked. Holding less in pensions, or retiring later, closes the gap.` : `From ${r.failAge} the pots are empty, and ${r.failAge >= spa ? 'the State Pension is all that’s left' : `there’s nothing until your State Pension at ${spa}`}.`
}
$('hist').onchange = incomeChart;

// ---------- everything that depends on the plan
function draw() {
  $('v-n').textContent = `${res.lasted} of ${res.total}`; $('v-of').textContent = 'times, it lasted'; $('verdict').classList.toggle('poor', res.rate < .8); const lost = res.total - res.lasted;
  $('v-text').textContent = `Each ridge is your life, started in a different year. Taller means more money left. ${lost ? `In the ${lost === 1 ? 'red one' : NF(lost) + ' red ones'}, you run out before 95.` : 'None of the finished histories ran out before 95.'}`;
  const work = plan.age < plan.retire; $('assume').textContent = `Assumes ${work ? `you retire at ${plan.retire}, saving £${NF(plan.save)} a month until then` : 'you’ve already retired'}, ${plan.state === 100 ? 'the full State Pension' : plan.state ? `${plan.state}% of the State Pension` : 'no State Pension'} and ${plan.stocks}% in shares. Change it all below.`;
  const y = $('year'); y.min = L.FROM; y.max = E.lastStart; y.value = sel; buildFlights(); year(); levers(); uk(); $('url').textContent = link(); $('kept').textContent = ''; axes(); scroll()
}

// ---------- the form
const parse = i => { const t = $(i).value.replace(/[£,\s]/g, ''); return /^\d+$/.test(t) ? +t : NaN };
$('form').addEventListener('submit', e => {
  e.preventDefault(); const v = { age: parse('q-age'), pot: parse('q-pot'), spend: parse('q-spend') }, why = { age: 'Enter an age from 18 to 85.', pot: 'Enter savings from £0 to £5,000,000.', spend: 'Enter monthly spending from £100 to £20,000.' }; let bad = null;
  for (const k in v) { const [lo, hi] = L.LIMITS[k], ok = v[k] >= lo && v[k] <= hi; $('q-' + k).setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = k } $('bad').textContent = bad ? why[bad] : ''; if (bad) { $('q-' + bad).focus(); return }
  document.activeElement?.blur(); const keep = mine ? base : L.DEFAULTS, retire = mine && v.age <= base.retire ? base.retire : Math.max(65, v.age); mine = plan; use({ ...keep, ...v, retire }, { fresh: true }); fill(); $('verdict').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
});
for (const k of ['pot', 'spend']) $('q-' + k).addEventListener('blur', () => { const n = parse('q-' + k); if (n >= 0) $('q-' + k).value = NF(n) });
$('year').addEventListener('input', e => { sel = +e.target.value; year() });
$('fly').onclick = () => { if (![1929, 1973, 2008].includes(sel)) custom = sel; buildFlights(); uk(); measure(); flights.find(f => f.y === sel).el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) };

// ---------- keep it
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('kept').textContent = 'Copied. Paste it somewhere safe, and it opens exactly this plan.' } catch { const r = document.createRange(); r.selectNodeContents($('url')); getSelection().removeAllRanges(); getSelection().addRange(r); $('kept').textContent = 'Your browser blocked copying, so the link is selected for you to copy.' } };
if (navigator.share) { $('share').hidden = false; $('share').onclick = () => navigator.share({ title: 'My plan in InvestIQ', url: link() }).catch(() => { }) }
$('forget').onclick = () => { store.set(null); history.replaceState(null, '', location.pathname + location.search); mine = null; use(EXAMPLE, { own: false, fresh: true }); fill(); $('kept').textContent = 'Forgotten. This device no longer holds your numbers, but any link you copied still does.' };
addEventListener('hashchange', () => { const p = L.decode(location.hash); if (p && L.encode(p) !== L.encode(plan)) { mine = p; use(p, { fresh: true }); fill() } });

// ---------- scrolling drives the camera
let scene = 'ask', flight = null, prog = 0; const scenes = () => [...document.querySelectorAll('[data-scene]')]; let list = [];
function measure() { list = scenes() }
function scroll() {
  if (!list.length) return; const mid = innerHeight * .5; let s = list[0]; for (const e of list) if (e.getBoundingClientRect().top <= mid) s = e; const r = s.getBoundingClientRect(), was = scene; scene = s.dataset.scene; document.body.classList.toggle('at-levers', scene === 'levers');
  flight = scene === 'flight' ? flights.find(f => f.el === s) : null; if (flight) { prog = Math.max(0, Math.min(1, (-r.top + innerHeight * .15) / (r.height - innerHeight * 1.05))); for (const b of flight.beats) b.p.classList.toggle('on', prog >= b.at - .012) }
  if (land) { land.focus = flight ? 1 : 0; if (flight) { land.fly(flight.r); land.head = prog } land.view = scene === 'levers' ? 'side' : scene === 'ask' ? 'ask' : 'front'; const sl = scene === 'verdict' ? sel - L.FROM : -1; if (land.sel !== sl) land.sel = sl; land.dirty = 1 } if (was !== scene) axes()
}
addEventListener('scroll', scroll, { passive: true });

let marks = []; function axes() {
  if (!land) return; const n = L.END - plan.age, ys = [1871, 1900, 1929, 1950, 1973, 2000, 2026], ages = [plan.age, plan.retire > plan.age + (innerWidth > 820 ? 4 : 9) ? plan.retire : null, L.END].filter(Boolean); marks = [...ys.map(y => ({ t: y, x: land.W + 1.2, z: land.z(y), y: 1 })), ...ages.map(a => ({ t: a === plan.retire && a !== plan.age ? 'Retire, ' + a : 'Age ' + a, x: (a - plan.age) / n * land.W, z: land.depth + 3, c: 1 }))];
  $('axes').innerHTML = marks.map(m => `<span>${m.t}</span>`).join(''); marks.forEach((m, i) => m.el = $('axes').children[i])
}
function overlay() {
  const show = !flight; for (const m of marks) { const p = land.project(m.x, 0, m.z), ok = show && p.on && p.x > (innerWidth > 820 ? innerWidth * .42 : m.c ? 26 : 4) && p.x < innerWidth - 12 && p.y > 60 && p.y < innerHeight - 8; m.el.style.opacity = ok ? 1 : 0; if (ok) m.el.style.transform = `translate(${p.x}px,${p.y}px) translate(${m.c ? '-50%' : p.x > innerWidth - 60 ? '-100%' : '0'},-50%)` }
  const h = $('head'); if (flight) { const n = flight.r.monthly.length - 1, m = prog * n, p = land.headAt(m), i = Math.floor(m); h.classList.add('on'); h.classList.toggle('dead', flight.r.failAge !== null && m >= (flight.r.failAge - plan.age) * 12); const w = $('headtext').offsetWidth / 2 + 10, x = Math.max(w, Math.min(innerWidth - w, p.x)); h.style.transform = `translate(${p.x}px,${p.y}px)`; $('headtext').style.marginLeft = (x - p.x) + 'px'; $('headtext').textContent = `${flight.y + Math.floor(i / 12)}, age ${plan.age + Math.floor(i / 12)}: ${near(flight.r.monthly[i])}` } else h.classList.remove('on')
}
$('land').addEventListener('click', e => { if (scene !== 'verdict' || !land) return; const r = $('land').getBoundingClientRect(), k = land.rowAt(e.clientX - r.left, e.clientY - r.top); if (k >= 0) { sel = L.FROM + k; $('year').value = sel; year() } });

fill(); draw(); measure(); scroll(); new MutationObserver(() => { measure(); scroll() }).observe($('flights'), { childList: true });
let wide = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth !== wide) { wide = innerWidth; incomeChart() } bars(); land?.size(); axes(); scroll() }); ro.observe($('stage')); document.fonts?.ready.then(incomeChart);
if (land) { let last = performance.now(), seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting }).observe($('stage')); const loop = t => { const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; if (seen) { land.frame(dt); overlay() } requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
if (L.decode(location.hash)) requestAnimationFrame(() => $('verdict').scrollIntoView());
document.documentElement.dataset.ready = '1';
