// טעויות של מסיבה: טקסט שלא נשלח, נגיעה כפולה, הוצאה בטעות, טלפון שנעלם. כל קטע הוא חדר נפרד, וכולם רצים במקביל
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const sleep = t => new Promise(r => setTimeout(r, t)), U = 'http://localhost:9000/';
const QS = ['משהו שהיה בכל בית', 'חטיף מהילדות', '', '', '', '', '', 'דבר שהכי מאפיין את {שם}'];
let b; const errs = [];
async function phone(n, id = '', o = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 } });
  await c.addInitScript(({ QS, skew }) => {
    if (location.protocol === 'about:') return;
    window.NADIR_BROKERS = ['ws://localhost:9001', 'ws://localhost:9002'];
    const cat = i => i < 3 ? 'נוסטלגיה' : i < 6 ? 'גיל 40' : 'כלת יום ההולדת';
    localStorage['nadir:qs'] ||= JSON.stringify({ all: QS.map((q, i) => [cat(i), q]), secs: 45 });
    if (skew) { const real = Date.now.bind(Date); Date.now = () => real() + skew; }
  }, { QS, skew: o.skew });
  const p = await c.newPage(); p.n = n; p.on('pageerror', e => errs.push(n + ': ' + e.message));
  await p.goto(U + (id && '#' + id)); return p;
}
const has = (p, t, ms = 8000) => p.waitForFunction(t => document.getElementById('app').innerText.includes(t), t, { timeout: ms })
  .catch(async () => { throw new Error(`${p.n}: missing "${t}" in\n${await p.innerText('#app')}`); });
const live = (p, k) => p.locator(`[data-live=${k}]`).first().innerText();
const pts = (p, v) => p.waitForFunction(v => parseInt(document.querySelector('[data-live=pts]')?.innerText) === v, v, { timeout: 6000 })
  .catch(async () => { throw new Error(`${p.n}: expected ${v} points, has ${await live(p, 'pts')}`); });
async function open(secs) { // מנחה. secs: שעון קצר מאלה שבתפריט
  const h = await phone('host'); await h.fill('#hn', 'דניאל');
  if (secs) await h.evaluate(v => { const s = document.getElementById('secs'); s.add(new Option(v, v)); s.value = v; }, String(secs));
  await h.click('form button:has-text("פתיחת משחק")'); await has(h, 'מצטרפים'); h.id = h.url().split('#')[1]; return h;
}
async function join(h, n, o) { const p = await phone(n, h.id, o); await p.waitForSelector('#jn'); await sleep(400); await p.fill('#jn', n); await p.click('button:has-text("נכנסים")'); await has(p, 'נכנסת'); return p; }
const ans = async (p, t) => { await p.fill('#ans', t); await p.click('button:has-text("שליחה")'); await has(p, 'התקבלה'); };
const tap = async (h, sel) => { await sleep(750); await h.click(sel); };                        // נגיעה אחת, אחרי שקוראים את הכפתור
const next = h => tap(h, '[data-act=next]');
const reveal = async h => { await next(h); if ((await live(h, 'next').catch(() => '')).includes('בכל זאת')) await next(h); };
const mark = (h, n) => tap(h, `[data-act=crown]:has-text("${n}")`);

