/* ---------- חוקי המשחק (פונקציות טהורות) ---------- */
const DEFAULT_QS = [
  ['נוסטלגיה', 'משהו שהיה בכל בית בישראל לפני 30 שנה'],
  ['נוסטלגיה', 'חטיף ישראלי מהילדות'],
  ['נוסטלגיה', 'תוכנית טלוויזיה שהייתה פופולרית בשנות ה-90'],
  ['גיל 40', 'משהו שאנשים מתחילים להעריך רק אחרי גיל 40'],
  ['גיל 40', 'תירוץ מקורי לא לצאת מהבית בערב'],
  ['גיל 40', 'משהו שהיית עושה בגיל 20 והיום לא היית מעז/ה לעשות'],
  ['כלת יום ההולדת', 'משהו ש{שם} כנראה לעולם לא תסכים לעשות'],
  ['כלת יום ההולדת', 'דבר שהכי מאפיין את {שם}, אבל לא כולם היו חושבים עליו'],
];
// שאלה שנייה לכל מקום, למשחק נוסף עם אותם אנשים
const MORE_QS = [
  'משחק ששיחקנו בשכונה כשהיינו ילדים',
  'משהו שהיה בכל ילקוט של בית הספר',
  'שיר ישראלי שכולם יודעים לשיר בעל פה',
  'משהו שיש בתיק של כל מי שעבר את גיל 40',
  'משפט שאומרים רק אחרי גיל 40',
  'משהו שבגיל 20 עשינו כל שבוע, והיום פעם בשנה',
  'משהו ש{שם} תמיד לוקחת איתה לטיול',
  'הדבר הראשון ש{שם} הייתה עושה ביום חופש לגמרי לבד',
];

// משווה תשובות בלי להתחשב בניקוד, פיסוק, כתיב מלא/חסר, אותיות סופיות וה' הידיעה
function norm(s) {
  const raw = String(s).normalize('NFKC').toLowerCase().trim();
  let t = raw.replace(/[\u0591-\u05C7]/g, '').replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/[ךםןףץ]/g, c => 'כמנפצ'['ךםןףץ'.indexOf(c)])
    .replace(/וו+/g, 'ו').replace(/יי+/g, 'י').replace(/\s+/g, ' ').trim();
  if (t.length >= 4 && t[0] === 'ה') t = t.slice(1);
  return t || raw;
}
function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
    p = c;
  }
  return p[b.length];
}
function similar(a, b) {
  a = norm(a); b = norm(b);
  const m = Math.min(a.length, b.length);
  if (m >= 3 && (a.includes(b) || b.includes(a))) return true;
  return m >= 4 && lev(a, b) <= (m >= 8 ? 2 : 1);
}
// S.A[q] = שורות של [מזהה שחקן, טקסט, מפתח קבוצה]
function groups(S, q) {
  const m = new Map();
  for (const [id, t, k] of S.A[q] || []) {
    if (!m.has(k)) m.set(k, { k, t, ids: [], ts: [] });
    const g = m.get(k); g.ids.push(id); if (!g.ts.includes(t)) g.ts.push(t);
  }
  const last = q === S.qs.length - 1;
  for (const g of m.values()) {
    const n = g.ids.length;
    g.void = (S.bad[q] || []).includes(g.k);
    g.hit = last && !!S.sec && S.match === g.k;
    g.pts = g.void ? 0 : g.hit ? 10 : n === 1 ? 5 : n === 2 ? 3 : 1;
  }
  return [...m.values()].sort((a, b) => b.pts - a.pts || a.t.localeCompare(b.t, 'he'));
}
function board(S) {
  const T = new Map(S.players.map(p => [p.id, { ...p, pts: 0, rare: 0 }]));
  S.A.forEach((_, q) => groups(S, q).forEach(g => g.ids.forEach(id => {
    const r = T.get(id); if (r) { r.pts += g.pts; if (g.pts >= 5) r.rare++; }
  })));
  const L = [...T.values()].sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name, 'he'));
  L.forEach((r, i) => r.rank = i && L[i - 1].pts === r.pts ? L[i - 1].rank : i + 1);
  return L;
}

/* ---------- עזרים ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const clone = o => JSON.parse(JSON.stringify(o));
const app = document.getElementById('app'), netBar = document.getElementById('net');

/* ---------- תקשורת: שני שרתים ציבוריים במקביל, תוכן מוצפן במפתח שבקישור ---------- */
const BROKERS = window.NADIR_BROKERS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const Net = {
  cs: [], base: '', key: null, h: null,
  async open(room, host, h) {
    this.h = h; this.host = host;
    const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    this.base = 'nadir40/' + [...(await sha('id:' + room)).slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join('');
    this.key = await crypto.subtle.importKey('raw', await sha('key:' + room), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.dial();
  },
  dial() {
    this.cs.forEach(c => c.end(true));
    this.cs = BROKERS.map(url => {
      const c = mqtt.connect(url, { clientId: 'nd' + rnd(14), keepalive: 20, reconnectPeriod: 1500, connectTimeout: 8000, clean: true });
      c.on('connect', () => {
        const t = this.host ? ['/s', '/hi', '/p/+'] : ['/s', ...this.h.own()];
        c.subscribe(t.map(x => this.base + x), { qos: 1 }, () => this.h.ready());
        this.h.link();
      });
      c.on('close', () => this.h.link());
      c.on('error', () => {});
      c.on('message', async (topic, buf, pkt) => {
        const sub = topic.slice(this.base.length + 1);
        if (!buf.length) return;
        try {
          const raw = Uint8Array.from(atob(buf.toString()), x => x.charCodeAt(0));
          const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, this.key, raw.slice(12))));
          if (sub === 's') this.h.state(o, !pkt.retain); // הודעה שמורה מגיעה גם כשאף אחד לא שם
          else if (sub === 'hi') this.h.hi(); else this.h.doc(o);
        } catch {}
      });
      return c;
    });
  },
  sub(id) { this.cs.forEach(c => c.connected && c.subscribe(this.base + '/p/' + id, { qos: 1 })); },
  get up() { return this.cs.some(c => c.connected); },
  async send(sub, obj, retain = true) {
    if (!this.key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(obj))));
    let s = ''; for (const b of iv) s += String.fromCharCode(b); for (const b of ct) s += String.fromCharCode(b);
    const msg = btoa(s);
    this.cs.forEach(c => c.connected && c.publish(this.base + '/' + sub, msg, { qos: 1, retain }));
  },
  wipe(ids) { this.cs.forEach(c => c.connected && ids.forEach(i => c.publish(this.base + '/p/' + i, '', { qos: 1, retain: true }))); },
};

/* ---------- מצב ---------- */
let room = '', isHost = false, me = null, S = null, docs = new Map();
let dr = { ans: {} }; // מה שנכתב ועוד לא נשלח, באותו מבנה של me
let newAsk = false, edit = false, sel = new Set(), nope = new Set(), arm = false, err = '', startAt = 0, startQ = '', formClash = null, asking = null, choosing = false, nm = '';
let naming = false, sought = false, shown = ''; // השדה של השם פתוח בלובי; כבר חיפשנו חצי דקה ולא היה משחק; הנקודות שעל המסך
let noQs = false, undoQs = null, adding = false; // לא נשארה שאלה; השאלות שלי לפני שחזרו המקוריות; השדה של התשובה הסודית חזר
let shut = false, heard = Date.now(); // המשחק נסגר; מתי נשמע לאחרונה הטלפון של המנחה
const save = () => room && store.set('nadir:' + room, { me, isHost, S: isHost ? S : null, docs: isHost ? [...docs.values()] : null, dr, at: Date.now() });
const link = () => location.href.split('#')[0] + '#' + room;
const qText = i => S.qs[i][1].replaceAll('{שם}', S.bday);
const lastQ = () => S.qs.length - 1;
const nameOf = id => S.players.find(p => p.id === id)?.name || '';
const inGame = () => me && S && S.players.some(p => p.id === me.id);
const acked = () => S?.players.find(p => p.id === me?.id)?.t === me?.t;
// כלת יום ההולדת: המנחה מסמן אותה (S.bd). התשובה הסודית שמורה יחד עם השאלה שעליה נכתבה
const isBd = id => !!id && S.bd === id;
const bdLocked = () => S.q === lastQ() && S.phase !== 'ask';
const size = d => Object.keys(d.ans).length + !!d.sec;
const secOf = d => d?.sec && d.sec.q === S.qs[lastQ()][1] ? d.sec.a : '';
const secret = () => secOf(docs.get(S.bd));
const closed = () => S.phase === 'ask' ? S.q - 1 : S.q; // השאלה האחרונה שכבר נחשפה
// S.asked: מה שכבר נשאל בחדר הזה. fresh: שאלה מובנית של אותו מקום שעוד לא נשאלה
const builtIn = i => [DEFAULT_QS[i][1], MORE_QS[i]], fresh = i => builtIn(i).find(t => !S?.asked.includes(t));
const repeats = () => S.all.flatMap((q, i) => q[1] && S.asked.includes(q[1]) ? i + 1 : []);
// מצב שנשמר בדף קודם של המשחק: משלימים את מה שנוסף מאז
const whole = S => { S.all ||= DEFAULT_QS; S.asked = [...new Set([...S.asked || [], ...S.qs.slice(0, S.q + 1).map(q => q[1])])]; return S; };
const draft = q => dr.g === S.g && dr.ans[q] || '', draftSec = () => dr.g === S.g && secOf(dr) || '';
// התור של כלת יום ההולדת: השאלה האחרונה פתוחה, והתשובה שלה היא הסודית. given: מה שכבר נשלח בשאלה הזו
const herTurn = () => S.phase === 'ask' && S.q === lastQ() && isBd(me.id), given = () => herTurn() ? secOf(me) : me.ans[S.q];
// S.g הוא מספר המשחק בחדר: תשובות ממשחק קודם לא נספרות
const fit = d => { if (d.g !== S.g) { d.g = S.g; d.ans = {}; d.sec = null; } return d; };

