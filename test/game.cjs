const {chromium}=require('playwright'); const {spawn}=require('child_process'); const assert=require('assert');
const sleep=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
 const srv=spawn('node',[__dirname+'/broker.mjs'],{stdio:'inherit'}); await sleep(1200);
 const b=await chromium.launch(); const errs=[];
 const phone=async(n,url)=>{const c=await b.newContext({viewport:{width:390,height:780},permissions:['clipboard-read','clipboard-write']});await c.addInitScript(()=>{window.NADIR_BROKERS=['ws://localhost:9001','ws://localhost:9002']});const p=await c.newPage();p.n=n;p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(url);return p};
 const shot=(p,n)=>p.screenshot({path:'shots/'+n+'.png'});
 require('fs').mkdirSync('shots',{recursive:true});
 const txt=p=>p.evaluate(()=>document.getElementById('app').innerText);
 const has=async(p,t,ms=6000)=>{try{await p.waitForFunction(t=>document.getElementById('app').innerText.includes(t),t,{timeout:ms})}catch{console.log('MISSING',p.n,t,'\n---\n'+await txt(p));await shot(p,'fail');throw new Error('missing '+t)}};
 const U='http://localhost:9000/';
 const host=await phone('host',U); await sleep(300); await shot(host,'01-home');
 await host.fill('#hn','איתי'); await host.fill('#bn','תמר'); await host.click('form button:has-text("פתיחת משחק")');
 await has(host,'מצטרפים'); const link=host.url(); 
 const P=[]; for(const n of['תמר','אמא','אבא','דני','רותי']){const p=await phone(n,link);await p.waitForSelector('#jn');if(n==='תמר'){await sleep(300);await shot(p,'02-join')}await p.fill('#jn',n);await p.click('button:has-text("נכנסים")');await has(p,n+', נכנסת');P.push(p)}
 const [noa,ima,aba,dani,ruti]=P;
 const tap=async(sel,h=host)=>{await sleep(750);await h.click(sel)},nx=(h=host)=>tap('[data-act=next]',h); // המשחק מתעלם מנגיעה על כפתור שהתחלף לפני פחות מ-0.7 שנייה
 // שם כפול
 const dup=await phone('dup',link); await dup.waitForSelector('#jn'); await sleep(500); await dup.fill('#jn','דני'); await dup.click('button:has-text("נכנסים")'); await has(dup,'כבר יש במשחק'); await dup.context().close();
 // המנחה מסמן מי כלת יום ההולדת: קודם טעות, ואז תיקון
 await nx(); await has(host,'להתחיל בלי לסמן'); await shot(host,'03a-unmarked');
 await tap('.chip button:has-text("אמא")'); await has(ima,'שאלה סודית'); await ima.fill('#sec','טעות'); await ima.click('button:has-text("בסוד")'); await has(host,'אמא כבר כתבה');
 await tap('.chip button:has-text("תמר")'); await has(host,'להעביר את הסימון מאמא לתמר?'); await tap('[data-act=move]'); await has(noa,'שאלה סודית'); await has(host,'ועוד לא ענתה'); await sleep(200); assert(!(await txt(ima)).includes('שאלה סודית'));
 await noa.fill('#sec','הצחוק שלה'); await noa.click('button:has-text("בסוד")'); await has(noa,'נשמרה'); await shot(noa,'03-secret');
 await has(host,'כבר כתבה'); await shot(host,'04-lobby');
 const ans=async(p,t)=>{await p.fill('#ans',t);await p.click('button:has-text("שליחה")');await has(p,'התקבלה')};
 const pts=async p=>parseInt(await p.locator('[data-live=pts]').innerText());
 const exp=async(m)=>{for(const[p,v]of m){await p.waitForFunction(v=>parseInt(document.querySelector('[data-live=pts]')?.innerText)===v,v,{timeout:5000}).catch(async()=>{throw new Error(p.n+' expected '+v+' got '+await pts(p))})}};
 await nx(); await has(ima,'בכל בית'); await shot(ima,'05-ask');
 await ans(host,'טלוויזיה'); await ans(ima,'הטלויזיה!'); await ans(aba,'טלוויזיה'); await ans(noa,'חלבון'); await shot(aba,'06-sent');
 // ניתוק באמצע: דני מנותק, עונה, חוזר
 await dani.context().setOffline(true); await dani.fill('#ans','סודה סטרים'); await dani.click('button:has-text("שליחה")'); await has(dani,'שולחים'); await sleep(500); await dani.context().setOffline(false); await has(dani,'התקבלה',12000);
 await shot(host,'07-host-ask');
 await nx(); await has(host,'לחשוף בכל זאת'); await nx(); await has(ruti,'לא שלחת'); await sleep(900); await shot(host,'08-show'); await shot(noa,'09-show-player');
 await exp([[host,1],[ima,1],[aba,1],[noa,5],[dani,5],[ruti,0]]);
 // שאלה 2: זוג, איחוד ידני והפרדה
 await nx(); await has(ima,'חטיף'); await ans(host,'במבה'); await ans(ima,'במבה'); await ans(aba,'ביסלי'); await ans(noa,'ביסלי גריל'); await ans(dani,'אפרופו'); await ans(ruti,'צ׳יטוס');
 await nx(); await has(host,'אותו דבר?'); await sleep(750); await shot(host,'10-suggest'); await exp([[host,4],[ima,4],[aba,6],[noa,10],[dani,10],[ruti,5]]);
 await host.click('[data-act=yes]'); await exp([[aba,4],[noa,8]]);
 await tap('.a:has-text("ביסלי")'); await shot(host,'11-select'); await tap('[data-act=split]'); await exp([[aba,6],[noa,10]]);
 await tap('.a:has-text("אפרופו")'); await tap('[data-act=bad]'); await exp([[dani,5]]);
 await nx(); await has(ima,'שנות ה-90');
 // רענון טלפונים באמצע שאלה
 await ans(ima,'קרובים קרובים'); await ima.reload(); await has(ima,'התקבלה'); await host.reload(); await has(host,'מחכים ל'); await ans(host,'זהו זה'); await ans(aba,'זהו זה'); await ans(noa,'זהו זה'); await ans(dani,'ריץ רץ'); await ans(ruti,'רמזור');
 await nx(); await exp([[host,5],[ima,9],[aba,7],[noa,11],[dani,10],[ruti,10]]);
 await nx(); await has(ruti,'לוח התוצאות'); await sleep(200); await shot(ruti,'12-board');
 await nx();
 for(let q=3;q<7;q++){ await has(ima,`שאלה ${q+1} מתוך`); if(q===5){await has(host,'גיל 20')} let i=0; for(const p of[host,...P]) await ans(p,['שקט','שינה','ספה','קפה','שקט','גב'][i++]+(q===4?' '+i*7:'')); await nx(); await has(ima,'נדיר!'); if(q===5){await nx();await has(ima,'לוח התוצאות')} await nx(); }
 // שאלה אחרונה + מעבר מנחה לטלפון אחר
 await has(ima,'שאלה 8'); await has(noa,'התשובה הסודית נשמרה'); await has(noa,'הצחוק שלה'); await shot(noa,'13-noa-last');
 const host2=await phone('host2',link+'.h'); await has(host2,'שאלה 8'); await host.context().close();
 await ans(ima,'הצחוק'); await ans(aba,'צחוק שלה'); await ans(dani,'הצחוק שלה'); await ans(ruti,'עקשנות'); await ans(host2,'האיחורים');
 const before=await Promise.all([ima,aba,dani,ruti,noa].map(pts));
 await nx(host2); await has(dani,'התשובה הסודית'); await sleep(300); await shot(dani,'14-secret-wait');
 await nx(host2); await has(dani,'בדיוק מה ש'); await sleep(300); await shot(dani,'15-secret-hit'); await has(noa,'ניחשו'); await shot(noa,'16-noa-reveal'); await shot(host2,'17-host-reveal');
 console.log('before',before,'after',await Promise.all([ima,aba,dani,ruti,noa].map(pts)));
 await nx(host2); await has(ruti,'אלופי'); await sleep(900); await ruti.screenshot({path:'shots/18-end.png'});
 const all=await Promise.all([ima,noa,dani,host2].map(p=>p.locator('.podium').innerText().then(t=>t.replace(/\s*זה אני/,'')))); assert(all.every(x=>x===all[0]));
 for(const p of [...P,host2]) { const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); assert(o<=0,p.n+' overflow '+o); }
 // משחק נוסף עם אותם אנשים: הכול מתאפס, הסימון נשאר, ושאלה שהשתנתה מגיעה לכולם
 await host2.click('[data-act=ng]'); await sleep(150); await shot(host2,'19-newgame'); await host2.click('[data-act=again]');
 for(const p of P) await has(p,'נכנסת'); assert.equal(await host2.locator('.conf').count(),0); await has(noa,'שאלה סודית'); assert.equal(await noa.inputValue('#sec'),''); await has(host2,'ועוד לא ענתה');
 await host2.click('summary:has-text("שינוי השאלות")'); await host2.fill('#q0','משהו שיש במקרר'); await host2.locator('#q0').blur(); await host2.waitForFunction(()=>document.querySelector('.saved [role=status]').textContent==='נשמר'); await shot(host2,'20-lobby2');
 await noa.fill('#sec','חדש'); await noa.click('button:has-text("בסוד")'); await has(host2,'כבר כתבה');
 await nx(host2); await has(ima,'משהו שיש במקרר'); await exp([[ima,0],[noa,0]]);
 await ans(host2,'חלב'); for(const [p,t] of [[ima,'חלב'],[aba,'ביצים'],[noa,'טחינה'],[dani,'חומוס'],[ruti,'לימון']]) await ans(p,t);
 await shot(host2,'21-ask-host'); await nx(host2); await exp([[ima,3],[host2,3],[aba,5],[noa,5]]);
 // קישור חדש לגמרי: חוזרים לפתיחה, והשאלות ששונו נשמרו
 await host2.click('[data-act=ng]'); await host2.click('[data-act=new]'); await host2.waitForSelector('#hn'); assert.equal(await host2.inputValue('#q0'),'משהו שיש במקרר');
 console.log(all[0].replace(/\n/g,' ')); console.log('errors',errs); await b.close(); srv.kill(); process.exit(errs.length?1:0);
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
