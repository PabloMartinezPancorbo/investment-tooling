// One engraved ridge for every January since 1871: left to right is age, height is money left.
import * as T from '../vendor/three.module.min.js';
const C = 97, W = 44, GAP = .42, HERO = 1000, clamp = T.MathUtils.clamp, mix = T.MathUtils.lerp, ease = t => t * t * (3 - 2 * t);
const PAPER = new T.Color('#e6f1ef'), INK = new T.Color('#0b2a33'), GOOD = new T.Color('#00796d'), BAD = new T.Color('#d8371f'), OPEN = new T.Color('#7f979c');

export function landscape(canvas, rows, first, calm) {
  const ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .5, 600), depth = (rows - 1) * GAP;
  ren.outputColorSpace = T.LinearSRGBColorSpace; for (const c of [PAPER, INK, GOOD, BAD, OPEN]) c.convertLinearToSRGB(); scene.background = PAPER;
  const U = { uMix: { value: 1 }, uReveal: { value: calm ? 1 : 0 }, uFocus: { value: 0 }, uSel: { value: -1 }, uRows: { value: rows }, uPx: { value: 1 }, paper: { value: PAPER }, ink: { value: INK }, good: { value: GOOD }, bad: { value: BAD }, open: { value: OPEN } };

  // ---------- all the ridges, in one mesh
  const NV = rows * C * 2, pos = new Float32Array(NV * 3), row = new Float32Array(NV), top = new Float32Array(NV), hA = new Float32Array(NV), hB = new Float32Array(NV).fill(0), sA = new Float32Array(NV), sB = new Float32Array(NV), idx = [];
  for (let r = 0, v = 0; r < rows; r++) for (let c = 0; c < C; c++) for (let t = 0; t < 2; t++, v++) { pos[v * 3] = c / (C - 1) * W; pos[v * 3 + 2] = (rows - 1 - r) * GAP; row[v] = r; top[v] = t; if (c < C - 1 && !t) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3) }
  const g = new T.BufferGeometry(), att = (n, a, s = 1) => { const b = new T.BufferAttribute(a, s); g.setAttribute(n, b); return b }; att('position', pos, 3); att('row', row); att('top', top); const aHA = att('hA', hA), aHB = att('hB', hB), aSA = att('sA', sA), aSB = att('sB', sB); g.setIndex(idx);
  const mat = new T.ShaderMaterial({
    uniforms: U, side: T.DoubleSide,
    vertexShader: `attribute float row,top,hA,hB,sA,sB;uniform float uMix,uReveal,uFocus,uSel,uRows;varying float vH,vY,vS,vCut,vSel,vFog,vX;
    void main(){float k=smoothstep(0.,1.,clamp(uMix*1.6-row/uRows*.6,0.,1.));float cut=min(hA,hB);float h=mix(max(hA,0.),max(hB,0.),k);vCut=k>.5?hB:hA;vS=mix(sA,sB,k);
    float up=smoothstep(row-2.,row+12.,uReveal*(uRows+14.));vSel=1.-step(.5,abs(row-uSel));h*=up*mix(1.,.05,uFocus);
    vH=h;vY=mix(-1.2,h,top);vX=position.x;vec4 p=modelViewMatrix*vec4(position.x,vY,position.z,1.);vFog=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 paper,ink,good,bad,open;uniform float uFocus,uPx;varying float vH,vY,vS,vCut,vSel,vFog,vX;
    void main(){if(vCut<-.02)discard;float d=vH-vY,g=max(length(vec2(dFdx(d),dFdy(d))),1e-5),px=d/g/uPx;
    vec3 tone=vS<.5?mix(bad,good,smoothstep(0.,.5,vS)):mix(good,open,smoothstep(.5,1.,vS));
    float w=mix(1.35,3.4,vSel),line=1.-smoothstep(w-.5,w+.6,px);
    float gap=.17,q=abs(fract(d/gap+.5)-.5)*gap/g/uPx,hatch=(1.-smoothstep(.25,.95,q))*smoothstep(3.,8.,gap/g/uPx)*exp(-d*.55)*.75;
    vec3 fill=mix(paper,tone,(vS<.25?.62:vS<.75?.26:.1)*exp(-d*.34)+vSel*.3);
    vec3 c=mix(fill,tone,hatch);c=mix(c,mix(tone,ink,vSel*.0+.12),line);float far=smoothstep(50.,190.,vFog)*.4;c=mix(c,paper,clamp(far+uFocus*.72,0.,.94));gl_FragColor=vec4(c,1.);}`
  });
  const all = new T.Mesh(g, mat); all.frustumCulled = false; scene.add(all);

  // ---------- the one history you fly through, month by month
  const hp = new Float32Array(HERO * 6), hh = new Float32Array(HERO * 2), ht = new Float32Array(HERO * 2), hf = new Float32Array(HERO * 2), hi = []; for (let c = 0; c < HERO; c++) { ht[c * 2 + 1] = 1; if (c < HERO - 1) hi.push(c * 2, c * 2 + 2, c * 2 + 1, c * 2 + 1, c * 2 + 2, c * 2 + 3) }
  const hg = new T.BufferGeometry(), HU = { uHead: { value: 0 }, uFocus: U.uFocus, uPx: U.uPx, paper: U.paper, good: U.good, bad: U.bad, ink: U.ink }; hg.setAttribute('position', new T.BufferAttribute(hp, 3)); hg.setAttribute('h', new T.BufferAttribute(hh, 1)); hg.setAttribute('top', new T.BufferAttribute(ht, 1)); hg.setAttribute('fail', new T.BufferAttribute(hf, 1)); hg.setIndex(hi);
  const hero = new T.Mesh(hg, new T.ShaderMaterial({
    uniforms: HU, side: T.DoubleSide,
    vertexShader: 'attribute float h,top,fail;uniform float uFocus;varying float vH,vY,vX,vF;void main(){vH=h*uFocus*1.35;vY=mix(-.02,vH,top);vX=position.x;vF=fail;vec4 p=modelViewMatrix*vec4(position.x,vY,position.z,1.);gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform vec3 paper,good,bad,ink;uniform float uHead,uPx;varying float vH,vY,vX,vF;void main(){if(vX>uHead)discard;float d=vH-vY,g=max(length(vec2(dFdx(d),dFdy(d))),1e-5),px=d/g/uPx;vec3 tone=mix(good,bad,vF);
    float gap=.24,q=abs(fract(d/gap+.5)-.5)*gap/g/uPx,hatch=(1.-smoothstep(.6,1.4,q))*exp(-d*.22);vec3 c=mix(tone,paper,.16+.28*(1.-exp(-d*.3)));c=mix(c,mix(tone,ink,.35),hatch*.8);c=mix(c,mix(ink,bad,vF),1.-smoothstep(mix(2.2,4.5,vF),mix(3.3,5.6,vF),px));gl_FragColor=vec4(c,1.);}`
  })); hero.frustumCulled = false; hero.visible = false; scene.add(hero);

  let ref = 1, years = 35, now = null, heroRun = null, heroX = () => 0;
  const height = v => Math.min(1.75, Math.sqrt(Math.max(0, v) / ref)) * 10;
  const S = { focus: 0, head: 0, reveal: calm ? 1 : 0, view: 'front', sel: -1, dirty: 1, depth, W };
  S.z = y => (rows - 1 - (y - first)) * GAP;
  S.scale = runs => { const a = runs.flatMap(r => r.pots).sort((x, y) => x - y); ref = Math.max(1, a[Math.floor(a.length * .82)]) };
  S.set = result => {
    const k = U.uMix.value; for (let i = 0; i < NV; i++) { const e = ease(clamp(k * 1.6 - row[i] / rows * .6, 0, 1)); if (hB[i] < 0 || hA[i] < 0) hA[i] = hB[i]; else hA[i] = mix(hA[i], hB[i], e); sA[i] = mix(sA[i], sB[i], e) }
    years = result.runs[0].pots.length - 1;
    result.runs.forEach((run, r) => { const n = run.pots.length - 1, s = run.state === 'failed' ? 0 : run.state === 'lasted' ? .5 : 1; for (let c = 0; c < C; c++) { const x = c / (C - 1) * years, i = Math.floor(x), v = x > n + .001 ? -1 : i >= n ? run.pots[n] : mix(run.pots[i], run.pots[i + 1], x - i), h = v < 0 ? -1 : height(v), at = (r * C + c) * 2; hB[at] = hB[at + 1] = h; sB[at] = sB[at + 1] = s; if (h < 0 !== hA[at] < 0) hA[at] = hA[at + 1] = h < 0 ? -1 : 0 } });
    aHA.needsUpdate = aHB.needsUpdate = aSA.needsUpdate = aSB.needsUpdate = true; U.uMix.value = calm || !now ? 1 : 0; now = result; S.dirty = 1
  };
  S.fly = run => { // load one history into the big ridge
    if (heroRun === run) return; heroRun = run; const n = run.monthly.length, z = S.z(run.start) + .06, dead = run.failAge === null ? 1e9 : (run.failAge - now.plan.age) * 12; heroX = m => m / 12 / years * W;
    for (let c = 0; c < HERO; c++) { const m = Math.min(n - 1, c / (HERO - 1) * (n - 1)), i = Math.floor(m), v = i >= n - 1 ? run.monthly[n - 1] : mix(run.monthly[i], run.monthly[i + 1], m - i); for (let t = 0; t < 2; t++) { const a = c * 2 + t; hp[a * 3] = heroX(m); hp[a * 3 + 2] = z; hh[a] = height(v); hf[a] = m >= dead ? 1 : 0 } }
    for (const k of ['position', 'h', 'fail']) hg.attributes[k].needsUpdate = true; S.dirty = 1
  };
  const v3 = new T.Vector3(); S.project = (x, y, z) => { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * S.w, y: (1 - v3.y) / 2 * S.h, on: v3.z < 1 } };
  S.headAt = m => { if (!heroRun) return null; const n = heroRun.monthly.length - 1, i = Math.min(n, Math.floor(m)); return S.project(heroX(m), height(heroRun.monthly[i]) * 1.35 * U.uFocus.value, S.z(heroRun.start)) };
  S.rowAt = (px, py) => { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / S.w * 2 - 1, 1 - py / S.h * 2), cam); const t = (1.5 - r.ray.origin.y) / r.ray.direction.y; if (!(t > 0)) return -1; const p = r.ray.at(t, new T.Vector3()); return p.x < -2 || p.x > W + 2 || p.z < -1 || p.z > depth + 3 ? -1 : clamp(rows - 1 - Math.round(p.z / GAP), 0, rows - 1) };
  S.size = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, S.low ? 1 : 2); S.w = r.width; S.h = r.height; U.uPx.value = dpr; ren.setPixelRatio(dpr); ren.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; S.dirty = 1 };

  const P = new T.Vector3(), L = new T.Vector3(), tp = new T.Vector3(), tl = new T.Vector3(); let ox = 0, oy = 0, set = false, slow = 0, count = 0, time = 0;
  S.frame = dt => {
    time += dt; const tall = cam.aspect < .9, tan = Math.tan(16 * Math.PI / 180), wide = 1 / tan / cam.aspect; let qx = 0, qy = 0;
    const k = calm ? 1 : 1 - Math.exp(-dt * 4.2), f0 = U.uFocus.value, r0 = U.uReveal.value; U.uFocus.value = Math.abs(S.focus - f0) < .002 ? S.focus : mix(f0, S.focus, k); U.uReveal.value = calm ? S.reveal : Math.min(S.reveal, r0 + dt / 2.6); U.uMix.value = Math.min(1, U.uMix.value + dt / .9); U.uSel.value = S.sel;
    if (S.focus > .5 && heroRun) { // alongside the ridge, just behind the present moment
      const m = S.head * (heroRun.monthly.length - 1), x = heroX(m), z = S.z(heroRun.start), near = tall ? 46 : 25, out = ease(clamp((S.head - .93) / .07, 0, 1)), full = heroX(heroRun.monthly.length - 1);
      tl.set(mix(Math.max(tall ? 3 : 7, x - 2), full / 2, out), mix(4.2, 4.5, out), z); tp.set(tl.x - mix(9, 4, out), mix(7, 9, out), z + mix(near, Math.max(30, full * (tall ? .53 : .62) * wide), out)); HU.uHead.value = x; qx = tall ? 0 : .17; qy = tall ? mix(.33, .27, out) : .06
    } else {
      const sway = calm ? 0 : Math.sin(time * .12) * .03, side = S.view === 'side', a = (tall ? .16 : side ? .3 : .2) + sway, D = tall ? 26.5 * wide : Math.max(66, 36 * wide), high = tall ? .62 : side ? .7 : .58;
      tl.set(W / 2, 2, tall ? depth * .55 : depth * .56); tp.set(tl.x + Math.sin(a) * D, D * high, tl.z + Math.cos(a) * D); qx = tall ? 0 : .2; qy = tall ? (side ? -.27 : S.view === 'front' ? .24 : .42) : .04; if (S.aside && !tall) qx = .32
    }
    const was = P.distanceTo(tp); if (!set || calm) { P.copy(tp); L.copy(tl); ox = qx; oy = qy; set = true } else { const c = 1 - Math.exp(-dt * 3); P.lerp(tp, c); L.lerp(tl, c); ox = mix(ox, qx, c); oy = mix(oy, qy, c) }
    hero.visible = U.uFocus.value > .02 && !!heroRun; const moving = was > .004 || U.uMix.value < 1 || U.uFocus.value !== S.focus || U.uReveal.value !== S.reveal; if (!moving && !S.dirty && calm) return false; S.dirty = 0;
    cam.position.copy(P); cam.lookAt(L); const w = ren.domElement.width, h = ren.domElement.height; cam.setViewOffset(w, h, -w * ox, -h * oy, w, h); cam.updateMatrixWorld(); ren.render(scene, cam);
    if (dt > 0 && time > 4 && !S.low) { slow += dt; if (++count === 80) { if (slow / count > .038) { S.low = 1; S.size() } slow = count = 0 } }
    return true
  };
  S.gap = GAP; S.size(); return S
}