/* ---------- צד המנחה: הטלפון שלו מחזיק את המשחק ---------- */
let pubT = 0;
function push() { // שינוי במשחק
  S.v = Math.max(S.v + 1, Date.now()); save(); paint(); sendSoon();
}
function sendSoon() { if (!pubT) pubT = setTimeout(() => { pubT = 0; beat(); }, 120); }
const beat = () => shut || Net.send('s', { ...S, now: Date.now() });
function sync() { // בונה את רשימת השחקנים ומי ענה מתוך מה שהגיע מהטלפונים
  const L = [...docs.values()].filter(d => !S.out.includes(d.id)).sort((a, b) => a.j - b.j);
  S.players = L.map(d => ({ id: d.id, name: d.name, t: d.t }));
  S.done = S.phase === 'ask' ? L.filter(d => isBd(d.id) && S.q === lastQ() ? secOf(d) : d.ans[S.q]).map(d => d.id) : [];
  S.away = (S.away || []).filter(i => !S.done.includes(i)); // מי שענה, שוב מחכים לו
}
function gotDoc(d) {
  if (!isHost || !d?.id || typeof d.name !== 'string' || !d.ans) return;
  const old = docs.get(d.id);
  if (old && old.t >= d.t) { if (S) sendSoon(); return; }
  docs.set(d.id, d);
  if (!S || d.g > S.g) return; // d.g > S.g: הטלפון השני של המנחה פתח משחק נוסף, והמצב שלו עוד בדרך. תשובה מכאן הייתה מחזירה את הקודם
  fit(d);
  // מה שכבר הגיע מאותו אדם לא נמחק כשהוא ממשיך מדפדפן אחר או חוזר אחרי שהוצא. מה שחסר אצלו נשלח אליו
  const was = old || !S.out.includes(d.id) && cameBack(d), n = size(d);
  if (was?.g === d.g) {
    d.ans = { ...was.ans, ...d.ans }; d.sec ||= was.sec; d.j = was.j;
    if (size(d) > n) Net.send('p/' + d.id, d);
  }
  // תשובה שיצאה עם החשיפה והתעכבה בדרך, גם אם המנחה כבר המשיך הלאה
  const q = closed(), R = S.A[q];
  if (R && Math.abs(Date.now() - S.shown) < 4000 && d.ans[q] && !S.out.includes(d.id) && !(isBd(d.id) && q === lastQ()) && !R.some(r => r[0] === d.id)) {
    addRow(q, d.id, d.ans[q]); S.away = (S.away || []).filter(i => i !== d.id);
  }
  sync(); push();
}
// תשובה שנוספת אחרי החשיפה: ליד מי שכתב אותו דבר. ואם זה בדיוק מה שכלת יום ההולדת כתבה, היא ניחוש נכון
function addRow(q, id, t, key) {
  const R = S.A[q], n = norm(t), same = R.find(r => norm(r[1]) === n)?.[2], hit = same == null && q === lastQ() && !!S.sec && norm(S.sec) === n;
  const k = same ?? ((hit && S.match) || key || n);
  R.push([id, t, k]); if (hit) S.match = k;
}
// מי שהוצא ונכנס שוב באותו שם מקבל בחזרה את הניקוד, את התשובות ואת הסימון. S.gone שומר אותם
function cameBack(d) {
  const id = Object.keys(S.gone || {}).find(i => norm(S.gone[i].n) === norm(d.name)); if (!id) return;
  const o = S.gone[id], was = docs.get(id), t = was?.ans[o.q]; delete S.gone[id];
  S.A.forEach(R => R.forEach(r => { if (r[0] === id) r[0] = d.id; }));
  if (o.bd) S.bd ||= d.id;
  if (o.r) addRow(o.q, d.id, ...o.r);
  else if (o.open && t && S.A[o.q] && !(isBd(d.id) && o.q === lastQ())) addRow(o.q, d.id, t); // ענה, הוצא, ובינתיים השאלה נחשפה
  return was;
}
function kick(id) { // מהתשובות שעל המסך הוא נמחק. בשאלות קודמות התשובה שלו נשארת, כדי שהניקוד של האחרים לא ישתנה
  const R = S.phase === 'show' ? S.A[S.q] : [], i = R.findIndex(r => r[0] === id);
  (S.gone ||= {})[id] = { n: nameOf(id), bd: isBd(id), q: S.q, open: S.phase === 'ask', r: i < 0 ? null : R.splice(i, 1)[0].slice(1) };
  S.out.push(id); if (isBd(id)) S.bd = null;
  sync(); push();
}
function ask(q) { edit = false; S.phase = 'ask'; S.q = q; S.asked = [...new Set([...S.asked, S.qs[q][1]])]; S.at = Date.now(); sync(); push(); }
function reveal() {
  settle(S.q);
  const last = S.q === lastQ();
  S.A[S.q] = [...docs.values()].filter(d => d.ans[S.q] && !S.out.includes(d.id) && !(last && isBd(d.id))).map(d => [d.id, d.ans[S.q], norm(d.ans[S.q])]);
  S.phase = 'show'; S.shown = Date.now(); sel.clear(); sync(); push();
}
function showSecret(t) {
  S.sec = t; adding = false; const n = norm(t);
  S.match = t ? (S.A[S.q].find(r => norm(r[1]) === n)?.[2] ?? null) : null;
  sel.clear(); push();
}
const isAway = id => !!S.away?.includes(id); // מי שהמנחה בחר לא לחכות לו. הניקוד שלו נשאר
const missing = () => S.players.filter(p => !S.done.includes(p.id));
const waiting = () => missing().filter(p => !isAway(p.id));
// המנחה מקליד את התשובה הסודית בשמה: כשהיא לא כתבה, או כשנחשפו בלעדיה והתשובה נוספת עכשיו
const typing = () => isHost && S.phase === 'show' && S.q === lastQ() && (S.sec == null ? !secret() : adding && !S.sec);
const unsure = () => S.phase === 'lobby' ? !S.bd : S.phase === 'ask' ? waiting().length > 0 : typing() && !val('ts'); // לפני זה שואלים שוב
let armT = 0;
function setArm(v) { // השאלה "בכל זאת?" מופיעה רק על הכפתור, אז היא גם נאמרת
  clearTimeout(armT); if (arm && !v) say(''); arm = v;
  if (v) { armT = setTimeout(() => { setArm(false); paint(); }, 5000); paint(); say(LIVE.next()); }
}
function next() {
  if (S.phase === 'lobby' && !saveQs()) return needQs();
  if (unsure() && !arm) return setArm(true);
  setArm(false);
  if (S.phase === 'lobby') return ask(0);
  if (S.phase === 'ask') return reveal();
  if (S.phase === 'show') {
    if (S.q === lastQ()) {
      if (S.sec == null) return showSecret(secret());
      S.phase = 'end'; return push();
    }
    if (S.qs[S.q + 1][0] !== S.qs[S.q][0]) { S.phase = 'board'; return push(); }
  }
  ask(S.q + 1);
}
// חזרה לתשובות של השאלה הקודמת, כל עוד אף אחד לא ענה על הבאה. האיחודים והפסילות שמורים ב-S
const canBack = () => S.phase === 'board' || S.phase === 'ask' && S.q > 0 && !S.players.some(p => docs.get(p.id)?.ans[S.q]);
function back() {
  if (!canBack()) return;
  if (S.phase === 'ask') S.q--;
  S.phase = 'show'; setArm(false); sel.clear(); sync(); push();
}
function again() { // משחק נוסף באותו קישור, עם אותם אנשים
  // שאלה מובנית שכבר נשאלה כאן מתחלפת. שאלה שהמנחה כתב נשארת, כי רק המנחה יכול להחליף אותה
  const all = S.all.map(([c, t], i) => [c, builtIn(i).includes(t) && S.asked.includes(t) && fresh(i) || t]);
  Object.assign(S, { all, qs: all.filter(q => q[1]), g: (S.g || 0) + 1, phase: 'lobby', q: -1, at: 0, shown: 0, done: [], A: [], bad: {}, sec: null, match: null, gone: {}, away: [] });
  docs.forEach(fit); fit(me); sel.clear(); nope.clear(); setArm(false); newAsk = edit = false; sendMe(true);
}
const onto = k => { aim = () => focusOn('pick', undefined, k); }; // מכלי בסרגל המיקוד עובר לתשובה שהוא שינה
function merge(keys) {
  const G = groups(S, S.q).filter(g => keys.includes(g.k)).sort((a, b) => b.ids.length - a.ids.length);
  if (G.length < 2) return;
  const to = G[0].k;
  S.A[S.q].forEach(r => { if (keys.includes(r[2])) r[2] = to; });
  if (keys.includes(S.match)) S.match = to;
  sel.clear(); onto(to); push();
}
function split(k) {
  const R = S.A[S.q].filter(r => r[2] === k), ks = new Set(R.map(r => norm(r[1])));
  R.forEach(r => r[2] = ks.size > 1 ? norm(r[1]) : '#' + r[0]);
  if (S.match === k && !S.A[S.q].some(r => r[2] === k)) S.match = null;
  sel.clear(); onto(R[0][2]); push();
}

