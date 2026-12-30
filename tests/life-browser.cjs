const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const exams=require('../src/features/training/lifeChecks.json')
const {stories}=require('../src/features/training/reading/stories.ts')

;(async()=>{
  const server=await require('./browser-fixture.cjs').fixture()
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined})
  try{
    const page=await browser.newPage(),errors=[],requests=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url().includes('/api/video/'))errors.push(r.url())})
    await page.route('**/api/settings',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,json:{...await response.json(),text_ready:true}})
    })
    await page.route('**/api/help',async route=>{
      const payload=route.request().postDataJSON()
      requests.push(payload)
      await route.fulfill({json:payload.kind==='dialogue'?
        {reply:'How are you?',zh:'你好吗？',feedback:'问候很自然。',example:'Hello!'}:
        {sentences:[{id:1,original:payload.text,corrected:'Hi, Sam!',reason:'人名首字母大写。'}]}})
    })
    const go=name=>page.goto(server.url+'/#'+name)
    const button=name=>page.getByRole('button',{name,exact:true})
    const widths=async()=>{
      for(const width of [320,390,768,1360]){
        await page.setViewportSize({width,height:900})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+page.url())
      }
    }
    await page.clock.setFixedTime(new Date(2027,0,7,12))
    await go('home')
    await page.locator('.hero .start-btn').click()
    await page.locator('.phonics').waitFor()
    await widths()
    for(let i=0;i<3;i++){
      await page.locator('.blend').click()
      await page.locator('.advance').click()
    }
    for(let i=0;i<3;i++){
      await page.locator('.listen').click()
      await button('看提示').click()
      const answer=await page.locator('.hint b').innerText()
      for(const chunk of answer.split(' · '))await button(chunk).click()
      if(i===1)await button('检查拼写').click()
      if(i<2)await page.locator('.advance').click()
    }
    await page.locator('.recap .start-btn').click()
    await page.locator('.listen-dialogue').waitFor()
    await widths()
    assert(await button('Hello!').isDisabled())
    await button('播放对话').click()
    await button('Hello!').click()
    await button('告别').click()
    const next=page.locator('.finish a')
    assert.equal(await next.getAttribute('href'),'#practice/speak/life/01')
    await next.click()
    await page.locator('.life-speaking').waitFor()
    await widths()
    for(const name of ['说好了，核对示范','下一轮','说好了，核对示范','完成情景对话'])await button(name).click()
    await next.click()
    await page.locator('.story-desk').waitFor()
    await widths()
    for(const [i,[,answer]] of stories['life-01'].questions.entries()){
      if(i)await page.locator('.story-desk .next').click()
      await page.locator('.options button').filter({hasText:answer}).click()
    }
    await next.click()
    const draft=page.locator('#writing-draft')
    await draft.fill('Hi, sam!')
    await widths()
    await button('AI 逐句批改').click()
    await page.getByText('人名首字母大写。',{exact:true}).waitFor()
    assert.equal(await draft.inputValue(),'Hi, sam!')
    await draft.fill('Hi, Sam!')
    await button('检查初稿').click()
    await button('已核对，完成写作').click()
    assert.equal(await next.getAttribute('href'),'#challenge/transfer/1')
    await next.click()
    await page.locator('.challenge audio').first().evaluate(a=>a.play())
    await button('早上').click()
    await page.getByLabel('搭配填空').fill('good morning')
    await button('核对搭配').click()
    await page.getByLabel('我已开口回应',{exact:false}).check()
    await page.getByLabel('本次表达').fill('Good morning, Ann!')
    await page.getByLabel('我已核对内容',{exact:false}).check()
    await button('记录听辨结果与表达自评').click()
    assert.equal(await page.locator('.challenge .button-link').getAttribute('href'),'#practice/listen/life/02')
    await go('practice/speak/life/02')
    await button('AI 自由对话').click()
    for(const phrase of ['Hello!','I am fine.']){
      await page.locator('.life-speaking textarea').fill(phrase)
      await button('发送文字给 AI').click()
      await page.locator('.life-speaking textarea:enabled').waitFor()
    }
    await button('我已开口练习，完成对话').click()
    assert.deepEqual(requests.map(m=>m.kind),['writing','dialogue','dialogue'])
    assert.match(requests[2].context,/How are you/)
    const work=await page.evaluate(()=>JSON.parse(localStorage.getItem('linggua.path.v1')).drafts)
    assert.match(work['writing/A0/life-01/feedback'],/Hi, sam! → Hi, Sam!/)
    assert.match(work['dialogue/life-02'],/How are you/)
    await go('evaluate/1')
    await page.locator('.evaluation .report').waitFor()
    await widths()
    await page.locator('.intro .cta').click()
    const panel=page.locator('.check-panel')
    for(const skill of ['listen','speak','read','write']){
      await page.waitForURL('**/#evaluate/1/'+skill)
      await panel.waitFor()
      if(skill==='listen' || skill==='read'){
        for(const [i,row] of exams[0][skill].entries()){
          const question=panel.locator('.question').nth(i)
          if(skill==='listen')await question.locator('audio').evaluate(a=>a.play())
          await question.getByRole('button',{name:row[skill==='listen'?2:1],exact:true}).click()
        }
        await button('提交两题').click()
      }else{
        if(skill==='write')await panel.getByRole('textbox').fill(exams[0].write[3])
        await button((skill==='write'?'写':'说')+'好了，对照示范').click()
        const boxes=panel.getByRole('checkbox')
        await boxes.first().check()
        if(skill==='write')await boxes.last().check()
        await panel.locator('button').filter({hasText:'记录自评'}).click()
      }
      await panel.locator('.outcome').waitFor()
      await panel.locator('footer a').last().click()
    }
    await page.getByText('最近成绩 7 / 8').waitFor()
    await page.getByText('回练口语 →').waitFor()
    await page.clock.setFixedTime(new Date(2027,0,8,12))
    await go('home')
    await page.reload()
    assert.equal(await page.locator('.hero .start-btn').getAttribute('href'),'#sounds/phonics/1')
    await go('evaluate')
    await page.locator('.intro .cta').click()
    await page.getByText(exams[1].speak[0],{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS: phonics and a full scene, AI text workflows with mock replies, four-part evaluation, delayed alternate form, widths')
  }finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
