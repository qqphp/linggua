const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const server=await require('./browser-fixture.cjs').fixture();
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
try{
  const page=await browser.newPage(),errors=[],translated=[];
  const text='First paragraph.\n'+('English learning words. '.repeat(600))+'\nFinal paragraph retained.';
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/discover/**',r=>r.fulfill({json:{data:[{title:'Complete news fixture',url:'https://example.org/full',summary:text,date:'2026-12-06',author:'Jane Smith'}],saved:''}}));
  await page.route('**/api/help',async r=>{
    const body=r.request().postDataJSON();translated.push(body.text);
    assert(body.text.length<=8000);
    await r.fulfill({json:{text:'中文第 '+translated.length+' 段'}});
  });
  await page.goto(server.url+'/#discover');
  for(const name of ['The Conversation · 学者解读','NASA 官方资讯','freeCodeCamp · 科技学习']){
    await page.getByRole('button',{name,exact:true}).click();
    await page.getByRole('button',{name:'学习详情',exact:true}).waitFor();
  }
  assert.equal(await page.getByRole('button',{name:'Hacker News',exact:true}).count(),0);
  await page.getByRole('button',{name:'学习详情',exact:true}).click();
  await page.getByRole('heading',{name:'原文全文 · 中英对照'}).waitFor();
  assert.equal((await page.locator('.token-line[lang="en"]').allTextContents()).join('')===text,true,'rendered body is complete');
  assert.equal(await page.getByRole('button',{name:/播放第 \d+ 段/}).count(),Math.ceil(text.length/4001));
  await page.getByRole('button',{name:'生成全文中文译文',exact:true}).click();
  await page.getByRole('button',{name:'重新生成全文译文',exact:true}).waitFor();
  assert.equal(translated.join('')===text,true,'translated body is complete');
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/article') && r.request().method()==='POST');
  await page.getByRole('button',{name:'存入文章库',exact:true}).click();
  const response=await saved;assert(response.ok());
  const article=await (await page.request.get(server.url+'/api/article/'+(await response.json()).id)).json();
  assert.equal(article.body.map(p=>p[0]).join('\n')===text.split('\n').map(p=>p.trim()).join('\n'),true,'stored body is complete');
  assert.deepEqual(errors,[]);
  console.log('PASS: full body rendering, 3 sources, chunked translation, paragraph speech controls, full article storage');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
