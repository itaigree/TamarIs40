// תמונת התצוגה המקדימה בוואטסאפ: node test/og.cjs
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + require('path').resolve('index.html'));
  await p.addStyleTag({ content: '#app>:not(.hero){display:none!important}#app{max-width:none;padding:0;min-height:0}.hero{aspect-ratio:auto!important;height:630px!important;margin:0!important}.palm{width:660px!important;inset:0 auto auto 0!important}.low{display:inline!important}.logo{right:80px;bottom:96px!important}.logo h1{font-size:250px!important}.logo .latin{font-size:58px;margin-bottom:22px}.logo s{text-decoration-thickness:6px}.logo .sub{font-size:42px;margin-top:22px}' });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: 'og.png' }); await b.close();
})();
