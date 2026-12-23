const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')

;(async()=>{
  const server=await require('./browser-fixture.cjs').fixture()
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined})
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[]
    const notes={},calls=[]
    let fail=false
    page.on('pageerror',error=>errors.push(error.message))
    const settings=await (await page.request.get(server.url+'/api/settings')).json()
    await page.route('**/api/settings',route=>route.fulfill({json:{...settings,text_ready:true}}))
    await page.route('**/api/library',async route=>{
      const response=await route.fetch()
      await route.fulfill({json:{...await response.json(),grammar_notes:notes}})
    })
    await page.route('**/api/help',route=>{
      const data=route.request().postDataJSON()
      assert.equal(data.kind,'grammar')
      calls.push(data)
      if(fail)return route.fulfill({status:502,json:{detail:'生成失败'}})
      if(data.regenerate){
        notes[data.text]='### 重新生成的讲解\n\n**新内容**'
        return route.fulfill({json:{text:notes[data.text]}})
      }
      return route.fulfill({json:{text:'### 核心结构\n\n**have / has** + `过去分词`\n\n- I have finished my homework.\n- 我已经完成了作业。\n\n### 常见用法\n\n| 主语 | 动词 |\n| --- | --- |\n| I | have |\n\n### 容易混淆的地方\n\n现在完成时强调与现在的联系。\n\n<script>window.unsafe=true</script>'}})
    })
    await page.goto(server.url+'/#grammar')
    await page.getByRole('button',{name:'让 AI 讲一遍',exact:true}).click()
    const note=page.locator('.grammar-note')
    await note.locator('h3').first().waitFor()
    assert.equal(await note.locator('h3').count(),3)
    assert.equal(await note.locator('strong').innerText(),'have / has')
    assert.equal(await note.locator('li').count(),2)
    assert.equal(await note.locator('table').count(),1)
    assert.equal(await note.locator('script').count(),0)
    assert.equal(await page.evaluate(()=>window.unsafe),undefined)
    assert(!(await note.innerText()).includes('###'))
    assert.equal(await page.getByRole('button',{name:'让 AI 讲一遍',exact:true}).count(),0)
    await page.getByRole('button',{name:'重新生成',exact:true}).click()
    await note.getByText('新内容',{exact:true}).waitFor()
    assert.equal(calls[1].regenerate,true)
    await page.reload()
    await note.getByText('新内容',{exact:true}).waitFor()
    assert.equal(calls.length,2,'reload must not call the model')
    fail=true
    await page.getByRole('button',{name:'重新生成',exact:true}).click()
    await page.getByRole('alert').filter({hasText:'生成失败'}).waitFor()
    assert.equal(await note.locator('strong').innerText(),'新内容')
    await page.goto('about:blank')
    await page.goto(server.url+'/#grammar')
    await note.getByText('新内容',{exact:true}).waitFor()
    assert.equal(calls.length,3,'reopen must not call the model')
    for(const width of [1440,768,390,320]){
      await page.setViewportSize({width,height:1000})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
    }
    assert.deepEqual(errors,[])
    console.log('PASS: Markdown, reload/reopen without AI requests, regeneration, failure preserves saved content, desktop/mobile')
  }finally{await browser.close();await server.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
