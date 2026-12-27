const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')

;(async()=>{
  const server=await require('./browser-fixture.cjs').fixture()
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined})
  try{
    const page=await browser.newPage(), errors=[]
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    const home=()=>page.locator('.hero-actions a').click()
    const next=page.locator('.lesson-foot button')
    async function widths(){
      for(const width of [320,390,768,1050,1440]){
        await page.setViewportSize({width,height:900})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
      }
    }
    await page.goto(server.url+'/#clips')
    await page.locator('.hero').waitFor()
    await widths()
    await button('收藏到单词本').click()
    assert.equal(await page.getByLabel('中文释义',{exact:true}).inputValue(),'早上好！我叫莉莉。')
    await button('保存词卡').click()
    await page.locator('dialog').waitFor({state:'hidden'})
    await home()
    await page.locator('video').waitFor()
    await widths()
    const answers=['早上好！我叫莉莉。','我想要一杯咖啡。','请问可以加一点牛奶吗？']
    for(let i=0;i<9;i++){
      await page.locator('.lesson-title').getByText((i%3+1)+' / 3',{exact:true}).waitFor()
      assert(await next.isDisabled())
      if(i===0)await button('慢速 0.75×').click()
      await button('播放本句').click()
      await page.waitForFunction(()=>!document.querySelector('video')?.paused)
      if(i===0)assert.equal(await page.locator('video').evaluate(v=>v.playbackRate),.75)
      else await page.locator('video').evaluate((v,end)=>v.currentTime=end-.2,[3.8,8.1,11.9][i%3])
      await page.waitForFunction(()=>document.querySelector('video')?.paused)
      if(i===0)assert(Math.abs(await page.locator('video').evaluate(v=>v.currentTime)-3.8)<.2)
      if(i===3){
        await button('开始录音').click()
        await page.getByText(/无法访问麦克风/).waitFor()
      }
      if(i>=6){
        if(i===6){
          await page.locator('.choice').filter({hasText:answers[1]}).click()
          assert(await next.isDisabled())
          await button('需要提示？看英文').click()
          await page.locator('.answer-column [lang=en]').waitFor()
        }
        await page.locator('.choice').filter({hasText:answers[i%3]}).click()
      }
      await next.click()
      if(i===0)await page.reload()
    }
    await page.getByText('今天已打卡！').waitFor()
    await page.getByText('回到首页').click()
    await page.getByRole('link',{name:'学习记录',exact:true}).click()
    await page.getByText('35 XP',{exact:true}).waitFor()
    assert.equal(await page.locator('.week-strip .checked').count(),1)
    await page.getByRole('link',{name:'每日视频课',exact:true}).first().click()
    await home()
    await page.locator('.lesson-title').waitFor()
    await page.reload()
    await page.locator('.lesson-title').waitFor()
    assert.equal(await page.locator('.lesson-title span').innerText(),'1 / 3')
    await page.locator('.lesson-wrap>.return').click()
    await page.locator('.sidebar').getByRole('link',{name:'学习路线',exact:true}).click()
    await page.getByRole('link',{name:'学习记录',exact:true}).click()
    await page.getByText('35 XP',{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS: daily clip, speed, save, resume, microphone denial, quiz retry, check-in and replay')
  }finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
