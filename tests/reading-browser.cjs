const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const server=await require('./browser-fixture.cjs').fixture();
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.setDefaultTimeout(10000);
  require('node:fs').mkdirSync('.qa-architecture',{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  const stories=Array.from({length:25},(_,i)=>({slug:'story-'+i,title:'English story '+i,topic:i%2?'Science':'World',excerpt:'A short story for English learners.',created_at:'2026-12-07 10:00:00'}));
  const levels=[1,2,3].map(level=>({level,title:'Reading level '+level,summary:'Summary '+level,paragraphs:['Paragraph for level '+level+'.'],content:'Paragraph for level '+level+'.\n\nSource: Original reporting.\nhttps://example.com/source'}));
  const wav=Buffer.alloc(44+8000*2*5);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  let translationCalls=0,speechCalls=0,releaseTranslation,releaseSpeech,failSpeech=true;
  const translationReady=new Promise(resolve=>releaseTranslation=resolve);
  const speechReady=new Promise(resolve=>releaseSpeech=resolve);
  await page.route('**/api/settings',r=>r.fulfill({json:{text_ready:true,tts_ready:true,rate:0.8}}));
  let delayArticle,failDetail=false,syncComplete=false,syncPosts=0,detailRequests=0;
  let finishImport;const pendingImport=new Promise(resolve=>finishImport=resolve);
  await page.route('**/api/reading/**',async r=>{
    const url=new URL(r.request().url());
    if(url.pathname.endsWith('/sync')){
      if(r.request().method()==='POST'){
        syncPosts++;
        if(syncPosts===1)return r.fulfill({json:{saved:1,total:25,complete:false}});
        if(syncPosts===2){await pendingImport;return r.fulfill({status:502,json:{detail:'导入中断，已保存的文章会保留。'}});}
        syncComplete=true;
      }
      return r.fulfill({json:{saved:syncComplete?25:(syncPosts?1:0),total:25,complete:syncComplete}});
    }
    if(url.pathname.endsWith('/translation')){
      translationCalls++;await translationReady;
      const n=Number(url.pathname.split('/').at(-2));
      levels[n-1].translation={title:'中文标题 '+n,summary:'中文摘要 '+n,paragraphs:['第 '+n+' 级中文正文。']};
      return r.fulfill({json:levels[n-1].translation});
    }
    if(url.pathname.endsWith('/speech')){
      speechCalls++;
      if(failSpeech){failSpeech=false;return r.fulfill({status:502,json:{detail:'配音失败，请重试。'}});}
      await speechReady;
      const n=Number(url.pathname.split('/').at(-2));
      levels[n-1].audio_url='/api/reading/article/story-0/level/'+n+'/audio';
      return r.fulfill({json:{audio_url:levels[n-1].audio_url}});
    }
    if(url.pathname.endsWith('/audio'))return r.fulfill({contentType:'audio/wav',body:wav});
    if(url.pathname.endsWith('/articles'))return r.fulfill({json:{data:stories}});
    assert(!url.pathname.endsWith('/search'),'search must run locally');
    assert(!url.pathname.includes('/level/'),'level switches must use the saved article');
    detailRequests++;
    if(failDetail)return r.fulfill({status:500,json:{detail:'本地读取失败，请重试。'}});
    if(delayArticle)await delayArticle;
    return r.fulfill({json:{data:{...stories[0],levels}}});
  });
  await page.goto(server.url+'/#reading');
  await page.locator('.subject-tabs a[aria-current=page]').filter({hasText:'分级新闻'}).waitFor();
  await page.getByText('已保存 1 / 25 篇文章（三个等级）').waitFor();
  assert.equal(await page.getByRole('progressbar',{name:'文章导入进度'}).getAttribute('value'),'1');
  finishImport();
  await page.getByRole('alert').filter({hasText:'导入中断'}).waitFor();
  await page.getByRole('button',{name:'重试',exact:true}).click();
  await page.locator('.reading-card').first().waitFor();
  assert.equal(syncPosts,3);
  assert.equal(await page.getByRole('link',{name:'热榜',exact:true}).count(),0);
  assert.equal(await page.locator('.reading-card').count(),12);
  const firstCard=await page.locator('.reading-card').nth(0).boundingBox();
  const secondCard=await page.locator('.reading-card').nth(1).boundingBox();
  assert.equal(firstCard.y,secondCard.y,'catalogue cards align within each row');
  await page.getByRole('button',{name:'下一页',exact:true}).click();
  assert.match(await page.locator('.reading-card').first().textContent(),/English story 12/);
  await page.getByRole('combobox',{name:'主题',exact:true}).selectOption('Science');
  assert.equal(await page.locator('.reading-card').count(),12);
  assert.equal(await page.locator('.reading-pagination').count(),0);
  await page.getByRole('combobox',{name:'主题',exact:true}).selectOption('');
  await page.getByRole('textbox',{name:'搜索新闻'}).fill('story 0');
  await page.getByRole('button',{name:'搜索',exact:true}).click();
  await page.getByText('搜索本地全部文章的标题与摘要').waitFor();
  assert.equal(await page.locator('.reading-card').count(),1);
  await page.locator('.reading-card').first().click();
  await page.locator('.reading-level-switch button').nth(1).click();
  await page.getByRole('heading',{name:'Reading level 2',exact:true}).waitFor();
  assert(!/Source:|example.com/.test(await page.locator('.reading-passage').textContent()));
  assert.match(await page.locator('.reading-passage').textContent(),/Paragraph for level 2/);
  assert.equal(detailRequests,1);
  await page.getByRole('button',{name:'翻译成中文',exact:true}).click();
  await page.getByRole('progressbar',{name:'中文翻译进行中'}).waitFor();
  assert(await page.getByRole('button',{name:'正在翻译…',exact:true}).isDisabled());
  await page.locator('.reading-level-switch button').nth(2).click();
  releaseTranslation();
  await page.getByRole('button',{name:'翻译成中文',exact:true}).waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('.reading-study-actions button')?.disabled);
  assert.equal(await page.locator('.reading-chinese').count(),0,'level 2 result must not appear on level 3');
  await page.locator('.reading-level-switch button').nth(1).click();
  await page.getByText('第 2 级中文正文。',{exact:true}).waitFor();
  assert.equal(await page.locator('.reading-chinese-title').textContent(),'中文标题 2');
  await page.getByRole('button',{name:'隐藏中文',exact:true}).click();
  assert.equal(await page.locator('.reading-chinese').count(),0);
  await page.getByRole('button',{name:'显示中文',exact:true}).click();
  await page.getByRole('button',{name:'生成英文配音',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'配音失败'}).waitFor();
  assert(await page.locator('.reading-passage').isVisible(),'generation failure must keep the article open');
  await page.getByRole('button',{name:'生成英文配音',exact:true}).click();
  await page.locator('.audio-generation progress:not([value])').waitFor();
  releaseSpeech();
  await page.getByRole('button',{name:'播放配音',exact:true}).waitFor();
  await page.getByRole('button',{name:'播放配音',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.audio-player audio')?.currentTime>0);
  await page.evaluate(()=>window.readingAudio=document.querySelector('.audio-player audio'));
  await page.locator('.reading-level-switch button').nth(2).click();
  await page.getByRole('heading',{name:'Reading level 3',exact:true}).waitFor();
  assert(await page.evaluate(()=>window.readingAudio.paused),'switching levels stops the old audio');
  assert.equal(await page.locator('.audio-player').count(),0);
  assert.match(await page.getByRole('link',{name:'原站阅读 · 词汇与逐段翻译 ↗'}).getAttribute('href'),/level-3\/$/);
  assert.match(await page.getByRole('link',{name:'讲义答案与教师指南 ↗'}).getAttribute('href'),/level=3&answers=1$/);
  await page.getByRole('button',{name:'查看三档对照',exact:true}).click();
  assert.equal(await page.locator('.reading-compare article').count(),3);
  assert(!/Source:|example.com/.test(await page.locator('.reading-compare').textContent()));
  assert.equal(detailRequests,1);
  await page.locator('.reading-paragraph .token').first().click();
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.locator('dialog input').first().inputValue(),'Paragraph');
  await page.keyboard.press('Escape');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'detail overflow '+width);
  }
  await page.screenshot({path:'.qa-architecture/reading-detail.png',fullPage:true});
  await page.getByRole('link',{name:'← 返回阅读目录',exact:true}).click();
  await page.locator('.reading-card').first().waitFor();
  // The catalogue keeps the selected level and search when returning from a story.
  assert.match(await page.locator('.reading-card-bottom').first().textContent(),/Level 3/);
  await page.locator('.reading-card').first().waitFor();
  failDetail=true;
  await page.locator('.reading-card').first().click();
  await page.getByRole('alert').filter({hasText:'本地读取失败'}).waitFor();
  failDetail=false;
  await page.getByRole('button',{name:'重试',exact:true}).click();
  await page.locator('.reading-level-switch button').nth(1).click();
  await page.getByRole('heading',{name:'Reading level 2',exact:true}).waitFor();
  await page.getByRole('link',{name:'← 返回阅读目录',exact:true}).click();
  await page.locator('.reading-card').first().waitFor();
  await page.getByRole('textbox',{name:'搜索新闻'}).fill('empty');
  await page.getByRole('button',{name:'搜索',exact:true}).click();
  await page.getByText('暂无匹配文章，试试其他关键词或主题。').waitFor();
  await page.getByRole('textbox',{name:'搜索新闻'}).fill('');
  await page.getByRole('button',{name:'搜索',exact:true}).click();
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'catalogue overflow '+width);
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:'.qa-architecture/reading-catalogue.png',fullPage:true});
  // A late article response must not replace the catalogue after navigation.
  let release;delayArticle=new Promise(resolve=>release=resolve);
  await page.locator('.reading-card').first().click();
  await page.getByRole('status').filter({hasText:'正在加载阅读内容'}).waitFor();
  await page.getByRole('link',{name:'分级新闻',exact:true}).click();
  release();
  await page.locator('.reading-card').first().waitFor();
  assert.equal(await page.locator('.reading-passage').count(),0);
  await page.reload();
  await page.locator('.reading-card').first().waitFor();
  assert.equal(syncPosts,3,'completed import must not start again after reload');
  await page.locator('.reading-card').first().click();
  await page.locator('.reading-level-switch button').nth(1).click();
  await page.getByText('第 2 级中文正文。',{exact:true}).waitFor();
  await page.getByRole('button',{name:'播放配音',exact:true}).waitFor();
  assert.equal(translationCalls,1,'saved translation is restored without generation');
  assert.equal(speechCalls,2,'saved audio is restored without generation');
  await page.screenshot({path:'.qa-architecture/reading-study-desktop.png',fullPage:true});
  for(const width of [768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'study controls overflow '+width);
  }
  await page.screenshot({path:'.qa-architecture/reading-study-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'播放配音',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.audio-player audio')?.currentTime>0);
  await page.evaluate(()=>window.readingAudio=document.querySelector('.audio-player audio'));
  await page.getByRole('button',{name:'主菜单',exact:true}).click();
  await page.getByRole('link',{name:'语法',exact:true}).click();
  await page.waitForFunction(()=>window.readingAudio.paused);
  assert(await page.evaluate(()=>window.readingAudio.paused),'leaving reading stops playback');
  assert.deepEqual(errors,[]);
  console.log('PASS: graded-news tab, import progress/persistence, local search/filter/paging, source-free levels/compare, vocabulary, retry/race, 4 widths');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
