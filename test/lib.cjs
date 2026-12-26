// מה שמשותף לבדיקות שרצות במקביל: טלפונים מדומים, וחדר נפרד לכל קטע
const { chromium } = require('playwright'), { spawn } = require('child_process');
const sleep = t => new Promise(r => setTimeout(r, t)), U = 'http://localhost:9000/';
const QS = ['משהו שהיה בכל בית', 'חטיף מהילדות', '', '', '', '', '', 'דבר שהכי מאפיין את {שם}'];
let b; const errs = [];
// o: skew שעון לא מכוון, w ו-h גודל המסך, qs שאלות אחרות (null: המובנות), init קוד שרץ לפני הדף
async function phone(n, id = '', o = {}) {
  const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 780 }, reducedMotion: o.still ? 'reduce' : null });
  await c.addInitScript(({ QS, skew }) => {
    if (location.protocol === 'about:') return;
    window.NADIR_BROKERS = ['ws://localhost:9001', 'ws://localhost:9002'];
    const cat = i => i < 3 ? 'נוסטלגיה' : i < 6 ? 'גיל 40' : 'כלת יום ההולדת';
    if (QS) localStorage['nadir:qs'] ||= JSON.stringify({ all: QS.map((q, i) => [cat(i), q]), secs: 45 });
    if (skew) { const real = Date.now.bind(Date); Date.now = () => real() + skew; }
  }, { QS: o.qs === undefined ? QS : o.qs, skew: o.skew });
  if (o.init) await c.addInitScript(o.init);
  const p = await c.newPage(); p.n = n; p.on('pageerror', e => errs.push(n + ': ' + e.message));
  await p.goto(U + (id && '#' + id)); return p;
}
const has = (p, t, ms = 8000) => p.waitForFunction(t => document.getElementById('app').innerText.includes(t), t, { timeout: ms })
  .catch(async () => { throw new Error(`${p.n}: missing "${t}" in\n${await p.innerText('#app')}`); });
const live = (p, k) => p.locator(`[data-live=${k}]`).first().innerText();
const pts = (p, v) => p.waitForFunction(v => parseInt(document.querySelector('[data-live=pts]')?.innerText) === v, v, { timeout: 6000 })
  .catch(async () => { throw new Error(`${p.n}: expected ${v} points, has ${await live(p, 'pts')}`); });
async function open(secs, o) { // מנחה. secs: שעון קצר מאלה שבתפריט
  const h = await phone('host', '', o); await h.fill('#hn', 'דניאל');
  if (secs) await h.evaluate(v => { const s = document.getElementById('secs'); s.add(new Option(v, v)); s.value = v; }, String(secs));
  await h.click('form button:has-text("פתיחת משחק")'); await has(h, 'מצטרפים'); h.id = h.url().split('#')[1]; return h;
}
async function join(h, n, o) { const p = await phone(n, h.id, o); await p.waitForSelector('#jn'); await sleep(400); await p.fill('#jn', n); await p.click('button:has-text("נכנסים")'); await has(p, 'נכנסת'); return p; }
const ans = async (p, t) => { await p.fill('#ans', t); await p.click('button:text-matches("^(שליחה|עדכון התשובה)$")'); await has(p, 'התקבלה'); };
const tap = async (h, sel) => { await sleep(750); await h.click(sel); };                        // נגיעה אחת, אחרי שקוראים את הכפתור
const next = h => tap(h, '[data-act=next]');
const reveal = async h => { await next(h); if ((await live(h, 'next').catch(() => '')).includes('בכל זאת')) await next(h); };
const mark = (h, n) => tap(h, `[data-act=crown]:has-text("${n}")`);
// עוד משתתפים בלי טלפונים, ומצב כלשהו במשחק: משנים את מה ששמור אצל המנחה ומרעננים. a: מי ענה מה בשאלה של עכשיו
async function seed(h, names, st = {}, a = {}) {
  await h.evaluate(({ names, st, a, k }) => {
    const r = JSON.parse(localStorage[k]), g = r.S.g, now = Date.now(); Object.assign(r.S, st, { at: now });
    for (const n of names) if (!r.docs.some(d => d.name === n)) r.docs.push({ id: 'p' + r.docs.length, name: n, j: now + r.docs.length, t: 1, g, ans: {} });
    for (const d of r.docs) { if (a[d.name]) d.ans[r.S.q] = a[d.name]; if (d.id === r.me.id) r.me = d; }
    r.S.players = r.docs.map(d => ({ id: d.id, name: d.name, t: d.t })); r.S.done = r.docs.filter(d => d.ans[r.S.q]).map(d => d.id);
    localStorage[k] = JSON.stringify(r);
  }, { names, st, a, k: 'nadir:' + h.id });
  await h.reload(); await h.waitForSelector('.host, .end');
}
// כל קטע הוא חדר נפרד, וכולם רצים במקביל. ארגומנט מריץ רק את הקטעים שהוא מופיע בשם שלהם
async function run(T) {
  const srv = spawn('node', [__dirname + '/broker.mjs'], { stdio: 'inherit' }); await sleep(1200);
  b = await chromium.launch(); let bad = 0; const only = process.argv[2];
  await Promise.all(Object.entries(T).filter(([n]) => !only || n.includes(only)).map(([n, f]) => f().then(() => console.log('ok', n), e => { bad++; console.error('FAIL', n, e.message); })));
  console.log('errors', errs); await b.close(); srv.kill(); process.exit(bad || errs.length ? 1 : 0);
}
module.exports = { sleep, U, phone, has, live, pts, open, join, ans, tap, next, reveal, mark, seed, run };
