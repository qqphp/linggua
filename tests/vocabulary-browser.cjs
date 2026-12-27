const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async()=>{
  const server=await require('./browser-fixture.cjs').fixture();
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
    const page=await browser.newPage({viewport:{width:1680,height:1000}}),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const library=await (await page.request.get(server.url+'/api/library')).json();
    const words=Array.from({length:43},(_,i)=>({
      id:i+1,term:'word'+String(i+1).padStart(2,'0'),meaning:'用于检查连续浏览的单词释义',deck:'入门基础',due:'',
      examples:Array.from({length:16},(_,j)=>({sentence:`I use word${String(i+1).padStart(2,'0')} every day. Example ${j+1}.`,source:'入门词汇'}))
    }));
    const folders=Array.from({length:30},(_,i)=>({kind:'word',name:i?'词典 '+i:'入门基础',description:'',sort:i}));
    await page.route('**/api/library',route=>route.fulfill({json:{...library,words,folders}}));
    await page.goto(server.url+'/#words');
    const list=page.locator('.word-list-scroll'),detail=page.locator('.word-detail-scroll'),directory=page.locator('.collection-sidebar');
    const pagination=page.getByRole('navigation',{name:'单词分页'}),navigation=page.locator('.word-navigation');
    const previous=navigation.getByRole('button',{name:'上一个',exact:true}),next=navigation.getByRole('button',{name:'下一个',exact:true});
    const selected=page.locator('.word-select[aria-pressed=true]');
    const expectWord=async n=>{
      await page.getByRole('heading',{name:'word'+String(n).padStart(2,'0'),exact:true}).waitFor();
      assert.equal(await selected.locator('strong').innerText(),'word'+String(n).padStart(2,'0'));
    };
    const scrollState=()=>page.evaluate(()=>[window.scrollY,...['.collection-sidebar','.word-list-scroll','.word-detail-scroll'].map(selector=>document.querySelector(selector).scrollTop)]);
    await expectWord(1);
    assert.equal(await page.locator('.word-select').count(),20);
    assert(await previous.isDisabled());
    assert(await pagination.getByRole('button',{name:'上一页',exact:true}).isDisabled());
    const footerBefore=await pagination.boundingBox(),navigationBefore=await navigation.boundingBox();
    await directory.evaluate(element=>element.scrollTop=element.scrollHeight);
    const directoryState=await scrollState();
    assert(directoryState[1]>0);
    assert.deepEqual([directoryState[0],directoryState[2],directoryState[3]],[0,0,0]);
    await list.hover();
    await page.mouse.wheel(0,900);
    await page.waitForFunction(()=>document.querySelector('.word-list-scroll').scrollTop>0);
    const listState=await scrollState();
    assert.equal(listState[0],0);
    assert.equal(listState[1],directoryState[1]);
    assert.equal(listState[3],0);
    await detail.hover();
    await page.mouse.wheel(0,3000);
    await page.waitForFunction(()=>document.querySelector('.word-detail-scroll').scrollTop>0);
    const detailState=await scrollState();
    assert.deepEqual(detailState.slice(0,3),listState.slice(0,3));
    assert.deepEqual(await pagination.boundingBox(),footerBefore,'pagination must stay in place while panes scroll');
    assert.deepEqual(await navigation.boundingBox(),navigationBefore,'word controls must stay in place while panes scroll');
    await next.click();
    await expectWord(2);
    assert.equal(await detail.evaluate(element=>element.scrollTop),0);
    await pagination.getByRole('button',{name:'下一页',exact:true}).click();
    await expectWord(21);
    assert.equal(await list.evaluate(element=>element.scrollTop),0);
    assert((await pagination.innerText()).includes('2 / 3'));

    await page.locator('.word-select').last().click();
    await expectWord(40);
    await page.keyboard.press('ArrowDown');
    await expectWord(41);
    assert.equal(await selected.evaluate(element=>element===document.activeElement),true,'keyboard focus must follow across pages');
    assert((await pagination.innerText()).includes('3 / 3'));
    await page.keyboard.press('ArrowUp');
    await expectWord(40);
    assert((await pagination.innerText()).includes('2 / 3'));
    const visible=await selected.evaluate(element=>{
      const row=element.getBoundingClientRect(),list=element.parentElement.getBoundingClientRect();
      return row.top>=list.top-1 && row.bottom<=list.bottom+1;
    });
    assert(visible,'backward crossing must reveal the last word on the previous page');
    await next.click();
    await expectWord(41);
    await previous.click();
    await expectWord(40);
    await pagination.getByRole('button',{name:'下一页',exact:true}).click();
    await expectWord(41);
    await selected.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expectWord(43);
    assert(await next.isDisabled());
    assert(await pagination.getByRole('button',{name:'下一页',exact:true}).isDisabled());
    await page.keyboard.press('ArrowDown');
    await expectWord(43);
    await pagination.getByRole('button',{name:'上一页',exact:true}).click();
    await pagination.getByRole('button',{name:'上一页',exact:true}).click();
    await expectWord(1);
    await selected.focus();
    await page.keyboard.press('ArrowUp');
    await expectWord(1);
    await page.keyboard.press('ArrowDown');
    await expectWord(2);
    const personal=page.getByRole('textbox',{name:'个人例句',exact:true});
    await personal.fill('First line\nSecond line');
    await personal.press('ArrowUp');
    await personal.press('ArrowDown');
    await expectWord(2);
    assert.equal(await personal.inputValue(),'First line\nSecond line');

    const search=page.getByRole('textbox',{name:'搜索当前库'});
    await search.fill('word43');
    await expectWord(43);
    assert((await pagination.innerText()).includes('1 / 1'));
    assert(await previous.isDisabled());
    assert(await next.isDisabled());
    await search.fill('no matching word');
    await page.getByRole('heading',{name:'没有匹配的单词'}).waitFor();
    await page.getByRole('button',{name:'查看全部',exact:true}).click();
    await expectWord(1);
    await directory.getByRole('button').filter({hasText:'入门基础'}).click();
    await expectWord(1);
    await page.getByRole('button',{name:'学 5 个新词',exact:true}).waitFor();

    for(const [width,height] of [[1680,1000],[1440,900],[1280,720],[1024,768],[768,1000],[390,844],[320,640]]){
      await page.setViewportSize({width,height});
      const bounds=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,footer:document.querySelector('.words-pagination').getBoundingClientRect().bottom,controls:document.querySelector('.word-navigation').getBoundingClientRect().bottom,list:document.querySelector('.word-list-scroll').clientHeight,detail:document.querySelector('.word-detail-scroll').clientHeight}));
      assert(bounds.scrollWidth<=bounds.width,`horizontal overflow at ${width}`);
      assert(bounds.list>0 && bounds.detail>0,`panes must remain usable at ${width}`);
      if(width>700){
        assert(bounds.scrollHeight<=height+1,`page scroll at ${width}: ${JSON.stringify(bounds)}`);
        assert(bounds.footer<=height && bounds.controls<=height,`controls outside viewport at ${width}`);
      }
    }
    await page.setViewportSize({width:1440,height:900});
    require('node:fs').mkdirSync('.qa-architecture/words-workspace',{recursive:true});
    await page.screenshot({path:'.qa-architecture/words-workspace/desktop.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'.qa-architecture/words-workspace/mobile.png',fullPage:true});
    assert.deepEqual(errors,[]);
    console.log('PASS: three independent scroll panes, fixed pagination/word controls, 20-word pages, cross-page buttons and keyboard focus, boundaries, editing, search/empty results, 5-word learning batch, seven viewport sizes');
  }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
