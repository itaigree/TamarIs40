// המסכים של המנחה, ואחריהם של האורחים: עורך השאלות, הסימון, ההזמנה, השם, התשובה ועדכונה, הפודיום. ובסוף, קורא מסך ומקלדת. כל קטע הוא חדר נפרד, וכולם רצים במקביל
const assert = require('assert'), { sleep, U, phone, has, live, pts, open, join, ans, tap, next, reveal, mark, seed, run } = require('./lib.cjs');
const eq = assert.strictEqual, foc = p => p.evaluate(() => { const f = document.activeElement; return f.id || f.dataset.act || f.tagName; });
const saved = (p, k = 'nadir:qs') => p.evaluate(k => JSON.parse(localStorage[k]), k), texts = async p => (await saved(p)).all.map(q => q[1]);
const vals = p => p.evaluate(() => [...document.querySelectorAll('.qn textarea')].map(f => f.value));
const note = (p, t) => p.waitForFunction(t => document.querySelector('.saved').innerText === t, t, { timeout: 4000 });
const opened = p => p.evaluate(() => document.getElementById('qs').closest('details').open), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const says = h => live(h, 'next'), NONE = 'צריך לפחות שאלה אחת', RESTORE = 'להחזיר את השאלות המקוריות', UNDO = 'ביטול, להחזיר את השאלות שלי';
const twice = async (p, a, b = a) => { await sleep(750); await p.evaluate(([a, b]) => { document.querySelector(a).click(); document.querySelector(b).click(); }, [a, b]); await sleep(150); }; // נגיעה כפולה, גם כשמה שמתחת לאצבע התחלף
// שדה שנשלח והוא לא טוב: במיקוד, מסומן, וההודעה שלו קשורה אליו ונאמרת
const flaw = async (p, id, by, t) => { await sleep(100); eq(await foc(p), id); assert.deepEqual(await p.evaluate(([id, by]) => { const f = document.getElementById(id), n = document.getElementById(by); return [f.getAttribute('aria-invalid'), f.getAttribute('aria-describedby'), n.innerText, !!(n.closest('[role=alert]') || n.querySelector('[role=alert]')), n.getBoundingClientRect().top - f.getBoundingClientRect().bottom < 24]; }, [id, by]), ['true', by, t, true, true]); };
// קורא מסך: כותרת אחת, ראשונה, ואף רמה לא מדולגת. HEAR אוסף את מה שנאמר מעצמו, ו-key לוחץ במקלדת ובודק שהמיקוד לא נפל לראש הדף
const heads = async (p, t) => { const L = await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => +h.tagName[1])); assert(L[0] === 1 && L.filter(n => n === 1).length === 1 && L.every((n, i) => !i || n - L[i - 1] < 2), p.n + ': ' + L); eq(await p.innerText('h1'), t); };
const HEAR = () => { window.heard = []; addEventListener('DOMContentLoaded', () => { const n = document.getElementById('say'); new MutationObserver(() => n.textContent && heard.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true }); }); };
const heard = async (p, ...L) => { await sleep(700); assert.deepEqual([p.n, ...await p.evaluate(() => heard.splice(0))], [p.n, ...L]); };
const at = p => p.evaluate(() => { const f = document.activeElement; return (f.id || f.dataset.act || f.className || f.tagName) + ':' + (f.value || f.innerText).split('\n')[0]; });
const key = async (p, sel, k = 'Enter') => { await p.focus(sel); await sleep(750); await p.keyboard.press(k); await sleep(120); assert.notEqual(await foc(p), 'BODY', sel); return at(p); };
const DEAD = () => { window.NADIR_BROKERS = ['ws://localhost:9009']; }; // טלפון בלי חיבור
const OLD0 = 'משהו שהיה בכל בית בישראל לפני 30 שנה', NEW0 = 'משחק ששיחקנו בשכונה כשהיינו ילדים';

