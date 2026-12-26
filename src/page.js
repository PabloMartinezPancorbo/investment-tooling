const L = window.InvestIQLife, $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, KEY = 'investiq-plan';
const NF = n => Math.round(n).toLocaleString('en-GB'), near = n => { const a = Math.abs(n); return a >= 1e6 ? '£' + (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + ' million' : a >= 1e4 ? '£' + NF(Math.round(n / 1e3) * 1e3) : '£' + NF(Math.round(n / 100) * 100) };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], when = (start, m) => MONTHS[m % 12] + ' ' + (start + Math.floor(m / 12)), pct = x => Math.round(x * 100) + '%';
const EXAMPLE = { ...L.DEFAULTS, spend: 2700 };
const PAST = { 1929: 'Shares have been rising for years. A huge crash is nine months away.', 1973: 'Oil is about to get expensive, and prices in shops will soar.', 2008: 'Big banks are about to fail.' };

const E = L.make(await (await fetch('data/history.json')).json()), store = { get() { try { return localStorage.getItem(KEY) } catch { return null } }, set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY) } catch { } } };
let mine = L.decode(location.hash) || L.decode(store.get()), base = mine || L.clean(EXAMPLE), plan = base, res = E.all(plan), picks = E.pick(res), sel = picks.worst ?? 1929, custom = null, land = null, shown = null, run_ = null, playing = 0, played = 1;

// ---------- the landscape
try { const { landscape } = await import('./landscape.js'); land = window.LAND = landscape($('land'), res.runs.length, L.FROM, calm); land.scale(res.runs); land.set(res); land.reveal = 1 } catch (e) { console.warn(e); document.body.classList.add('nogl') }

// ---------- applying a plan
const fill = () => { const off = base.retire <= base.age; $('q-age').value = base.age; $('q-pot').value = NF(base.pot); $('q-spend').value = NF(base.spend); $('q-retire').value = off ? Math.min(85, base.age + 1) : base.retire; $('q-save').value = NF(base.save); $('q-stopped').checked = off; stopped(); pressed(); $('note').textContent = mine ? 'These are your numbers. They stay on this device.' : 'These are example numbers. Use yours: they stay on this device.' };
const link = () => location.href.split('#')[0] + '#' + L.encode(plan);
function use(p, { own = true, fresh = false } = {}) {
  plan = L.clean(p); res = E.all(plan); picks = E.pick(res); if (fresh) { base = plan; custom = null; sel = picks.worst ?? 1929; land?.scale(res.runs) } land?.set(res);
  if (own) { mine = base; store.set(L.encode(plan)); history.replaceState(null, '', '#' + L.encode(plan)) } draw()
}

// ---------- the verdict, and one year at a time
const run = y => res.runs[y - L.FROM];
function outcome(r) { const n = r.pots.length - 1; return r.state === 'failed' ? r.why === 'locked' ? `you can’t pay your bills at ${r.failAge}, because your pension is still locked.` : `your money runs out at age ${r.failAge}.` : r.state === 'lasted' ? `you still have ${near(r.end)} at age ${L.END}.` : `after ${n} years you have ${near(r.end)}. This one isn’t finished, so we don’t count it.` }
function bars() {
  const c = $('bars'), d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const n = res.runs.length, s = (w - 26) / (n - 1);
  res.runs.forEach((r, i) => { const x = 13 + i * s, on = r.start === sel, tall = r.state === 'failed' ? .35 + .55 * (r.failAge - plan.age) / (L.END - plan.age) : .92; g.fillStyle = r.state === 'failed' ? '#c42f19' : r.state === 'lasted' ? '#00796d' : '#a9bcc0'; const bw = on ? 5 : Math.max(1, s * .62); g.fillRect(x - bw / 2, on ? 0 : h * (1 - tall), bw, on ? h : h * tall) })
}
function year() { const r = run(sel); $('scrubtext').textContent = `${sel === picks.worst ? sel + ', your worst case' : sel}: ${outcome(r)}`; $('year').setAttribute('aria-valuetext', $('scrubtext').textContent); $('fly').textContent = `Watch ${sel}`; if (land) { land.sel = scene === 'verdict' ? sel - L.FROM : -1; land.dirty = 1 } bars() }

