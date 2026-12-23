const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
  const server=await require('./browser-fixture.cjs').fixture();
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    let submitted;
    const tracks=[{id:'subtitles:en',label:'英语（官方）'},{id:'automatic_captions:zh-Hans',label:'中文（自动翻译）'},
      {id:'subtitles:fr',label:'法语（官方）'},...Array.from({length:65},(_,i)=>({id:'subtitles:other-'+i,label:'其他语言 '+i}))];
    await page.route('**/api/preview',route=>route.fulfill({json:{id:'abcdefghijk',title:'Subtitle fixture',duration:120,source:'作者字幕',
      tracks,default_tracks:tracks.slice(0,2).map(track=>track.id),profiles:[{height:720,codec:'avc'}],chapters:[]}}));
    await page.route('**/api/download',route=>{submitted=route.request().postDataJSON();return route.fulfill({status:202,json:{id:1,count:1}})});
    await page.goto(server.url+'/#videos/download');
    await page.getByLabel('YouTube 视频链接').fill('https://youtu.be/abcdefghijk');
    await page.getByRole('button',{name:'解析',exact:true}).click();
    const options=page.getByRole('region',{name:'字幕下载'});
    await options.waitFor();
    assert.equal(await page.getByText(/我确认有权/).count(),0);
    assert(await options.getByRole('checkbox',{name:'英语（官方）',exact:true}).isChecked());
    assert(await options.getByRole('checkbox',{name:'中文（自动翻译）',exact:true}).isChecked());
    await options.getByRole('checkbox',{name:'英语（官方）',exact:true}).uncheck();
    await page.getByRole('searchbox',{name:'搜索字幕语言'}).fill('法语');
    await options.getByRole('checkbox',{name:'法语（官方）',exact:true}).check();
    for(const width of [1440,768,390,320]){
      await page.setViewportSize({width,height:1000});
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'download overflow '+width);
    }
    await page.setViewportSize({width:1440,height:1000});
    await page.getByRole('searchbox',{name:'搜索字幕语言'}).fill('');
    await page.screenshot({path:'.qa-architecture/caption-download.png',fullPage:true});
    await page.getByRole('button',{name:'下载并加入合集',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('input[type=url]')?.value);
    assert.deepEqual(submitted.tracks,['automatic_captions:zh-Hans','subtitles:fr']);
    assert(!('permission' in submitted));

    const original=await (await page.request.get(server.url+'/api/video/demo')).json();
    const settings=await (await page.request.get(server.url+'/api/settings')).json();
    await page.route('**/api/settings',route=>route.fulfill({json:{...settings,text_ready:true}}));
    await page.reload();
    let reviewBody;
    await page.route('**/api/video/demo/captions/review',route=>{
      reviewBody=route.request().postDataJSON();
      const subtitle=original.subtitle.map((row,i)=>[row[0],row[1],row[2],'校对后的中文 '+i,row[4]]);
      return route.fulfill({json:{...original,subtitle,caption_tracks:[
        {...original.caption_tracks[0],subtitle},
        {...original.caption_tracks[1],subtitle:subtitle.map(row=>[row[0],row[1],row[3],'',row[4]])}]}});
    });
    await page.goto(server.url+'/#video/demo');
    await page.getByLabel('字幕语言',{exact:true}).selectOption('legacy-zh');
    await page.locator('.transcript .cue').first().getByText('早上好！我叫莉莉。',{exact:true}).waitFor();
    assert.equal(await page.locator('.transcript .token').count(),0,'Chinese text is not an English vocabulary link');
    await page.getByText('AI 字幕校对',{exact:true}).click();
    assert.equal(await page.getByLabel('对照字幕',{exact:true}).inputValue(),'legacy');
    await page.getByRole('button',{name:'校对并重新生成当前字幕',exact:true}).click();
    await page.locator('.transcript .cue').first().getByText('校对后的中文 0',{exact:true}).waitFor();
    assert.deepEqual(reviewBody,{track_id:'legacy-zh',reference_id:'legacy'});
    const href=await page.locator('.transcript-source a').first().getAttribute('href');
    assert(href.includes('track_id=legacy-zh'));
    assert.equal(await page.locator('.transcript .cue .tag').first().innerText(),'0:00');
    for(const width of [1440,768,390,320]){
      await page.setViewportSize({width,height:1000});
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'detail overflow '+width);
    }
    await page.setViewportSize({width:1440,height:1000});
    await page.screenshot({path:'.qa-architecture/caption-review.png',fullPage:true});
    await page.getByLabel('字幕语言',{exact:true}).selectOption('legacy');
    await page.locator('.transcript .cue').first().getByText('Good morning! My name is Lily.',{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS: default bilingual download, language search/multiselect, no permission gate, language switching, AI review with reference, export language, original timestamps, four widths');
  }finally{if(browser)await browser.close();await server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
