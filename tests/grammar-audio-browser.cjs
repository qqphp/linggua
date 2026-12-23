const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')

;(async()=>{
  const {lessons}=await import('../src/content.ts')
  const {grammarAudioPath}=await import('../src/features/grammar/audio.ts')
  const server=await require('./browser-fixture.cjs').fixture()
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined})
  try{
    const page=await browser.newPage(),errors=[]
    page.setDefaultTimeout(10000)
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(server.url+'/#grammar')
    let played=0
    for(const lesson of lessons){
      await page.getByRole('textbox',{name:'搜索语法点'}).fill(lesson.title)
      await page.locator('.grammar-group button').click()
      assert.equal(await page.locator('.grammar-example').count(),5,lesson.title)
      for(const [english,chinese] of lesson.examples){
        const row=page.locator('.grammar-example').filter({hasText:english})
        assert((await row.innerText()).includes(chinese))
        await row.getByRole('button',{name:'朗读例句：'+english,exact:true}).click()
        await page.waitForFunction(path=>{
          const audio=document.querySelector('.page-grammar audio')
          return audio && new URL(audio.src).pathname===path && !audio.paused && audio.currentTime>0
        },grammarAudioPath(english))
        assert(await row.getByRole('button').getAttribute('aria-pressed')==='true')
        await row.getByRole('button').click()
        played++
      }
    }
    assert.equal(played,110)
    assert.deepEqual(errors,[])
    console.log('PASS: all 22 lessons show 5 bilingual examples; all 110 example buttons play local audio')
  }finally{await browser.close();await server.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