/* ---------- צד השחקן ---------- */
function sendMe(fresh) {
  if (!me) return;
  if (fresh) { me.t = Math.max(Date.now(), (me.t || 0) + 1); save(); }
  if (isHost) gotDoc(clone(me));
  Net.send('p/' + me.id, me);
}
// מה שנשאר כתוב בשדה כשהשאלה נחשפת נחשב כתשובה, ורק לשאלה שעליה נכתב. תשובה שכבר נשלחה לא מוחלפת
function settle(q = closed()) {
  if (!me || dr.g !== S.g) return;
  let n = 0;
  for (const i in dr.ans) if (i <= q) {
    if (dr.ans[i] && !me.ans[i]) { me.ans[i] = dr.ans[i]; n = 1; }
    delete dr.ans[i];
  }
  if (q === lastQ() && isBd(me.id) && secOf(dr) && !secOf(me)) { me.sec = dr.sec; n = 1; }
  if (n) sendMe(true);
}
// אותו אדם בשני דפדפנים, או רשומה שהמנחה החזיר: בסוף יש לכל טלפון את כל התשובות, והחדשה קובעת
function ownDoc(d) {
  if (!me || d?.id !== me.id || d.g !== me.g || !d.ans) return;
  const newer = d.t >= me.t, [o, n] = newer ? [me, d] : [d, me], m = { ...n, ans: { ...o.ans, ...n.ans }, sec: n.sec || o.sec };
  if (JSON.stringify(m) === JSON.stringify(me)) return;
  if (S && secOf(m) !== secOf(me) && !val('sec')) redo = true; // הסוד שחזר צריך להופיע בשדה
  me = m; save();
  if (size(m) > size(n) && (newer || !acked())) sendMe(true);
  paint();
}
const handlers = {
  own: () => me ? ['/p/' + me.id] : [],
  state(o, live) {
    if (o.shut) { // המנחה פתח משחק חדש בקישור אחר
      if (shut || isHost && S && !live) return;
      shut = true; if (isHost) Net.send('s', o);
      return paint();
    }
    if (live) { heard = Date.now(); if (shut && !isHost) { shut = false; paint(); } }
    const gap = live && o.now ? Date.now() - o.now : 0;
    if (Math.abs(gap) > 2000) { o.at += gap; o.shown += gap; } // השעון בטלפון של המנחה לא מכוון כמו כאן
    if (S && o.v <= S.v) { if (live && !isHost && o.v === S.v) S.at = o.at; return; }
    if (isHost) { // רק אחרי מעבר לטלפון אחר
      if (S && S.phase + S.q !== o.phase + o.q) setArm(false);
      const was = S; S = whole(o); if (was) follow(was); o.players.forEach((p, i) => docs.has(p.id) || docs.set(p.id, { id: p.id, name: p.name, j: i, t: 0, g: o.g, ans: {} }));
      docs.forEach(fit); me ||= clone(docs.get(o.host.id)); fit(me);
      sync(); settle(); save(); return paint();
    }
    const was = S && S.phase + S.q;
    S = o;
    if (me && me.g !== S.g) { fit(me); sendMe(true); }
    settle();
    if (was && was !== S.phase + S.q) { edit = naming = false; err = ''; if (S.phase === 'ask') { startQ = 'ask' + S.q; startAt = Date.now(); try { navigator.vibrate?.(60); } catch {} } }
    paint();
  },
  doc: d => { if (!isHost) return ownDoc(d); gotDoc(d); if (S && me && d.id === me.id && d.t > me.t) { me = clone(d); save(); paint(); } },
  hi() { if (isHost && S) sendSoon(); },
  ready() { if (isHost && S) sendSoon(); else Net.send('hi', { t: Date.now() }, false); if (me) isHost ? Net.send('p/' + me.id, me) : sendMe(); },
  link() { const was = downSince; netState(); if (was && !downSince) heard = Date.now(); },
};
let downSince = Date.now(), upSince = 0;
const silent = () => !isHost && Net.up && Date.now() - heard > 12000; // המנחה שולח פעימה כל 3 שניות
const lonely = () => !!room && !isHost && !S && !shut && !!upSince && Date.now() - upSince >= 30000; // יש חיבור, ואין משחק בקישור הזה
function netState() { if (Net.up) { downSince = 0; upSince ||= Date.now(); } else { downSince ||= Date.now(); upSince = 0; } netBar.hidden = !room || !downSince || Date.now() - downSince < 2500; }
setInterval(() => {
  if (!room || document.hidden) return;
  netState();
  if (!Net.up || shut) return;
  if (isHost) S && beat();                       // פעימה: מי שפספס הודעה מתעדכן
  else if (!S) Net.send('hi', { t: 1 }, false);
  else if (me && !acked() && !S.out.includes(me.id)) sendMe();              // שולחים שוב עד שהמנחה מאשר
}, 3000);
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = Date.now(); return leave(); }
  heard = Date.now();
  if (room && Date.now() - hidAt > 4000) Net.dial(); // טלפון שנרדם: מתחברים מחדש מיד
  wake();
});
const leave = () => { if (S) saveQs(); }; // שאלה שעוד כותבים כשעוברים לוואטסאפ או מרעננים
addEventListener('pagehide', leave);
window.addEventListener('online', () => room && Net.dial());
let lock = null;
async function wake() { try { if (room && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- מסכים ---------- */
// שאלה שעומדת במקום השם עד שהמנחה עונה
const askHere = (id, q, act, yes, no, cls = '') => `<div class="tip${cls}" role="group" aria-label="${q.replace(/<.+?>/g, '')}"><span>${q}</span><button data-act="${act}" data-id="${id}">${yes}</button><button class="line" data-act="keep" data-id="${id}">${no}</button></div>`;
const chips = () => S.players.map(p => {
  const n = esc(p.name), id = esc(p.id), bd = isBd(p.id);
  if (!isHost) return `<span class="chip${bd ? ' bd' : ''}">${n}</span>`;
  if (p.id === asking?.id) {
    if (asking.act === 'kick') return askHere(id, `להוציא את <strong>${n}</strong>?`, 'kick', 'להוציא', 'ביטול');
    const old = `<strong>${esc(nameOf(S.bd))}</strong>`, lost = 'התשובה הסודית שכבר נכתבה לא תיחשב.';
    return bd ? askHere(id, `לבטל את הסימון של ${old}? ${lost}`, 'move', 'לבטל את הסימון', 'להשאיר', ' long') : askHere(id, `להעביר את הסימון מ${old} ל<strong>${n}</strong>? ${lost}`, 'move', 'להעביר', 'ביטול', ' long');
  }
  return `<span class="chip pick${bd ? ' bd' : ''}"><button data-act="crown" data-id="${id}" aria-pressed="${bd}"${bdLocked() ? ' disabled' : ''}>${n}</button>${p.id !== me?.id ? `<button class="x" data-act="x" data-id="${id}" aria-label="הוצאת ${n} מהמשחק">×</button>` : ''}</span>`;
}).join('');
const TIMES = [[30, '30 שניות'], [45, '45 שניות'], [60, 'דקה'], [0, 'בלי שעון']];
const times = secs => (TIMES.some(t => t[0] === secs) ? TIMES : [...TIMES, [secs, secs + ' שניות']]).map(([v, t]) => `<option value="${v}"${v === secs ? ' selected' : ''}>${t}</option>`).join('');
const rows = t => Math.max(2, Math.ceil(t.length / 22)); // לדפדפן שלא יודע field-sizing
const editor = (all, secs) => `<div class="stack" id="qs"><p data-live="again"></p>
<label for="secs">זמן לכל שאלה<select id="secs">${times(secs)}</select></label>
${DEFAULT_QS.map((q, i) => {
  const t = all[i][1], ph = `השאלה נמחקה. במקור: ${fresh(i) || q[1]}`;
  return `${!i || DEFAULT_QS[i - 1][0] !== q[0] ? `<h2>${q[0]}</h2>` : ''}${i || S ? '' : '<div data-live="noqs" aria-hidden="true"></div>'}<div class="qn"><b aria-hidden="true">${i + 1}</b><textarea id="q${i}" rows="${rows(t || ph)}" maxlength="110" aria-label="שאלה ${i + 1}" placeholder="${esc(ph)}">${esc(t)}</textarea></div>`;
}).join('')}
<div data-live="orig"></div>
<p class="soft">במקום {שם} יופיע השם של כלת יום ההולדת. השאלה האחרונה היא זו עם התשובה הסודית. שאלה שתימחק לא תופיע במשחק.</p>${S ? '<p class="soft saved"><span role="status"></span><span>השינויים נשמרים לבד</span></p>' : ''}</div>`;
const fields = () => [...app.querySelectorAll('.qn textarea')], grow = () => fields().forEach(f => f.rows = rows(f.value || f.placeholder));
const stored = () => store.get('nadir:qs') || { all: DEFAULT_QS, secs: 45 };
// מה שכתוב בעורך. בטלפון נשמר למשחקים הבאים רק מה שהמנחה שינה, ולא שאלות שהתחלפו לבד במשחק נוסף
function readQs() {
  const was = S || stored(), all = DEFAULT_QS.map((q, i) => [q[0], val('q' + i)]), qs = all.filter(q => q[1]), secs = +val('secs');
  noQs = !qs.length; if (noQs) return null;
  const is = i => all[i][1] === was.all[i][1], same = all.every((_, i) => is(i)) && secs === was.secs, old = stored();
  if (!same) store.set('nadir:qs', { all: all.map((q, i) => is(i) ? old.all[i] : q), secs: secs === was.secs ? old.secs : secs });
  return { all, qs, secs, same };
}
function saveQs() { // בלובי: כשעוזבים שדה, וכשמתחילים. false: לא נשארה אף שאלה, והאחרונות שנשמרו עדיין בתוקף
  if (!fields().length) return true;
  const Q = readQs(); if (!Q) { paint(); return false; }
  if (!Q.same) { const { all, qs, secs } = Q; Object.assign(S, { all, qs, secs }); push(); }
  return true;
}
// הטלפון השני של המנחה ערך: השדות שלא נגעו בהם כאן מתעדכנים, אחרת העורך שפתוח כאן היה מחזיר את השאלות הקודמות
function follow(was) {
  fields().forEach((f, i) => { if (val(f.id) === was.all[i][1]) f.value = S.all[i][1]; }); grow();
  const t = document.getElementById('secs'); if (t && +t.value === was.secs) t.innerHTML = times(S.secs);
}
function needQs() { noQs = true; paint(); const f = fields()[0]; f.closest('details').open = true; f.focus(); }
let qrSvg = '';
const invite = () => `<div class="invite"><div class="qr" aria-hidden="true">${qrSvg ||= qr(link())}</div><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('משחקים נדיר! נכנסים מכאן: ' + link())}">שליחה בוואטסאפ</a><button class="line" data-act="copy">העתקת הקישור</button></div>`;
const stuck = () => `<details><summary>ואם הטלפון שלי נתקע?</summary><div class="stack"><p>שמרו עכשיו את קישור הניהול, למשל בהודעה לעצמכם. פתיחה שלו בטלפון אחר ממשיכה את המשחק מאותה נקודה.</p><button class="line" data-act="copyhost">העתקת קישור הניהול</button></div></details>`;
const names = ids => ids.map(i => esc(nameOf(i)) || (S.gone?.[i] ? `${esc(S.gone[i].n)} (כבר לא במשחק)` : 'מישהו שכבר לא במשחק')).join(', ');
const points = n => n === 1 ? 'נקודה אחת' : n + ' נקודות';
const myPts = () => board(S).find(r => r.id === me?.id)?.pts ?? 0;
const top = t => `<div class="top"><span>${t}</span><span class="me" data-live="pts"></span></div>`;
const band = (inner, cls = '') => `<header class="band ${cls}">${inner}</header>`;
const LEVEL = { 0: 'נפסלה', 1: 'שכיח', 3: 'מצוי', 5: 'נדיר' };
const level = p => p === 10 ? 'כמו ' + esc(S.bday) : LEVEL[p];
// "תמר מצוי" הוא השם הבוטני של עץ התמר. כאן היא נדירה.
const hero = (cls = '') => `<header class="hero ${cls}">${palm}<div class="logo">${!S || S.bday === 'תמר' ? '<p class="latin">תמר <s>מצוי</s></p>' : ''}<h1${cls === 'mini' ? ' aria-describedby="why"' : ''}>נדיר</h1><p class="sub">משחק ליום הולדת 40</p></div></header>`;
const KEY = `<ul class="key">${[[5, 'רק אדם אחד כתב'], [3, 'שניים כתבו'], [1, 'שלושה ומעלה כתבו'], [10, 'בשאלה האחרונה: בדיוק מה שהיא כתבה']].map(([n, t]) => `<li>${sprig(n)}<span><strong>${LEVEL[n] || 'כמו כלת יום ההולדת'}</strong>${t}</span><b>${n}</b></li>`).join('')}</ul>`;
// שדה של תשובה. בשורה שמתחתיו: כמה תווים נשארו, או שהוא נשלח ריק
const MAX = 60, roomIn = t => { const n = MAX - t.length; return n > 10 ? '' : n > 1 ? `נשארו ${n} תווים` : n ? 'נשאר תו אחד' : 'הגעת לאורך המרבי'; };
const field = (id, label, v) => `<label for="${id}">${label}<input type="text" id="${id}" maxlength="${MAX}" autocomplete="off" enterkeyhint="send" aria-describedby="${id}n" value="${esc(v)}"></label><p class="soft note" id="${id}n">${roomIn(v)}</p>`;
const nameField = (id, label) => `<label for="${id}">${label}<input type="text" id="${id}" maxlength="16" autocomplete="off" aria-describedby="taken" value="${esc(nm)}" required></label><div data-live="err"></div>`;
const pair = (yes, act) => `<div class="row pair"><button>${yes}</button><button type="button" class="line" data-act="${act}">ביטול</button></div>`;
const PREV = '<p class="soft prev">התשובה הקודמת עדיין נחשבת: <strong data-live="said"></strong></p>';
// הכרטיס של כלת יום ההולדת. בשאלה האחרונה, השאלה עצמה כבר כתובה מעליו
const secretCard = () => {
  const now = herTurn(), a = secOf(me), go = '<span data-live="secgo"></span>';
  return `<form class="ripe" data-form="secret">${!now ? `<h2>שאלה סודית, רק בשבילך</h2><p class="soft">בשאלה האחרונה כולם יקבלו:</p><p class="q sm">${esc(qText(lastQ()))}</p><p class="soft">מי שיכתוב בדיוק מה שכתבת יקבל 10 נקודות.</p>`
    : a ? `<p>${GUESSED}</p>${PREV}` : '<p>עכשיו כולם מנסים לנחש מה תהיה התשובה שלך. מי שיכתוב בדיוק אותו דבר יקבל 10 נקודות.</p>'}
${field('sec', 'התשובה שלך', draftSec() || a)}${now && a ? pair(go, 'cancel') : `<button>${go}</button>`}${now ? LATE : '<p class="soft" data-live="secok"></p>'}</form>`;
};
const LATE = '<p class="err" id="late" role="status"></p>'; // מתחת לשדה הפתוח: הזמן עומד להיגמר, או נגמר
const GUESSED = 'עכשיו כולם מנסים לנחש מה כתבת.';

function answers(q, act, h) { // h: הכותרת של כל דרגה, לפי מה שמעליה
  const G = groups(S, q); let i = 0;
  return [10, 5, 3, 1, 0].map(p => {
    const L = G.filter(g => g.pts === p); if (!L.length) return '';
    return `<section class="lv"><${h}>${sprig(p, p ? '' : 'off')}<span>${level(p)}</span><b>${points(p)}</b></${h}>${L.map(g => {
      const tag = act ? 'button' : 'div';
      return `<${tag} class="a p${p}${act && sel.has(g.k) ? ' on' : ''}" style="--i:${i++}"${act ? ` data-act="pick" data-k="${esc(g.k)}" aria-pressed="${sel.has(g.k)}"` : ''}><strong>${esc(g.ts.join(' / '))}</strong><small>${names(g.ids)}</small></${tag}>`;
    }).join('')}</section>`;
  }).join('') || '<p class="soft">אף אחד לא ענה על השאלה הזו.</p>';
}
// "קנה לי קפה!" בתחתית דף הבית בלבד, לא אצל האורחים: הקישור ל-bit. ריק = אין כפתור.
// bit פותח את הקישור רק בטלפון, ולכן במחשב הכפתור מציג אותו כקוד QR
const COFFEE = 'https://www.bitpay.co.il/app/me/E1A1FADE-F03F-6FFE-9F2A-3F0CF896C6078E36';
const coffee = () => {
  const t = '<span aria-hidden="true">☕</span>קנה לי קפה!';
  return !COFFEE ? '' : /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ? `<a class="btn cof" href="${COFFEE}" target="_blank" rel="noopener noreferrer">${t}</a>`
    : `<details class="cofd" ontoggle="this.open && this.scrollIntoView({ block: 'nearest' })"><summary class="btn cof">${t}</summary><div class="qr" role="img" aria-label="קוד QR לתשלום ב-bit">${qr(COFFEE)}</div><p class="soft">סרקו בטלפון כדי לשלם ב-bit</p></details>`;
};
// השורה שלי בלוח ובסוף המשחק
const mineRow = r => r.id === me?.id ? ' class="me" aria-current="true"' : '', iAm = r => r.id === me?.id ? ' <small>זה אני</small>' : '';
const onPodium = r => r.rank < 4 && r.pts > 0;
function rank(L) {
  const max = Math.max(1, ...board(S).map(r => r.pts));
  return L.length ? `<ol class="rank">${L.map(r => `<li${mineRow(r)}><em>${r.rank}</em><span>${esc(r.name)}${iAm(r)}<i style="width:${r.pts / max * 100}%"></i></span><b>${r.pts}</b></li>`).join('')}</ol>` : '';
}

function view() { // המפתח: שם המסך, ואחרי הנקודתיים מה שמתחלף בתוכו
  if (!room) {
    const g = store.get('nadir:last'), was = g && store.get('nadir:' + g)?.S, mine = stored();
    const way = !was || was.phase === 'lobby' ? 'חזרה למשחק שפתחת' : was.phase === 'end' ? 'לתוצאות המשחק האחרון' : `חזרה למשחק (שאלה ${was.q + 1} מתוך ${was.qs.length})`;
    return ['home', `${hero('home')}<p class="lead">כולם עונים על אותה שאלה, כל אחד מהטלפון שלו. ככל שפחות אנשים כתבו את התשובה שלכם, כך היא שווה יותר.</p>
${g ? `<button class="alt" data-act="resume">${way}</button>` : ''}
${location.hash.length > 1 ? '<p class="err" role="alert">הקישור לא שלם. בקשו מהמנחה לשלוח אותו שוב.</p>' : g ? '' : '<p class="soft">הוזמנת למשחק? פותחים את הקישור או סורקים את הקוד מהטלפון של המנחה.</p>'}
<form data-form="create"><label for="hn">השם שלך, המנחה<input type="text" id="hn" maxlength="16" autocomplete="off" value="${esc(store.get('nadir:host') || '')}" required></label>
<label for="bn">השם של כלת יום ההולדת, כמו שיופיע בשאלות<input type="text" id="bn" maxlength="16" autocomplete="off" value="תמר" required></label>
<details><summary>שינוי השאלות והזמן</summary>${editor(mine.all, mine.secs)}</details>
<div data-live="noqs" role="alert"></div><button>פתיחת משחק</button></form>${KEY}${coffee()}`];
  }
  if (shut && S?.phase !== 'end') return ['shut', `${hero('mini')}<p id="why">${SHUT}</p>`];
  if (S && me && !isHost && S.out.includes(me.id)) return ['out', `${hero('mini')}<p id="why">הוציאו אותך מהמשחק. אם זו טעות, ${S.gone?.[me.id] ? 'נכנסים שוב באותו שם והניקוד חוזר' : 'אפשר להיכנס שוב'}.</p><button data-act="rejoin">כניסה מחדש</button>`];
  if (!me) {
    if (isHost) return ['load', `${hero('mini')}<p id="why">טוען את המשחק מהטלפון הקודם…</p>`];
    return [`join:${S && S.bday !== 'תמר' ? 1 : ''}`, `<div class="lift">${hero()}<p data-live="nogame" role="status"></p></div><form data-form="join">${nameField('jn', 'איך קוראים לך?')}<button>נכנסים למשחק</button></form><div class="stack" data-live="lost"></div>
<p class="lead">כותבים תשובה שאף אחד אחר לא יחשוב עליה.</p>${KEY}`];
  }
  if (!S || (!isHost && !inGame())) return ['wait', `${band(`<h1>שלום ${esc(me.name)}</h1><p class="soft" data-live="wait" role="status"></p>`)}<div class="stack" data-live="lost"></div>`];

  const hostBar = (label, extra = '') => isHost ? `<div class="host">${extra}<button data-act="next" data-live="next">${label}</button></div>` : '';
  if (S.phase === 'lobby') return [`lobby:${!isHost && isBd(me.id) ? 'b' + S.qs[lastQ()][1] : ''}`, isHost
    ? `${band('<h1>מזמינים את כולם</h1><p class="soft">מצטרפים בסריקה או בקישור.</p>')}${invite()}
<div class="stack names"><h2 data-live="count"></h2><p data-live="hint"></p><div class="people" data-live="chips"></div></div>
<div data-live="card"></div>
<div><details${repeats().length ? ' open' : ''}><summary>שינוי השאלות והזמן</summary>${editor(S.all, S.secs)}</details>${stuck()}</div>
<div data-live="ng"></div>
<div class="grow"></div>${hostBar('', '<div data-live="noqs" role="alert"></div><div data-live="secstat"></div>')}`
    : `${band('<h1 data-live="hello"></h1><p class="soft">ברגע שהמשחק יתחיל, השאלה הראשונה תופיע כאן.</p>')}${isBd(me.id) ? secretCard() : ''}<h2 data-live="count"></h2><div class="people" data-live="chips"></div><div data-live="rename"></div>${KEY}`];

  const manage = isHost ? `<div class="manage"><div><details><summary>המשתתפים</summary><div class="stack"><p data-live="who"></p><p data-live="hint"></p><div class="people" data-live="chips"></div></div></details>
<details><summary>להזמין עוד מישהו</summary>${invite()}</details>${stuck()}</div><div data-live="ng"></div></div>` : '';
  if (S.phase === 'ask') {
    const q = S.q, sec = herTurn(), a = given(), open = edit || !a;
    const body = !open ? '<div class="sent" role="group" aria-labelledby="said"><span data-live="ok"></span><b id="said" data-live="said"></b></div><button class="line" data-act="edit">שינוי התשובה</button>' : sec ? secretCard()
      : `<form data-form="answer">${a ? PREV : ''}${field('ans', q === lastQ() ? `הניחוש שלך: מה ${esc(S.bday)} כתבה?` : 'תשובה שאף אחד אחר לא יכתוב', draft(q) || a || '')}${a ? pair('עדכון התשובה', 'cancel') : '<button>שליחה</button>'}${LATE}</form>`;
    return [`ask${q}${sec ? 's' : ''}:${open ? 'o' : 'c'}`, `${band(`${top(`שאלה ${q + 1} מתוך ${S.qs.length}`)}<p class="round">${esc(S.qs[q][0])}</p><h1 class="q">${esc(qText(q))}</h1>`, 'now')}${q === lastQ() ? '<div data-live="guess"></div>' : ''}${S.secs ? `<p class="hide" data-live="secs"></p><div class="time" id="bar" aria-hidden="true">${Array.from({ length: 12 }, () => `<svg viewBox="-9 -9 18 32"><path d="M0-9V1" stroke="#d9a441" stroke-width="2"/>${fruit(0, 0, 0, 1, 5)}</svg>`).join('')}</div>` : ''}${body}<div><p class="soft" data-live="count"></p><p data-live="quiet" role="status"></p></div>${manage}${hostBar('', '<div data-live="miss"></div>')}`];
  }
  if (S.phase === 'show') {
    const q = S.q, last = q === lastQ(), need = typing();
    return [`show${q}:${need ? 'n' : ''}`, `${band(`${top(`שאלה ${q + 1} מתוך ${S.qs.length}`)}<h1 class="q sm">${esc(qText(q))}</h1>`)}<div class="mine" data-live="mine"></div>${last ? '<div data-live="secret"></div>' : ''}
<div class="ans pop" data-live="ans"></div>${manage}
${isHost ? `<div class="host"><div class="stack" data-live="tools"></div>${need ? `<form data-form="typed">${field('ts', secret() ? `מה ש${esc(S.bday)} כתבה:` : `${esc(S.bday)} עוד לא כתבה תשובה סודית. אפשר להקליד בשמה:`, secret())}<button data-live="next"></button></form>` : `${last && S.sec === '' ? '<button class="line" data-act="addsec">להוסיף את התשובה הסודית</button>' : ''}<button data-act="next" data-live="next"></button>`}</div>` : ''}`];
  }
  if (S.phase === 'board') return ['board' + S.q, `${band(`${top(`סוף הסיבוב: ${esc(S.qs[S.q][0])}`)}<h1>לוח התוצאות</h1>`)}<div data-live="rank"></div>${manage}${hostBar(`לסיבוב הבא: ${esc(S.qs[S.q + 1][0])}`, `<button class="line" data-act="back">${BACK}</button>`)}`];

  return ['end', `<header class="hero end">${palm}<div class="logo"><h1>אלופי הנדירות</h1></div></header><div data-live="podium"></div><div data-live="rank"></div><div data-live="rare"></div><p data-live="shut"></p>
<details><summary>כל התשובות מהמשחק</summary><div class="stack">${S.qs.map((_, i) => `<h2>${esc(qText(i))}</h2><div class="ans">${answers(i, false, 'h3')}</div>`).join('')}</div></details>${isHost ? '<div data-live="ng"></div>' : ''}`];
}

// הרוחב של מילה בכותרת, ביחס לגודל האות
const BOLD = "700 100px 'David Libre', David, serif", pen = document.createElement('canvas').getContext('2d');
let inked = '';
const wide = t => { pen.font = BOLD; return (pen.measureText(t).width / 100).toFixed(2); };
const NOGAME = 'לא מצאנו משחק פעיל בקישור הזה.';
const SHUT = 'המשחק הזה נסגר. הקישור למשחק החדש יגיע מהמנחה.', NOHOST = 'אין כרגע קשר עם הטלפון של המנחה';
const BACK = 'חזרה לתשובות';
// שורה בסרגל המנחה: מה קורה, וכפתור קטן לידו
const row = (t, act, b, id = '', name = '', cls = 'line') => `<div class="tip"><span class="soft">${t}</span><button class="${cls}" data-act="${act}" data-id="${esc(id)}"${name ? ` aria-label="${name}"` : ''}>${b}</button></div>`;
const people = ids => ids.length > 4 ? `־${ids.length} אנשים` : `: ${names(ids)}`; // יותר מארבעה שמות ממלאים את המסך. הם מופיעים ב"המשתתפים"
// משתתף יחיד בשם של כלת יום ההולדת. המשחק מציע, והמנחה מחליט
const bdGuess = () => { const L = S.players.filter(p => norm(p.name) === norm(S.bday)); return L.length === 1 ? L[0] : null; };
// התוצאה שלי בשאלה. aloud: כמו שהיא נאמרת, קודם המילה ואחריה הנקודות
function mine(aloud) {
  const sending = () => silent() ? `${NOHOST}, והתשובה שלך עוד לא הגיעה אליו.` : 'שולחים את התשובה שלך…';
  if (S.q === lastQ() && isBd(me.id)) {
    if (!S.sec) return S.sec == null ? 'הפעם כולם ניסו לנחש אותך.' : !secOf(me) ? 'הפעם לא כתבת תשובה סודית.' : acked() ? 'התשובה הסודית שלך הגיעה אחרי החשיפה.' : sending();
    const n = groups(S, S.q).find(g => g.hit)?.ids.length || 0; return n === 1 ? 'אדם אחד ניחש בדיוק מה שכתבת.' : `<b>${n}</b> <span>ניחשו בדיוק מה שכתבת</span>`;
  }
  const g = groups(S, S.q).find(g => g.ids.includes(me.id));
  if (!g) return !me.ans[S.q] ? 'לא שלחת תשובה בשאלה הזו.' : acked() ? 'התשובה שלך הגיעה אחרי החשיפה, אז היא לא נספרה.' : sending();
  const n = g.ids.length, also = g.ts.length > 1 ? `תשובות דומות אוחדו: ${esc(g.ts.join(' / '))}` : '';
  const [word, why] = g.void ? ['התשובה נפסלה', ''] : g.hit ? [`בדיוק מה ש${esc(S.bday)} כתבה!`, ''] : n === 1 ? ['נדיר!', ' רק לך זה עלה לראש'] : n === 2 ? ['מצוי.', ` אותה תשובה כמו ${names(g.ids.filter(i => i !== me.id))}`] : ['שכיח.', ` עוד ${n - 1} חשבו כמוך`];
  return aloud === true ? `${word}${g.void ? '.' : ''} ${points(g.pts)}.${why && why + '.'} ${also}`.trim()
    : `${sprig(g.pts, g.pts ? '' : 'off')}<b>${g.pts}</b><span>${word}${why}</span>${also && `<small>${also}</small>`}`;
}
const LIVE = {
  pts: () => `${myPts()} נק׳`,
  chips, err: () => err ? `<p class="err" id="taken" role="alert">${esc(err)}</p>${formClash ? `<button type="button" class="line" data-act="takeover" style="margin-top:10px;width:100%">זה אני, להמשיך מאיפה שהייתי</button>` : ''}` : '',
  shut: () => shut ? SHUT : '',
  quiet: () => !silent() ? '' : !acked() && given() ? `${NOHOST}. התשובה שלך שמורה כאן ותישלח לבד.` : over() ? `${NOHOST}. נמשיך כשהקשר יחזור.` : '',
  wait: () => S ? (silent() ? `${NOHOST}. כשהקשר יחזור, תיכנסו לבד.` : 'מכניסים אותך…') : lonely() ? `${NOGAME} אם המנחה יפתח אותו, תיכנסו לבד.` : 'מתחברים למשחק. אם זה לוקח יותר מחצי דקה, בקשו מהמנחה לפתוח את המשחק בטלפון שלו.',
  nogame: () => lonely() ? `${NOGAME} אפשר כבר לכתוב את השם שלכם, וכשהמשחק ייפתח תיכנסו לבד.` : '',
  lost: () => S || !sought ? '' : `<button${me ? '' : ' class="line"'} data-act="retry">לנסות שוב</button><button class="line" data-act="home">לפתוח משחק חדש</button>`,
  hello: () => `${esc(me.name)}, נכנסת!`,
  rename: el => !naming ? '<button class="line" data-act="rename">שינוי השם</button>' : el._h?.startsWith('<form') ? el._h : `<form data-form="rename">${nameField('rn', 'השם שלך')}${pair('שמירה', 'unname')}</form>`, // השדה לא מצויר שוב בזמן ההקלדה
  hint: () => bdLocked() ? '' : S.bd ? `${esc(nameOf(S.bd))} מסומנת ככלת יום ההולדת.` : 'הקישו על השם של כלת יום ההולדת כדי לסמן אותה.',
  ng: () => newAsk ? `<div class="stack ask" role="group" aria-labelledby="newq"><h2 id="newq">להתחיל משחק חדש?</h2>${S.phase === 'lobby' ? '' : '<p class="soft">התשובות והניקוד של המשחק הזה יימחקו.</p><button data-act="again">עם אותם משתתפים, באותו קישור</button>'}<button class="line" data-act="new">מההתחלה, עם קישור חדש</button><button class="line" data-act="ng">ביטול</button></div>` : '<button class="line" data-act="ng">משחק חדש</button>',
  count: () => S.phase === 'ask' ? `ענו ${S.done.length} מתוך ${S.done.length + waiting().length}` : S.players.length === 1 ? 'משתתף אחד בפנים' : `${S.players.length} משתתפים בפנים`,
  guess: () => herTurn() && (edit || !given()) ? '' : `<div class="ripe guess">${sprig(10)}<p>${herTurn() ? GUESSED : `הפעם מנחשים: מי שיכתוב בדיוק מה ש${esc(S.bday)} כתבה יקבל 10 נקודות.`}</p></div>`, // גם כשאף אחת לא מסומנת: המנחה מקליד בשמה
  said: () => esc(given()),
  secs: el => { const n = Math.min(S.secs, Math.ceil(left())); if (over()) return ''; if (Math.abs(el._n - n) < 3) return el._h; el._n = n; return n > 1 ? `יש ${n} שניות לענות` : ''; }, // מתעדכן כל שלוש שניות
  ok: () => !acked() ? 'שולחים…' : herTurn() ? 'התשובה הסודית נשמרה' : 'התשובה התקבלה',
  secgo: () => secOf(me) ? 'עדכון התשובה' : 'שמירה בסוד',
  secok: () => secOf(me) ? (acked() ? 'התשובה הסודית נשמרה.' : 'שולחים…') : '',
  secstat: () => {
    if (S.bd) return `<p class="soft">${esc(nameOf(S.bd))} ${secret() ? 'כבר כתבה את התשובה הסודית.' : 'קיבלה את השאלה הסודית ועוד לא ענתה.'}</p>`;
    const g = bdGuess(), t = 'עוד לא סימנת מי כלת יום ההולדת.'; if (g) return row(`לסמן את <strong>${esc(g.name)}</strong> ככלת יום ההולדת?`, 'offer', 'כן', g.id, `כן, לסמן את ${esc(g.name)}`, '');
    return S.players.length > 1 ? row(t, 'names', 'לסמן', '', 'לסמן את כלת יום ההולדת') : `<p class="soft">${t}</p>`;
  },
  card: el => { // לא מציירים שוב בזמן ההקלדה, רק כשהסימון או השאלה מתחלפים
    const k = isBd(me.id) ? S.qs[lastQ()][1] : ''; if (el._k === k) return el._h;
    el._k = k; return k && secretCard();
  },
  noqs: () => noQs ? '<p class="err">צריך לפחות שאלה אחת</p>' : '',
  again: () => { const L = fields().flatMap((f, i) => S?.asked.includes(val(f.id)) ? i + 1 : []); return !L.length ? '' : `<strong>${L.length > 1 ? `השאלות האלה כבר היו במשחק הקודם: ${L.join(', ')}` : `שאלה ${L} כבר הייתה במשחק הקודם`}. כדאי להחליף.</strong>`; },
  orig: () => undoQs || fields().some((f, i) => !builtIn(i).includes(val(f.id))) ? `<button type="button" class="line" data-act="orig">${undoQs ? 'ביטול, להחזיר את השאלות שלי' : 'להחזיר את השאלות המקוריות'}</button>` : '',
  who: () => { const w = waiting().map(p => p.id), off = missing().map(p => p.id).filter(isAway); return S.phase !== 'ask' ? '' : [w.length > 4 && `עוד לא ענו: ${names(w)}.`, off.length > 4 && `לא מחכים ל: ${names(off)}.`].filter(Boolean).join(' '); },
  miss: () => {
    const all = missing(), w = waiting().map(p => p.id), off = all.map(p => p.id).filter(isAway), late = over() && w.length ? 'הזמן נגמר. ' : '';
    if (choosing && all.length) return `${row('למי לא לחכות?', 'skip', 'סגירה')}<div class="people">${all.map(p => `<span class="chip pick${isAway(p.id) ? ' on' : ''}"><button data-act="skip" data-id="${esc(p.id)}" aria-pressed="${isAway(p.id)}">${esc(p.name)}</button></span>`).join('')}</div>`;
    if (canBack()) return row(`${late}מחכים ל${S.done.length ? 'שאר' : 'כולם'}.`, 'back', BACK);
    if (!w.length && off.length) return row(`כל השאר ענו. לא מחכים ל${people(off)}.`, 'skip', 'לחכות', '*', `לחכות ל${off.length > 4 ? people(off) : names(off)}`);
    const t = !w.length ? 'כולם ענו.' : `${late ? `${late}עוד לא ענו${w.length > 4 ? `: ${w.length} אנשים` : people(w)}` : `מחכים ל${people(w)}`}${off.length ? `. לא מחכים ל${people(off)}.` : w.length > 4 && late ? '.' : ''}`;
    return off.length || S.done.length && w.length && (late || arm) ? row(t, 'skip', 'לא לחכות', all.length === 1 ? w[0] : '', all.length === 1 ? `לא לחכות ל${names(w)}` : '') : `<p class="soft">${t}</p>`;
  },
  mine,
  secret: () => { const hit = S.match && groups(S, S.q).find(g => g.k === S.match)?.ids; return `<div class="ripe"><h2>התשובה הסודית של ${esc(S.bday)}</h2><p class="q">${S.sec == null ? 'מה היא כתבה?' : S.sec ? esc(S.sec) : 'נשארה סודית'}</p>${S.sec ? `<p class="soft">${hit ? `${names(hit)}: 10 נקודות` : 'אף אחד לא כתב בדיוק את זה.'}</p>` : ''}</div>`; },
  ans: () => answers(S.q, isHost, 'h2'),
  tools: () => {
    const G = groups(S, S.q), ks = [...sel].filter(k => G.some(g => g.k === k)), one = ks.length === 1 && G.find(g => g.k === ks[0]);
    if (ks.length) return `<div class="row">${ks.length > 1 ? '<button class="line" data-act="merge">לאחד, זה אותו דבר</button>' : ''}${one && one.ids.length > 1 ? '<button class="line" data-act="split">להפריד</button>' : ''}${one ? `<button class="line" data-act="bad">${one.void ? 'להחזיר ניקוד' : 'לפסול תשובה'}</button>` : ''}${one && S.sec ? `<button class="line" data-act="match">${one.hit ? `לא מה ש${esc(S.bday)} כתבה` : `זה מה ש${esc(S.bday)} כתבה`}</button>` : ''}</div>`;
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const id = [G[i].k, G[j].k].sort().join('|');
      if (!nope.has(S.q + id) && !G[i].void && !G[j].void && G[i].ts.some(a => G[j].ts.some(b => similar(a, b))))
        return `<div class="tip${G[i].t.length + G[j].t.length > 40 ? ' long' : ''}" role="group" aria-label="אותו דבר? ${esc(G[i].t)} וגם ${esc(G[j].t)}"><span>אותו דבר? <strong>${esc(G[i].t)}</strong> וגם <strong>${esc(G[j].t)}</strong></span><button data-act="yes" data-a="${esc(G[i].k)}" data-b="${esc(G[j].k)}">לאחד</button><button class="line" data-act="no" data-k="${esc(S.q + id)}">לא</button></div>`;
    }
    return G.length && !typing() ? '<p class="soft">הקישו על תשובות כדי לאחד אותן או לפסול.</p>' : '';
  },
  next: () => S.phase === 'lobby' ? (arm && unsure() ? 'להתחיל בלי לסמן?' : 'מתחילים') : S.phase === 'board' ? `לסיבוב הבא: ${esc(S.qs[S.q + 1][0])}`
    : S.phase === 'ask' ? (!unsure() && S.done.length ? `${missing().length ? 'כל השאר' : 'כולם'} ענו, חושפים` : !arm || !unsure() ? 'חשיפת התשובות' : `${waiting().length > 1 ? `עוד ${waiting().length} לא ענו` : `${esc(waiting()[0].name)} עוד בלי תשובה`}. לחשוף בכל זאת?`)
    : typing() ? (arm && unsure() ? 'לגלות בלי תשובה?' : 'חשיפה') : S.q === lastQ() ? (S.sec == null ? `מה ${esc(S.bday)} כתבה?` : 'לתוצאות הסופיות') : S.qs[S.q + 1][0] !== S.qs[S.q][0] ? 'ללוח התוצאות' : 'לשאלה הבאה',
  rank: () => rank(S.phase === 'end' ? board(S).filter(r => !onPodium(r)) : board(S)),
  podium: () => { // כל מי שחולקים מקום עומדים יחד. מי שבלי נקודות נמצא ברשימה שמתחת
    const B = board(S).filter(onPodium), names = B.map(r => r.name).join(' ');
    if (inked !== names) { inked = names; document.fonts.load(BOLD, names).then(paint, () => {}); } // אחרי רענון הגופן עוד לא נטען, והרוחב יוצא אחר
    return !B.length ? '<p>הפעם אף אחד לא קיבל נקודות.</p>' : `<div class="podium">${['ראשון', 'שני', 'שלישי'].map((t, i) => {
      const L = B.filter(r => r.rank === i + 1); if (!L.length) return '';
      const W = L.flatMap(r => r.name.split(/[\s-]/)), n = L.length, w = Math.max(...W.map(wide)); // w: הרוחב של המילה הרחבה, כדי שלא תישבר
      return `<div class="g${i + 1}" style="--w:${w};--f:${i ? n > 1 ? 27 : 33 : n > 3 ? 30 : n > 1 || W.some(x => x.length > 8) ? 40 : 68}px"><em>מקום ${t}</em><ul>${L.map(r => `<li${mineRow(r)}><strong>${esc(r.name)}</strong>${iAm(r)}</li>`).join('')}</ul><span>${points(L[0].pts)}</span></div>`;
    }).join('')}</div>`;
  },
  rare: () => { const L = board(S), m = Math.max(0, ...L.map(r => r.rare)); return m ? `<div class="mine">${sprig(5)}${m > 1 ? `<b>${m}</b><span>תשובות נדירות` : '<span>תשובה נדירה אחת'}, הכי הרבה במשחק: ${names(L.filter(r => r.rare === m).map(r => r.id))}</span></div>` : ''; },
};

/* נגיעה נחשבת רק אם מה שהיא עושה כבר היה על המסך 0.7 שנייה לפני הלחיצה. כך נגיעה כפולה לא מדלגת על
   מסך, לא מאשרת שאלה שלא נקראה, ולא פוגעת בתשובה או בשם אחרים כי הרשימה זזה */
const seen = {}, GUARD = { next: 'bar', back: 'bar', skip: 'skip', pick: 'list', merge: 'tools', split: 'tools', yes: 'tools', no: 'tools', bad: 'tools', match: 'tools', crown: 'people', x: 'people', keep: 'people', kick: 'people', move: 'people', offer: 'offer', names: 'offer', addsec: 'bar', orig: 'orig', edit: 'edit', cancel: 'edit', rename: 'name', unname: 'name' }; // edit, name: נגיעה כפולה על השליחה או על השמירה לא פותחת את השדה מחדש
let press = 0, pressT = 0, order = '', moves = 0, keys = false; // keys: הפעולה האחרונה הייתה במקלדת
const saw = (k, v, sure) => { // כשהשאלה "בכל זאת?" יורדת מהמסך לא סופרים מחדש: הנגיעה הבאה בטוחה
  const e = seen[k] ||= {};
  if (e.v !== v || sure && !e.sure) e.t = performance.now();
  e.v = v; e.sure = sure;
};
const ready = k => !seen[k] || (press || performance.now()) - seen[k].t >= 700;
const down = e => { keys = e.type === 'keydown'; if (!e.repeat) { clearTimeout(pressT); press = performance.now(); } else if (e.key === 'Enter') e.preventDefault(); }; // מקש מוחזק לא לוחץ גם על הכפתור שהמיקוד עבר אליו
const up = () => { clearTimeout(pressT); pressT = setTimeout(() => press = 0, 400); };
for (const t of ['pointerdown', 'keydown']) addEventListener(t, down, true);
for (const t of ['pointerup', 'pointercancel', 'keyup']) addEventListener(t, up, true);
function markSeen() {
  const sure = arm && unsure();
  app.querySelector('.host [data-live=next]')?.classList.toggle('sure', sure);
  saw('bar', [S.g, S.phase, S.q, S.sec == null, !!app.querySelector('#ts')].join(), sure);
  saw('skip', choosing || [!waiting().length, missing().length === 1].join());
  const list = [S.phase, S.q, ...S.phase === 'show' ? groups(S, S.q).map(g => [g.k, g.pts, g.ids.length]) : []].join();
  saw('list', list);
  saw('tools', [...sel, app.querySelector('[data-live=tools]')?._h].join());
  const ids = S.players.map(p => p.id).join(); // מי שמצטרף בסוף הרשימה לא מזיז אף שם
  if (!ids.startsWith(order)) moves++;
  order = ids; saw('people', [list, moves, asking?.act, asking?.id, S.bd].join());
  saw('offer', S.phase === 'lobby' && !S.bd && bdGuess()?.id || '');
}

function fill(root) { root.querySelectorAll('[data-live]').forEach(put); }
function put(el) {
  const h = LIVE[el.dataset.live](el);
  if (el._h !== h) { if (el._h) el.classList.remove('pop'); el._h = h; el.innerHTML = h; fill(el); }
}
// הגובה של הסרגל ושל הודעת החיבור, כדי שמה שמקבל את הפוקוס לא יסתתר מאחוריהם
function pad() {
  for (const [k, el] of [['--top', netBar], ['--bar', app.querySelector('.host')]]) document.documentElement.style.setProperty(k, (el?.offsetHeight ? el.offsetHeight + 16 : 0) + 'px');
}
const bars = new ResizeObserver(pad);
// לאן הולך המיקוד אחרי ציור: במסך חדש לכותרת שלו, ובאותו מסך למה שהיה בו, או למה שהוא נהיה. אף פעם לא לראש הדף.
// aim: פעולה שיודעת מה נהיה מהכפתור שלחצו עליו. redrawn: התחלף משהו בתוך המסך, כמו שדה שהפך לתשובה שנשלחה
let aim = null;
function land(f, moved, redrawn) {
  const to = aim, gone = !f.isConnected; aim = null;
  if (moved) return go(app.querySelector('h1'));
  if (to && (gone || redrawn)) return to();
  if (redrawn && go(app.querySelector('.sent, [data-form=secret] h2')) || !gone) return;
  if (go(document.getElementById(f.id), f.selectionStart)) return;
  if (f.matches('input, textarea, select')) go(app.querySelector('h1')); // השדה נעלם באמצע ההקלדה. על כפתור, הרווח הבא היה לוחץ עליו
  else focusOn(f.dataset.act, f.dataset.id, f.dataset.k);
}
// מה שקורא מסך אומר מעצמו, מחוץ ל-app: שהתשובה התקבלה, התוצאה שלי כשהיא נחשפת וכשהיא משתנה, והתשובה הסודית כשהיא
// מתגלה. את השאלה הוא אומר כשהמיקוד עובר לכותרת. mailed: שלחתי תשובה והמנחה עוד לא אישר אותה
let sayT = 0, told = [], mailed = false;
function say(t) { const el = document.getElementById('say'); clearTimeout(sayT); el.textContent = ''; if (t) sayT = setTimeout(() => el.innerHTML = t, 300); }
function speak(first, moved) {
  if (moved) { say(''); told = []; mailed = false; }
  if (mailed && acked()) { mailed = false; say(S.phase === 'lobby' ? LIVE.secok() : LIVE.ok()); }
  const now = curKey.startsWith('show') ? [S.q === lastQ() && S.sec != null && `התשובה הסודית של ${esc(S.bday)}: ${esc(S.sec) || 'נשארה סודית'}.`, mine(true)] : [];
  const t = now.filter((x, i) => x && x !== told[i]).join(' '); told = now; if (t && !first) say(t);
}
let curKey = '', redo = false, curBar; // redo: לצייר שוב את אותו מסך
function paint() {
  let [k, html] = view(); k += '|' + (inGame() && S.g || ''); // בכניסה לא מציירים שוב כשהמשחק מגיע, כדי לא למחוק שם שכבר מוקלד
  const f = document.activeElement, first = !curKey, redrawn = redo || k !== curKey, name = k => k.replace(/:[^]*\|/, '|'), moved = name(k) !== name(curKey);
  if (redrawn) {
    curKey = k; redo = false; asking = undoQs = null; noQs = choosing = false; shown = ''; document.querySelector('.conf')?.remove(); app.innerHTML = html; scrollTo(0, 0);
    setTimeout(() => app.querySelector('.pop')?.classList.remove('pop'), 2600);
    if (k.startsWith('end')) dropDates();
  }
  fill(app); if (redrawn && naming) aim = () => nameFocus(f.id === 'rn' ? f.selectionStart : undefined); // סומנה ככלת יום ההולדת בזמן שהיא כותבת שם
  if (!first) land(f, moved, redrawn); speak(first, moved);
  saw('orig', curKey + !!undoQs); saw('edit', curKey); saw('name', naming);
  const n = app.querySelector('[data-live=mine] b'); // הנקודות השתנו על המסך (איחוד, הפרדה, פסילה, תשובה שהתעכבה): המספר זז פעם אחת
  if (n) { if (shown && shown !== n.textContent) n.className = 'moved'; shown = n.textContent; }
  const bar = app.querySelector('.host'); if (bar !== curBar) { bars.disconnect(); [netBar, curBar = bar].forEach(b => b && bars.observe(b)); pad(); }
  if (isHost && S) markSeen();
  tick();
}
const left = () => S.secs - (Date.now() - (startQ === 'ask' + S.q ? startAt : S.at)) / 1000; // כמה שניות נשארו לשאלה
const over = () => S?.phase === 'ask' && S.secs > 0 && left() <= 0;
let ticked = Date.now(), flags = '';
function tick() {
  const now = Date.now();
  if (now - ticked > 3000) { heard = now; upSince &&= now; } // הטלפון ישן, אז אין מה להסיק מהשקט
  ticked = now;
  if (lonely()) sought = true;
  const f = `${over()} ${silent()} ${lonely()}`;
  if (f !== flags) {
    if (isHost && flags && over() && waiting().length) try { navigator.vibrate?.(60); } catch {}
    flags = f; return paint();
  }
  const b = document.getElementById('bar'); if (!b || !S?.secs) return;
  put(app.querySelector('[data-live=secs]'));
  const late = document.getElementById('late'), n = left();
  if (late) { // "נשארו 10 שניות" רק בשדה שכבר היה פתוח אז, ויורד אחרי ארבע שניות, לפני שהוא מפסיק להיות נכון
    late._n ??= n;
    const t = app.querySelector('.note .err') ? '' : n > 0 ? (S.secs > 10 && late._n > 10 && n <= 10 && n > 6 && !given() ? 'נשארו 10 שניות' : '') : given() ? 'הזמן נגמר. אם לא שולחים, התשובה הקודמת נשארת.' : val('ans') || val('sec') ? 'הזמן נגמר. מה שכתוב כאן יישלח לבד בחשיפה.' : 'הזמן נגמר. אפשר עדיין לענות עד החשיפה.';
    if (late.textContent !== t) late.textContent = t;
  }
  [...b.children].forEach((x, i) => x.classList.toggle('gone', i >= Math.ceil(n / S.secs * 12)));
}
setInterval(tick, 300);
function qr(t) { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); }
function dropDates() {
  const d = document.createElement('div'); d.className = 'conf';
  d.innerHTML = Array.from({ length: 16 }, (_, i) => `<svg viewBox="-9 -4 18 28" style="left:${Math.random() * 96}%;animation-duration:${2.4 + Math.random() * 2}s;animation-delay:${Math.random() * 1.4}s;--r:${Math.random() * 500 - 250}deg">${fruit(0, 0, 0, 1, [3, 5, 10][i % 3])}</svg>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 7000);
}
async function copy(btn, text) {
  const was = btn._t ||= btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'הועתק'; clearTimeout(btn._w); btn._w = setTimeout(() => btn.textContent = was, 1600); }
  catch {
    const l = document.createElement('label'); l.innerHTML = `לא הצלחנו להעתיק. לחיצה ארוכה על הקישור, ואז העתקה.<textarea readonly rows="2" dir="ltr">${esc(text)}</textarea>`;
    btn.replaceWith(l); l.lastChild.focus(); l.lastChild.select();
  }
}

/* ---------- פעולות ---------- */
// מיקוד בלי לגלול את הדף, חוץ משדה, ומכפתור כשעובדים במקלדת. מחזיר אם הוא באמת עבר לשם
function go(el, at = 99) {
  if (!el) return false;
  const field = el.tagName === 'INPUT', button = el.tagName === 'BUTTON', bar = !!el.closest('.host'); if (!field && !button) el.tabIndex = -1;
  el.focus({ preventScroll: !field || bar });
  if (field) el.setSelectionRange(at, at); if (field ? bar : button && keys) el.scrollIntoView({ block: 'nearest' });
  return el === document.activeElement;
}
// אותו כפתור אחרי ציור מחדש. אם הוא כבר לא שם: הראשון מסוגו, מה שהוא פועל עליו, הכפתור הראשי, ולבסוף הכותרת
function focusOn(act, id, k) {
  const all = a => a ? [...app.querySelectorAll(`[data-act=${a}]`)] : [], L = all(act);
  [L.find(b => b.dataset.id === id && b.dataset.k === k), L[0], all({ tools: 'pick', people: 'crown' }[GUARD[act]])[0], app.querySelector('[data-live=next]'), app.querySelector('h1')].some(b => go(b));
  if (document.activeElement.dataset.live === 'next') (seen.bar ||= {}).t = performance.now(); // המיקוד הגיע אליו לבד, אז הלחיצה הבאה עוד לא שלו
}
function hold(b, act) { asking = { id: b.dataset.id, act }; paint(); focusOn('keep', asking.id); app.querySelector('.people .tip')?.scrollIntoView({ block: 'center' }); }
const nameFocus = at => go(document.getElementById('rn'), at);
const ACT = {
  next, back,
  edit() { edit = true; aim = () => go(document.getElementById('ans') || document.getElementById('sec')); paint(); },
  cancel() { edit = false; if (herTurn()) dr.sec = null; else if (dr.g === S.g) delete dr.ans[S.q]; save(); aim = () => focusOn('edit'); paint(); },
  rename() { naming = true; nm = me.name; err = ''; paint(); nameFocus(); },
  unname() { naming = false; err = ''; paint(); focusOn('rename'); },
  retry() { upSince = 0; Net.dial(); paint(); },
  home() { location.href = location.href.split('#')[0]; },
  resume() { location.hash = store.get('nadir:last'); },
  copy: b => copy(b, link()), copyhost: b => copy(b, link() + '.h'),
  crown(b) { // כשכבר יש תשובה סודית, הסימון לא זז בנגיעה אחת
    if (secret()) return hold(b, 'move');
    S.bd = isBd(b.dataset.id) ? null : b.dataset.id; sync(); push();
  },
  move(b) { const id = b.dataset.id; asking = null; S.bd = isBd(id) ? null : id; sync(); push(); focusOn('crown', id); },
  offer(b) { S.bd = b.dataset.id; aim = () => focusOn('next'); sync(); push(); },
  names() { focusOn('crown'); app.querySelector('.names').scrollIntoView(); },
  orig() {
    const F = fields(), was = F.map(f => f.value);
    F.forEach((f, i) => f.value = undoQs ? undoQs[i] : builtIn(i).includes(val(f.id)) ? f.value : fresh(i) || DEFAULT_QS[i][1]);
    undoQs = undoQs ? null : was; edited(); if (S) saved();
  },
  addsec() { adding = true; aim = () => go(document.getElementById('ts')); paint(); },
  ng() { newAsk = !newAsk; paint(); if (newAsk) app.querySelector('.ask')?.scrollIntoView({ block: 'center' }); },
  again() { again(); if (repeats().length) { document.getElementById('qs').closest('details').scrollIntoView(); go(app.querySelector('[data-live=again]')); } },
  x(b) { hold(b, 'kick'); },
  keep(b) { const act = asking.act === 'kick' ? 'x' : 'crown'; asking = null; paint(); focusOn(act, b.dataset.id); }, kick(b) { asking = null; kick(b.dataset.id); focusOn('x'); },
  skip(b) {
    const id = b.dataset.id;
    if (!id) { choosing = !choosing; paint(); }
    else { S.away = id === '*' ? [] : isAway(id) ? S.away.filter(i => i !== id) : [...S.away || [], id]; push(); }
  },
  pick(b) { const k = b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); paint(); },
  merge() { merge([...sel]); }, split() { split([...sel][0]); },
  yes: b => merge([b.dataset.a, b.dataset.b]), no(b) { nope.add(b.dataset.k); paint(); },
  bad() { const k = [...sel][0], L = S.bad[S.q] ||= []; L.includes(k) ? L.splice(L.indexOf(k), 1) : L.push(k); sel.clear(); onto(k); push(); },
  match() { const k = [...sel][0]; S.match = S.match === k ? null : k; sel.clear(); onto(k); push(); },
  rejoin() { nm = me.name; me = null; naming = false; save(); paint(); },
  takeover() { // הרשומה הקודמת שמורה בשרת ותגיע ל-ownDoc. לא שולחים כלום לפני כן, כדי לא למחוק אותה
    me = { id: formClash.id, name: formClash.name, j: Date.now(), t: formClash.t, g: S.g, ans: {} }; formClash = null; err = ''; save(); Net.sub(me.id); paint();
  },
  new() { // הודעה אחרונה שנשארת שמורה, גם למי שהטלפון שלו ישן עכשיו. טלפון עם הדף הישן מתעלם ממנה
    shut = true; Net.wipe([...docs.keys()]);
    Net.send('s', { ...S, v: 0, shut: 1, phase: 'lobby', q: -1, bd: null, players: [], done: [], out: [], A: [], bad: {}, sec: null, match: null, gone: {}, away: [] });
    store.del('nadir:last'); setTimeout(() => { location.href = location.href.split('#')[0]; }, 500);
  },
};
const val = id => (document.getElementById(id)?.value || '').replace(/\s+/g, ' ').trim();
// שם שיש בו רק רווחים עובר את הבדיקה של הדפדפן, אז ההודעה שלו נאמרת כאן
const nameIn = id => { const el = document.getElementById(id), v = val(id); if (!v) { el.value = ''; el.setCustomValidity('חסר שם'); el.reportValidity(); } return v; };
// בעורך: כל שינוי על המסך, ומה שקורה אחרי שהוא נשמר
function edited() { grow(); if (fields().some(f => val(f.id))) noQs = false; savedNote(''); paint(); }
const savedNote = t => { const n = app.querySelector('.saved [role=status]'); if (n && n.textContent !== t) n.textContent = t; };
const saved = () => savedNote(saveQs() ? 'נשמר' : '');
// שדה שנשלח והוא לא טוב: המיקוד חוזר אליו, וההודעה שמתחתיו נאמרת
const wrong = id => { const f = document.getElementById(id); f.setAttribute('aria-invalid', true); f.focus(); };
function lack(id, had) { document.getElementById(id).value = ''; document.getElementById(id + 'n').innerHTML = `<span class="err" role="alert">עוד לא כתבת תשובה${had ? ' חדשה' : ''}</span>`; wrong(id); tick(); }
// שם שכבר יש למישהו אחר. בכניסה אפשר גם לומר שזה אני
function taken(id, name) {
  const p = S?.players.find(p => p.id !== me?.id && norm(p.name) === norm(name)); if (!p) return false;
  formClash = me ? null : p; err = `כבר יש במשחק ${p.name}. אם זה מישהו אחר, הוסיפו אות או שם משפחה.`; paint(); wrong(id); return true;
}
const FORM = {
  create() {
    const name = nameIn('hn'), bday = name && nameIn('bn'); if (!bday) return;
    const Q = readQs(); if (!Q) return needQs(); delete Q.same; store.set('nadir:host', name);
    room = rnd(10); isHost = true; const now = Date.now();
    me = { id: rnd(8), name, j: now, t: now, g: 1, ans: {} };
    S = { v: 1, g: 1, host: { id: me.id, name }, bday, bd: null, ...Q, asked: [], phase: 'lobby', q: -1, at: 0, shown: 0, players: [], done: [], out: [], A: [], bad: {}, sec: null, match: null };
    docs.set(me.id, clone(me)); sync(); store.set('nadir:last', room);
    history.replaceState(null, '', '#' + room); push(); connect();
  },
  join() {
    const name = nameIn('jn'); if (!name || taken('jn', name)) return;
    err = ''; me = { id: rnd(8), name, j: Date.now(), t: 0, g: S?.g, ans: {} }; Net.sub(me.id); sendMe(true); paint();
  },
  rename() {
    const name = nameIn('rn'); if (!name || name === me.name && !ready('name') || taken('rn', name)) return;
    if (name !== me.name) { me.name = name; sendMe(true); } ACT.unname();
  },
  answer() { const a = val('ans'), was = me.ans[S.q]; if (!a) return lack('ans', was); if (a === was && !ready('edit')) return; me.ans[S.q] = a; if (dr.g === S.g) delete dr.ans[S.q]; edit = false; mailed = true; document.activeElement?.blur(); sendMe(true); paint(); },
  secret() {
    const a = val('sec'), was = secOf(me); if (!a) return lack('sec', was); if (edit && a === was && !ready('edit')) return;
    me.sec = { q: S.qs[lastQ()][1], a }; dr.sec = null; edit = false; mailed = true; app.querySelector('[data-form=secret] button').focus(); sendMe(true); paint(); // המקלדת נסגרת, והמיקוד נשאר על הכפתור
  },
  typed() {
    if (!ready('bar')) return;
    const t = val('ts'); if (!t && !arm) return setArm(true);
    setArm(false); aim = () => focusOn('next'); showSecret(t);
  },
};
app.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ready(GUARD[b.dataset.act])) ACT[b.dataset.act](b); wake(); });
app.addEventListener('input', e => { // הטיוטה נשמרת בטלפון, כך שגם רענון לא מוחק אותה
  e.target.setCustomValidity?.(''); e.target.removeAttribute('aria-invalid');
  if (e.target.closest('.qn')) return edited();
  const n = document.getElementById(e.target.id + 'n'); if (n) n.textContent = roomIn(e.target.value);
  if (e.target.id === 'ans') fit(dr).ans[S.q] = val('ans');
  else if (/^[jr]n$/.test(e.target.id)) { nm = e.target.value; if (err) { err = ''; paint(); } return; }
  else if (e.target.id === 'sec') fit(dr).sec = { q: S.qs[lastQ()][1], a: val('sec') };
  else if (e.target.id === 'ts' && arm) { setArm(false); return paint(); }
  else return;
  save(); tick();
});
app.addEventListener('change', e => { if (S && e.target.closest('#qs')) saved(); });
app.addEventListener('focusin', e => { if (keys && e.target.closest('.qn')) e.target.scrollIntoView({ block: 'nearest' }); }); // הדפדפן גולל רק עד הסמן, ותחתית השדה נשארת מאחורי הסרגל
app.addEventListener('beforeinput', e => { if (e.target.closest('.qn') && /^insert(LineBreak|Paragraph)$/.test(e.inputType)) e.preventDefault(); }); // שאלה היא שורה אחת, גם כשהיא נשברת
app.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.dataset.form](e.target); wake(); });
addEventListener('hashchange', () => location.reload());

function connect() { Net.open(room, isHost, handlers); }
{
  const [r, h] = location.hash.slice(1).split('.');
  if (/^[a-z0-9]{10}$/.test(r)) {
    room = r; const s = store.get('nadir:' + r);
    if (s) { me = s.me; isHost = s.isHost; dr = s.dr || dr; if (isHost) { S = s.S; if (S) whole(S); docs = new Map((s.docs || []).map(d => [d.id, d])); } }
    if (h === 'h') { if (!isHost) { isHost = true; me = null; S = null; } store.set('nadir:last', r); history.replaceState(null, '', '#' + r); }
    connect();
  }
  paint();
}
