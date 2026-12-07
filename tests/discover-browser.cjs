const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const server=await require('./browser-fixture.cjs').fixture();
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],saved=new Map();
  let translations=0,speeches=0;
  const text='First paragraph.\n'+('English learning words. '.repeat(600))+'\nFinal paragraph retained.';
  const translation={title:'中文新闻标题',author:'简·史密斯',text:'第一段。\n全文译文。\n最后一段。'};
  page.on('pageerror',e=>errors.push(e.message));
  const wav=Buffer.alloc(44+16000);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  await page.route('**/api/discover/**',async r=>{
    const url=new URL(r.request().url()),path=url.pathname;
    if(path.includes('/articles')){
      const id=path.split('/')[4];
      if(path.endsWith('/translation')){
        translations++;
        const state=saved.get(id)||{};state.translation=translation;saved.set(id,state);
        return r.fulfill({json:translation});
      }
      if(path.endsWith('/speech')){
        speeches++;
        const state=saved.get(id)||{};state.audio_url='/api/discover/articles/'+id+'/audio';saved.set(id,state);
        return r.fulfill({json:{audio_url:state.audio_url}});
      }
      if(path.endsWith('/audio'))return r.fulfill({contentType:'audio/wav',body:wav});
      const response=await r.fetch();const data=await response.json();
      return r.fulfill({json:{...data,...saved.get(data.id)}});
    }
    const date=path.endsWith('/nasa')?'Mon, 07 Dec 2026 01:00:00 +0000':path.endsWith('/conversation')?'2026-12-07T01:00:00Z':'2026-12-07';
    await r.fulfill({json:{data:[{title:'Complete news fixture',url:'https://example.org/full',summary:text,date,author:'Jane Smith'}],saved:''}});
  });
  await page.goto(server.url+'/#discover');
  for(const name of ['The Conversation · 学者解读','NASA 官方资讯','freeCodeCamp · 科技学习']){
    await page.getByRole('button',{name,exact:true}).click();
    await page.getByRole('button',{name:'阅读原文',exact:true}).waitFor();
    assert((await page.locator('.news p').innerText()).includes('2026-12-07'));
  }
  const sidebar=await page.locator('.discover-history').boundingBox();
  const list=await page.locator('.news').boundingBox();
  assert(sidebar.x>list.x+list.width,'history is in the right sidebar');
  assert.equal(await page.locator('.history-day').count(),7);
  await page.locator('.history-day').first().click();
  await page.getByRole('button',{name:'阅读原文',exact:true}).waitFor();
  assert.equal(await page.locator('.history-day[aria-pressed="true"]').count(),1);
  await page.getByRole('button',{name:'阅读原文',exact:true}).click();
  await page.getByRole('heading',{name:'英文原文',exact:true}).waitFor();
  assert.equal(await page.locator('.hot-title').textContent(),'Complete news fixture');
  assert.equal(await page.locator('.token-line[lang="en"]').textContent()===text,true,'original content is complete');
  assert.equal(await page.locator('.hot-passage-tools').count(),0,'no artificial reading segments');
  await page.getByRole('button',{name:'生成全文中文译文',exact:true}).click();
  await page.getByRole('button',{name:'译文已保存',exact:true}).waitFor();
  assert.equal(await page.locator('.hot-title-chinese').textContent(),translation.title);
  assert.equal(await page.locator('.hot-author[lang="zh-CN"]').textContent(),translation.author);
  assert.equal(await page.locator('.hot-paragraph-translation').textContent(),translation.text);
  await page.getByRole('button',{name:'生成全文配音',exact:true}).click();
  await page.getByRole('button',{name:'配音已保存',exact:true}).waitFor();
  await page.locator('.audio-player-controls').waitFor();
  const articleUrl=page.url();
  await page.reload();
  await page.getByRole('button',{name:'译文已保存',exact:true}).waitFor();
  await page.getByRole('button',{name:'配音已保存',exact:true}).waitFor();
  assert.equal(await page.locator('.hot-title-chinese').textContent(),translation.title);
  await page.getByRole('link',{name:'← 返回英文热榜',exact:true}).click();
  await page.getByRole('button',{name:'阅读原文',exact:true}).click();
  await page.getByRole('button',{name:'译文已保存',exact:true}).waitFor();
  assert.equal(page.url(),articleUrl);
  assert.equal(translations,1);assert.equal(speeches,1);
  for(const width of [2560,1440,1024,768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow at '+width);
  }
  await page.setViewportSize({width:1440,height:1000});
  const stored=page.waitForResponse(r=>r.url().endsWith('/api/article') && r.request().method()==='POST');
  await page.getByRole('button',{name:'存入文章库',exact:true}).click();
  const response=await stored;assert(response.ok());
  const article=await (await page.request.get(server.url+'/api/article/'+(await response.json()).id)).json();
  assert.equal(article.body.map(p=>p[0]).join('\n')===text.split('\n').map(p=>p.trim()).join('\n'),true,'stored original is complete');
  assert.deepEqual(errors,[]);
  console.log('PASS: right sidebar history, 3 date formats, whole article, title/author/full translation, saved audio, reload/reopen reuse, responsive layout');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
