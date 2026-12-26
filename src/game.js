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
let newAsk = false, edit = false, sel = new Set(), nope = new Set(), arm = false, err = '', startAt = 0, startQ = '', formClash = null, kicking = null, choosing = false, nm = '';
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
const draft = q => dr.g === S.g && dr.ans[q] || '';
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
  if (!S) return;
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
function ask(q) { S.phase = 'ask'; S.q = q; S.at = Date.now(); sync(); push(); }
function reveal() {
  settle(S.q);
  const last = S.q === lastQ();
  S.A[S.q] = [...docs.values()].filter(d => d.ans[S.q] && !S.out.includes(d.id) && !(last && isBd(d.id))).map(d => [d.id, d.ans[S.q], norm(d.ans[S.q])]);
  S.phase = 'show'; S.shown = Date.now(); sel.clear(); sync(); push();
}
function showSecret(t) {
  S.sec = t; const n = norm(t);
  S.match = t ? (S.A[S.q].find(r => norm(r[1]) === n)?.[2] ?? null) : null;
  sel.clear(); push();
}
const isAway = id => !!S.away?.includes(id); // מי שהמנחה בחר לא לחכות לו. הניקוד שלו נשאר
const missing = () => S.players.filter(p => !S.done.includes(p.id));
const waiting = () => missing().filter(p => !isAway(p.id));
const unsure = () => S.phase === 'lobby' ? !S.bd : S.phase === 'ask' && waiting().length > 0; // לפני זה שואלים שוב
let armT = 0;
function setArm(v) { clearTimeout(armT); arm = v; if (v) { armT = setTimeout(() => { arm = false; paint(); }, 5000); paint(); } }
function next() {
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
  Object.assign(S, { g: (S.g || 0) + 1, phase: 'lobby', q: -1, at: 0, shown: 0, done: [], A: [], bad: {}, sec: null, match: null, gone: {}, away: [] });
  docs.forEach(fit); fit(me); sel.clear(); nope.clear(); setArm(false); newAsk = edit = false; sendMe(true);
}
function merge(keys) {
  const G = groups(S, S.q).filter(g => keys.includes(g.k)).sort((a, b) => b.ids.length - a.ids.length);
  if (G.length < 2) return;
  const to = G[0].k;
  S.A[S.q].forEach(r => { if (keys.includes(r[2])) r[2] = to; });
  if (keys.includes(S.match)) S.match = to;
  sel.clear(); push();
}
function split(k) {
  const R = S.A[S.q].filter(r => r[2] === k), ks = new Set(R.map(r => norm(r[1])));
  R.forEach(r => r[2] = ks.size > 1 ? norm(r[1]) : '#' + r[0]);
  if (S.match === k && !S.A[S.q].some(r => r[2] === k)) S.match = null;
  sel.clear(); push();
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
  if (S && secOf(m) !== secOf(me) && !val('sec')) curKey = ''; // הסוד שחזר צריך להופיע בשדה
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
      S = o; o.players.forEach((p, i) => docs.has(p.id) || docs.set(p.id, { id: p.id, name: p.name, j: i, t: 0, g: o.g, ans: {} }));
      docs.forEach(fit); me ||= clone(docs.get(o.host.id)); fit(me);
      sync(); settle(); save(); return paint();
    }
    const was = S && S.phase + S.q;
    S = o;
    if (me && me.g !== S.g) { fit(me); sendMe(true); }
    settle();
    if (was && was !== S.phase + S.q) { edit = false; err = ''; if (S.phase === 'ask') { startQ = 'ask' + S.q; startAt = Date.now(); try { navigator.vibrate?.(60); } catch {} } }
    paint();
  },
  doc: d => { if (!isHost) return ownDoc(d); gotDoc(d); if (S && me && d.id === me.id && d.t > me.t) { me = clone(d); save(); paint(); } },
  hi() { if (isHost && S) sendSoon(); },
  ready() { if (isHost && S) sendSoon(); else Net.send('hi', { t: Date.now() }, false); if (me) isHost ? Net.send('p/' + me.id, me) : sendMe(); },
  link() { const was = downSince; netState(); if (was && !downSince) heard = Date.now(); },
};
let downSince = Date.now();
const silent = () => !isHost && Net.up && Date.now() - heard > 12000; // המנחה שולח פעימה כל 3 שניות
function netState() { if (Net.up) downSince = 0; else downSince ||= Date.now(); netBar.hidden = !room || !downSince || Date.now() - downSince < 2500; }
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
  if (document.hidden) { hidAt = Date.now(); return; }
  heard = Date.now();
  if (room && Date.now() - hidAt > 4000) Net.dial(); // טלפון שנרדם: מתחברים מחדש מיד
  wake();
});
window.addEventListener('online', () => room && Net.dial());
let lock = null;
async function wake() { try { if (room && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- מסכים ---------- */
const chips = () => S.players.map(p => {
  const n = esc(p.name), id = esc(p.id), bd = isBd(p.id);
  if (!isHost) return `<span class="chip${bd ? ' bd' : ''}">${n}</span>`;
  if (p.id === kicking) return `<div class="tip" role="group" aria-label="להוציא את ${n}?"><span>להוציא את <strong>${n}</strong>?</span><button data-act="kick" data-id="${id}">להוציא</button><button class="line" data-act="keep" data-id="${id}">ביטול</button></div>`;
  return `<span class="chip pick${bd ? ' bd' : ''}"><button data-act="crown" data-id="${id}" aria-pressed="${bd}"${bdLocked() ? ' disabled' : ''}>${n}</button>${p.id !== me?.id ? `<button class="x" data-act="x" data-id="${id}" aria-label="הוצאת ${n} מהמשחק">×</button>` : ''}</span>`;
}).join('');
// השאלות נשמרות בטלפון של המנחה גם למשחקים הבאים
const editor = (all, secs) => `<label for="secs">זמן לכל שאלה<select id="secs">${[[30, '30 שניות'], [45, '45 שניות'], [60, 'דקה'], [0, 'בלי שעון']].map(([v, t]) => `<option value="${v}"${v === secs ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
${DEFAULT_QS.map((q, i) => `${!i || DEFAULT_QS[i - 1][0] !== q[0] ? `<h3>${q[0]}</h3>` : ''}<input type="text" id="q${i}" maxlength="110" aria-label="שאלה ${i + 1}" value="${esc(all[i][1])}">`).join('')}
<p class="soft">במקום {שם} יופיע השם של כלת יום ההולדת. השאלה האחרונה היא זו עם התשובה הסודית. שאלה שתימחק לא תופיע במשחק.</p>`;
const readQs = () => { const all = DEFAULT_QS.map((q, i) => [q[0], val('q' + i)]), qs = all.filter(q => q[1]), secs = +val('secs'); if (!qs.length) return null; store.set('nadir:qs', { all, secs }); return { all, qs, secs }; };
const names = ids => ids.map(i => esc(nameOf(i)) || (S.gone?.[i] ? `${esc(S.gone[i].n)} (כבר לא במשחק)` : 'מישהו שכבר לא במשחק')).join(', ');
const myPts = () => board(S).find(r => r.id === me?.id)?.pts ?? 0;
const top = t => `<div class="top"><span>${t}</span><span class="me" data-live="pts"></span></div>`;
const band = (inner, cls = '') => `<header class="band ${cls}">${inner}</header>`;
const LEVEL = { 0: 'נפסלה', 1: 'שכיח', 3: 'מצוי', 5: 'נדיר' };
const level = p => p === 10 ? 'כמו ' + esc(S.bday) : LEVEL[p];
// "תמר מצוי" הוא השם הבוטני של עץ התמר. כאן היא נדירה.
const hero = mini => `<header class="hero${mini ? ' mini' : ''}">${palm}<div class="logo">${!S || S.bday === 'תמר' ? '<p class="latin">תמר <s>מצוי</s></p>' : ''}<h1>נדיר</h1><p class="sub">משחק ליום הולדת 40</p></div></header>`;
const KEY = `<ul class="key">${[[5, 'רק אדם אחד כתב'], [3, 'שניים כתבו'], [1, 'שלושה ומעלה כתבו'], [10, 'בשאלה האחרונה: בדיוק מה שהיא כתבה']].map(([n, t]) => `<li>${sprig(n)}<span><strong>${LEVEL[n] || 'כמו כלת יום ההולדת'}</strong>${t}</span><b>${n}</b></li>`).join('')}</ul>`;
const secretCard = () => `<form class="ripe" data-form="secret"><h3>שאלה סודית, רק בשבילך</h3><p class="soft">בשאלה האחרונה כולם יקבלו: „${esc(qText(lastQ()))}”. מי שיכתוב בדיוק מה שכתבת יקבל 10 נקודות.</p>
<label for="sec">התשובה שלך<input type="text" id="sec" maxlength="40" autocomplete="off" value="${esc(secOf(me) || secOf(dr))}"></label><button>${secOf(me) ? 'עדכון התשובה' : 'שמירה בסוד'}</button><p class="soft" data-live="secok"></p></form>`;

function answers(q, act) {
  const G = groups(S, q); let i = 0;
  return [10, 5, 3, 1, 0].map(p => {
    const L = G.filter(g => g.pts === p); if (!L.length) return '';
    return `<section class="lv"><h3>${sprig(p, p ? '' : 'off')}<span>${level(p)}</span><b>${p === 1 ? 'נקודה אחת' : p + ' נקודות'}</b></h3>${L.map(g => {
      const tag = act ? 'button' : 'div';
      return `<${tag} class="a p${p}${act && sel.has(g.k) ? ' on' : ''}" style="--i:${i++}"${act ? ` data-act="pick" data-k="${esc(g.k)}" aria-pressed="${sel.has(g.k)}"` : ''}><strong>${esc(g.ts.join(' / '))}</strong><small>${names(g.ids)}</small></${tag}>`;
    }).join('')}</section>`;
  }).join('') || '<p class="soft">אף אחד לא ענה על השאלה הזו.</p>';
}
function rank(L) {
  const max = Math.max(1, ...board(S).map(r => r.pts));
  return `<ol class="rank">${L.map(r => `<li class="${r.id === me?.id ? 'me' : ''}"><em>${r.rank}</em><span>${esc(r.name)}<i style="width:${r.pts / max * 100}%"></i></span><b>${r.pts}</b></li>`).join('')}</ol>`;
}

function view() {
  if (!room) {
    const g = store.get('nadir:last'), mine = store.get('nadir:qs') || { all: DEFAULT_QS, secs: 45 };
    return ['home', `${hero()}<p class="lead">כולם עונים על אותה שאלה, כל אחד מהטלפון שלו. ככל שפחות אנשים כתבו את התשובה שלכם, כך היא שווה יותר.</p>
${g ? `<button class="alt" data-act="resume">חזרה למשחק שפתחת</button>` : ''}
<form data-form="create"><label for="hn">השם שלך, המנחה<input type="text" id="hn" maxlength="16" autocomplete="off" value="${esc(store.get('nadir:host') || '')}" required></label>
<label for="bn">השם של כלת יום ההולדת, כמו שיופיע בשאלות<input type="text" id="bn" maxlength="16" autocomplete="off" value="תמר" required></label>
<details><summary>שינוי השאלות והזמן</summary><div class="stack">${editor(mine.all, mine.secs)}</div></details>
<button>פתיחת משחק</button></form>${KEY}`];
  }
  if (shut && S?.phase !== 'end') return ['shut', `${hero(1)}<p>${SHUT}</p>`];
  if (S && me && !isHost && S.out.includes(me.id)) return ['out', `${hero(1)}<p>הוציאו אותך מהמשחק. אם זו טעות, ${S.gone?.[me.id] ? 'נכנסים שוב באותו שם והניקוד חוזר' : 'אפשר להיכנס שוב'}.</p><button data-act="rejoin">כניסה מחדש</button>`];
  if (!me) {
    if (isHost) return ['load', `${hero(1)}<p>טוען את המשחק מהטלפון הקודם…</p>`];
    return [`join${S && S.bday !== 'תמר' ? 1 : ''}`, `${hero()}<form data-form="join"><label for="jn">איך קוראים לך?<input type="text" id="jn" maxlength="16" autocomplete="off" value="${esc(nm)}" required></label><div data-live="err"></div><button>נכנסים למשחק</button></form>
<p class="lead">כותבים תשובה שאף אחד אחר לא יחשוב עליה.</p>${KEY}`];
  }
  if (!S || (!isHost && !inGame())) return ['wait', `${band(`<h2>שלום ${esc(me.name)}</h2><p class="soft" data-live="wait" role="status"></p>`)}`];

  const hostBar = (label, extra = '') => isHost ? `<div class="host">${extra}<button data-act="next" data-live="next">${label}</button></div>` : '';
  if (S.phase === 'lobby') return [`lobby${isBd(me.id) ? 'b' + S.qs[lastQ()][1] : ''}`, isHost
    ? `${band('<h2>מזמינים את כולם</h2><p class="soft">מצטרפים בסריקה או בקישור.</p>')}<div class="invite"><div class="qr">${qr(link())}</div>
<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('משחקים נדיר! נכנסים מכאן: ' + link())}">שליחה בוואטסאפ</a><button class="line" data-act="copy">העתקת הקישור</button></div></div>
<div class="stack"><h3 data-live="count"></h3><p data-live="hint"></p><div class="people" data-live="chips"></div></div>
${isBd(me.id) ? secretCard() : ''}
<div><details><summary>שינוי השאלות והזמן</summary><form data-form="qs" class="stack">${editor(S.all, S.secs)}<button>שמירת השאלות</button></form></details>
<details><summary>ואם הטלפון שלי נתקע?</summary><div class="stack"><p>שמרו עכשיו את קישור הניהול, למשל בהודעה לעצמכם. פתיחה שלו בטלפון אחר ממשיכה את המשחק מאותה נקודה.</p><button class="line" data-act="copyhost">העתקת קישור הניהול</button></div></details></div>
<div data-live="ng"></div>
<div class="grow"></div>${hostBar('מתחילים', '<p class="soft" data-live="secstat"></p>')}`
    : `${band(`<h2>${esc(me.name)}, נכנסת!</h2><p class="soft">ברגע שהמשחק יתחיל, השאלה הראשונה תופיע כאן.</p>`)}${isBd(me.id) ? secretCard() : ''}<h3 data-live="count"></h3><div class="people" data-live="chips"></div>`];

  const manage = isHost ? '<div class="manage"><details><summary>המשתתפים</summary><div class="stack"><p data-live="hint"></p><div class="people" data-live="chips"></div></div></details><div data-live="ng"></div></div>' : '';
  if (S.phase === 'ask') {
    const q = S.q, sec = isBd(me.id) && q === lastQ(), a = me.ans[q], open = edit || !a;
    const body = sec ? secretCard() : open
      ? `<form data-form="answer"><label for="ans" class="soft">התשובה שלך<input type="text" id="ans" maxlength="40" autocomplete="off" enterkeyhint="send" value="${esc(draft(q) || a || '')}"></label><button>שליחה</button><p class="err" id="late" role="status"></p></form>`
      : `<div class="sent"><span data-live="ok"></span><b data-live="said"></b></div><button class="line" data-act="edit">שינוי התשובה</button>`;
    return [`ask${q}${sec ? 's' : open ? 'o' : 'c'}`, `${band(`${top(`שאלה ${q + 1} מתוך ${S.qs.length}`)}<p class="round">${esc(S.qs[q][0])}</p><p class="q">${esc(qText(q))}</p>`)}${q === lastQ() ? '<div data-live="guess"></div>' : ''}${S.secs ? `<div class="time" id="bar" aria-hidden="true">${Array.from({ length: 12 }, () => `<svg viewBox="-9 -9 18 32"><path d="M0-9V1" stroke="#d9a441" stroke-width="2"/>${fruit(0, 0, 0, 1, 5)}</svg>`).join('')}</div>` : ''}${body}<div><p class="soft" data-live="count"></p><p data-live="quiet" role="status"></p></div>${manage}${hostBar('', '<div data-live="miss"></div>')}`];
  }
  if (S.phase === 'show') {
    const q = S.q, last = q === lastQ(), need = isHost && last && S.sec == null && !secret();
    return [`show${q}${need ? 'n' : ''}`, `${band(`${top(`שאלה ${q + 1} מתוך ${S.qs.length}`)}<p class="q sm">${esc(qText(q))}</p>`)}<div class="mine" data-live="mine"></div>${last ? '<div data-live="secret"></div>' : ''}
<div class="ans pop" data-live="ans"></div>${manage}
${isHost ? `<div class="host"><div class="stack" data-live="tools"></div>${need ? `<form data-form="typed"><label for="ts">${esc(S.bday)} עוד לא כתבה תשובה סודית. אפשר להקליד בשמה:<input type="text" id="ts" maxlength="40" autocomplete="off"></label><button>חשיפה</button></form>` : '<button data-act="next" data-live="next"></button>'}</div>` : ''}`];
  }
  if (S.phase === 'board') return ['board' + S.q, `${band(`${top(`סוף הסיבוב: ${esc(S.qs[S.q][0])}`)}<h2>לוח התוצאות</h2>`)}<div data-live="rank"></div>${manage}${hostBar(`לסיבוב הבא: ${esc(S.qs[S.q + 1][0])}`, `<button class="line" data-act="back">${BACK}</button>`)}`];

  return ['end', `<header class="hero end">${palm}<div class="logo"><h2>אלופי הנדירות</h2></div></header><div data-live="podium"></div><div data-live="rank"></div><div data-live="rare"></div><p data-live="shut"></p>
<details><summary>כל התשובות מהמשחק</summary><div class="stack">${S.qs.map((_, i) => `<h3>${esc(qText(i))}</h3><div class="ans">${answers(i)}</div>`).join('')}</div></details>${isHost ? '<div data-live="ng"></div>' : ''}`];
}

const SHUT = 'המשחק הזה נסגר. הקישור למשחק החדש יגיע מהמנחה.', NOHOST = 'אין כרגע קשר עם הטלפון של המנחה';
const BACK = 'חזרה לתשובות';
const LIVE = {
  pts: () => `${myPts()} נק׳`,
  chips, err: () => err ? `<p class="err">${esc(err)}</p>${formClash ? `<button type="button" class="line" data-act="takeover" style="margin-top:10px;width:100%">זה אני, להמשיך מאיפה שהייתי</button>` : ''}` : '',
  shut: () => shut ? SHUT : '',
  quiet: () => !silent() ? '' : !acked() && (me.ans[S.q] || isBd(me.id) && S.q === lastQ() && secOf(me)) ? `${NOHOST}. התשובה שלך שמורה כאן ותישלח לבד.` : over() ? `${NOHOST}. נמשיך כשהקשר יחזור.` : '',
  wait: () => S ? (silent() ? `${NOHOST}. כשהקשר יחזור, תיכנסו לבד.` : 'מכניסים אותך…') : 'מתחברים למשחק. אם זה לוקח יותר מחצי דקה, בקשו מהמנחה לפתוח את המשחק בטלפון שלו.',
  hint: () => bdLocked() ? '' : S.bd ? `${esc(nameOf(S.bd))} מסומנת ככלת יום ההולדת.` : 'הקישו על השם של כלת יום ההולדת כדי לסמן אותה.',
  ng: () => newAsk ? `<div class="stack ask"><h3>להתחיל משחק חדש?</h3>${S.phase === 'lobby' ? '' : '<p class="soft">התשובות והניקוד של המשחק הזה יימחקו.</p><button data-act="again">עם אותם משתתפים, באותו קישור</button>'}<button class="line" data-act="new">מההתחלה, עם קישור חדש</button><button class="line" data-act="ng">ביטול</button></div>` : '<button class="line" data-act="ng">משחק חדש</button>',
  count: () => S.phase === 'ask' ? `ענו ${S.done.length} מתוך ${S.done.length + waiting().length}` : S.players.length === 1 ? 'משתתף אחד בפנים' : `${S.players.length} משתתפים בפנים`,
  guess: () => isBd(me.id) ? '' : `<div class="ripe guess">${sprig(10)}<p>הפעם מנחשים: מי שיכתוב בדיוק מה ש${esc(S.bday)} כתבה יקבל 10 נקודות.</p></div>`, // גם כשאף אחת לא מסומנת: המנחה מקליד בשמה
  said: () => esc(me.ans[S.q]),
  ok: () => acked() ? 'התשובה התקבלה' : 'שולחים…',
  secok: () => secOf(me) ? (acked() ? 'התשובה הסודית נשמרה.' : 'שולחים…') : '',
  secstat: () => !S.bd ? 'עוד לא סימנת מי כלת יום ההולדת.' : secret() ? `${esc(nameOf(S.bd))} כבר כתבה את התשובה הסודית.` : `${esc(nameOf(S.bd))} קיבלה את השאלה הסודית ועוד לא ענתה.`,
  miss: () => {
    const all = missing(), w = waiting().map(p => p.id), off = all.map(p => p.id).filter(isAway), late = over() && w.length ? 'הזמן נגמר. ' : '';
    const row = (t, act, b, id = '', to = '') => `<div class="tip"><span class="soft">${t}</span><button class="line" data-act="${act}" data-id="${esc(id)}"${to ? ` aria-label="${b} ל${to}"` : ''}>${b}</button></div>`;
    if (choosing && all.length) return `${row('למי לא לחכות?', 'skip', 'סגירה')}<div class="people">${all.map(p => `<span class="chip pick${isAway(p.id) ? ' on' : ''}"><button data-act="skip" data-id="${esc(p.id)}" aria-pressed="${isAway(p.id)}">${esc(p.name)}</button></span>`).join('')}</div>`;
    if (canBack()) return row(`${late}מחכים ל${S.done.length ? 'שאר' : 'כולם'}.`, 'back', BACK);
    if (!w.length && off.length) return row(`כל השאר ענו. לא מחכים ל: ${names(off)}.`, 'skip', 'לחכות', '*', names(off));
    const t = !w.length ? 'כולם ענו.' : `${late ? late + 'עוד לא ענו' : 'מחכים ל'}: ${names(w)}${off.length ? `. לא מחכים ל: ${names(off)}.` : ''}`;
    return off.length || S.done.length && w.length && (late || arm) ? row(t, 'skip', 'לא לחכות', all.length === 1 ? w[0] : '', all.length === 1 ? names(w) : '') : `<p class="soft">${t}</p>`;
  },
  mine: () => {
    if (S.q === lastQ() && isBd(me.id)) return S.sec == null ? 'הפעם כולם ניסו לנחש אותך.' : `<b>${groups(S, S.q).find(g => g.hit)?.ids.length || 0}</b> ניחשו בדיוק מה שכתבת`;
    const g = groups(S, S.q).find(g => g.ids.includes(me.id));
    if (!g) return !me.ans[S.q] ? 'לא שלחת תשובה בשאלה הזו.' : acked() ? 'התשובה שלך הגיעה אחרי החשיפה, אז היא לא נספרה.' : silent() ? `${NOHOST}, והתשובה שלך עוד לא הגיעה אליו.` : 'שולחים את התשובה שלך…';
    const n = g.ids.length;
    return `${sprig(g.pts, g.pts ? '' : 'off')}<b>${g.pts}</b><span>${g.void ? 'התשובה נפסלה' : g.hit ? `בדיוק מה ש${esc(S.bday)} כתבה!` : n === 1 ? 'נדיר! רק לך זה עלה לראש' : n === 2 ? `מצוי. גם ${names(g.ids.filter(i => i !== me.id))} כתב/ה את זה` : `שכיח. עוד ${n - 1} חשבו כמוך`}</span>`;
  },
  secret: () => { const hit = S.match && groups(S, S.q).find(g => g.k === S.match)?.ids; return `<div class="ripe"><h3>התשובה הסודית של ${esc(S.bday)}</h3><p class="q">${S.sec == null ? 'מה היא כתבה?' : S.sec ? esc(S.sec) : 'נשארה סודית'}</p>${S.sec ? `<p class="soft">${hit ? `${names(hit)}: 10 נקודות` : 'אף אחד לא כתב בדיוק את זה.'}</p>` : ''}</div>`; },
  ans: () => answers(S.q, isHost),
  tools: () => {
    const G = groups(S, S.q), ks = [...sel].filter(k => G.some(g => g.k === k)), one = ks.length === 1 && G.find(g => g.k === ks[0]);
    if (ks.length) return `<div class="row">${ks.length > 1 ? '<button class="line" data-act="merge">לאחד, זה אותו דבר</button>' : ''}${one && one.ids.length > 1 ? '<button class="line" data-act="split">להפריד</button>' : ''}${one ? `<button class="line" data-act="bad">${one.void ? 'להחזיר ניקוד' : 'לפסול תשובה'}</button>` : ''}${one && S.sec ? `<button class="line" data-act="match">${one.hit ? `לא מה ש${esc(S.bday)} כתבה` : `זה מה ש${esc(S.bday)} כתבה`}</button>` : ''}</div>`;
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const id = [G[i].k, G[j].k].sort().join('|');
      if (!nope.has(S.q + id) && !G[i].void && !G[j].void && G[i].ts.some(a => G[j].ts.some(b => similar(a, b))))
        return `<div class="tip"><span>אותו דבר? <strong>${esc(G[i].t)}</strong> וגם <strong>${esc(G[j].t)}</strong></span><button data-act="yes" data-a="${esc(G[i].k)}" data-b="${esc(G[j].k)}">לאחד</button><button class="line" data-act="no" data-k="${esc(S.q + id)}">לא</button></div>`;
    }
    return G.length ? '<p class="soft">הקישו על תשובות כדי לאחד אותן או לפסול.</p>' : '';
  },
  next: () => S.phase === 'lobby' ? (arm && unsure() ? 'להתחיל בלי לסמן?' : 'מתחילים') : S.phase === 'board' ? `לסיבוב הבא: ${esc(S.qs[S.q + 1][0])}`
    : S.phase === 'ask' ? (!unsure() && S.done.length ? `${missing().length ? 'כל השאר' : 'כולם'} ענו, חושפים` : !arm || !unsure() ? 'חשיפת התשובות' : `${waiting().length > 1 ? `עוד ${waiting().length} לא ענו` : `${esc(waiting()[0].name)} עוד בלי תשובה`}. לחשוף בכל זאת?`)
    : S.q === lastQ() ? (S.sec == null ? `מה ${esc(S.bday)} כתבה?` : 'לתוצאות הסופיות') : S.qs[S.q + 1][0] !== S.qs[S.q][0] ? 'ללוח התוצאות' : 'לשאלה הבאה',
  rank: () => rank(S.phase === 'end' ? board(S).slice(3) : board(S)),
  podium: () => `<div class="podium">${board(S).slice(0, 3).map((r, i) => `<div class="g${i + 1}"><em>מקום ${['', 'ראשון', 'שני', 'שלישי'][r.rank]}</em><strong>${esc(r.name)}</strong><span>${r.pts} נקודות</span></div>`).join('')}</div>`,
  rare: () => { const L = board(S), m = Math.max(0, ...L.map(r => r.rare)); return m ? `<div class="mine">${sprig(5)}<b>${m}</b><span>תשובות נדירות, הכי הרבה במשפחה: ${names(L.filter(r => r.rare === m).map(r => r.id))}</span></div>` : ''; },
};

/* נגיעה נחשבת רק אם מה שהיא עושה כבר היה על המסך 0.7 שנייה לפני הלחיצה. כך נגיעה כפולה לא מדלגת על
   מסך, לא מאשרת שאלה שלא נקראה, ולא פוגעת בתשובה או בשם אחרים כי הרשימה זזה */
const seen = {}, GUARD = { next: 'bar', back: 'bar', skip: 'skip', pick: 'list', merge: 'tools', split: 'tools', yes: 'tools', no: 'tools', bad: 'tools', match: 'tools', crown: 'people', x: 'people', keep: 'people', kick: 'people' };
let press = 0, pressT = 0, order = '', moves = 0;
const saw = (k, v, sure) => { // כשהשאלה "בכל זאת?" יורדת מהמסך לא סופרים מחדש: הנגיעה הבאה בטוחה
  const e = seen[k] ||= {};
  if (e.v !== v || sure && !e.sure) e.t = performance.now();
  e.v = v; e.sure = sure;
};
const ready = k => !seen[k] || (press || performance.now()) - seen[k].t >= 700;
const down = e => { if (!e.repeat) { clearTimeout(pressT); press = performance.now(); } };
const up = () => { clearTimeout(pressT); pressT = setTimeout(() => press = 0, 400); };
for (const t of ['pointerdown', 'keydown']) addEventListener(t, down, true);
for (const t of ['pointerup', 'pointercancel', 'keyup']) addEventListener(t, up, true);
function markSeen() {
  const sure = arm && unsure();
  app.querySelector('[data-act=next]')?.classList.toggle('sure', sure);
  saw('bar', [S.g, S.phase, S.q, S.sec == null, !!app.querySelector('#ts')].join(), sure);
  saw('skip', choosing || [!waiting().length, missing().length === 1].join());
  const list = [S.phase, S.q, ...S.phase === 'show' ? groups(S, S.q).map(g => [g.k, g.pts, g.ids.length]) : []].join();
  saw('list', list);
  saw('tools', [...sel, app.querySelector('[data-live=tools]')?._h].join());
  const ids = S.players.map(p => p.id).join(); // מי שמצטרף בסוף הרשימה לא מזיז אף שם
  if (!ids.startsWith(order)) moves++;
  order = ids; saw('people', [list, moves, kicking, S.bd].join());
}

let curKey = '';
function paint() {
  let [k, html] = view(); k += '|' + (me && S?.g || ''); // בכניסה לא מציירים שוב כשהמשחק מגיע, כדי לא למחוק שם שכבר מוקלד
  if (k !== curKey) {
    curKey = k; kicking = null; choosing = false; document.querySelector('.conf')?.remove(); app.innerHTML = html; scrollTo(0, 0);
    setTimeout(() => app.querySelector('.pop')?.classList.remove('pop'), 2600);
    if (k.startsWith('end')) dropDates();
  }
  for (const el of app.querySelectorAll('[data-live]')) {
    const h = LIVE[el.dataset.live]();
    if (el._h !== h) {
      const f = document.activeElement, had = el.contains(f) && f.dataset.act;
      if (el._h) el.classList.remove('pop'); el._h = h; el.innerHTML = h;
      if (had) focusOn(had, f.dataset.id, f.dataset.k);
    }
  }
  if (isHost && S) markSeen();
  tick();
}
const over = () => S?.phase === 'ask' && S.secs > 0 && Date.now() - (startQ === 'ask' + S.q ? startAt : S.at) >= S.secs * 1000;
let ticked = Date.now(), flags = '';
function tick() {
  const now = Date.now();
  if (now - ticked > 3000) heard = now; // הטלפון ישן, אז אין מה להסיק מהשקט
  ticked = now;
  const f = `${over()} ${silent()}`;
  if (f !== flags) {
    if (isHost && flags && over() && waiting().length) try { navigator.vibrate?.(60); } catch {}
    flags = f; return paint();
  }
  const b = document.getElementById('bar'); if (!b || !S?.secs) return;
  const t0 = startQ === 'ask' + S.q ? startAt : S.at;
  const late = document.getElementById('late');
  if (late) {
    const t = !over() ? '' : me.ans[S.q] ? 'הזמן נגמר. אם לא שולחים, התשובה הקודמת נשארת.' : val('ans') ? 'הזמן נגמר. מה שכתוב כאן יישלח לבד בחשיפה.' : 'הזמן נגמר. אפשר עדיין לענות עד החשיפה.';
    if (late.textContent !== t) late.textContent = t;
  }
  const left = Math.max(0, Math.min(1, 1 - (Date.now() - t0) / 1000 / S.secs));
  [...b.children].forEach((x, i) => x.classList.toggle('gone', i >= Math.ceil(left * 12)));
}
setInterval(tick, 300);
function qr(t) { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); }
function dropDates() {
  const d = document.createElement('div'); d.className = 'conf';
  d.innerHTML = Array.from({ length: 16 }, (_, i) => `<svg viewBox="-9 -4 18 28" style="left:${Math.random() * 96}%;animation-duration:${2.4 + Math.random() * 2}s;animation-delay:${Math.random() * 1.4}s;--r:${Math.random() * 500 - 250}deg">${fruit(0, 0, 0, 1, [3, 5, 10][i % 3])}</svg>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 7000);
}
async function copy(btn, text) {
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'הועתק'; setTimeout(() => btn.textContent = was, 1600); }
  catch { btn.outerHTML = `<input type="text" readonly value="${esc(text)}" aria-label="קישור" dir="ltr">`; }
}

