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
  const levels=[1,2,3].map(level=>({level,title:'Reading level '+level,summary:'Summary '+level,content:'Paragraph for level '+level+'.\n\nSource: Original reporting.\nhttps://example.com/source'}));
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
    if(url.pathname.endsWith('/articles'))return r.fulfill({json:{data:stories}});
    assert(!url.pathname.endsWith('/search'),'search must run locally');
    assert(!url.pathname.includes('/level/'),'level switches must use the saved article');
    detailRequests++;
    if(failDetail)return r.fulfill({status:500,json:{detail:'本地读取失败，请重试。'}});
    if(delayArticle)await delayArticle;
    return r.fulfill({json:{data:{...stories[0],levels}}});
  });
  await page.goto(server.url+'/#reading');
  await page.getByRole('tab',{name:'分级新闻',selected:true}).waitFor();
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
  await page.locator('.reading-levels button').nth(1).click();
  await page.getByRole('textbox',{name:'搜索新闻'}).fill('story 0');
  await page.getByRole('button',{name:'搜索',exact:true}).click();
  await page.getByText('搜索本地全部文章的标题与摘要').waitFor();
  assert.equal(await page.locator('.reading-card').count(),1);
  await page.locator('.reading-card').first().click();
  await page.getByRole('heading',{name:'Reading level 2',exact:true}).waitFor();
  assert(!/Source:|example.com/.test(await page.locator('.reading-passage').textContent()));
  assert.match(await page.locator('.reading-passage').textContent(),/Paragraph for level 2/);
  assert.equal(detailRequests,1);
  await page.locator('.reading-level-switch button').nth(2).click();
  await page.getByRole('heading',{name:'Reading level 3',exact:true}).waitFor();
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
  assert.equal(await page.locator('.reading-levels button[aria-pressed=true]').textContent(),'Level 3拓展阅读');
  await page.locator('.reading-levels button').nth(1).click();
  await page.locator('.reading-card').first().waitFor();
  failDetail=true;
  await page.locator('.reading-card').first().click();
  await page.getByRole('alert').filter({hasText:'本地读取失败'}).waitFor();
  failDetail=false;
  await page.getByRole('button',{name:'重试',exact:true}).click();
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
  await page.getByRole('link',{name:'阅读',exact:true}).click();
  release();
  await page.locator('.reading-card').first().waitFor();
  assert.equal(await page.locator('.reading-passage').count(),0);
  await page.reload();
  await page.locator('.reading-card').first().waitFor();
  assert.equal(syncPosts,3,'completed import must not start again after reload');
  assert.deepEqual(errors,[]);
  console.log('PASS: graded-news tab, import progress/persistence, local search/filter/paging, source-free levels/compare, vocabulary, retry/race, 4 widths');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