// ---------- living through one history
const EVENT = { 1929: 'Great crash', 1973: 'Oil crisis', 2008: 'Bank crisis' };
function story(y) {
  const r = E.live(plan, y, true), m = r.monthly, ix = r.index, n = m.length - 1, stop = r.failAge === null ? n : (r.failAge - plan.age) * 12, age = i => plan.age + Math.floor(i / 12), out = [];
  const deepest = to => { let peak = 0, best = { fall: 0 }; for (let i = 0; i <= to; i++) { if (ix[i] > ix[peak]) peak = i; const f = 1 - ix[i] / ix[peak]; if (f > best.fall) best = { fall: f, i, peak } } return best }; // market falls only, before any spending
  const early = deepest(Math.min(stop, 120)), ever = deepest(stop);
  out.push({ at: .02, text: PAST[y] || (y === picks.worst ? 'This was the worst time to start your plan.' : 'You don’t know what’s coming. Nobody did.') });
  if (early.fall > .05) { out.push({ at: early.i / n, text: `${when(y, early.i)}, age ${age(early.i)}: your investments have fallen ${pct(early.fall)}. You have ${near(m[early.i])}.` }); let back = -1; for (let i = early.i; i <= stop; i++) if (ix[i] >= ix[early.peak]) { back = i; break } if (back > 0) out.push({ at: back / n, text: `By ${when(y, back)} they have recovered.` }) }
  else out.push({ at: .1, text: 'No big fall in your first ten years.' });
  if (ever.fall > early.fall + .1) out.push({ at: ever.i / n, text: `Later, a bigger fall: ${pct(ever.fall)} by ${when(y, ever.i)}, when you’re ${age(ever.i)}.` });
  const spa = L.statePensionAge(plan.age), f = r.failAge; let end;
  if (r.state === 'failed') end = r.why === 'locked' ? `In ${y + f - plan.age} you’re ${f} and can’t pay the bills. The rest is locked in your pension until 57.` : `In ${y + f - plan.age}, at ${f}, the money runs out. ${f >= spa ? 'From here you’d have only the State Pension.' : `Your State Pension doesn’t start until ${spa}.`}`;
  else if (r.state === 'lasted') end = `At age ${L.END} you still have ${near(r.end)}.`; else end = `Today, in this story, you’d be ${age(n)} with ${near(m[n])}. We don’t know the rest yet.`;
  out.push({ at: r.state === 'failed' ? Math.min(.985, stop / n) : .97, text: end, end: r.state }); return { r, beats: out.sort((a, b) => a.at - b.at) }
}
const years = () => [...new Set([1929, 1973, 2008, custom ?? picks.worst ?? 1966])];
function reveal(p) { prog = p; if (run_) for (const b of run_.beats) b.p.classList.toggle('on', p >= b.at - .012); if (land && scene === 'flight') { land.head = p; land.dirty = 1 } }
function stopPlay() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = run_ && played ? 'Play it' : 'Show the ending' }
function show(y) {
  stopPlay(); shown = y; run_ = story(y); const box = $('beats'); box.innerHTML = `<p class="when">Imagine you start in January ${y}. Money is shown at today’s prices.</p>`; for (const b of run_.beats) { const p = document.createElement('p'); p.className = 'beat ' + (b.end ? 'end ' + b.end : ''); p.textContent = b.text; box.append(p); b.p = p }
  for (const b of $('pick').children) b.setAttribute('aria-pressed', +b.dataset.y === y); played = 1; reveal(1); $('play').textContent = 'Play it'; if (land && scene === 'flight') { land.fly(run_.r); land.head = prog; land.dirty = 1 }
}
function play() {
  if (playing) { cancelAnimationFrame(playing); playing = 0; played = 1; reveal(1); $('play').textContent = 'Play it'; return }
  if (calm) return reveal(1); played = 0; $('play').textContent = 'Show the ending'; let t0;
  const step = t => { t0 ??= t; const p = Math.max(0, Math.min(1, (t - t0) / 12000)); reveal(p); if (p < 1) playing = requestAnimationFrame(step); else { playing = 0; played = 1; $('play').textContent = 'Play it again' } }; playing = requestAnimationFrame(step)
}
$('play').onclick = play;
function buildStory() {
  const ys = years(); $('pick').innerHTML = ys.map(y => `<button type="button" data-y="${y}"><b>${y}</b> <span>${EVENT[y] || (y === picks.worst ? 'Your worst' : 'Your choice')}</span></button>`).join('');
  for (const b of $('pick').children) b.onclick = () => { show(+b.dataset.y); play() };
  show(ys.includes(shown) ? shown : ys[0])
}

