const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async()=>{
  const server=await require('./browser-fixture.cjs').fixture();
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
  try{
    const page=await browser.newPage({viewport:{width:1680,height:1000}}),errors=[],calls=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(()=>{window.spoken=[];speechSynthesis.getVoices=()=>[{voiceURI:'fixture',lang:'en-US',localService:true},{voiceURI:'fixture-gb',lang:'en-GB',localService:true}];window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};speechSynthesis.speak=utterance=>window.spoken.push(utterance.text);});
    await page.addInitScript(()=>{
      window.localPlayback=0
      const play=HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play=function(){
        if(this.src.startsWith('blob:'))this.addEventListener('playing',()=>window.localPlayback++,{once:true})
        return play.call(this)
      }
    })
    const settings=await (await page.request.get(server.url+'/api/settings')).json();
    await page.route('**/api/settings',r=>r.fulfill({json:{...settings,text_ready:true}}));
    let fail=false;
    await page.route('**/api/help',r=>{
      calls.push(r.request().postDataJSON());
      return r.fulfill(fail?{status:502,json:{detail:'测试模型暂时不可用'}}:{json:{meaning:'咖啡',phonetic:'/ˈkɒfi/',sentence:'I drink coffee.',collocations:['a cup of coffee 一杯咖啡','make coffee 煮咖啡'],personal_example:'I drink coffee before work.',memory_hint:'想象上班前热咖啡的香气。'}});
    });
    await page.goto(server.url+'/#video/demo');
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
    await page.locator('.transcript').getByRole('button',{name:'coffee',exact:true}).click();
    await page.getByText('释义、音标与原句 · 可手动填写',{exact:true}).click();
    await page.getByRole('textbox',{name:'中文释义',exact:true}).fill('我自己填写的释义');
    await page.getByRole('button',{name:'保存词卡',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('dialog.word-dialog'));
    assert.equal(calls.length,1,'manual meaning must still generate learning fields');
    assert(calls[0].context.includes('cup of coffee'));
    await page.goto(server.url+'/#words');
    await page.locator('.word-select').filter({hasText:'coffee'}).click();
    const detail=page.getByRole('region',{name:'单词详情'});
    await detail.getByRole('textbox',{name:'个人例句',exact:true}).waitFor();
    await page.waitForFunction(()=>document.querySelector('.word-detail textarea')?.value==='I drink coffee before work.');
    assert.equal(await detail.getByRole('textbox',{name:'个人例句',exact:true}).inputValue(),'I drink coffee before work.');
    assert((await detail.innerText()).includes('我自己填写的释义'));
    assert.equal(await detail.getByRole('link').first().getAttribute('href'),'#video/demo/4');
    await detail.getByRole('textbox',{name:'个人例句',exact:true}).fill('I make coffee at home.');
    await detail.getByRole('button',{name:'保存学习资料',exact:true}).click();
    await detail.getByText('学习资料已保存。',{exact:true}).waitFor();
    await page.reload();
    await page.locator('.word-select').filter({hasText:'coffee'}).click();
    assert.equal(await detail.getByRole('textbox',{name:'个人例句',exact:true}).inputValue(),'I make coffee at home.');
    const dialog=page.getByRole('dialog',{name:'原句挖空'});
    await detail.getByRole('button',{name:'原句挖空',exact:true}).click();
    assert((await dialog.locator('.word-cloze').innerText()).includes('______'));
    await dialog.getByRole('textbox',{name:'你的答案'}).fill('tea');
    await dialog.getByRole('button',{name:'核对答案'}).click();
    await dialog.getByText(/还不一致/).waitFor();
    await dialog.getByRole('textbox',{name:'你的答案'}).fill(' COFFEE ');
    await dialog.getByRole('button',{name:'核对答案'}).click();
    await dialog.getByText(/答对了/).waitFor();
    await dialog.getByRole('button',{name:'关闭练习'}).click();
    await detail.getByRole('button',{name:'听音拼写',exact:true}).click();
    const spelling=page.getByRole('dialog',{name:'听音拼写'});
    await spelling.waitFor();
    assert(!(await spelling.innerText()).includes('coffee'));
    await page.waitForFunction(()=>window.localPlayback>0);
    assert.deepEqual(await page.evaluate(()=>window.spoken),[]);
    await spelling.getByRole('button',{name:'显示答案'}).click();
    await spelling.getByText('coffee',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    for(const width of [1680,1440,1024,768,390,320]){
      await page.setViewportSize({width,height:1000});
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'overflow at '+width);
    }
    await page.setViewportSize({width:1680,height:1000});
    await page.evaluate(()=>window.scrollTo(0,0));
    require('node:fs').mkdirSync('.qa-architecture',{recursive:true});
    await page.screenshot({path:'.qa-architecture/word-learning-desktop.png',fullPage:true});
    await detail.getByRole('link').first().click();
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
    assert(Math.abs(await page.locator('video').evaluate(v=>v.currentTime)-4)<.1);
    await page.goto(server.url+'/#words/add');
    await page.getByRole('textbox',{name:'英文单词或短语'}).fill('quiet');
    fail=true;
    await page.getByRole('button',{name:'保存词卡',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'测试模型暂时不可用'}).waitFor();
    assert.equal(await page.getByRole('textbox',{name:'英文单词或短语'}).inputValue(),'quiet');
    assert.deepEqual(errors,[]);
    console.log('PASS: AI on save with manual meaning, original source/time, field persistence, cloze feedback, spelling audio/hidden answer, 6 widths, failed AI preserves draft');
  }finally{await browser.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