const T = {
  async 'מה שנכתב ולא נשלח'() {
    const h = await open(4), [t, i, a] = await Promise.all([join(h, 'תמר'), join(h, 'אמא', { skew: -300000 }), join(h, 'אבא')]);
    await mark(h, 'תמר'); await has(t, 'שאלה סודית'); await next(h); await has(i, 'בכל בית');
    await a.locator('#ans').pressSequentially('שטיח'); await h.locator('#ans').pressSequentially('טלפון');
    await a.reload(); await a.waitForSelector('#ans'); assert.equal(await a.inputValue('#ans'), 'שטיח');       // הטיוטה שורדת רענון
    await i.reload(); await i.waitForSelector('#ans'); await sleep(300); assert.equal(await i.innerText('#late'), ''); // שעון לא מכוון לא מכריז שהזמן נגמר
    await has(a, 'יישלח לבד בחשיפה', 7000); await has(i, 'אפשר עדיין לענות עד החשיפה', 7000); assert.equal(await a.inputValue('#ans'), 'שטיח');
    await reveal(h); await pts(a, 5); await pts(h, 5); assert((await live(i, 'mine')).includes('לא שלחת'));
    // תשובה שהתקבלה לא מוחלפת בעריכה שלא הסתיימה, וטיוטה לא עוברת לשאלה הבאה
    await next(h); await has(a, 'חטיף'); assert.equal(await a.inputValue('#ans'), '');
    await ans(a, 'במבה'); await a.click('[data-act=edit]'); await a.fill('#ans', 'ביס'); await i.fill('#ans', 'במבה');
    await reveal(h); await pts(a, 8); await pts(i, 3); assert(!(await live(a, 'ans')).includes('ביס'));
    // טלפון שחזר רק אחרי החשיפה מקבל הודעה כנה
    await next(h); await has(h, 'לוח התוצאות'); await next(h); await has(i, 'מאפיין'); assert.equal(await i.inputValue('#ans'), '');
    await i.fill('#ans', 'הצחוק'); await i.goto('about:blank');
    // הסוד של כלת יום ההולדת נכתב ולא נשמר
    await t.fill('#sec', 'הצחוק שלה'); await a.fill('#ans', 'צחוק שלה');
    await reveal(h); await has(h, 'מה תמר כתבה?'); await next(h); await pts(a, 18); await has(t, 'הצחוק שלה');
    await sleep(4200); await i.goto(U + '#' + h.id); await has(i, 'אחרי החשיפה');
  },
  async 'בשאלה האחרונה מנחשים'() {
    const h = await open(), P = await Promise.all(['תמר', 'אמא', 'אבא'].map(n => join(h, n))), [t, i, a] = P, says = 'בדיוק מה שתמר כתבה יקבל 10 נקודות';
    await next(h); await next(h);
    for (const q of ['בכל בית', 'חטיף']) { await has(i, q); assert(!(await i.innerText('#app')).includes('מנחשים')); await reveal(h); await next(h); if (q === 'חטיף') await next(h); }
    for (const p of [h, ...P]) await has(p, says);                                                           // גם כשאף אחת לא מסומנת: המנחה יקליד בשמה, וזה שווה 10
    await i.locator('#ans').pressSequentially('הצ'); await h.click('summary:has-text("המשתתפים")'); await mark(h, 'תמר');
    await has(t, 'שאלה סודית'); assert(!(await t.innerText('#app')).includes('מנחשים')); for (const p of [h, i, a]) await has(p, says);
    assert.equal(await i.evaluate(() => document.activeElement.id + document.activeElement.value), 'ansהצ');   // הסימון לא קוטע הקלדה
    await t.fill('#sec', 'הצחוק'); await t.click('button:has-text("בסוד")'); await ans(i, 'הצחוק'); await ans(a, 'צחוק!'); await ans(h, 'עקשנות');
    await next(h); await next(h); await pts(i, 10); await pts(a, 10); await pts(h, 5); await pts(t, 0);      // גם כששניים ניחשו, כל אחד מקבל 10
    // משחק שלם בלי סימון: מי שניחש יודע מראש, ומקבל 10
    await next(h); await tap(h, '[data-act=ng]'); await h.click('[data-act=again]'); await has(i, 'נכנסת'); await mark(h, 'תמר'); await has(h, 'עוד לא סימנת');
    await next(h); await next(h); for (const q of ['בכל בית', 'חטיף']) { await has(i, q); await reveal(h); await next(h); } await next(h); await has(i, says); await has(t, says);
    await ans(i, 'הצחוק'); await reveal(h); await sleep(750); await h.fill('#ts', 'הצחוק'); await h.click('[data-form=typed] button'); await pts(i, 10); await has(i, 'בדיוק מה שתמר כתבה!');
  },
  async 'נגיעה כפולה וחזרה לתשובות'() {
    const h = await open(), P = await Promise.all(['תמר', 'אמא', 'אבא'].map(n => join(h, n))), [t, i, a] = P, says = () => live(h, 'next');
    const twice = async (sel, gap = 180) => { await sleep(750); await h.click(sel); await sleep(gap); const r = await h.locator('.host').boundingBox(); await h.mouse.click(r.x + r.width / 2, r.y + r.height - 44); await sleep(150); };
    await twice('[data-act=next]'); assert.equal(await says(), 'להתחיל בלי לסמן?');
    await mark(h, 'תמר'); await twice('[data-act=next]'); assert.equal(await says(), 'חשיפת התשובות');
    await ans(i, 'שטיח'); await twice('[data-act=next]'); assert.equal(await says(), 'עוד 3 לא ענו. לחשוף בכל זאת?');
    await ans(a, 'שטיח'); await ans(t, 'וילון'); await sleep(200); assert((await says()).startsWith('דניאל עוד בלי תשובה')); await ans(h, 'מזגן');
    await twice('[data-act=next]'); assert.equal(await says(), 'לשאלה הבאה'); await has(i, 'מצוי');
    // מאחדים ופוסלים, ממשיכים, וחוזרים: הכול כמו שהיה, אצל כולם
    await sleep(600); await h.click('.a:has-text("מזגן")'); await h.click('.a:has-text("שטיח")'); await tap(h, '[data-act=merge]'); await tap(h, '.a:has-text("וילון")');
    await h.click('[data-act=bad]'); await sleep(200); assert.equal(await h.locator('.a.p0').count(), 0); await tap(h, '[data-act=bad]');   // הכפתור צץ מתחת לאצבע: הנגיעה השנייה לא פוסלת
    await pts(i, 1); await pts(t, 0); const was = await live(h, 'ans');
    await next(h); await has(i, 'חטיף'); await i.fill('#ans', 'במ'); await has(h, 'חזרה לתשובות'); await h.reload(); await has(h, 'חזרה לתשובות'); await sleep(750);
    await h.click('[data-act=back]'); await has(i, 'שכיח'); assert.equal(await live(h, 'ans'), was); assert.equal(await live(i, 'ans'), was);
    await tap(h, '.a:has-text("וילון")'); await tap(h, '[data-act=bad]'); await pts(t, 5);  // ואפשר עוד לתקן
    await next(h); await has(i, 'חטיף'); assert.equal(await i.inputValue('#ans'), 'במ'); await ans(i, 'במבה');
    await h.waitForFunction(() => !document.getElementById('app').innerText.includes('חזרה לתשובות'));       // מישהו כבר ענה: אין חזרה
    for (const p of [h, t, a]) await ans(p, 'ביסלי'); await twice('[data-act=next]'); assert.equal(await says(), 'ללוח התוצאות');
    await next(h); await has(i, 'לוח התוצאות'); await sleep(750); await h.click('[data-act=back]'); await has(i, 'במבה'); await next(h); await next(h);
    // בשאלה האחרונה: החשיפה, מה היא כתבה, והסוף הם שלושה מסכים נפרדים
    await has(i, 'מאפיין'); for (const p of [h, i, a]) await ans(p, 'הצחוק'); await t.locator('#sec').waitFor(); await next(h); await twice('[data-act=next]');
    assert.equal(await h.locator('#ts').count(), 1); assert(!(await i.innerText('#app')).includes('נשארה סודית'));
    await sleep(500); await h.fill('#ts', 'הצחוק'); await twice('[data-form=typed] button'); assert.equal(await says(), 'לתוצאות הסופיות'); await next(h); await has(i, 'אלופי');
  },
  async 'נגיעה כפולה על כלים ועל שמות'() {
    const h = await open(), P = await Promise.all(['תמר', 'אמא', 'אבא', 'דני'].map(n => join(h, n))), [t, i, a, d] = P, bd = () => h.locator('.chip.bd').innerText(), at = () => h.evaluate(() => document.activeElement.dataset.act + ':' + document.activeElement.textContent);
    await sleep(750); const r = await join(h, 'רותי'); await h.click('[data-act=crown]:has-text("תמר")'); await has(t, 'שאלה סודית');                                     // מי שמצטרף בסוף לא מעכב נגיעה
    await h.click('[data-act=crown]:has-text("תמר")'); await sleep(200); assert((await bd()).startsWith('תמר'));                          // סימון לא מתבטל בנגיעה השנייה
    await tap(h, '[aria-label="הוצאת אמא מהמשחק"]'); await h.click('[data-act=crown]:has-text("אבא")'); await sleep(200); assert.equal(await h.locator('[data-act=kick]').count(), 1);
    await tap(h, '[data-act=kick]'); await h.click('[data-act=crown]:has-text("אבא")'); await h.click('[aria-label="הוצאת דני מהמשחק"]'); await has(i, 'הוציאו אותך');
    assert((await bd()).startsWith('תמר')); assert.equal(await h.locator('[data-act=kick]').count(), 0); assert(!(await a.innerText('#app')).includes('שאלה סודית')); // השמות זזו, והסימון לא
    await tap(h, '[aria-label="הוצאת אבא מהמשחק"]'); assert.equal(await at(), 'keep:ביטול'); await i.click('[data-act=rejoin]'); await i.click('button:has-text("נכנסים")'); await has(i, 'נכנסת');
    await sleep(200); assert.equal(await at(), 'keep:ביטול'); await tap(h, '[data-act=keep]'); assert.equal(await at(), 'x:×');               // הצטרפות באמצע השאלה לא מזיזה את המיקוד
    // "אותו דבר?" שואל על זוג אחד בכל פעם
    await next(h); await has(i, 'בכל בית'); await ans(i, 'מזגן'); await ans(a, 'מזגנים'); await ans(d, 'שטיח'); await ans(r, 'שטיח גדול'); await ans(t, 'טלפון'); await ans(h, 'טלפונים');
    const pair = async () => (await live(h, 'tools')).replace(/\s+/g, ' ');
    await next(h); await has(h, 'אותו דבר?'); const p1 = await pair(); await sleep(750); await h.click('[data-act=no]'); const p2 = await pair(); assert.notEqual(p2, p1); await h.click('[data-act=no]'); assert.equal(await pair(), p2);
    await tap(h, '[data-act=yes]'); const p3 = await pair(); assert(p3.includes('אותו דבר?')); await h.click('[data-act=yes]'); await sleep(300); assert.equal(await pair(), p3); assert.equal(await h.locator('.a').count(), 5);
    await tap(h, '[data-act=yes]'); await h.waitForFunction(() => document.querySelectorAll('.a').length === 4);
  },
  async 'הוצאה בטעות, וחזרה עם אותו שם'() {
    const h = await open(), P = await Promise.all(['תמר', 'אמא', 'Christopher Wood'].map(n => join(h, n))), [t, i, c] = P;
    const x = n => h.locator(`[aria-label="הוצאת ${n} מהמשחק"]`), out = async (n, p) => { await sleep(750); await x(n).click(); await tap(h, '[data-act=kick]'); await has(p, 'הוציאו אותך'); };
    const re = async p => { await p.click('[data-act=rejoin]'); await p.click('button:has-text("נכנסים")'); };                                    // השם כבר כתוב בשדה
    const r = await x('אמא').boundingBox(); assert(r.width >= 44 && r.height >= 44, 'x ' + r.width);
    await sleep(750); await x('אמא').click(); await has(h, 'להוציא את אמא?'); const y = await h.locator('[data-act=kick]').boundingBox(); await h.mouse.click(y.x + 9, y.y + 9); await sleep(300);
    assert((await live(h, 'count')).startsWith('4')); await tap(h, '[data-act=keep]'); assert.equal(await h.locator('[data-act=kick]').count(), 0);      // נגיעה מיידית לא מוציאה
    await mark(h, 'תמר'); await has(t, 'שאלה סודית'); await t.fill('#sec', 'הצחוק'); await t.click('button:has-text("בסוד")'); await has(h, 'כבר כתבה');
    await out('תמר', t); await has(h, 'עוד לא סימנת'); await re(t); await has(t, 'נכנסת'); await has(h, 'תמר כבר כתבה');                    // הסימון והסוד חזרו
    await t.waitForFunction(() => document.getElementById('sec')?.value === 'הצחוק');
    await next(h); await has(i, 'בכל בית'); await ans(h, 'מזגן'); await ans(t, 'שטיח'); await ans(i, 'שטיח'); await ans(c, 'וילון'); await next(h); await pts(i, 3);
    await h.click('summary:has-text("המשתתפים")'); await out('תמר', t); await pts(i, 5); assert((await live(i, 'mine')).includes('נדיר!')); assert(!(await live(h, 'ans')).includes('תמר'));
    await re(t); await pts(i, 3); await pts(t, 3);
    await next(h); await has(i, 'חטיף'); await ans(c, 'במבה'); await h.click('summary:has-text("המשתתפים")'); await out('Christopher Wood', c); await sleep(200);
    await h.click('[data-act=back]'); await has(i, 'Christopher Wood (כבר לא במשחק)'); await pts(i, 3); await next(h);
    await re(c); await has(c, 'במבה'); await pts(c, 5); assert.equal(await live(c, 'ok'), 'התשובה התקבלה'); assert.equal(await live(h, 'count'), 'ענו 1 מתוך 4'); // חזר באמצע השאלה, והתשובה שלו נחשבת
    // ממשיכים מדפדפן אחר: התשובה, הנקודות והסוד עוברים, והטלפון הראשון נשאר מעודכן
    const other = async n => { const p = await phone(n + '2', h.id); await p.waitForSelector('#jn'); await sleep(400); await p.fill('#jn', n); await p.click('button:has-text("נכנסים")'); await p.click('[data-act=takeover]'); return p; };
    await ans(i, 'ביסלי'); const [i2, t2] = await Promise.all([other('אמא'), other('תמר')]); await has(i2, 'ביסלי'); await pts(i2, 3); assert.equal(await live(h, 'count'), 'ענו 2 מתוך 4');
    await i2.click('[data-act=edit]'); await ans(i2, 'קליק'); await has(i, 'קליק'); await has(i, 'התשובה התקבלה'); await ans(t2, 'אפרופו'); await ans(h, 'דובונים');
    await next(h); await pts(i, 8); await next(h); await next(h); await has(t2, 'שאלה סודית'); assert.equal(await t2.inputValue('#sec'), 'הצחוק'); await ans(c, 'הצחוק');
    await reveal(h); await next(h); await pts(c, 20);
  },
  async 'ענה, הוצא, וחזר אחרי החשיפה'() {
    const h = await open(), P = await Promise.all(['תמר', 'אמא', 'Christopher Wood'].map(n => join(h, n))), [t, i, c] = P;
    const out = async p => { if (!await h.locator('.manage details[open]').count()) await h.click('summary:has-text("המשתתפים")'); await tap(h, `[aria-label="הוצאת ${p.n} מהמשחק"]`); await tap(h, '[data-act=kick]'); await has(p, 'הוציאו אותך'); };
    const re = async p => { await p.click('[data-act=rejoin]'); await p.click('button:has-text("נכנסים")'); };
    await mark(h, 'תמר'); await next(h); await has(i, 'בכל בית'); await ans(c, 'שטיח'); await ans(i, 'השטיח'); await ans(h, 'מזגן'); await out(c);
    await reveal(h); await pts(i, 5); assert(!(await live(h, 'ans')).includes('Christopher')); await sleep(4300); await re(c); await pts(c, 3); await pts(i, 3); assert((await live(c, 'mine')).includes('מצוי. גם אמא'));
    // שאלה אחת אחר כך, וגם ניחוש נכון שחוזר אחרי שהתשובה הסודית כבר על המסך. מי שלא ענה לפני שהוצא לא מקבל כלום
    await next(h); await has(c, 'חטיף'); await ans(c, 'במבה'); await out(c); await out(i); await reveal(h); await next(h); await has(h, 'לוח התוצאות'); await next(h); await has(h, 'מאפיין'); await re(c); await re(i); await pts(c, 8); await pts(i, 3);
    await has(c, 'ענו 0 מתוך 4'); await t.fill('#sec', 'הצחוק'); await t.click('button:has-text("בסוד")'); await ans(c, 'צחוק'); await ans(i, 'עקשנות'); await out(c);
    await reveal(h); await next(h); await has(i, 'אף אחד לא כתב בדיוק את זה'); await sleep(4300); await re(c); await pts(c, 18); await has(i, 'Christopher Wood: 10 נקודות'); await pts(i, 8);
  },
  async 'מי שהלך, והזמן שנגמר'() {
    const h = await open(4), P = await Promise.all(['תמר', 'אמא', 'סבתא', 'דודה'].map(n => join(h, n))), [t, i, s, d] = P;
    await h.evaluate(() => { window.buzz = 0; navigator.vibrate = () => ++window.buzz; }); await mark(h, 'תמר'); await next(h); await has(i, 'בכל בית');
    for (const p of [h, t, i]) await ans(p, 'שטיח ' + p.n); assert(!(await h.innerText('.host')).includes('לא לחכות'));          // במהלך רגיל אין שום דבר נוסף
    await has(h, 'הזמן נגמר. עוד לא ענו: '); assert.equal(await h.evaluate(() => window.buzz), 1); await sleep(750);
    await h.click('[data-act=skip]'); await sleep(750); for (const n of ['סבתא', 'דודה']) await h.click(`.host .chip button:has-text("${n}")`);
    await h.click('.host .chip.on:has-text("דודה") button'); await h.click('button:has-text("סגירה")'); await has(h, 'עוד לא ענו: דודה. לא מחכים ל: סבתא.');
    assert.equal(await live(h, 'count'), 'ענו 3 מתוך 4'); await ans(d, 'מזגן'); await has(h, 'כל השאר ענו. לא מחכים ל: סבתא.');
    await sleep(750); await h.click('[aria-label="לחכות לסבתא"]'); await has(h, 'עוד לא ענו: סבתא'); await sleep(750); await h.focus('[aria-label="לא לחכות לסבתא"]'); await h.keyboard.press('Enter');  // ביטול בנגיעה אחת
    await has(h, 'לא מחכים ל: סבתא'); assert.equal(await h.evaluate(() => document.activeElement.ariaLabel), 'לחכות לסבתא');               // והמיקוד נשאר על הכפתור
    await next(h); assert.equal(await live(h, 'next'), 'לשאלה הבאה'); await next(h); await has(i, 'חטיף');
    for (const p of [h, t, i, d]) await ans(p, 'במבה'); await has(h, 'כל השאר ענו, חושפים'); await h.reload(); await has(h, 'כל השאר ענו, חושפים');
    await ans(s, 'ביסלי'); await has(h, 'כולם ענו, חושפים'); assert.equal(await live(h, 'count'), 'ענו 5 מתוך 5'); await next(h); await pts(s, 5);  // ענתה, ושוב מחכים לה
    await next(h); await next(h); await has(h, 'מחכים לכולם'); await has(i, 'ענו 0 מתוך 5');
  },
  async 'הטלפון של המנחה לא עונה, או נסגר'() {
    const h = await open(3), [i, a] = await Promise.all(['אמא', 'אבא'].map(n => join(h, n))), no = 'אין כרגע קשר עם הטלפון של המנחה', id = U + '#' + h.id;
    await h.goto('about:blank'); await sleep(13000); assert(!(await i.innerText('#app')).includes(no));                              // בלובי המנחה יוצא לשלוח את הקישור
    const d = await phone('דודה', h.id); await d.waitForSelector('#jn'); await sleep(400); await d.fill('#jn', 'דודה'); await d.click('button:has-text("נכנסים")');
    await has(d, no + '. כשהקשר יחזור, תיכנסו לבד.', 16000); await h.goto(id); await has(d, 'נכנסת');
    await next(h); await next(h); await has(i, 'בכל בית'); await ans(a, 'שטיח'); await h.goto('about:blank');
    await i.fill('#ans', 'מזגן'); await i.click('button:has-text("שליחה")'); await has(i, no + '. התשובה שלך שמורה כאן ותישלח לבד.', 16000); await has(a, no + '. נמשיך כשהקשר יחזור.');
    await i.reload(); await has(i, 'שולחים'); await sleep(2500); assert(!(await i.innerText('#app')).includes(no));                      // הודעה שמורה היא לא סימן, וגם לא מכריזים מיד
    await h.goto(id); await has(i, 'התשובה התקבלה'); await has(h, 'לא ענו'); assert(!(await a.innerText('#app')).includes(no));
    // קישור חדש: כולם יודעים, גם מי שהיה מנותק וגם מי שנכנס אחר כך
    await a.goto('about:blank'); await h.click('[data-act=ng]'); await h.click('[data-act=new]'); await has(i, 'המשחק הזה נסגר'); await h.waitForSelector('#hn');
    await a.goto(id); await has(a, 'המשחק הזה נסגר'); const n = await phone('חדש', h.id); await has(n, 'המשחק הזה נסגר');
    await h.goto('about:blank'); await h.goto(id); await has(i, 'מזגן'); await has(a, 'שטיח');                                      // המנחה חזר לקישור הישן: ממשיכים
  },
};
(async () => {
  const srv = spawn('node', [__dirname + '/broker.mjs'], { stdio: 'inherit' }); await sleep(1200);
  b = await chromium.launch(); let bad = 0; const only = process.argv[2];
  await Promise.all(Object.entries(T).filter(([n]) => !only || n.includes(only)).map(([n, f]) => f().then(() => console.log('ok', n), e => { bad++; console.error('FAIL', n, e.message); })));
  console.log('errors', errs); await b.close(); srv.kill(); process.exit(bad || errs.length ? 1 : 0);
})();
