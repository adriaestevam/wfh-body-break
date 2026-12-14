/**
 * figure.js — tiny 2D rig that draws and animates the exercise figures as SVG.
 *
 * A figure is a skeleton (hip, torso, head, two arms, two legs). Each pose is a
 * plain object; an exercise is a list of poses (keyframes) that the engine
 * interpolates in a loop.
 *
 * Coordinate system: SVG viewBox 0 0 200 150, y grows downwards, floor at y=140.
 * Angle convention (degrees, absolute): 0 = down, 90 = forward (+x, the way the
 * figure faces), 180 = up, -90 = backward.
 *
 * Pose fields:
 *   hip:   [x, y]           position of the hip joint
 *   torso: angle            direction hip -> neck (180 = upright)
 *   head:  angle            direction neck -> head (defaults to torso)
 *   spine: number           bulge of the back in px (+ rounds the back, - arches it)
 *   aN/aF: arm near/far     [upperAngle, forearmAngle]  or  { t:[x,y], b:±1 } (IK target for the hand)
 *   lN/lF: leg near/far     [thighAngle, shinAngle]     or  { t:[x,y], b:±1 } (IK target for the ankle)
 *   fN/fF: angle            optional foot direction (otherwise perpendicular to the shin)
 *
 * IK bend `b`: +1 bends the joint clockwise from the base->target line, -1 counter-clockwise.
 * For a figure facing right: legs use -1 (knees forward), arms use +1 (elbows back).
 *
 * Talks to: nobody. Used by app.js (mount / toSVG) and by the preview script.
 */