// ---------- what could you change
const SL = [['retire', 'Age you stop work', () => plan.age, () => Math.max(75, plan.age), 1, v => v, 1], ['spend', 'Spending each month', () => 500, () => Math.max(6000, base.spend * 1.5), 25, v => '£' + NF(v), 100], ['save', 'Saving each month', () => 0, () => Math.max(3000, base.save), 25, v => '£' + NF(v), 100], ['stocks', 'Savings in shares', () => 0, () => 100, 5, v => v + '%', 10]];
const UKSL = [['pension', 'Savings held in a pension (the rest in ISAs)', () => 0, () => 100, 5, v => v + '%', 10], ['state', 'How much of the full State Pension you’ll get', () => 0, () => 100, 5, v => v + '%', 10], ['fee', 'Yearly charges', () => 0, () => 2, .1, v => v.toFixed(1) + '%', .1]];
for (const [box, list] of [['sliders', SL], ['ukset', UKSL]]) for (const [k, name, lo, hi, step, , nudge] of list) {
  const l = document.createElement('div'); l.className = 'sl'; l.id = 'c-' + k; l.innerHTML = `<label for="s-${k}">${name}</label><span class="step"><button type="button" aria-label="${name}: less">−</button><b></b><button type="button" aria-label="${name}: more">+</button></span><input type="range" step="${step}" id="s-${k}">`; $(box).append(l); if (k === 'stocks') l.querySelector('label').insertAdjacentHTML('beforeend', '<small>Rest in government bonds</small>');
  const set = v => use({ ...plan, [k]: v }, { own: !!mine }); l.lastChild.addEventListener('input', e => set(+e.target.value));
  l.querySelectorAll('button').forEach((b, i) => b.onclick = () => set(Math.round(Math.min(hi(), Math.max(lo(), plan[k] + (i ? nudge : -nudge))) * 100) / 100))
}
function levers() {
  for (const [k, , lo, hi, , f] of [...SL, ...UKSL]) { const i = $('s-' + k), box = $('c-' + k); i.min = lo(); i.max = hi(); i.value = plan[k]; box.querySelector('b').textContent = f(plan[k]); i.setAttribute('aria-valuetext', f(plan[k])); if (k === 'save') box.hidden = plan.age >= plan.retire }
  $('l-n').textContent = `${res.lasted} of ${res.total}`; $('l-of').textContent = `tries lasted to age ${L.END}`; $('levers').classList.toggle('poor', res.rate < .8); $('undo').hidden = L.encode(plan) === L.encode(base); clearTimeout(levers.t); levers.t = setTimeout(advise, 120)
}
function advise() {
  const box = $('rescue'); box.innerHTML = ''; const p = document.createElement('p'), d = document.createElement('div'); box.append(p, d); const full = res.rate === 1, goal = full || res.rate >= .95 ? 1 : .95, opts = [], per = n => `£${NF(n)}`;
  if (full) { const r = E.spare(plan, 1); if (r.retire) opts.push([`Stop work at ${r.retire}`, { retire: r.retire }]); if (r.spend) opts.push([`Spend ${per(r.spend - plan.spend)} more a month`, { spend: r.spend }]); if (r.save !== null) opts.push([`Save ${per(plan.save - r.save)} less a month`, { save: r.save }]); p.textContent = opts.length ? 'You have money to spare. Any one of these still works every time, but leaves nothing for surprises:' : 'Your plan worked every time.' }
  else { const r = E.rescue(plan, goal); if (r.retire) opts.push([`Stop work at ${r.retire}`, { retire: r.retire }]); if (r.spend) opts.push([`Spend ${per(plan.spend - r.spend)} less a month`, { spend: r.spend }]); if (r.save) opts.push([`Save ${per(r.save - plan.save)} more a month`, { save: r.save }]); p.textContent = opts.length ? `${opts.length > 1 ? 'Any one of these' : 'This change'} makes your money last ${goal === 1 ? 'every time' : 'at least 95 times in 100'}:` : 'One change is not enough. Try two or three together.' }
  d.tabIndex = -1; for (const [t, c] of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => use({ ...plan, ...c }, { own: !!mine }); d.append(b) }
}
$('undo').onclick = () => use(base, { own: !!mine });

