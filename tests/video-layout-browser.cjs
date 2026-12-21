const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async () => {
  const server = await require('./browser-fixture.cjs').fixture();
  const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_EXECUTABLE || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1920,height:1000}});
    const original = await (await page.request.get(server.url+'/api/video/demo')).json();
    await page.route('**/api/video/demo', route => route.fulfill({json:{...original,position:0,subtitle:Array.from({length:70},(_,i)=>[i*200,i*200+190,`Practice sentence number ${i+1}.`,'练习句','自动字幕'])}}));
    await page.goto(server.url+'/#video/demo');
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
    const ratio = await page.locator('video').evaluate(v=>Math.abs(v.clientWidth/v.clientHeight-v.videoWidth/v.videoHeight));
    assert(ratio < .02, 'player should match the video aspect ratio without added side bars');
    for (const time of [0,6,6.2,13.8]) {
      await page.locator('video').evaluate((v,t)=>{v.pause();v.currentTime=t;v.dispatchEvent(new Event('timeupdate'));},time);
      await page.waitForTimeout(150);
      const offset = await page.locator('.transcript').evaluate(panel=>{
        const scroller=panel.querySelector('.transcript-cues') || panel;
        const row=scroller.querySelector('.cue.active').getBoundingClientRect();
        const bounds=scroller.getBoundingClientRect();
        return Math.abs((row.top+row.bottom)/2-(bounds.top+bounds.bottom)/2);
      });
      assert(offset < 3, `active subtitle should be centered at ${time}s: ${offset}px`);
    }
    await page.getByRole('checkbox',{name:'跟随播放'}).uncheck();
    const scroller=page.locator('.transcript-cues');
    await scroller.evaluate(p=>p.scrollTop=0);
    await page.locator('video').evaluate(v=>{v.currentTime=7;v.dispatchEvent(new Event('timeupdate'));});
    await page.waitForTimeout(100);
    assert.equal(await scroller.evaluate(p=>p.scrollTop),0);
    await page.getByRole('checkbox',{name:'跟随播放'}).check();
    require('node:fs').mkdirSync('.qa-architecture',{recursive:true});
    await page.screenshot({path:'.qa-architecture/video-layout-desktop.png',fullPage:true});
    for(const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:1000});
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),`overflow at ${width}`);
    }
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'.qa-architecture/video-layout-mobile.png',fullPage:true});
    console.log('PASS: native video ratio, centered first/middle/last captions, follow toggle, five widths');
  } finally {await browser.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