/* ---------- פעולות ---------- */
const focusOn = (act, id, k) => { // אותו כפתור אחרי ציור מחדש, ואם הוא כבר לא שם, הראשון מסוגו
  const L = [...app.querySelectorAll(`[data-act=${act}]`)], b = L.find(b => b.dataset.id === id && b.dataset.k === k) || L[0];
  b?.focus({ preventScroll: true }); return b;
};
const ACT = {
  next, back, edit() { edit = true; paint(); },
  resume() { location.hash = store.get('nadir:last'); },
  copy: b => copy(b, link()), copyhost: b => copy(b, link() + '.h'),
  crown(b) { S.bd = isBd(b.dataset.id) ? null : b.dataset.id; sync(); push(); },
  ng() { newAsk = !newAsk; paint(); if (newAsk) app.querySelector('.ask')?.scrollIntoView({ block: 'center' }); }, again,
  x(b) { kicking = b.dataset.id; paint(); focusOn('keep', kicking); app.querySelector('.people .tip')?.scrollIntoView({ block: 'center' }); },
  keep(b) { kicking = null; paint(); focusOn('x', b.dataset.id); }, kick(b) { kicking = null; kick(b.dataset.id); focusOn('x'); },
  skip(b) {
    const id = b.dataset.id, had = document.activeElement === b;
    if (!id) { choosing = !choosing; paint(); }
    else { S.away = id === '*' ? [] : isAway(id) ? S.away.filter(i => i !== id) : [...S.away || [], id]; push(); }
    if (had && !focusOn('skip', id)) focusOn('next');
  },
  pick(b) { const k = b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); paint(); },
  merge() { merge([...sel]); }, split() { split([...sel][0]); },
  yes: b => merge([b.dataset.a, b.dataset.b]), no(b) { nope.add(b.dataset.k); paint(); },
  bad() { const k = [...sel][0], L = S.bad[S.q] ||= []; L.includes(k) ? L.splice(L.indexOf(k), 1) : L.push(k); sel.clear(); push(); },
  match() { const k = [...sel][0]; S.match = S.match === k ? null : k; sel.clear(); push(); },
  rejoin() { nm = me.name; me = null; save(); paint(); },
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
const FORM = {
  create() {
    const name = val('hn'), bday = val('bn'); if (!name || !bday) return;
    const Q = readQs(); if (!Q) return; store.set('nadir:host', name);
    room = rnd(10); isHost = true; const now = Date.now();
    me = { id: rnd(8), name, j: now, t: now, g: 1, ans: {} };
    S = { v: 1, g: 1, host: { id: me.id, name }, bday, bd: null, ...Q, phase: 'lobby', q: -1, at: 0, shown: 0, players: [], done: [], out: [], A: [], bad: {}, sec: null, match: null };
    docs.set(me.id, clone(me)); sync(); store.set('nadir:last', room);
    history.replaceState(null, '', '#' + room); push(); connect();
  },
  join() {
    const name = val('jn'); if (!name) return;
    formClash = S?.players.find(p => norm(p.name) === norm(name)) || null;
    if (formClash) { err = `כבר יש במשחק ${formClash.name}. אם זה מישהו אחר, הוסיפו אות או שם משפחה.`; return paint(); }
    err = ''; me = { id: rnd(8), name, j: Date.now(), t: 0, g: S?.g, ans: {} }; Net.sub(me.id); sendMe(true); paint();
  },
  answer() { const a = val('ans'); if (!a) return; me.ans[S.q] = a; if (dr.g === S.g) delete dr.ans[S.q]; edit = false; document.activeElement?.blur(); sendMe(true); paint(); },
  secret() { const a = val('sec'); if (!a) return; me.sec = { q: S.qs[lastQ()][1], a }; dr.sec = null; document.activeElement?.blur(); sendMe(true); paint(); },
  qs(f) { const Q = readQs(); if (!Q) return; Object.assign(S, Q); push(); const b = f.querySelector('button'); b.textContent = 'השאלות נשמרו'; setTimeout(() => b.textContent = 'שמירת השאלות', 1800); },
  typed() { if (ready('bar')) showSecret(val('ts')); },
};
app.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ready(GUARD[b.dataset.act])) ACT[b.dataset.act](b); wake(); });
app.addEventListener('input', e => { // הטיוטה נשמרת בטלפון, כך שגם רענון לא מוחק אותה
  if (e.target.id === 'ans') fit(dr).ans[S.q] = val('ans');
  else if (e.target.id === 'jn') return void (nm = e.target.value);
  else if (e.target.id === 'sec') fit(dr).sec = { q: S.qs[lastQ()][1], a: val('sec') };
  else return;
  save(); tick();
});
app.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.dataset.form](e.target); wake(); });
addEventListener('hashchange', () => location.reload());

function connect() { Net.open(room, isHost, handlers); }
{
  const [r, h] = location.hash.slice(1).split('.');
  if (/^[a-z0-9]{10}$/.test(r)) {
    room = r; const s = store.get('nadir:' + r);
    if (s) { me = s.me; isHost = s.isHost; dr = s.dr || dr; if (isHost) { S = s.S; if (S) S.all ||= DEFAULT_QS; docs = new Map((s.docs || []).map(d => [d.id, d])); } }
    if (h === 'h') { if (!isHost) { isHost = true; me = null; S = null; } store.set('nadir:last', r); history.replaceState(null, '', '#' + r); }
    connect();
  }
  paint();
}