const T = {
  async 'השאלות נשמרות לבד'() {
    const h = await open(), t = await join(h, 'תמר'), bar = async () => (await h.locator('[data-act=next]').boundingBox()).y; await sleep(300);
    const y = await bar(); await h.click('summary:has-text("שינוי השאלות")'); eq(await h.locator('#qs button:has-text("שמירת")').count(), 0); await note(h, 'השינויים נשמרים לבד');
    await h.fill('#q0', 'מה היה במקרר'); await h.focus('#q1'); await note(h, 'נשמר'); eq((await texts(h))[0], 'מה היה במקרר');
    // סימון, גם של המנחה עצמו, לא סוגר את העורך ולא מוחק מה שעוד לא נשמר
    await h.press('#q1', 'End'); await h.locator('#q1').pressSequentially(' של סבתא'); await note(h, 'השינויים נשמרים לבד'); await h.keyboard.press('Enter'); assert(!(await h.inputValue('#q1')).includes('\n'));
    await mark(h, 'דניאל'); await has(h, 'שאלה סודית'); assert(await opened(h)); eq(await h.inputValue('#q1'), 'חטיף מהילדות של סבתא'); eq((await texts(h))[1], 'חטיף מהילדות של סבתא');
    // שאלה אחרונה חדשה מופיעה בכרטיס הסודי במקום, ומה שהוקלד לשאלה אחרת לא עובר אליה
    await h.fill('#sec', 'הצחוק'); await h.click('button:has-text("בסוד")'); await has(h, 'התשובה הסודית נשמרה'); await h.fill('#q7', 'מה {שם} לוקחת לים'); await h.locator('#q7').blur();
    await h.waitForFunction(() => document.querySelector('.ripe .q')?.innerText === 'מה תמר לוקחת לים'); eq(await h.inputValue('#sec'), ''); assert(await opened(h)); await tap(h, '[data-act=crown]:has-text("תמר")'); await has(t, 'מה תמר לוקחת לים');
    // בלי אף שאלה: מה שנשמר אחרון עדיין בתוקף, ואי אפשר להתחיל
    for (const i of [0, 1, 7]) await h.fill('#q' + i, ''); await h.locator('#q7').blur(); await has(h, NONE); await note(h, 'השינויים נשמרים לבד'); await has(t, 'מה תמר לוקחת לים'); eq((await texts(h))[7], 'מה {שם} לוקחת לים');
    assert(Math.abs(await bar() - y) < 1); await h.click('summary:has-text("שינוי השאלות")'); await next(h); assert(await opened(h)); eq(await foc(h), 'q0'); eq(await h.innerText('.host [role=alert]'), NONE); assert(!(await t.innerText('#app')).includes('מתוך'));
    assert((await h.getAttribute('#q0', 'placeholder')).startsWith('השאלה נמחקה. במקור: ' + OLD0));
    // מה שנכתב ממש לפני ההתחלה, בלי לעזוב את השדה, הוא מה שכולם מקבלים. גם רענון לא מאבד אותו
    await h.fill('#q1', 'משהו מהמכולת'); assert(!(await h.innerText('.host')).includes(NONE)); await h.reload(); await has(h, 'מצטרפים'); eq(await h.inputValue('#q1'), 'משהו מהמכולת');
    await h.click('summary:has-text("שינוי השאלות")'); await h.fill('#q0', 'רגע אחרון'); await next(h); await has(t, 'רגע אחרון'); await has(t, 'שאלה 1 מתוך 2');
  },
  async 'השאלות המקוריות'() {
    const h = await phone('home'), L = () => live(h, 'orig').catch(() => ''); await h.click('summary'); eq(await h.innerText('[data-act=orig]'), RESTORE);
    await h.fill('#q1', 'שלי  '); const was = await vals(h); await h.focus('[data-act=orig]'); await twice(h, '[data-act=orig]'); assert((await vals(h)).every(v => v)); eq(await h.inputValue('#q0'), OLD0); eq(await foc(h), 'orig');
    eq(await L(), UNDO); await tap(h, '[data-act=orig]'); assert.deepEqual(await vals(h), was); eq(await L(), RESTORE);   // נגיעה כפולה לא מבטלת
    for (const w of [320, 390]) { await h.setViewportSize({ width: w, height: 700 }); for (const f of [was.map(() => 'שאלה ארוכה מאוד '.repeat(7).trim()), was.map(() => ''), was]) { // שום שאלה לא נחתכת, גם בדפדפן שלא יודע להגדיל שדה לבד
      for (const i in f) await h.fill('#q' + i, f[i]); for (const c of ['content', 'fixed']) assert(await h.evaluate(c => [...document.querySelectorAll('.qn textarea')].every(f => { f.style.fieldSizing = c; return f.clientHeight >= 60 && f.scrollHeight <= f.clientHeight; }), c), w + c); } eq(await wide(h), 0); }
    // בלי אף שאלה לא פותחים משחק, ואומרים למה
    await h.fill('#hn', 'דניאל'); for (const i of [0, 1, 7]) await h.fill('#q' + i, ''); await h.click('summary'); await h.click('form button:has-text("פתיחת משחק")'); eq(await foc(h), 'q0'); assert(await opened(h));
    eq(await h.innerText('form [role=alert]'), NONE); await h.fill('#q0', 'ש'); eq(await h.innerText('form [role=alert]').catch(() => ''), ''); await tap(h, '[data-act=orig]'); eq(await L(), UNDO);
    await h.click('form button:has-text("פתיחת משחק")'); await has(h, 'מצטרפים'); eq((await texts(h))[0], OLD0); await h.click('summary:has-text("שינוי השאלות")'); eq(await h.locator('[data-act=orig]').count(), 0);
  },
  async 'משחק שני ושלישי בלי לחזור על שאלות'() {
    const QS = [OLD0, 'שאלה שכתבתי', '', 'משהו שאנשים מתחילים להעריך רק אחרי גיל 40', '', '', '', ''], h = await open(0, { qs: QS }), t = await join(h, 'תמר'), again = async () => { await tap(h, '[data-act=ng]'); await h.click('[data-act=again]'); await has(t, 'נכנסת'); };
    await next(h); await next(h); await has(t, OLD0); await reveal(h); await next(h); await has(t, 'שאלה שכתבתי'); await again();     // השאלה השלישית לא נשאלה, אז היא נשארת
    assert.deepEqual(await vals(h), [NEW0, 'שאלה שכתבתי', '', QS[3], '', '', '', '']); assert.deepEqual(await texts(h), QS); assert(await opened(h));
    eq(await live(h, 'again'), 'שאלה 2 כבר הייתה במשחק הקודם. כדאי להחליף.'); assert((await h.locator('[data-live=again]').boundingBox()).y < 400); // ורואים את זה בלי לחפש
    await h.fill('#q1', 'שאלה אחרת'); eq(await h.locator('[data-live=again]').innerText(), ''); await h.reload(); await has(h, 'מצטרפים'); assert(!await opened(h)); assert.deepEqual(await texts(h), [OLD0, 'שאלה אחרת', ...QS.slice(2)]);
    await next(h); await next(h); for (const q of [NEW0, 'שאלה אחרת', QS[3]]) { await has(t, q); await reveal(h); if (q !== QS[3]) await next(h); if (q === 'שאלה אחרת') await next(h); }
    // בפעם השלישית נגמרו השאלות של מקום 1, ובמקום 4 יש עוד אחת. השאלות לא חוזרות להתחלה בלי לומר
    await has(h, 'אפשר להקליד בשמה'); await again(); eq((await vals(h))[0], NEW0); eq((await vals(h))[3], 'משהו שיש בתיק של כל מי שעבר את גיל 40'); assert(await opened(h)); eq(await live(h, 'again'), 'השאלות האלה כבר היו במשחק הקודם: 1, 2. כדאי להחליף.');
  },
  async 'שם שיש בו רק רווחים'() {
    const h = await phone('host'), msg = (p, id) => p.evaluate(id => { const f = document.getElementById(id); return document.activeElement === f && !f.value ? f.validationMessage : ''; }, id), go = 'form button:has-text("פתיחת משחק")';
    await h.fill('#hn', '   '); await h.click(go); eq(await msg(h, 'hn'), 'חסר שם'); await h.fill('#hn', 'דניאל'); await h.fill('#bn', '  '); await h.click(go); eq(await msg(h, 'bn'), 'חסר שם'); await h.fill('#bn', 'תמר'); eq(await h.evaluate(() => document.getElementById('bn').validationMessage), '');
    await h.click(go); await has(h, 'מצטרפים'); const g = await phone('guest', h.url().split('#')[1]); await g.waitForSelector('#jn'); await sleep(400); await g.fill('#jn', '  '); await g.click('button:has-text("נכנסים")'); eq(await msg(g, 'jn'), 'חסר שם');
    await g.locator('#jn').pressSequentially('אמא'); await g.keyboard.press('Enter'); await has(g, 'אמא, נכנסת');
  },
  async 'מי כלת יום ההולדת'() {
    const h = await open(0, { h: 664 }), bar = () => live(h, 'secstat'), bd = async () => (await h.locator('.chip.bd').allInnerTexts()).map(t => t.split('\n')[0]).join();
    eq(await bar(), 'עוד לא סימנת מי כלת יום ההולדת.'); eq(await h.locator('[data-live=secstat] button').count(), 0); const i = await join(h, 'אמא'); await has(h, 'לסמן');
    const y = (await h.locator('[data-act=next]').boundingBox()).y; await tap(h, '[data-act=names]'); eq(await foc(h), 'crown'); await sleep(100);                       // השמות עולים אל מעל הסרגל
    const [p, b] = await Promise.all([h.locator('.people').boundingBox(), h.locator('.host').boundingBox()]); assert(p.y > 0 && p.y + p.height <= b.y, JSON.stringify([p, b]));
    const [t] = await Promise.all([join(h, 'תמר!'), h.waitForFunction(() => { const b = document.querySelector('[data-act=offer]'); b?.click(); return b; })]); await has(h, 'לסמן את תמר! ככלת יום ההולדת?'); eq(await bd(), ''); await seed(h, ['התמר']);  // הכפתור התחלף מתחת לאצבע
    await has(h, 'עוד לא סימנת'); await tap(h, '[aria-label="הוצאת התמר מהמשחק"]'); await tap(h, '[data-act=kick]'); await has(h, 'לסמן את תמר!'); await sleep(750); await h.focus('[data-act=offer]'); await h.keyboard.press('Enter');
    await has(t, 'שאלה סודית'); eq(await bd(), 'תמר!'); eq(await foc(h), 'next'); assert(Math.abs((await h.locator('[data-act=next]').boundingBox()).y - y) < 1);
    // בלי תשובה סודית הסימון זז בנגיעה אחת. כשיש תשובה, קודם שואלים
    await mark(h, 'אמא'); eq(await bd(), 'אמא'); await mark(h, 'תמר!'); eq(await bd(), 'תמר!'); await t.fill('#sec', 'הצחוק'); await t.click('button:has-text("בסוד")'); await has(h, 'כבר כתבה');
    await h.evaluate(() => document.querySelectorAll('[data-act=crown]')[1].id = 'im'); await twice(h, '#im', '[data-act=move]'); await has(h, 'להעביר את הסימון מתמר! לאמא? התשובה הסודית שכבר נכתבה לא תיחשב.'); eq(await foc(h), 'keep'); eq(await bd(), 'תמר!');
    await tap(h, '[data-act=keep]'); eq(await foc(h), 'crown'); eq(await h.evaluate(() => document.activeElement.textContent), 'אמא'); await mark(h, 'תמר!'); await has(h, 'לבטל את הסימון של תמר!? התשובה הסודית שכבר נכתבה לא תיחשב.'); await tap(h, '[data-act=keep]');
    await mark(h, 'אמא'); await tap(h, '[data-act=move]'); await has(i, 'שאלה סודית'); eq(await bd(), 'אמא'); eq(await h.evaluate(() => document.activeElement.textContent), 'אמא'); await mark(h, 'תמר!'); await has(h, 'כבר כתבה');  // ומי שכתבה וחזרה, התשובה שלה איתה
    await next(h); await has(i, 'בכל בית'); await h.click('summary:has-text("המשתתפים")'); await mark(h, 'תמר!'); await has(h, 'לבטל את הסימון של'); await tap(h, '[data-act=move]'); eq(await bd(), '');              // וגם באמצע המשחק
  },
  async 'להזמין ולהציל את המשחק באמצע'() {
    const h = await open(0, { w: 320, init: () => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(Error('no')) } }) }), sum = t => h.click(`summary:has-text("${t}")`);
    const field = () => h.evaluate(() => { const f = document.activeElement, w = f.getBoundingClientRect().width; return { sel: f.value.slice(f.selectionStart, f.selectionEnd), full: w === f.closest('.invite, .stack').getBoundingClientRect().width, cut: f.scrollHeight > f.clientHeight, says: f.labels[0].innerText }; });
    const link = h.url(), check = async (act, want) => { await h.click(`[data-act=${act}]`); await sleep(150); const f = await field(); eq(f.sel, want); assert(f.full && !f.cut); assert(f.says.startsWith('לא הצלחנו להעתיק. לחיצה ארוכה על הקישור, ואז העתקה.')); };
    for (const s of ['.invite .btn', '.invite button']) { const b = await h.locator(s).boundingBox(); eq(b.width, 280); assert(b.height >= 44 && b.height <= 56, s + b.height); } eq(await h.getAttribute('.qr', 'aria-hidden'), 'true');
    await check('copy', link); await sum('נתקע'); await check('copyhost', link + '.h'); const i = await join(h, 'אמא'); await has(h, '2 משתתפים'); eq((await field()).sel, link + '.h'); eq(await h.locator('.invite textarea').inputValue(), link);
    await next(h); await next(h); await has(i, 'בכל בית');
    for (const at of ['שאלה', 'תשובות', 'לוח']) { // בכל אחד מהמסכים של המשחק, סגור
      eq(await h.locator('.manage details[open]').count(), 0); await sum('להזמין'); assert(await h.locator('.manage .qr svg').isVisible()); assert((await h.getAttribute('.manage .btn', 'href')).includes(encodeURIComponent(link))); await sum('נתקע'); await check('copyhost', link + '.h'); await check('copy', link);
      if (at === 'שאלה') { await ans(i, 'שטיח'); await has(h, 'ענו 1 מתוך 2'); eq((await field()).sel, link); await reveal(h); await has(h, 'לשאלה הבאה'); } else if (at === 'תשובות') { await next(h); await reveal(h); await next(h); await has(h, 'לוח התוצאות'); }
    }
    eq(await wide(h), 0);
  },
  async 'לגלות בלי תשובה, ולהוסיף אותה אחר כך'() {
    const h = await open(0, { w: 320, h: 568 }), [t, i, a] = await Promise.all(['תמר', 'אמא', 'אבא'].map(n => join(h, n))), go = '[data-form=typed] button', sure = () => h.locator('.host button.sure').count();
    await mark(h, 'תמר'); await next(h); for (const q of ['בכל בית', 'חטיף']) { await has(i, q); await reveal(h); await next(h); } await next(h); await has(i, 'מאפיין'); await ans(i, 'הצחוק'); await ans(a, 'עקשנות'); await ans(h, 'צחוק גדול'); await next(h); if (!await h.locator('#ts').count()) await next(h);
    await has(h, 'אפשר להקליד בשמה'); assert(!(await h.innerText('.host')).includes('הקישו על תשובות')); eq(await h.evaluate(() => getComputedStyle(document.getElementById('ts')).backgroundColor), 'rgb(255, 255, 255)');
    await twice(h, go); eq(await says(h), 'לגלות בלי תשובה?'); eq(await sure(), 1); eq(await h.locator('#ts').count(), 1); await h.fill('#ts', 'ה'); eq(await says(h), 'חשיפה'); eq(await sure(), 0); await h.fill('#ts', '');
    await tap(h, go); await sleep(5200); eq(await says(h), 'חשיפה'); await tap(h, go); await tap(h, go); await has(i, 'נשארה סודית'); await has(h, 'להוסיף את התשובה הסודית'); await pts(i, 5);
    // גם אחרי רענון. מאחדים בינתיים, וההתאמה נמצאת בתוך האיחוד
    await h.reload(); await sleep(750); await h.click('.a:has-text("הצחוק")'); await h.click('.a:has-text("צחוק גדול")'); await tap(h, '[data-act=merge]'); await pts(i, 3); await tap(h, '[data-act=addsec]'); eq(await foc(h), 'ts'); await has(i, 'נשארה סודית');
    await h.locator('#ts').pressSequentially('צחוק!'); await sleep(750); await h.keyboard.press('Enter'); await pts(i, 10); await pts(h, 10); await pts(a, 5); await has(t, 'ניחשו בדיוק'); eq(await h.locator('[data-act=addsec]').count(), 0); eq(await says(h), 'לתוצאות הסופיות'); eq(await wide(h), 0);
  },
  async 'שנים עשר אנשים בטלפון קטן'() {
    const N = ['תמר', 'אמא', 'אבא', 'Christopher Wood', 'רותי', 'סבתא רבקה', 'דודה מרים', 'יונתן', 'נועה כהן', 'שירה', 'אלכסנדרה'], h = await open(0, { w: 320, h: 568, qs: null }), miss = () => live(h, 'miss').then(t => t.trim());
    const clear = async () => { const [s, b] = await Promise.all([h.locator('[data-form=answer] button').boundingBox(), h.locator('.host').boundingBox()]); assert(s.y + s.height <= b.y, `${s.y + s.height} > ${b.y}`); };
    await seed(h, N, { phase: 'ask', q: 0 }); eq(await miss(), 'מחכים ל־12 אנשים'); await clear(); await seed(h, N, { q: 7 }); await clear(); eq(await h.innerText('[data-live=who]').catch(() => ''), '');
    await seed(h, N, {}, { 'אמא': 'שטיח', 'אבא': 'שטיח' }); eq(await miss(), 'מחכים ל־10 אנשים'); await clear(); await h.click('summary:has-text("המשתתפים")'); assert((await live(h, 'who')).startsWith('עוד לא ענו: דניאל, תמר, Christopher Wood, רותי')); eq(await wide(h), 0);
    await seed(h, N, {}, Object.fromEntries(N.slice(0, 7).map(n => [n, 'שטיח']))); eq(await miss(), 'מחכים ל־5 אנשים'); await seed(h, N, {}, { 'יונתן': 'שטיח' }); eq(await miss(), 'מחכים ל: דניאל, נועה כהן, שירה, אלכסנדרה');
    await seed(h, N, { q: 3, secs: 1 }, { 'אמא': 'קפה' }); await has(h, 'הזמן נגמר. עוד לא ענו: 11 אנשים.'); await tap(h, '[data-act=skip]'); assert(await h.locator('.host .chip').count() === 11);
  },
  async 'מה שבמיקוד לא מאחורי הסרגל'() {
    const h = await open(0, { h: 844 }), P = await Promise.all(['תמר', 'אמא'].map(n => join(h, n)));
    const walk = async key => { const seen = new Set(); await h.evaluate(k => { document.activeElement.blur(); scrollTo(0, k === 'Tab' ? 0 : 1e6); }, key);
      for (let n = 0; n < 40; n++) { await h.keyboard.press(key); const r = await h.evaluate(() => { const f = document.activeElement, r = f.getBoundingClientRect(), b = document.querySelector('.host'); return f === document.body ? null : { n: (f.ariaLabel || '') + f.textContent + f.id, own: b.contains(f), ok: r.bottom <= b.getBoundingClientRect().top && r.top >= 0 }; }); if (!r || seen.has(r.n)) break; seen.add(r.n); assert(r.own || r.ok, key + ' ' + r.n); } return seen; };
    await sleep(300); for (const k of ['Tab', 'Shift+Tab']) assert((await walk(k)).has('משחק חדש'), k); const pad = () => h.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) - document.querySelector('.host').offsetHeight); eq(await pad(), 16);
    await next(h); await next(h); for (const p of [h, ...P]) await ans(p, p.n); await h.setViewportSize({ width: 390, height: 560 }); await next(h); await has(h, 'לשאלה הבאה'); await sleep(200); assert((await walk('Tab')).size > 6); eq(await pad(), 16); await h.click('.a'); await sleep(100); eq(await pad(), 16);
  },
  async 'חזרה למשחק מדף הבית'() {
    const h = await open(), i = await join(h, 'אמא'), id = h.id, home = async t => { await h.goto('about:blank'); await h.goto('http://localhost:9000/'); eq(await h.innerText('[data-act=resume]'), t); await h.click('[data-act=resume]'); await h.waitForSelector('.band, .end'); eq(h.url().split('#')[1], id); };
    await home('חזרה למשחק שפתחת'); await next(h); await next(h); await has(i, 'בכל בית'); await home('חזרה למשחק (שאלה 1 מתוך 3)'); for (const q of ['בכל בית', 'חטיף']) { await has(i, q); await reveal(h); await next(h); } await home('חזרה למשחק (שאלה 2 מתוך 3)');
    await next(h); await has(i, 'מאפיין'); await reveal(h); await tap(h, '[data-form=typed] button'); await tap(h, '[data-form=typed] button'); await next(h); await has(i, 'אלופי'); await home('לתוצאות המשחק האחרון');
  },
  async 'הלובי של האורחים, ושינוי השם'() {
    const h = await open(), i = await join(h, 'אמא', { w: 320 }), a = await join(h, 'אבא'), save = 'button:has-text("שמירה")', chips = p => p.locator('[data-live=chips] .chip').allInnerTexts();
    for (const t of ['נדיר', 'מצוי', 'שכיח', 'כמו כלת יום ההולדת']) assert((await i.innerText('.key')).includes(t)); eq(await h.locator('.key').count(), 0);
    // שם של מישהו אחר: ההודעה נאמרת, קשורה לשדה, ובלי "זה אני". היא יורדת כשמתחילים לתקן
    await i.click('[data-act=rename]'); eq(await foc(i), 'rn'); eq(await i.inputValue('#rn'), 'אמא'); await i.fill('#rn', 'אבא!'); await i.focus(save); await i.keyboard.press('Enter'); await flaw(i, 'rn', 'taken', 'כבר יש במשחק אבא. אם זה מישהו אחר, הוסיפו אות או שם משפחה.');
    eq(await i.locator('[data-act=takeover]').count(), 0); await i.keyboard.press('End'); await i.keyboard.type('ב'); eq(await i.locator('#taken').count(), 0); eq(await i.getAttribute('#rn', 'aria-invalid'), null); eq(await wide(i), 0);
    await i.click('[data-act=unname]'); eq(await foc(i), 'rename'); await has(i, 'אמא, נכנסת!'); eq((await chips(h)).length, 3);
    // סימון ככלת יום ההולדת באמצע ההקלדה לא מוחק את השם. והסימון, הסוד והמקום ברשימה נשארים אחרי השינוי
    await i.click('[data-act=rename]'); await i.fill('#rn', 'תמ'); await mark(h, 'אמא'); await has(i, 'שאלה סודית'); eq(await foc(i), 'rn'); await i.keyboard.type('ר'); await i.fill('#sec', 'הצחוק'); await i.click('[data-form=secret] button'); await has(h, 'אמא כבר כתבה'); eq(await i.inputValue('#rn'), 'תמר');
    await i.press('#rn', 'Enter'); await has(i, 'תמר, נכנסת!'); await has(h, 'תמר כבר כתבה'); await has(a, 'תמר'); eq((await chips(a)).join(), 'דניאל,תמר,אבא'); eq(await a.innerText('.chip.bd'), 'תמר'); eq(await i.inputValue('#sec'), 'הצחוק'); await i.reload(); await has(i, 'תמר, נכנסת!');
    // המשחק התחיל באמצע: השאלה עולה והשם הקודם נשאר. בכניסה, אותה הודעה, ואפשר גם לומר שזה אני
    await a.click('[data-act=rename]'); await a.fill('#rn', 'סבא'); await next(h); await has(a, 'בכל בית'); eq(await a.locator('#rn').count(), 0); await ans(a, 'שטיח'); const n = await phone('n', h.id); await n.waitForSelector('#jn'); await sleep(400);
    await n.fill('#jn', 'אבא'); await n.press('#jn', 'Enter'); await flaw(n, 'jn', 'taken', 'כבר יש במשחק אבא. אם זה מישהו אחר, הוסיפו אות או שם משפחה.'); eq(await n.locator('[data-act=takeover]').count(), 1); await n.fill('#jn', 'סבא'); eq(await n.locator('[data-act=takeover]').count(), 0); await n.press('#jn', 'Enter'); await has(n, 'בכל בית');
  },
  async 'אורך התשובה, תשובה ריקה, ועדכון'() {
    const h = await open(4, { w: 320 }), i = await join(h, 'אמא', { w: 320, h: 568 }), left = p => p.innerText('#ansn'), send = '[data-form=answer] button', at = p => p.evaluate(() => document.querySelector('[data-form=answer] button').getBoundingClientRect().y), LONG = 'משהו ארוך '.repeat(6);
    await next(h); await next(h); await has(i, 'בכל בית'); eq(await i.innerText('label[for=ans]'), 'תשובה שאף אחד אחר לא יכתוב'); await i.click(send); await flaw(i, 'ans', 'ansn', 'עוד לא כתבת תשובה');
    await i.keyboard.type('ש'); eq(await left(i), ''); for (const [n, t] of [[49, ''], [50, 'נשארו 10 תווים'], [58, 'נשארו 2 תווים'], [59, 'נשאר תו אחד'], [60, 'הגעת לאורך המרבי']]) { await i.fill('#ans', LONG.slice(0, n)); eq(await left(i), t); } eq(await i.locator('#ansn [role], #ansn[role]').count(), 0);
    // הזמן נגמר, והשדה ריק: הודעה אחת בכל רגע
    await i.fill('#ans', ' '); await has(i, 'אפשר עדיין לענות', 6000); await i.press('#ans', 'Enter'); await flaw(i, 'ans', 'ansn', 'עוד לא כתבת תשובה'); eq(await i.innerText('#late'), ''); await i.keyboard.type('שט'); eq(await left(i), ''); await has(i, 'מה שכתוב כאן יישלח לבד');
    await i.fill('#ans', LONG.slice(0, 59) + 'ץ'); await sleep(750); await i.click(send); await has(i, 'התקבלה'); eq(await wide(i), 0); await sleep(750);
    // עדכון: התשובה הקודמת נחשבת, ביטול חוזר אליה ומוחק את הטיוטה, ונגיעה כפולה לא סוגרת את מה שנפתח
    await twice(i, '[data-act=edit]', send); await has(i, 'התשובה הקודמת עדיין נחשבת: ' + LONG.slice(0, 59) + 'ץ'); eq(await i.innerText(send), 'עדכון התשובה'); eq(await left(i), 'הגעת לאורך המרבי'); eq(await wide(i), 0); await i.fill('#ans', 'וילון'); await tap(i, '[data-act=cancel]');
    eq(await foc(i), 'edit'); await sleep(750); await i.click('[data-act=edit]'); assert((await i.inputValue('#ans')).endsWith('ץ')); await i.fill('#ans', ''); await i.press('#ans', 'Enter'); await flaw(i, 'ans', 'ansn', 'עוד לא כתבת תשובה חדשה'); await ans(i, 'מזגן'); eq(await live(i, 'said'), 'מזגן'); await has(h, 'ענו 1 מתוך 2');
    await i.click('[data-act=edit]'); await i.fill('#ans', 'שטיח'); await ans(h, 'מזגן'); await reveal(h); await pts(i, 3); await has(i, 'מצוי. אותה תשובה כמו דניאל'); eq(await i.locator('.mine small').count(), 0);
    // נגיעה כפולה על השליחה של המנחה לא פותחת את התשובה מחדש
    await next(h); await has(h, 'חטיף'); await h.fill('#ans', 'במבה'); await twice(h, send, '[data-act=edit]'); await has(h, 'התשובה התקבלה'); eq(await h.locator('#ans').count(), 0);
  },
  async 'התשובה הסודית, מהלובי עד הסוף'() {
    const h = await open(), [t, i] = await Promise.all([join(h, 'תמר', { w: 320 }), join(h, 'אמא')]), go = '[data-form=secret] button'; await mark(h, 'תמר'); await has(t, 'שאלה סודית'); assert(!(await t.innerText('.ripe')).includes('„')); eq(await t.innerText('.ripe .q'), 'דבר שהכי מאפיין את תמר');
    assert((await t.evaluate(() => getComputedStyle(document.querySelector('.ripe .q')).fontFamily)).includes('David Libre')); await t.click(go); await flaw(t, 'sec', 'secn', 'עוד לא כתבת תשובה');
    eq(await t.evaluate(() => { const c = getComputedStyle(document.activeElement); return [c.outlineStyle, c.outlineWidth, c.outlineColor, c.outlineOffset].join(' '); }), 'solid 3px rgb(255, 255, 255) 3px');
    await t.fill('#sec', 'הצחוק'); eq(await t.innerText(go), 'שמירה בסוד'); await t.focus(go); await t.keyboard.press('Enter'); await t.waitForFunction(() => document.activeElement.innerText === 'עדכון התשובה'); await has(t, 'התשובה הסודית נשמרה.');
    // בלי תשובה: השדה פתוח מתחת להסבר. אחרי שמירה: כמו כל תשובה שנשלחה
    await next(h); for (const q of ['בכל בית', 'חטיף']) { await has(i, q); await ans(i, q); await reveal(h); await next(h); } await next(h); await has(i, 'מאפיין'); eq(await i.innerText('label[for=ans]'), 'הניחוש שלך: מה תמר כתבה?'); eq(await live(t, 'ok'), 'התשובה הסודית נשמרה'); eq(await live(t, 'said'), 'הצחוק');
    const says = async () => (await t.innerText('#app')).split('דבר שהכי מאפיין את תמר'); eq((await says()).length, 2); await has(t, 'עכשיו כולם מנסים לנחש מה כתבת.'); eq(await t.locator('#sec').count(), 0); await twice(t, '[data-act=edit]', '[data-act=cancel]'); await has(t, 'התשובה הקודמת עדיין נחשבת: הצחוק'); eq((await says()).length, 2);
    await t.fill('#sec', 'משהו'); await tap(t, '[data-act=cancel]'); eq(await live(t, 'said'), 'הצחוק'); await tap(t, '[data-act=edit]'); eq(await t.inputValue('#sec'), 'הצחוק'); await t.fill('#sec', 'צחוק'); await t.press('#sec', 'Enter'); await has(t, 'התשובה הסודית נשמרה'); eq(await live(t, 'said'), 'צחוק'); eq(await wide(t), 0);
    await ans(i, 'הצחוק'); await ans(h, 'x'); await next(h); await next(h); await pts(i, 20); await has(t, '1\nניחשו בדיוק מה שכתבת'); await next(h); await tap(h, '[data-act=ng]'); await h.click('[data-act=again]'); await has(t, 'שאלה סודית');
    // משחק שני, בלי תשובה סודית: הכרטיס אומר מה קורה, והתוצאה לא סופרת ניחושים
    await next(h); for (const q of ['בכל בית', 'חטיף']) { await has(i, q); await reveal(h); await next(h); } await next(h); await has(t, 'עכשיו כולם מנסים לנחש מה תהיה התשובה שלך. מי שיכתוב בדיוק אותו דבר יקבל 10 נקודות.'); assert(!(await t.innerText('#app')).includes('שאלה סודית')); await t.click(go); await flaw(t, 'sec', 'secn', 'עוד לא כתבת תשובה');
    await reveal(h); await has(t, 'הפעם כולם ניסו לנחש אותך.'); await tap(h, '[data-form=typed] button'); await tap(h, '[data-form=typed] button'); await has(t, 'נשארה סודית'); eq(await live(t, 'mine'), 'הפעם לא כתבת תשובה סודית.');
  },
  async 'קישור לא שלם, וקישור בלי משחק'() {
    const code = 'abcdefghjk', no = 'לא מצאנו משחק פעיל בקישור הזה.', [bad, home, i, j, k, off, h] = await Promise.all([phone('bad', 'abcdefgh'), phone('home'), phone('אמא', code), phone('j', code), phone('דני', code), phone('off', code, { init: DEAD }), open()]), name = async p => { await p.waitForSelector('#jn'); await p.fill('#jn', p.n); await p.press('#jn', 'Enter'); await has(p, 'מתחברים למשחק'); };
    eq(await bad.innerText('[role=alert].err'), 'הקישור לא שלם. בקשו מהמנחה לשלוח אותו שוב.'); assert(!(await bad.innerText('#app')).includes('הוזמנת')); await has(home, 'הוזמנת למשחק? פותחים את הקישור או סורקים את הקוד מהטלפון של המנחה.'); assert(!(await home.innerText('#app')).includes('לא שלם'));
    await Promise.all([name(i), name(k), name(off)]); const at = await Promise.all([[i, no + ' אם המנחה יפתח אותו, תיכנסו לבד.'], [j, no]].map(([p, t]) => has(p, t, 40000).then(() => p.evaluate(() => performance.now())))); assert(at.every(t => t > 30000), String(at)); await has(off, 'מתחברים למשחק'); eq(await off.locator('[data-act=retry]').count(), 0); await k.click('[data-act=home]'); await has(k, 'הוזמנת למשחק?'); eq(k.url(), U); await k.close();
    await i.focus('[data-act=retry]'); await i.keyboard.press('Enter'); await has(i, 'מתחברים למשחק'); eq(await foc(i), 'retry'); await sleep(1500);
    // המשחק הופיע: נכנסים לבד
    await h.evaluate(([a, b]) => { localStorage['nadir:' + b] = localStorage['nadir:' + a]; }, [h.id, code]); await h.goto('about:blank'); await h.goto(U + '#' + code); await has(i, 'אמא, נכנסת!'); await has(h, '3 משתתפים'); await j.waitForFunction(() => !document.querySelector('[data-act=home]')); await j.fill('#jn', 'אבא'); await j.press('#jn', 'Enter'); await has(j, 'אבא, נכנסת!');
  },
  async 'הנקודות שהשתנו, והשורה שלי'() {
    const h = await open(), [i, a, d] = await Promise.all([join(h, 'אמא'), join(h, 'אבא', { still: 1 }), join(h, 'דני')]), moved = p => p.evaluate(() => window.moves); for (const p of [i, a]) await p.evaluate(() => { window.moves = 0; addEventListener('animationstart', e => window.moves += e.animationName === 'moved'); });
    await next(h); await next(h); await has(i, 'בכל בית'); await ans(i, 'שטיח'); await ans(a, 'מרבד'); await ans(d, 'שטיח!'); await reveal(h); await pts(i, 3); await has(i, 'מצוי. אותה תשובה כמו דני'); assert(/^תשובות דומות אוחדו: (שטיח \/ שטיח!|שטיח! \/ שטיח)$/.test(await i.innerText('.mine small'))); eq(await a.locator('.mine small').count(), 0); eq(await moved(i), 0);
    await sleep(750); await h.click('.a:has-text("שטיח")'); await h.click('.a:has-text("מרבד")'); await tap(h, '[data-act=merge]'); await pts(i, 1); await has(a, 'תשובות דומות אוחדו: '); eq((await a.innerText('.mine small')).split(': ')[1].split(' / ').sort().join(), 'מרבד,שטיח,שטיח!'); await sleep(900); eq(await moved(i), 1); eq(await moved(a), 0);
    await tap(h, '.a:has-text("שטיח")'); await tap(h, '[data-act=split]'); await pts(a, 5); eq(await a.locator('.mine small').count(), 0); await sleep(3500); eq(await moved(i), 2);                     // פעימות של המנחה לא מזיזות שוב
    await next(h); await has(i, 'חטיף'); await ans(i, 'במבה'); await reveal(h); await next(h); await has(i, 'לוח התוצאות'); for (const p of [h, i]) { const m = p.locator('[aria-current=true]'); eq(await m.count(), 1); eq((await m.innerText()).replace(/\s+/g, ' '), p === h ? '4 דניאל זה אני 0' : '1 אמא זה אני 8'); eq(await m.evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(230, 239, 223)'); }
  },
  async 'הפודיום'() {
    const C = [[{ דניאל: 3, אמא: 3, אבא: 2, תמר: 1 }, 'דניאל אמא|אבא|4 תמר'], [{ דניאל: 2, 'Christopher Wood': 3, אלכסנדרה: 3, תמר: 3, אמא: 1, אבא: 0 }, 'אלכסנדרה תמר Christopher Wood|4 דניאל 5 אמא 6 אבא'], [{ דניאל: 3, אמא: 3, אבא: 3, תמר: 3, 'סבתא רבקה': 3, 'דודה מרים': 3, רותי: 1 }, 'אבא אמא דודה מרים דניאל סבתא רבקה תמר|7 רותי'],
      [{ 'Montgomery Wells': 3, 'אלכסנדרה הגדולה': 2, Bartholomew: 2, דניאל: 1, אמא: 1, אבא: 0 }, 'Montgomery Wells|אלכסנדרה הגדולה Bartholomew|4 אמא 4 דניאל 6 אבא'], [{ Winthrop: 3, דניאל: 2, אמא: 1, אבא: 0 }, 'Winthrop|דניאל|אמא|4 אבא'], [{ דניאל: 0, אמא: 0 }, '1 אמא 1 דניאל']];
    await Promise.all([[320, C.slice(0, 3)], [320, C.slice(3)], [390, C.slice(3)]].map(async ([w, L]) => {
      const h = await open(0, { w, h: 700 }), words = t => t.match(/[א-תA-Za-z ]+/g).map(x => x.trim()).filter(Boolean);
      for (const [P, want] of L) { await h.evaluate(k => { const r = JSON.parse(localStorage[k]); r.docs = [r.me]; localStorage[k] = JSON.stringify(r); }, 'nadir:' + h.id); await seed(h, Object.keys(P));
        await h.evaluate(([P, k]) => { const r = JSON.parse(localStorage[k]); Object.assign(r.S, { phase: 'end', q: 2, sec: 'x', A: [0, 1, 2].map(q => r.docs.filter(d => P[d.name] > q).map(d => [d.id, d.name + q, d.name + q])) }); localStorage[k] = JSON.stringify(r); }, [P, 'nadir:' + h.id]); await h.reload(); await h.waitForSelector('.hero.end');
        const got = await h.evaluate(() => [...[...document.querySelectorAll('.podium div')].map(d => [...d.querySelectorAll('strong')].map(s => s.textContent).join(' ')), [...document.querySelectorAll('.rank li')].map(l => l.querySelector('em').textContent + ' ' + l.querySelector('span').firstChild.textContent.trim()).join(' ')].filter(Boolean).join('|'));
        const sort = t => t.split('|').map(x => x.split(' ').sort().join(' ')).join('|'); eq(sort(got), sort(want)); const me = h.locator('[aria-current=true]'); eq(await me.count(), 1); assert((await me.innerText()).includes('זה אני')); eq(await wide(h), 0);
        // שום מילה בשם לא נשברת, והשם הגדול הוא של מנצח יחיד עם שם קצר
        const cut = await h.evaluate(() => [...document.querySelectorAll('.podium strong')].flatMap(s => [...s.textContent.matchAll(/\S+/g)].filter(m => { const r = document.createRange(); r.setStart(s.firstChild, m.index); r.setEnd(s.firstChild, m.index + m[0].length); return new Set([...r.getClientRects()].map(x => x.y)).size > 1; }).map(String))); assert.deepEqual(cut, []);
        const big = await h.evaluate(() => { const s = document.querySelector('.g1 strong'); return s && parseFloat(getComputedStyle(s).fontSize); }), one = want.startsWith('Montgomery') ? 40 : want.startsWith('Winthrop') ? 68 : 0; if (one) assert(big <= one && big > one * .8, `${want} ${big}`); else if (big) assert(big <= 40);
        if (big) assert((await live(h, 'rare')).includes('הכי הרבה במשחק: ')); else await has(h, 'הפעם אף אחד לא קיבל נקודות.'); }
    }));
  },
  async 'המסך הראשון, והודעת החיבור'() {
    for (const [w, hh, s] of [[390, 844, 'form>button'], [1280, 800, '#hn'], [390, 664, '#hn'], [320, 568, '#hn']]) { const p = await phone('home', '', { w, h: hh, qs: null }), b = await p.locator(s).boundingBox(); assert(b.y + b.height <= hh, `${w}x${hh} ${b.y + b.height}`); eq(await wide(p), 0);
      const g = await p.evaluate(() => { const t = document.querySelector('.logo').getBoundingClientRect(); return [...document.querySelectorAll('.palm path')].some(x => { const r = x.getBoundingClientRect(); return r.width && r.left < t.right && r.right > t.left && r.bottom > t.top + 40 && r.top < t.bottom && r.width > 60 && r.left > t.left; }); }); eq(g, false); }
    const j = await phone('j', 'abcdefghjk'); assert((await j.locator('.hero').boundingBox()).height > 400);                                         // בדף הכניסה העץ נשאר שלם
    const h = await open(0, { init: DEAD, h: 664 }), top = () => h.evaluate(() => { const n = document.getElementById('net').getBoundingClientRect(), a = document.getElementById('app').getBoundingClientRect(), b = document.querySelector('.host').getBoundingClientRect(); return [n.top, a.top - n.bottom, innerHeight - b.bottom].map(Math.round); });
    await h.waitForSelector('#net:not([hidden])'); await h.evaluate(() => scrollTo(0, 0)); assert.deepEqual(await top(), [0, 0, 0]); await h.evaluate(() => scrollTo(0, 1e6)); const [n, , b] = await top(); assert.deepEqual([n, b], [0, 0]); eq(await wide(h), 0);
    await mark(h, 'דניאל'); await has(h, 'שאלה סודית'); await h.fill('#sec', 'הצחוק'); await h.press('#sec', 'Enter'); await sleep(100); assert.deepEqual(await h.evaluate(() => { const f = document.activeElement, r = f.getBoundingClientRect(); return [f.innerText, r.bottom <= document.querySelector('.host').getBoundingClientRect().top]; }), ['עדכון התשובה', true]);
    await next(h); await next(h); await has(h, 'שאלה 1 מתוך 3'); await h.evaluate(() => scrollTo(0, 0)); assert.deepEqual((await top()).slice(0, 2), [0, 0]);
  },
  async 'כותרת אחת לכל מסך'() {
    const home = await phone('home'), h = await open(0, { qs: null }), i = await join(h, 'אמא'), a = await phone('אבא', h.id), w = await phone('w', 'abcdefghjm'), Q = 'משהו שהיה בכל בית בישראל לפני 30 שנה'; await heads(home, 'נדיר'); await heads(a, 'נדיר');
    await w.fill('#jn', 'סבתא'); await w.press('#jn', 'Enter'); await has(w, 'שלום'); await heads(w, 'שלום סבתא'); await heads(i, 'אמא, נכנסת!'); await mark(h, 'אמא'); await has(i, 'שאלה סודית'); await heads(i, 'אמא, נכנסת!'); await mark(h, 'דניאל'); await has(h, 'שאלה סודית');
    await tap(h, '[data-act=ng]'); await heads(h, 'מזמינים את כולם'); eq(await foc(h), 'ng'); eq(await h.locator('[role=group]:has([data-act=ng])').getAttribute('aria-labelledby'), 'newq'); await tap(h, '[data-act=ng]');
    await next(h); await has(i, Q); await heads(i, Q); await ans(i, 'פטיפון'); await heads(i, Q); await reveal(h); await has(i, 'רק לך'); await heads(i, Q); await heads(h, Q);
    const A = Array(8).fill([[(await saved(i, 'nadir:' + h.id)).me.id, 'רדיו', 'רדיו']]); await seed(h, [], { phase: 'board', q: 2, v: Date.now(), A: A.slice(0, 3) }); await has(i, 'לוח התוצאות'); await heads(i, 'לוח התוצאות'); await heads(h, 'לוח התוצאות');
    await seed(h, [], { phase: 'show', q: 7, v: Date.now(), sec: 'הצחוק', A }); await has(i, 'התשובה הסודית של תמר'); await heads(i, 'דבר שהכי מאפיין את תמר, אבל לא כולם היו חושבים עליו'); await next(h);
    await has(i, 'אלופי'); await heads(i, 'אלופי הנדירות'); await heads(h, 'אלופי הנדירות'); await tap(h, '[data-act=ng]'); await heads(h, 'אלופי הנדירות'); await tap(h, '[data-act=again]'); await has(i, 'נכנסת'); eq(await foc(i), 'H1'); eq(await foc(h), 'H1'); eq(await h.evaluate(() => scrollY), 0);
    // במסך בלי פס ירוק הכותרת היא שם המשחק, אז היא מושכת איתה את מה שקרה
    await tap(h, '[data-act=x]'); await tap(h, '[data-act=kick]'); await has(i, 'הוציאו'); await heads(i, 'נדיר'); const why = p => p.evaluate(() => document.activeElement.tagName + ' ' + document.getElementById(document.activeElement.getAttribute('aria-describedby')).innerText); assert((await why(i)).startsWith('H1 הוציאו אותך'));
    await a.fill('#jn', 'אבא'); await a.press('#jn', 'Enter'); await has(a, 'נכנסת'); await tap(h, '[data-act=ng]'); await tap(h, '[data-act=new]'); await has(a, 'נסגר'); await heads(a, 'נדיר'); assert((await why(a)).startsWith('H1 המשחק הזה נסגר'));
  },
  async 'המיקוד עובר עם המסך'() {
    const h = await phone('host'), slow = () => { const f = crypto.subtle.importKey.bind(crypto.subtle); crypto.subtle.importKey = (...a) => new Promise(r => setTimeout(r, 1800)).then(() => f(...a)); };
    eq(await foc(h), 'BODY'); await h.fill('#hn', 'דניאל'); await h.fill('#bn', 'שירה'); await h.press('#bn', 'Enter'); await has(h, 'מצטרפים'); eq(await foc(h), 'H1'); h.id = h.url().split('#')[1];
    // המשחק מגיע באמצע הקלדת השם, והדף מצויר שוב כי השם של כלת יום ההולדת אחר
    const g = await phone('slow', h.id, { init: slow }); eq(await foc(g), 'BODY'); await g.locator('#jn').pressSequentially('שיה'); await g.keyboard.press('ArrowRight'); await g.waitForFunction(() => !document.querySelector('.latin')); eq(await foc(g), 'jn'); await g.keyboard.type('ר'); eq(await g.inputValue('#jn'), 'שירה'); await g.keyboard.press('Enter');
    await has(g, 'נכנסת'); eq(await at(g), 'H1:שירה, נכנסת!'); await mark(h, 'שירה'); await has(g, 'שאלה סודית'); eq(await at(g), 'H2:שאלה סודית, רק בשבילך'); await mark(h, 'שירה'); await g.waitForFunction(() => !document.querySelector('#sec')); eq(await foc(g), 'H1');
    const i = await join(h, 'אמא'); await next(h); await next(h); await has(i, 'מתוך'); eq(await foc(h), 'H1'); eq(await at(i), 'q:משהו שהיה בכל בית'); eq(await i.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + scrollY), 'none0');
    await i.keyboard.press('Tab'); eq(await foc(i), 'ans'); await i.keyboard.type('פטיפון'); await i.keyboard.press('Enter'); await has(i, 'התקבלה'); const sent = () => i.evaluate(() => { const f = document.activeElement; return [f.className, document.getElementById(f.getAttribute('aria-labelledby')).innerText, getComputedStyle(f).outlineStyle]; }); assert.deepEqual(await sent(), ['sent', 'פטיפון', 'none']);
    eq(await key(i, '[data-act=edit]'), 'ans:פטיפון'); await i.keyboard.type(' ישן'); eq(await i.inputValue('#ans'), 'פטיפון ישן'); await i.focus('[data-act=cancel]'); await sleep(750); for (const _ of 'מוחזק') { await i.keyboard.down('Enter'); await sleep(40); } await i.keyboard.up('Enter'); eq(await at(i), 'edit:שינוי התשובה'); await key(i, '[data-act=edit]'); await i.keyboard.type('ים'); await i.keyboard.press('Enter'); await has(i, 'התקבלה'); assert.deepEqual(await sent(), ['sent', 'פטיפוןים', 'none']);
    // רענון: אצל המנחה הדף מתחיל מההתחלה, ואצל אורח השאלה היא מסך חדש
    await h.reload(); await has(h, 'מתוך'); eq(await foc(h), 'BODY'); await i.reload(); await has(i, 'מתוך'); eq(await foc(i), 'H1'); await i.focus('[data-act=edit]'); await reveal(h); await has(i, 'רק לך'); eq(await foc(i), 'H1'); eq(await foc(h), 'H1');
    // התור שלה: השאלה האחרונה, אותו סדר
    await h.click('summary:has-text("המשתתפים")'); await mark(h, 'שירה'); await next(h); await reveal(h); await next(h); await next(h); await has(g, 'מאפיין'); eq(await foc(g), 'H1'); await g.fill('#sec', 'הצחוק'); await g.press('#sec', 'Enter'); await has(g, 'נשמרה'); eq((await at(g)).split(':')[0], 'sent'); eq(await key(g, '[data-act=edit]'), 'sec:הצחוק'); eq(await key(g, '[data-act=cancel]'), 'edit:שינוי התשובה');
  },
  async 'מה שקורא מסך אומר'() {
    const o = { init: HEAR }, h = await open(0, o), [t, i, a] = await Promise.all(['תמר', 'אמא', 'אבא'].map(n => join(h, n, o))), alone = 'נדיר! 5 נקודות. רק לך זה עלה לראש.', GOT = 'התשובה התקבלה', SEC = 'התשובה הסודית של תמר: הצחוק.';
    await mark(h, 'תמר'); await has(t, 'שאלה סודית'); await t.fill('#sec', 'הצחוק'); await t.press('#sec', 'Enter'); await heard(t, 'התשובה הסודית נשמרה.'); await next(h); await has(i, 'מתוך'); await heard(i);
    await ans(i, 'פטיפון'); await heard(i, GOT); await ans(h, 'רדיו'); await heard(h, GOT); await ans(a, 'הפטיפון של סבא'); await heard(i); await tap(i, '[data-act=edit]'); await ans(i, 'פטיפון ישן'); await heard(i, GOT); await heard(a, GOT);
    await reveal(h); await has(i, 'רק לך'); await heard(i, alone); await heard(h, alone); await heard(t, 'לא שלחת תשובה בשאלה הזו.'); await heard(a, alone);
    await h.click('[data-act=pick]:has-text("ישן")'); await h.click('[data-act=pick]:has-text("סבא")'); await tap(h, '[data-act=merge]'); await heard(i, 'מצוי. 3 נקודות. אותה תשובה כמו אבא. תשובות דומות אוחדו: ' + (await i.innerText('.mine small')).split(': ')[1]); await heard(h);
    await tap(h, '[data-act=pick]:has-text("ישן")'); await tap(h, '[data-act=bad]'); await heard(a, 'מצוי. 3 נקודות. אותה תשובה כמו אמא. תשובות דומות אוחדו: ' + (await a.innerText('.mine small')).split(': ')[1], 'התשובה נפסלה. 0 נקודות. תשובות דומות אוחדו: ' + (await a.innerText('.mine small')).split(': ')[1]);
    await next(h); await has(i, 'חטיף'); await i.evaluate(() => heard.splice(0)); await heard(i); eq(await i.evaluate(() => document.getElementById('say').textContent), ''); await reveal(h); await heard(i, 'לא שלחת תשובה בשאלה הזו.');
    // התשובה הסודית מתגלה: היא נאמרת, והתוצאה שלי רק אם היא השתנתה
    await next(h); await next(h); await has(i, 'מנחשים'); await ans(i, 'הצחוק'); await ans(a, 'רוגע'); await reveal(h); await heard(i, GOT, alone); await heard(t, 'לא שלחת תשובה בשאלה הזו.', 'הפעם כולם ניסו לנחש אותך.');
    await next(h); await heard(i, SEC + ' בדיוק מה שתמר כתבה! 10 נקודות.'); await heard(a, 'לא שלחת תשובה בשאלה הזו.', GOT, alone, SEC); await heard(t, SEC + ' 1 ניחשו בדיוק מה שכתבת'); await h.reload(); await has(h, 'הצחוק'); await heard(h);
  },
  async 'המנחה במקלדת: השמות והתשובה הסודית'() {
    const h = await open(0, { h: 568, w: 320 }); await seed(h, ['אבא', 'תמר']); const el = n => `[data-act=crown]:has-text("${n}")`, x = n => `[aria-label="הוצאת ${n} מהמשחק"]`, pick = t => `[data-act=pick]:has-text("${t}")`;
    eq(await key(h, el('אבא')), 'crown:אבא'); eq(await key(h, el('אבא'), ' '), 'crown:אבא'); eq(await key(h, '[data-act=offer]'), 'next:מתחילים'); await key(h, x('אבא')); eq(await key(h, '[data-act=keep]'), 'x:×'); eq(await h.evaluate(() => document.activeElement.ariaLabel), 'הוצאת אבא מהמשחק');
    // הוצאה של אחרון המשתתפים: אין עוד "הוצאה", והמיקוד עובר לשם שנשאר
    await next(h); await reveal(h); await h.click('summary:has-text("המשתתפים")'); await key(h, x('אבא')); eq(await key(h, '[data-act=kick]'), 'x:×'); await key(h, x('תמר')); eq(await key(h, '[data-act=kick]'), 'crown:דניאל'); eq(await key(h, '[data-act=ng]'), 'ng:ביטול'); eq(await key(h, '[data-act=ng]'), 'ng:משחק חדש');
    // השאלה האחרונה: השדה חוזר ונסגר, והסימון "זה מה שהיא כתבה"
    await seed(h, [], { q: 2, bd: null, sec: null, A: [[], [], [['z', 'רדיו', 'רדיו'], ['y', 'צחוק', 'צחוק']]], asked: [] }); await h.focus('#ts'); await sleep(750); await h.keyboard.press('Enter'); await sleep(750); await h.keyboard.press('Enter'); await has(h, 'נשארה סודית'); eq(await at(h), 'next:לתוצאות הסופיות');
    eq(await key(h, '[data-act=addsec]'), 'ts:'); await h.keyboard.type('הנמש'); await sleep(750); await h.keyboard.press('Enter'); await has(h, 'אף אחד לא כתב'); eq(await at(h), 'next:לתוצאות הסופיות'); await key(h, pick('צחוק')); eq(await key(h, '[data-act=match]'), 'pick:צחוק'); eq(await h.evaluate(() => document.activeElement.className), 'a p10');
  },
  async 'המנחה במקלדת: התשובות'() {
    const h = await open(0, { h: 568, w: 320 }), pick = t => `[data-act=pick]:has-text("${t}")`; await seed(h, ['אמא', 'אבא', 'תמר', 'סבתא', 'דוד']); await next(h); await next(h); await seed(h, [], {}, { 'אמא': 'פטיפון', 'אבא': 'הפטיפון של סבא', 'סבתא': 'פטיפונים', 'תמר': 'רדיו' }); eq((await key(h, '[data-act=next]')).split(':')[0], 'next'); eq(await key(h, '[data-act=skip]'), 'skip:סגירה'); eq(await key(h, '.chip [data-act=skip]'), 'skip:דניאל'); await key(h, 'span + [data-act=skip]'); eq(await foc(h), 'skip'); while (await h.locator('#bar').count()) await key(h, '[data-act=next]'); await has(h, 'אותו דבר?');
    // "לא": ההצעה הבאה, ובסוף הרשימה. קורא מסך שומע על מה ההצעה
    const group = () => h.evaluate(() => document.activeElement.closest('[role=group]')?.ariaLabel || ''), offers = []; let f = 'no:לא'; while (f === 'no:לא') { f = await key(h, '[data-act=no]'); offers.push(await group()); } assert(offers.length > 1 && offers[0].startsWith('אותו דבר? ') && !offers.at(-1), offers.join()); assert(f.startsWith('pick:'), f);
    eq(await key(h, pick('רדיו')), 'pick:רדיו'); eq(await key(h, pick('פטיפונים')), 'pick:פטיפונים'); const both = await key(h, '[data-act=merge]'); assert(both.includes('רדיו') && both.includes('פטיפונים') && both.startsWith('pick:'), both);
    const shown = () => h.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= document.querySelector('.host').getBoundingClientRect().top; }); assert(await shown()); await key(h, pick('רדיו')); assert(['pick:רדיו', 'pick:פטיפונים'].includes(await key(h, '[data-act=split]')));
    // בנגיעה אותו מיקוד, בלי מסגרת ובלי שהדף זז
    await h.evaluate(() => scrollTo(0, 0)); await tap(h, pick('של סבא')); await h.evaluate(() => scrollTo(0, 60)); await tap(h, '[data-act=bad]'); assert.deepEqual(await h.evaluate(() => [document.activeElement.dataset.act, getComputedStyle(document.activeElement).outlineStyle, scrollY]), ['pick', 'none', 60]); await tap(h, pick('של סבא')); await tap(h, '[data-act=bad]');
    await key(h, pick('של סבא')); eq(await key(h, '[data-act=bad]'), 'pick:הפטיפון של סבא'); assert(await shown()); eq(await h.evaluate(() => document.activeElement.className), 'a p0'); await key(h, pick('של סבא')); eq(await key(h, '[data-act=bad]'), 'pick:הפטיפון של סבא');
  },
  async 'הזמן נאמר'() {
    // כל מה שהופיע בשורה שמתחת לשדה, ומתי
    const LINE = () => { window.line = []; addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const t = document.getElementById('late')?.textContent; if (t && t !== line.at(-1)?.t) line.push({ t, at: Date.now() }); if (!t && line.length) line.at(-1).off ||= Date.now(); }).observe(document.getElementById('app'), { subtree: true, childList: true, characterData: true })); };
    const ten = 'נשארו 10 שניות', end = 'הזמן נגמר. אפשר עדיין לענות עד החשיפה.', o = { init: LINE }, small = { ...o, w: 320, h: 568 }, qs = ['', '', '', '', '', '', '', 'מה {שם} אוהבת'], secs = p => p.evaluate(() => { const n = document.querySelector('[data-live=secs]'); return n.offsetWidth < 2 ? n.textContent : 'נראה'; });
    const [h, s, l] = await Promise.all([open(16, { ...o, qs }), open(10, o), open(60)]), [t, i, a] = await Promise.all([join(h, 'תמר', small), join(h, 'אמא', o), join(h, 'אבא', small)]); await mark(h, 'תמר'); await Promise.all([s, l].map(async p => { await next(p); await next(p); })); await next(h); await i.waitForSelector('#ans'); await ans(i, 'רוגע'); await tap(i, '[data-act=edit]');
    for (const p of [a, t, h]) eq(await secs(p), 'יש 16 שניות לענות'); eq(await secs(l), 'יש 60 שניות לענות'); eq(await wide(a), 0);
    // גם בשדה של התשובה הסודית, ומתחת לכפתור. לא למי שכבר ענה, ולא כשהזמן הוא 10 שניות או פחות
    await Promise.all([a, t].map(async p => { await p.waitForFunction(x => document.getElementById('late').textContent === x, ten, { timeout: 20000 }); assert(await p.evaluate(() => { const n = document.getElementById('late').getBoundingClientRect(); return n.top >= document.querySelector('form button').getBoundingClientRect().bottom && n.bottom <= innerHeight; }), p.n); }));
    const g = await phone('סבתא', l.id); await sleep(400); await g.fill('#jn', 'סבתא'); await g.press('#jn', 'Enter'); await has(g, 'מתוך'); const n = +(await secs(g)).match(/\d+/)[0]; assert(n > 5 && n < 59, n);   // מי שנכנס באמצע שומע כמה נשאר לו
    await has(a, end, 20000); await has(i, 'הזמן נגמר', 5000); await sleep(400); for (const p of [a, t, h]) { const L = await p.evaluate(() => line); assert.deepEqual(L.map(x => x.t), [ten, end]); const [x, y] = [L[1].at - L[0].at, L[0].off - L[0].at]; assert(x > 8500 && x < 11500 && y > 2500 && y < 5500, x + ' ' + y); }
    assert.deepEqual(await i.evaluate(() => line.map(x => x.t)), ['הזמן נגמר. אם לא שולחים, התשובה הקודמת נשארת.']); assert.deepEqual(await s.evaluate(() => line.map(x => x.t)), [end]); eq(await secs(a), ''); eq(await secs(s), '');
  },
};
run(T);