const Figure = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const FLOOR = 140;
  const LEN = { torso: 36, neck: 12, head: 9.5, upper: 19, fore: 18, thigh: 28, shin: 28, foot: 8, footFront: 5 };
  const HALF = { shoulder: 9, hip: 6 };
  const COLOR = { ink: '#37352f', far: '#c9c6bf', halo: '#ffffff', floor: '#e3e1dc', prop: '#d6d3cc', mat: '#f1f0ec' };
  const LIMBS = ['aN', 'aF', 'lN', 'lF'];
  const ANGLE_KEYS = ['torso', 'head', 'fN', 'fF'];
  const cache = new WeakMap();

  /* ---------- vector helpers ---------- */

  /** Unit vector for an angle in the figure convention. @param {number} a degrees @returns {number[]} */
  const dir = a => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];
  /** p + v * s. @returns {number[]} */
  const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
  /** a - b. @returns {number[]} */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  /** Inverse of dir(): angle of a vector in the figure convention. @returns {number} degrees */
  const angOf = v => Math.atan2(v[0], v[1]) * 180 / Math.PI;
  /** Wraps an angle difference into (-180, 180]. @returns {number} */
  const norm180 = d => ((d % 360) + 540) % 360 - 180;
  /** Normalised vector (safe for zero length). @returns {number[]} */
  const unit = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  /**
   * Solves a two-bone limb (arm or leg).
   * @param {number[]} base  shoulder or hip position
   * @param {Array|Object} spec  [angle1, angle2] (forward kinematics) or {t, b} (inverse kinematics)
   * @param {number} l1 upper bone length
   * @param {number} l2 lower bone length
   * @returns {number[][]} [base, middle joint, end]
   */
  function solveLimb(base, spec, l1, l2) {
    if (Array.isArray(spec)) {
      const mid = add(base, dir(spec[0]), l1);
      return [base, mid, add(mid, dir(spec[1]), l2)];
    }
    const dx = spec.t[0] - base[0], dy = spec.t[1] - base[1];
    const d = Math.hypot(dx, dy) || 0.001;
    const dd = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
    const th = Math.atan2(dy, dx);
    const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd))));
    const b = spec.b || 1;
    const mid = [base[0] + l1 * Math.cos(th + b * a), base[1] + l1 * Math.sin(th + b * a)];
    const end = [base[0] + dx / d * dd, base[1] + dy / d * dd];
    return [base, mid, end];
  }

  /**
   * Computes every joint position of a pose.
   * @param {Object} p pose (see header)
   * @param {string} view 'side' | 'front'
   * @returns {Object} joints: hip, neck, back, sh{N,F}, hp{N,F}, head, headDir, arm{N,F}, leg{N,F}, foot{N,F}, ctrl
   */
  function joints(p, view) {
    const front = view === 'front';
    const td = dir(p.torso);
    const hip = p.hip;
    const neck = add(hip, td, LEN.torso);
    const back = [td[1], -td[0]];
    const sw = front ? HALF.shoulder : 0, hw = front ? HALF.hip : 0;
    const sh = { N: add(neck, back, -sw), F: add(neck, back, sw) };
    const hp = { N: add(hip, back, -hw), F: add(hip, back, hw) };
    const headDir = dir(p.head ?? p.torso);
    const head = add(neck, headDir, LEN.neck);
    const arm = { N: solveLimb(sh.N, p.aN, LEN.upper, LEN.fore), F: solveLimb(sh.F, p.aF, LEN.upper, LEN.fore) };
    const leg = { N: solveLimb(hp.N, p.lN, LEN.thigh, LEN.shin), F: solveLimb(hp.F, p.lF, LEN.thigh, LEN.shin) };
    const J = { front, hip, neck, back, sh, hp, head, headDir, arm, leg, foot: {} };
    const footLen = front ? LEN.footFront : LEN.foot;
    for (const s of ['N', 'F']) {
      const fa = p['f' + s];
      const fd = typeof fa === 'number' ? dir(fa) : defaultFootDir(J, s);
      J.foot[s] = add(leg[s][2], fd, footLen);
    }
    const mid = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2];
    J.ctrl = add(mid, back, (p.spine || 0) * 2);
    return J;
  }

  /**
   * Foot direction when the pose does not set one.
   * Side view: perpendicular to the shin, toes forward. Front view: pointing outwards.
   * @returns {number[]} unit vector
   */
  function defaultFootDir(J, s) {
    if (J.front) return s === 'N' ? [-J.back[0], -J.back[1]] : J.back;
    const [, knee, ankle] = J.leg[s];
    const sv = unit(sub(ankle, knee));
    return [sv[1], -sv[0]];
  }

  /* ---------- keyframe preparation ---------- */

  /**
   * Turns an exercise definition into normalised keyframes that can be interpolated:
   * merges `base` into every frame, converts IK limbs to angles when frames mix both
   * kinds, fills missing foot/head angles and unwraps angles so they take the short way.
   * Cached per exercise object.
   * @param {Object} ex exercise from exercises.js
   * @returns {{view:string, frames:Object[], tempo:number, hold:number, wrap:boolean, props:Object[]}}
   */
  function prepare(ex) {
    if (cache.has(ex)) return cache.get(ex);
    const view = ex.view || 'side';
    const frames = ex.frames.map(f => ({ spine: 0, ...(ex.base || {}), ...f }));
    frames.forEach(f => { if (f.head == null) f.head = f.torso; });

    for (const k of LIMBS) {
      const kinds = new Set(frames.map(f => Array.isArray(f[k])));
      if (kinds.size > 1) {
        frames.forEach(f => {
          if (Array.isArray(f[k])) return;
          const pts = (k[0] === 'a' ? joints(f, view).arm : joints(f, view).leg)[k[1]];
          f[k] = [angOf(sub(pts[1], pts[0])), angOf(sub(pts[2], pts[1]))];
        });
      }
    }
    for (const s of ['N', 'F']) {
      const key = 'f' + s;
      const some = frames.some(f => typeof f[key] === 'number');
      const all = frames.every(f => typeof f[key] === 'number');
      if (some && !all) {
        frames.forEach(f => { if (typeof f[key] !== 'number') f[key] = angOf(defaultFootDir(joints(f, view), s)); });
      }
    }
    if (!ex.wrap) {
      for (let i = 1; i < frames.length; i++) {
        const a = frames[i - 1], b = frames[i];
        for (const k of ANGLE_KEYS) if (typeof b[k] === 'number' && typeof a[k] === 'number') b[k] = a[k] + norm180(b[k] - a[k]);
        for (const k of LIMBS) if (Array.isArray(b[k]) && Array.isArray(a[k])) b[k] = b[k].map((v, j) => a[k][j] + norm180(v - a[k][j]));
      }
    }
    const P = { view, frames, tempo: ex.tempo || 900, hold: ex.hold ?? 250, wrap: !!ex.wrap, props: ex.props || [] };
    cache.set(ex, P);
    return P;
  }

  /**
   * Interpolates two normalised poses.
   * @param {Object} a pose at t=0
   * @param {Object} b pose at t=1
   * @param {number} t 0..1 (already eased)
   * @param {boolean} wrap limb angles take the shortest way round (for circles)
   * @returns {Object} pose
   */
  function lerpPose(a, b, t, wrap) {
    const o = {};
    for (const k in a) {
      const x = a[k], y = b[k] ?? x;
      if (typeof x === 'number') o[k] = x + (y - x) * t;
      else if (Array.isArray(x)) {
        const w = wrap && LIMBS.includes(k);
        o[k] = x.map((v, i) => v + (w ? norm180(y[i] - v) : y[i] - v) * t);
      } else if (x && x.t) o[k] = { t: [x.t[0] + (y.t[0] - x.t[0]) * t, x.t[1] + (y.t[1] - x.t[1]) * t], b: x.b };
      else o[k] = x;
    }
    return o;
  }

  /** Smooth ease in-out. @param {number} u 0..1 @returns {number} */
  const ease = u => (1 - Math.cos(Math.PI * u)) / 2;

  /**
   * Pose at a moment of the loop: hold on each keyframe, then ease to the next one.
   * @param {Object} P prepared exercise
   * @param {number} ms time since the loop started
   * @returns {Object} pose
   */
  function poseAt(P, ms) {
    const n = P.frames.length;
    if (n < 2) return P.frames[0];
    const seg = P.tempo + P.hold;
    const m = ms % (seg * n);
    const i = Math.floor(m / seg);
    const r = m - i * seg;
    if (r < P.hold) return P.frames[i];
    return lerpPose(P.frames[i], P.frames[(i + 1) % n], ease((r - P.hold) / P.tempo), P.wrap);
  }

  /* ---------- drawing ---------- */

  const f1 = n => n.toFixed(1);
  /** Polyline path string. @param {number[][]} pts @returns {string} */
  const polyline = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L');
  const STROKE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

  /**
   * Head shapes: neck, face circle, hair cap and eyes.
   * @param {Object} J joints
   * @returns {Array} shape list [key, tag, attrs]
   */
  function headShapes(J) {
    const c = J.head, h = J.headDir, f = [-h[1], h[0]], r = LEN.head;
    const out = [['neckLine', 'path', { d: polyline([J.neck, c]), stroke: COLOR.ink, 'stroke-width': 6, ...STROKE }]];
    out.push(['head', 'circle', { cx: f1(c[0]), cy: f1(c[1]), r, fill: '#fff', stroke: COLOR.ink, 'stroke-width': 2.8 }]);
    const [from, to] = J.front ? [82, -82] : [28, -140];
    const R = r + 1.4, pts = [];
    for (let k = 0; k <= 12; k++) {
      const phi = (from + (to - from) * k / 12) * Math.PI / 180;
      pts.push([c[0] + R * (h[0] * Math.cos(phi) + f[0] * Math.sin(phi)), c[1] + R * (h[1] * Math.cos(phi) + f[1] * Math.sin(phi))]);
    }
    out.push(['hair', 'path', { d: polyline(pts) + ' Z', fill: COLOR.ink, stroke: COLOR.ink, 'stroke-width': 1, 'stroke-linejoin': 'round' }]);
    const eyes = J.front ? [add(add(c, f, 3.4), h, -1.8), add(add(c, f, -3.4), h, -1.8)] : [add(add(c, f, 4.6), h, -0.6)];
    eyes.forEach((e, i) => out.push(['eye' + i, 'circle', { cx: f1(e[0]), cy: f1(e[1]), r: 1.25, fill: COLOR.ink }]));
    return out;
  }

  /**
   * Every moving shape of a pose, in paint order. Keys are stable so the animated
   * renderer can reuse its SVG elements frame after frame.
   * @param {Object} J joints from joints()
   * @returns {Array} [key, tag, attrs][]
   */
  function shapes(J) {
    const W = 7;
    const limb = (key, pts, color, halo) => {
      const out = [];
      if (halo) out.push([key + 'Halo', 'path', { d: polyline(pts), stroke: COLOR.halo, 'stroke-width': W + 4, ...STROKE }]);
      out.push([key, 'path', { d: polyline(pts), stroke: color, 'stroke-width': W, ...STROKE }]);
      return out;
    };
    const legPts = s => [...J.leg[s], J.foot[s]];
    if (!J.front) {
      return [
        ...limb('armF', J.arm.F, COLOR.far, false),
        ...limb('legF', legPts('F'), COLOR.far, false),
        ['torso', 'path', { d: `M${f1(J.hip[0])} ${f1(J.hip[1])} Q${f1(J.ctrl[0])} ${f1(J.ctrl[1])} ${f1(J.neck[0])} ${f1(J.neck[1])}`, stroke: COLOR.ink, 'stroke-width': 15, ...STROKE }],
        ...headShapes(J),
        ...limb('legN', legPts('N'), COLOR.ink, true),
        ...limb('armN', J.arm.N, COLOR.ink, true),
      ];
    }
    const body = [J.sh.F, J.sh.N, J.hp.N, J.hp.F];
    return [
      ...limb('legF', legPts('F'), COLOR.ink, false),
      ...limb('legN', legPts('N'), COLOR.ink, false),
      ['torso', 'path', { d: polyline(body) + ' Z', fill: COLOR.ink, stroke: COLOR.ink, 'stroke-width': 9, 'stroke-linejoin': 'round' }],
      ...headShapes(J),
      ...limb('armF', J.arm.F, COLOR.ink, true),
      ...limb('armN', J.arm.N, COLOR.ink, true),
    ];
  }

  /**
   * Static layer: floor line and props (chair, wall, mat).
   * @param {Object[]} props e.g. [{type:'chair', x:44}]
   * @returns {string} SVG markup
   */
  function staticLayer(props) {
    let s = '';
    const line = (x1, y1, x2, y2, w = 3.5, c = COLOR.prop) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
    for (const p of props) {
      if (p.type === 'mat') s += `<rect x="${p.x1}" y="${FLOOR - 3}" width="${p.x2 - p.x1}" height="5" rx="2.5" fill="${COLOR.mat}"/>`;
      if (p.type === 'wall') s += line(p.x, 18, p.x, FLOOR, 3) + [30, 52, 74, 96, 118].map(y => line(p.x - 8, y + 8, p.x, y, 2)).join('');
      if (p.type === 'chair') {
        const x = p.x, y = p.y ?? 108, w = p.w ?? 30;
        s += line(x, y, x + w, y, 4) + line(x + 2, y, x + 2, y - 38) + line(x + 2, y, x + 2, FLOOR) + line(x + w - 2, y, x + w - 2, FLOOR);
      }
    }
    return line(14, FLOOR, 186, FLOOR, 2, COLOR.floor) + s;
  }

  /** Serialises a shape list to markup. @returns {string} */
  const shapesToString = list => list.map(([, tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');

  /**
   * Static SVG of one keyframe (thumbnails, previews).
   * @param {Object} ex exercise
   * @param {number} [frame=0] keyframe index
   * @returns {string} complete <svg> markup
   */
  function toSVG(ex, frame = 0) {
    const P = prepare(ex);
    const pose = P.frames[Math.min(frame, P.frames.length - 1)];
    return `<svg xmlns="${SVG_NS}" viewBox="0 0 200 150" class="fig" role="img" aria-label="${ex.name}">${staticLayer(P.props)}${shapesToString(shapes(joints(pose, P.view)))}</svg>`;
  }

  /**
   * Mounts an animated figure into a DOM element.
   * @param {HTMLElement} host container to append the <svg> to
   * @param {Object} ex exercise
   * @param {{autoplay?:boolean}} [opts]
   * @returns {{svg:SVGElement, play:Function, pause:Function, destroy:Function}}
   */
  function mount(host, ex, opts = {}) {
    const P = prepare(ex);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 150');
    svg.setAttribute('class', 'fig');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', ex.name);
    svg.innerHTML = staticLayer(P.props);
    const els = new Map();
    const draw = pose => {
      for (const [k, tag, attrs] of shapes(joints(pose, P.view))) {
        let el = els.get(k);
        if (!el) { el = document.createElementNS(SVG_NS, tag); svg.appendChild(el); els.set(k, el); }
        for (const n in attrs) el.setAttribute(n, attrs[n]);
      }
    };
    draw(P.frames[0]);
    host.appendChild(svg);

    let raf = 0, t0 = 0, offset = 0, running = false;
    const tick = now => { draw(poseAt(P, now - t0)); raf = requestAnimationFrame(tick); };
    const play = () => {
      if (running || P.frames.length < 2) return;
      running = true;
      t0 = performance.now() - offset;
      raf = requestAnimationFrame(tick);
    };
    const pause = () => {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
      offset = performance.now() - t0;
    };
    const destroy = () => { pause(); svg.remove(); };
    if (opts.autoplay !== false) play();
    return { svg, play, pause, destroy };
  }

  return { mount, toSVG, prepare, joints };
})();

if (typeof module !== 'undefined') module.exports = Figure;