// ---------- UK income
const PARTS = [['state', 'State Pension', '#ffd166'], ['pen', 'Your pension', '#5fd0c0'], ['isa', 'Your ISA', '#9db8ff'], ['tax', 'Income tax paid', '#ff8a75'], ['short', 'Missing', '#ffffff40']];
function uk() {
  const s = $('hist'), was = +s.value, opts = [[picks.middle, 'a typical case'], [picks.worst, 'your worst case'], ...years().map(y => [y, EVENT[y] || 'your choice'])].filter(([y], i, a) => y && a.findIndex(o => o[0] === y) === i); s.innerHTML = opts.map(([y, n]) => `<option value="${y}">${y}, ${n}</option>`).join(''); if (opts.some(o => o[0] === was)) s.value = was; incomeChart()
}
function incomeChart() {
  const y = +$('hist').value, r = E.live(plan, y, true), svg = $('income'), w = svg.clientWidth, h = svg.clientHeight, a0 = plan.retire, n = L.END - a0, bw = w / n, need = plan.spend * 12, spa = L.statePensionAge(plan.age);
  const rows = r.income.map(i => { const own = i.state + i.pen - i.tax; let state = Math.min(i.state, own), pen = Math.max(0, own - state); return { age: i.age, state, pen, isa: i.isa, tax: i.tax, short: i.short > 1 ? i.short : 0 } }), max = Math.max(need * 1.12, ...rows.map(i => i.state + i.pen + i.isa + i.tax + i.short)) * 1.04, Y = v => h - 28 - v / max * (h - 36); let out = '';
  rows.forEach((i, k) => { let v = 0; for (const [key, , c] of PARTS) { if (i[key] <= 0) continue; const t = Y(v + i[key]); out += `<rect x="${k * bw + .75}" width="${Math.max(1, bw - 1.5)}" y="${t}" height="${Math.max(0, Y(v) - t)}" fill="${c}"/>`; v += i[key] } });
  out += `<line x1="0" x2="${w}" y1="${Y(need)}" y2="${Y(need)}" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"/>`;
  const step = n > 24 ? (w < 600 ? 10 : 5) : n > 12 ? 5 : 2; for (let a = a0; a < L.END; a++) if (a === a0 || a % step === 0 && a - a0 >= step * .7) out += `<text x="${a === a0 ? 0 : (a - a0 + .5) * bw}" y="${h - 8}" text-anchor="${a === a0 ? 'start' : 'middle'}">${a === a0 ? 'Age ' + a : a}</text>`; svg.innerHTML = out;
  $('key').innerHTML = PARTS.filter(([k]) => rows.some(i => i[k] > .5)).map(([, n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
  $('chartnote').textContent = `Each bar is one year of your life. The dotted line is your £${NF(plan.spend)} a month.`;
  // the same thing in words: the first year of retirement, and the first year with the State Pension
  const first = [rows[0], rows.find(i => i.state > 0)].filter((v, i, a) => v && a.indexOf(v) === i);
  $('months').innerHTML = first.map(i => `<div><h3>Each month at ${i.age}</h3><dl>${PARTS.filter(([k]) => k !== 'tax' && i[k] >= 120).map(([k, n]) => `<div><dt>${k === 'short' ? 'Missing' : n}</dt><dd>£${NF(i[k] / 12)}</dd></div>`).join('')}</dl></div>`).join('');
  const open = plan.age >= 57, tax = r.income.reduce((s, i) => s + i.tax, 0), last = r.income.length;
  const facts = [[open ? 'Open' : 'Age 57', open ? 'You can already take money from your pension' : plan.age >= 55 ? 'You could take pension money now, but the age rises to 57 in April 2028' : 'You can start taking your own pension'], [spa <= plan.age ? 'Now' : 'Age ' + spa, spa <= plan.age ? 'You’ve reached State Pension age' : 'Your State Pension starts (current law)'], [near(tax), `Income tax you pay in total over ${last} ${last === 1 ? 'year' : 'years'} without work, in this case`]]; $('facts').innerHTML = facts.map(([b, t]) => `<p><b>${b}</b>${t}</p>`).join('');
  const al = $('ukalert'); al.hidden = r.failAge === null; if (r.failAge !== null) al.textContent = r.why === 'locked' ? `At ${r.failAge} your ISA is empty and your pension is still locked. Holding less in pensions, or retiring later, closes the gap.` : `From ${r.failAge} the pots are empty, and ${r.failAge >= spa ? 'the State Pension is all that’s left' : `there’s nothing until your State Pension at ${spa}`}.`
}
$('hist').onchange = incomeChart;

// ---------- everything that depends on the plan
function draw() {
  const lost = res.total - res.lasted, q = res.rate;
  $('v-head').textContent = !lost ? 'Yes, you’re on track' : q >= .95 ? 'Nearly there' : 'Not yet';
  $('verdict').classList.toggle('poor', q < .8); $('count').textContent = `“${res.lasted} of ${res.total}”`;
  $('v-text').textContent = !lost ? `Your money would have lasted to ${L.END} in all ${res.total} past cases we tested.` : `Your money would have lasted to ${L.END} in ${res.lasted} of ${res.total} past cases we tested.`;
  const y = $('year'); y.min = L.FROM; y.max = E.lastStart; y.value = sel; buildStory(); year(); money(); if ($('d-future').open) future(); help(); levers(); nerves(); summary(); uk(); $('url').textContent = link(); $('kept').textContent = ''; axes(); scroll()
}

// ---------- how much you could have
function money() {
  const work = plan.age < plan.retire, k = work ? plan.retire - plan.age : Math.min(10, L.END - plan.age), at = plan.age + k, r = E.range(plan, k), paid = plan.pot + (work ? plan.save * 12 * k : 0);
  $('r-head').textContent = `How much could you have at ${at}?`;
  $('r-text').textContent = `We looked at ${r.n} past stretches of ${k} ${k === 1 ? 'year' : 'years'}${work ? `, with you saving £${NF(plan.save)} a month` : `, with you spending £${NF(plan.spend)} a month`}.`;
  const rows = [['Worst', r.low.money, 'worst'], ['Middle', r.mid.money, ''], ['Best', r.high.money, ''], ...(work ? [['You paid in', paid, 'paid']] : [['You have now', paid, 'paid']])], top = Math.max(...rows.map(x => x[1]), 1);
  $('r-bars').innerHTML = rows.map(([n, v, c]) => `<div class="${c}"><dt>${n}</dt><dd>${near(v)}</dd><i style="width:${v / top * 100}%"></i></div>`).join('');
  $('r-note').textContent = !work ? '' : r.low.money < paid ? `In the worst case (starting ${r.low.year}) you’d have less than you paid in.` : 'Even in the worst case you’d have more than you paid in.'
}
function nerves() {
  const f = E.falls(plan), box = $('n-sold'); box.innerHTML = '';
  if (plan.stocks < 10 || !f.count) { $('n-falls').textContent = plan.stocks < 10 ? 'You have almost nothing in shares, so there is little to sell. Bonds can still fall.' : 'Savings mixed like yours have not fallen by a fifth since 1871.'; return }
  const yrs = x => Math.round(x), open = f.count - f.recovered;
  $('n-falls').textContent = `Since 1871, savings mixed like yours (${plan.stocks}% shares) fell by a fifth or more ${f.count} ${f.count === 1 ? 'time' : 'times'}. ${f.recovered ? `${f.recovered === f.count ? 'Every time' : f.recovered + ' of those times'} they got back to where they were, after ${yrs(f.shortest) === yrs(f.longest) ? yrs(f.longest) : yrs(f.shortest) + ' to ' + yrs(f.longest)} years.` : ''} ${open ? 'The latest fall hasn’t got back yet.' : ''}`;
  const n = f.sold[0].n; if (!n) return; const share = f.sold.reduce((a, s) => a + s.worse, 0) / (n * f.sold.length);
  box.innerHTML = `<h3>${share > .6 ? 'Selling in a fall usually cost money' : share < .4 ? 'Selling in a fall often helped' : 'Selling in a fall went both ways'}</h3><p>Say you moved your shares into bonds after the fall, then bought back later. Ten years after the fall, you’d have been worse off than if you had waited:</p><dl class="sold">${f.sold.map(s => `<div><dt>Bought back after ${s.wait / 12} ${s.wait === 12 ? 'year' : 'years'}</dt><dd>${s.worse} of ${s.n} times</dd></div>`).join('')}</dl><p>If a fall like this would worry you a lot, try fewer shares under question 2 and see what changes.</p>`
}

// ---------- made-up futures from today
const KINDS = { past: ['Returns are as good and as bad as they have been before.', {}], weak: ['Every year, shares and bonds earn 2% less than in the past.', { lower: .02 }], crash: ['Shares lose 35% in your last year of work.', { crash: .35 }] };
let kind = 'past', ahead = null;
function future() {
  const work = plan.age < plan.retire, [what, how] = KINDS[kind]; ahead = E.futures(plan, how);
  for (const b of $('f-pick').children) b.setAttribute('aria-pressed', b.dataset.f === kind);
  $('f-what').textContent = !work && kind === 'crash' ? 'Shares lose 35% in the next year.' : what;
  $('f-score').textContent = `Your money lasted to ${L.END} in ${ahead.lasted === ahead.runs ? 'all' : NF(ahead.lasted) + ' of'} ${NF(ahead.runs)} made-up futures.`; $('d-future').classList.toggle('poor', ahead.lasted < ahead.runs * .8);
  const k = work ? plan.retire - plan.age : Math.min(10, L.END - plan.age);
  $('f-text').textContent = `At ${plan.age + k}, the middle future has ${near(ahead.mid[k])}. 1 in 10 has less than ${near(ahead.low[k])}, and 1 in 10 has more than ${near(ahead.high[k])}. These are today’s prices.`;
  fan()
}
function fan() {
  const svg = $('fan'), w = svg.clientWidth, h = svg.clientHeight; if (!w || !ahead) return;
  const n = ahead.mid.length - 1, max = Math.max(1, ...ahead.high) * 1.05, X = k => k / n * w, Y = v => h - 22 - v / max * (h - 40), line = a => a.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const band = line(ahead.high) + [...ahead.low].map((v, k) => [k, v]).reverse().map(([k, v]) => `L${X(k).toFixed(1)} ${Y(v).toFixed(1)}`).join('') + 'Z';
  let out = `<path class="band" d="${band}"/>` + ahead.some.map(a => `<path class="one" d="${line(a)}"/>`).join('') + `<path class="mid" d="${line(ahead.mid)}"/><line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/>`;
  out += `<text x="0" y="12">${near(max / 1.05)}</text><text x="0" y="${h - 6}">Age ${plan.age}</text><text x="${w}" y="${h - 6}" text-anchor="end">${L.END}</text>`;
  if (plan.retire > plan.age && X(plan.retire - plan.age) > 70 && X(plan.retire - plan.age) < w - 70) out += `<line class="stop" x1="${X(plan.retire - plan.age)}" x2="${X(plan.retire - plan.age)}" y1="16" y2="${Y(0)}"/><text x="${X(plan.retire - plan.age)}" y="${h - 6}" text-anchor="middle">Stop work ${plan.retire}</text>`;
  svg.innerHTML = out; svg.setAttribute('aria-label', `${$('f-score').textContent} ${$('f-text').textContent}`)
}
for (const b of $('f-pick').children) b.onclick = () => { kind = b.dataset.f; future() };

// ---------- what would help most, and the short version
const DO = { retire: c => `Work one year longer, to ${c.retire}`, save: () => 'Save £200 more a month', fee: c => `Pay lower charges: ${c.fee.toFixed(1)}% a year, not ${plan.fee.toFixed(1)}%` };
let top = null;
function help() {
  const h = E.helps(plan), gap = plan.spend - h.safe, useful = h.changes.filter(c => c.gain > 0), best = useful[0] || null, retired = plan.age >= plan.retire; top = { ...h, gap, best, fix: retired ? 'spend less' : 'spend less, work longer, or both' };
  $('h-head').textContent = gap <= 0 ? 'You don’t need to change anything' : best && best.gain >= gap ? DO[best.key](best.change) : retired ? 'Spending less helps most' : 'No small change is enough';
  $('h-text').textContent = gap <= 0 ? `You plan to spend £${NF(plan.spend)} a month. In every past case you could have spent up to £${NF(h.safe)}.` : `In every past case you could have spent £${NF(h.safe)} a month. You plan £${NF(plan.spend)}, which is £${NF(gap)} more.`;
  $('h-intro').textContent = !useful.length ? '' : gap <= 0 ? 'If you want even more room, this is what each change adds:' : 'What each change adds to the amount you could safely spend:';
  $('h-list').innerHTML = useful.map((c, i) => `<li${!i ? ' class="best"' : ''}><span>${DO[c.key](c.change)}${!i ? '<em>Helps most</em>' : ''}</span><b>+£${NF(c.gain)} a month</b></li>`).join('');
  $('h-note').textContent = gap > 0 && !(best && best.gain >= gap) ? `To close the gap, ${top.fix}. Try it on the next screen.` : '“Safely” means it lasted in every past case. The future can be worse.'
}
function summary() {
  const lost = res.total - res.lasted, f = E.falls(plan);
  $('y-track').textContent = !lost ? `On past markets your plan held up, in all ${res.total} cases.` : `Your plan lasted in ${res.lasted} of ${res.total} past cases, so it needs a change.`;
  $('y-help').textContent = top.gap <= 0 ? `You have room to spare: up to £${NF(top.safe)} a month would have lasted.` : top.best && top.best.gain >= top.gap ? `${DO[top.best.key](top.best.change)}. It adds about £${NF(top.best.gain)} a month.` : `Close a gap of £${NF(top.gap)} a month: ${top.fix}.`;
  $('y-calm').textContent = plan.stocks < 10 || !f.count ? 'Expect falls, and decide before one comes what you will do.' : `Expect big falls: a mix like yours had ${f.count} since 1871. ${(() => { const n = f.sold[0].n, x = n ? f.sold.reduce((a, s) => a + s.worse, 0) / (n * f.sold.length) : .5; return x > .6 ? 'Selling after one usually cost money.' : x < .4 ? 'Selling after one often helped.' : 'Selling after one went both ways.' })()}`
}
$('d-future').addEventListener('toggle', () => { if ($('d-future').open) future() });
$('d-money').addEventListener('toggle', () => { if ($('d-money').open) incomeChart() });
document.querySelector('#verdict details').addEventListener('toggle', () => bars());

// ---------- the form
const parse = i => { const t = $(i).value.replace(/[£,\s]/g, ''); return /^\d+$/.test(t) ? +t : NaN };
const stopped = () => { const on = $('q-stopped').checked; document.querySelector('.working').hidden = on; if (!on && base.retire <= base.age) $('q-save').value = NF(L.DEFAULTS.save) }; $('q-stopped').addEventListener('change', stopped);
for (const b of document.querySelectorAll('[data-spend]')) b.onclick = () => { $('q-spend').value = NF(+b.dataset.spend); pressed() };
const pressed = () => { for (const b of document.querySelectorAll('[data-spend]')) b.setAttribute('aria-pressed', parse('q-spend') === +b.dataset.spend) }; $('q-spend').addEventListener('input', pressed);
$('form').addEventListener('submit', e => {
  e.preventDefault(); const off = $('q-stopped').checked, v = { age: parse('q-age'), pot: parse('q-pot'), spend: parse('q-spend') }; if (!off) Object.assign(v, { retire: parse('q-retire'), save: parse('q-save') });
  const why = { age: 'Enter an age from 18 to 85.', pot: 'Enter savings from £0 to £5,000,000.', spend: 'Enter monthly spending from £100 to £20,000.', retire: 'Enter a stop-work age from your age now up to 85, or tick “I’ve already stopped work”.', save: 'Enter monthly saving from £0 to £5,000.' }; let bad = null;
  for (const k of ['age', 'pot', 'retire', 'save', 'spend']) { $('q-' + k).removeAttribute('aria-invalid'); if (!(k in v)) continue; let [lo, hi] = L.LIMITS[k]; if (k === 'retire' && v.age >= lo) lo = v.age; const ok = v[k] >= lo && v[k] <= hi; $('q-' + k).setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = k } $('bad').textContent = bad ? why[bad] : ''; if (bad) { $('q-' + bad).focus(); return }
  document.activeElement?.blur(); const keep = mine ? base : L.DEFAULTS; if (off) v.retire = v.age; mine = plan; use({ ...keep, ...v }, { fresh: true }); fill(); $('verdict').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
});
for (const k of ['pot', 'save', 'spend']) $('q-' + k).addEventListener('blur', () => { const n = parse('q-' + k); if (n >= 0) $('q-' + k).value = NF(n) });
$('year').addEventListener('input', e => { sel = +e.target.value; year() });
$('fly').onclick = () => { if (![1929, 1973, 2008].includes(sel)) custom = sel; shown = sel; buildStory(); uk(); $('flight').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); play() };

// ---------- keep it
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => $(b.dataset.go).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('kept').textContent = 'Copied. Paste it somewhere safe, and it opens exactly this plan.' } catch { const r = document.createRange(); r.selectNodeContents($('url')); getSelection().removeAllRanges(); getSelection().addRange(r); $('kept').textContent = 'Your browser blocked copying, so the link is selected for you to copy.' } };
if (navigator.share) { $('share').hidden = false; $('share').onclick = () => navigator.share({ title: 'My plan in InvestIQ', url: link() }).catch(() => { }) }
$('forget').onclick = () => { store.set(null); history.replaceState(null, '', location.pathname + location.search); mine = null; use(EXAMPLE, { own: false, fresh: true }); fill(); $('kept').textContent = 'Forgotten. This device no longer holds your numbers, but any link you copied still does.' };
addEventListener('hashchange', () => { const p = L.decode(location.hash); if (p && L.encode(p) !== L.encode(plan)) { mine = p; use(p, { fresh: true }); fill() } });

