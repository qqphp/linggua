const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const server=await require('./browser-fixture.cjs').fixture();
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  let retries=0,success=false;
  const job={id:1,video_id:'demo',kind:'download',state:'succeeded',progress:100,detail:'视频已保留，字幕请求限流（HTTP 429）',resumable:0,error_code:'caption_fetch_failed',recovery_action:'fetch_captions',caption_retry_after:300};
  const manual={...job,id:2,state:'failed',kind:'transcribe',detail:'请核实请求',recovery_action:'manual_check'};
  const resume={...manual,id:3,detail:'结果未知',recovery_action:'resume'};
  await page.route('**/api/jobs',r=>r.fulfill({json:[job,manual,resume]}));
  await page.route('**/api/video/demo/captions/retry',r=>{
    retries++;
    if(success){job.error_code='';job.recovery_action='none';return r.fulfill({json:{count:2}});}
    return r.fulfill({status:429,headers:{'Retry-After':'300'},json:{detail:'YouTube 字幕接口返回 HTTP 429，可手动重试。'}});
  });
  await page.goto(server.url+'/#videos/download');
  await page.getByRole('button',{name:'重试获取字幕',exact:true}).waitFor();
  assert(await page.getByRole('button',{name:'重试获取字幕',exact:true}).isEnabled(),'legacy cooldown values do not disable retries');
  assert.equal(retries,0);
  assert.equal(await page.locator('.job-item').nth(1).locator('button').count(),0);
  assert.equal(await page.locator('.job-item').nth(2).getByRole('button',{name:'继续查询'}).count(),1);
  await page.getByRole('button',{name:'重试获取字幕',exact:true}).click();
  await page.locator('.toast.bad').waitFor();
  assert(await page.getByRole('button',{name:'重试获取字幕',exact:true}).isEnabled());
  assert.equal(retries,1,'429 must not trigger automatic retries');
  await page.getByRole('button',{name:'重试获取字幕',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.job-item button')?.disabled);
  assert.equal(retries,2,'manual retry is available immediately after failure');
  await page.reload();
  await page.getByRole('button',{name:'重试获取字幕',exact:true}).waitFor();
  assert(await page.getByRole('button',{name:'重试获取字幕',exact:true}).isEnabled());
  assert.equal(retries,2);
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'caption queue overflow '+width);
  }
  success=true;
  await page.reload();
  await page.getByRole('button',{name:'重试获取字幕',exact:true}).click();
  await page.locator('.toast').filter({hasText:'字幕已补全'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'重试获取字幕',exact:true}).count(),0);
  assert.equal(retries,3);
  // An earlier poll can still be the freshest response while a later one is pending.
  const slow=await browser.newPage();
  slow.setDefaultTimeout(5000);
  await slow.clock.install();
  const polls=Array.from({length:3},()=>Promise.withResolvers());
  let index=0;
  await slow.route('**/api/jobs',r=>polls[index++]?.resolve(r));
  await slow.goto(server.url+'/#videos/download');
  const first=await polls[0].promise;
  await slow.clock.runFor(3500);
  const second=await polls[1].promise;
  await first.fulfill({json:[{...job,detail:'first response'}]});
  await slow.getByText(/first response/).waitFor();
  await slow.clock.runFor(3500);
  const third=await polls[2].promise;
  await third.fulfill({json:[{...job,detail:'latest response'}]});
  await slow.getByText(/latest response/).waitFor();
  const finished=slow.waitForEvent('requestfinished',req=>req===second.request());
  await second.fulfill({json:[{...job,detail:'obsolete response'}]});
  await finished;
  await slow.clock.runFor(100);
  assert.match(await slow.locator('.job-item').innerText(),/latest response/);
  await slow.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: immediate manual caption retry after 429, no cooldown or automatic retries, caption-only recovery, overlapping polls, four widths');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
