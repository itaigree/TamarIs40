/* ---------- איור: כפות תמר ואשכולות, מחושבים פעם אחת ---------- */
const DATE = { 1: ['#7da544', '#5b8230'], 3: ['#eab63a', '#c98d17'], 5: ['#c4661f', '#8f4210'], 10: ['#7a251b', '#4d130d'] };
const n1 = x => Math.round(x * 10) / 10;
// תמרה אחת: גוף, צל, ברק וכיפת גבעול
function fruit(x, y, a, s, k) {
  const [c, d] = DATE[k];
  return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${Math.round(a)}) scale(${s})"><ellipse cy="10" rx="7" ry="10.500" fill="${d}"/><ellipse cx="-1.200" cy="9.300" rx="5.500" ry="9" fill="${c}"/><path d="M-3.600 5q-1.400 4 0 8" stroke="#fff" stroke-width="1.600" stroke-linecap="round" fill="none" opacity=".6"/><path d="M-3.500 1.600Q0-2.500 3.500 1.600 0 3.600-3.500 1.600Z" fill="#d9a441"/></g>`;
}
// ענפון עם n תמרים, לפי הניקוד
function sprig(n, cls = '') {
  const k = n || 1, P = { 1: [[0, 20, 0]], 3: [[-9, 14, 24], [9, 18, -24], [0, 30, 0]], 5: [[-9, 8, 28], [9, 12, -28], [-9, 24, 22], [9, 28, -22], [0, 40, 0]], 10: [[-8, 0, 40], [8, 2, -40], [-15, 12, 34], [15, 14, -34], [-6, 14, 14], [6, 17, -14], [-13, 27, 24], [13, 29, -24], [-4, 32, 6], [4, 42, -6]] }[k];
  const h = { 1: 44, 3: 54, 5: 64, 10: 66 }[k];
  return `<svg class="sprig ${cls}" viewBox="-28 -8 56 ${h + 4}" aria-hidden="true"><path d="M0-8V${P[P.length - 1][1] + 1}" stroke="#d9a441" stroke-width="2.600" fill="none"/>${P.map(p => `<path d="M0 ${p[1] - 5}L${p[0]} ${p[1] + 1}" stroke="#d9a441" stroke-width="2"/>`).join('')}${P.map(p => fruit(p[0], p[1], p[2], .92, k)).join('')}</svg>`;
}
const palm = (() => {
  let s = 7; const R = (a = 1, b = 0) => { s = (s * 16807) % 2147483647; return b + (a - b) * (s / 2147483647); };
  function frond(x, y, deg, len, drop, size, tone) {
    const r = deg * Math.PI / 180, at = t => [x + Math.cos(r) * len * t, y + Math.sin(r) * len * t + drop * t * t];
    let far = '', near = '';
    for (let i = 0; i < 46; i++) {
      const t = .09 + .91 * i / 45, [px, py] = at(t), [qx, qy] = at(t + .01), tan = Math.atan2(qy - py, qx - px);
      const L = size * Math.pow(Math.sin(Math.PI * (.16 + .74 * t)), .8) * R(1.08, .92), open = (1.02 - .62 * t);
      for (const side of [-1, 1]) {
        const a = tan + side * open * R(1.08, .92), sag = L * .2 * (side < 0 ? .5 : 1);
        const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L + sag, mx = px + Math.cos(a) * L * .5, my = py + Math.sin(a) * L * .5;
        const w = 3.100, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
        const d = `M${n1(px)} ${n1(py)}Q${n1(mx + nx)} ${n1(my + ny)} ${n1(ex)} ${n1(ey)}Q${n1(mx - nx)} ${n1(my - ny)} ${n1(px)} ${n1(py)}Z`;
        if (Math.sin(a) > Math.sin(tan)) far += d; else near += d;
      }
    }
    const p = []; for (let t = 0; t <= 1.001; t += .1) p.push(at(t).map(n1).join(' '));
    return `<path d="${far}" fill="${tone[0]}"/><path d="${near}" fill="${tone[1]}"/><path d="M${p.join('L')}" fill="none" stroke="${tone[2]}" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function bunch(x0, y0, x, y, w, h, n) {
    let back = '', front = '', st = '';
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) * 2 - 1, L = h * (1 - .28 * u * u) * R(1.05, .9), ex = x + u * w, z = i % 2;
      const at = t => [x + (ex - x) * Math.sin(t * Math.PI / 2), y + L * t];
      let d = `M${x} ${y}`; for (let t = .1; t <= 1; t += .15) d += `L${at(t).map(n1).join(' ')}`;
      st += `<path d="${d}" fill="none" stroke="${z ? '#d9a441' : '#b9822a'}" stroke-width="1.800"/>`;
      for (let t = .3, j = 0; t < 1.02; t += 13.500 / L, j++) {
        const [px, py] = at(t), sd = j % 2 ? 1 : -1, ripe = t + R(.22, -.22);
        const f = fruit(px + sd * 3.500, py, -sd * R(34, 14) - u * 8, .82, ripe < .42 ? 3 : ripe < .84 ? 5 : 10);
        if (z) front += f; else back += f;
      }
    }
    return `<path d="M${x0} ${y0}Q${n1(x0 + (x - x0) * .75)} ${y0 + 4} ${x} ${y}" fill="none" stroke="#e0a93c" stroke-width="7" stroke-linecap="round"/>${st}${back}${front}`;
  }
  const deep = ['#1d5237', '#2b6a46', '#a9b85a'], mid = ['#2f7049', '#4a8d53', '#c5c667'], lite = ['#4c8a50', '#7bb060', '#dcd27a'];
  return `<svg class="palm" viewBox="0 0 400 330" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
${frond(34, -44, 64, 250, 60, 66, deep)}${frond(50, -40, 8, 330, 150, 76, deep)}${frond(20, -30, 100, 230, 40, 58, deep)}
${bunch(40, -30, 122, 44, 50, 204, 11)}
<g class="low">${frond(40, -46, 26, 290, 140, 74, mid)}</g>${frond(60, -50, -6, 350, 120, 72, lite)}${frond(6, -30, 80, 200, 40, 60, mid)}</svg>`;
})();
