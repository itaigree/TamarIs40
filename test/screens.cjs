// המסכים של המנחה: עורך השאלות, משחק נוסף, הסימון, ההזמנה, התשובה הסודית. כל קטע הוא חדר נפרד, וכולם רצים במקביל
const assert = require('assert'), { sleep, phone, has, live, pts, open, join, ans, tap, next, reveal, mark, seed, run } = require('./lib.cjs');
const eq = assert.strictEqual, foc = p => p.evaluate(() => { const f = document.activeElement; return f.id || f.dataset.act || f.tagName; });
const saved = (p, k = 'nadir:qs') => p.evaluate(k => JSON.parse(localStorage[k]), k), texts = async p => (await saved(p)).all.map(q => q[1]);
const vals = p => p.evaluate(() => [...document.querySelectorAll('.qn textarea')].map(f => f.value));
const note = (p, t) => p.waitForFunction(t => document.querySelector('.saved').innerText === t, t, { timeout: 4000 });
const opened = p => p.evaluate(() => document.getElementById('qs').closest('details').open), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const says = h => live(h, 'next'), NONE = 'צריך לפחות שאלה אחת', RESTORE = 'להחזיר את השאלות המקוריות', UNDO = 'ביטול, להחזיר את השאלות שלי';
const twice = async (p, a, b = a) => { await sleep(750); await p.evaluate(([a, b]) => { document.querySelector(a).click(); document.querySelector(b).click(); }, [a, b]); await sleep(150); }; // נגיעה כפולה, גם כשמה שמתחת לאצבע התחלף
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
    await has(h, 'כולם יקבלו: „מה תמר לוקחת לים”'); eq(await h.inputValue('#sec'), ''); assert(await opened(h)); await tap(h, '[data-act=crown]:has-text("תמר")'); await has(t, 'מה תמר לוקחת לים');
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
};
run(T);