// ---------- scrolling drives the camera
let scene = 'ask', flying = false, prog = 1; let list = [];
function measure() { list = [...document.querySelectorAll('[data-scene]')] }
function scroll() {
  if (!list.length) return; const mid = innerHeight * .5; let s = list[0]; for (const e of list) if (e.getBoundingClientRect().top <= mid) s = e; const was = scene; scene = s.dataset.scene; document.body.classList.toggle('at-levers', scene === 'levers');
  flying = scene === 'flight' && !!run_; if (was === 'flight' && scene !== 'flight' && playing) play();
  if (land) { land.focus = flying ? 1 : 0; if (flying) { land.fly(run_.r); land.head = prog } land.view = scene === 'levers' ? 'side' : scene === 'ask' ? 'ask' : 'front'; const sl = scene === 'verdict' ? sel - L.FROM : -1; if (land.sel !== sl) land.sel = sl; land.dirty = 1 } if (was !== scene) axes()
}
addEventListener('scroll', scroll, { passive: true });

let marks = []; function axes() {
  if (!land) return; const n = L.END - plan.age, ys = [1871, 1900, 1929, 1950, 1973, 2000, 2026], ages = [plan.age, plan.retire > plan.age + (innerWidth > 820 ? 4 : 9) ? plan.retire : null, L.END].filter(Boolean); marks = [...ys.map(y => ({ t: y, x: land.W + 1.2, z: land.z(y), y: 1 })), ...ages.map(a => ({ t: a === plan.retire && a !== plan.age ? 'Stop work, ' + a : 'Age ' + a, x: (a - plan.age) / n * land.W, z: land.depth + 3, c: 1 }))];
  $('axes').innerHTML = marks.map(m => `<span>${m.t}</span>`).join(''); marks.forEach((m, i) => m.el = $('axes').children[i])
}
function overlay() {
  const show = !flying; for (const m of marks) { const p = land.project(m.x, 0, m.z), ok = show && p.on && p.x > (innerWidth > 820 ? innerWidth * .42 : m.c ? 26 : 4) && p.x < innerWidth - 12 && p.y > 60 && p.y < innerHeight - 8; m.el.style.opacity = ok ? 1 : 0; if (ok) m.el.style.transform = `translate(${p.x}px,${p.y}px) translate(${m.c ? '-50%' : p.x > innerWidth - 60 ? '-100%' : '0'},-50%)` }
  const h = $('head'), s = $('stage').getBoundingClientRect(); if (flying && s.bottom >= innerHeight - 4) { const n = run_.r.monthly.length - 1, m = prog * n, p = land.headAt(m), i = Math.floor(m); const read = Math.max(0, ...[...$('beats').querySelectorAll('.when,.beat.on')].map(e => e.getBoundingClientRect().bottom)); h.classList.toggle('on', innerWidth > 820 || p.y - 45 > read); h.classList.toggle('dead', run_.r.failAge !== null && m >= (run_.r.failAge - plan.age) * 12); const w = $('headtext').offsetWidth / 2 + 10, x = Math.max(w, Math.min(innerWidth - w, p.x)); h.style.transform = `translate(${p.x}px,${p.y}px)`; $('headtext').style.marginLeft = (x - p.x) + 'px'; $('headtext').textContent = `${shown + Math.floor(i / 12)}, age ${plan.age + Math.floor(i / 12)}: ${near(run_.r.monthly[i])}` } else h.classList.remove('on')
}
$('land').addEventListener('click', e => { if (scene !== 'verdict' || !land) return; const r = $('land').getBoundingClientRect(), k = land.rowAt(e.clientX - r.left, e.clientY - r.top); if (k >= 0) { sel = L.FROM + k; $('year').value = sel; year() } });

measure(); fill(); draw(); scroll();
let wide = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth !== wide) { wide = innerWidth; incomeChart() } bars(); fan(); land?.size(); axes(); scroll() }); ro.observe($('stage')); document.fonts?.ready.then(incomeChart);
if (land) { let last = performance.now(), seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting }).observe($('stage')); const loop = t => { const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; if (seen) { land.frame(dt); overlay() } requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
if (L.decode(location.hash)) requestAnimationFrame(() => $('verdict').scrollIntoView());
document.documentElement.dataset.ready = '1';
