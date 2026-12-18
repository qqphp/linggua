const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{const server=await require('./browser-fixture.cjs').fixture();const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/api/reading/sync',r=>r.fulfill({json:{total:0,saved:0,complete:true}}));
const routes=['stats','videos','videos/manage','videos/download','articles','articles/manage','articles/add','words','words/manage','words/add','review','grammar','grammar/practice','grammar/reading','sounds','sounds/practice','translation','settings','settings/general','settings/voice','settings/network','settings/logs','article/1','video/demo','reading'];
for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:1000});for(const route of routes){await page.goto(server.url+'/#'+route);await page.locator('main').waitFor();await page.waitForTimeout(60);const result=await page.locator('main').evaluate(m=>({padding:getComputedStyle(m).paddingLeft,overflow:document.documentElement.scrollWidth>innerWidth}));assert.equal(result.padding,width<=700?'12px':'16px',route);assert(!result.overflow,route+' overflow at '+width);}}
await page.setViewportSize({width:1440,height:1000});
await page.goto(server.url+'/#settings');
await page.getByRole('link',{name:'网络设置',exact:true}).click();
const textModel=page.getByRole('region',{name:'文字大模型',exact:true});
const bailian=page.getByRole('region',{name:'阿里云百炼（千问）',exact:true});
const textMode=textModel.getByLabel('代理模式');
const bailianMode=bailian.getByLabel('代理模式');
await textMode.waitFor();
assert.equal(await textMode.inputValue(),'system');
assert.equal(await bailianMode.inputValue(),'system');
await textMode.selectOption('direct');
await bailianMode.selectOption('custom');
await bailian.getByLabel('代理地址').fill('socks5://127.0.0.1:7890');
await page.getByRole('button',{name:'保存设置',exact:true}).click();
await bailian.getByText('已保存 socks5://127.0.0.1:7890，留空沿用。',{exact:true}).waitFor();
await page.reload();
await bailian.getByText('已保存 socks5://127.0.0.1:7890，留空沿用。',{exact:true}).waitFor();
assert.equal(await textMode.inputValue(),'direct');
assert.equal(await bailianMode.inputValue(),'custom');
await bailianMode.selectOption('system');
await page.getByRole('button',{name:'取消更改',exact:true}).click();
assert.equal(await bailianMode.inputValue(),'custom');
await page.goto(server.url+'/#video/demo');await page.getByRole('button',{name:'播放第 3 句',exact:true}).click();await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=8.3);assert(await page.locator('.cue.active').count());await page.waitForFunction(()=>document.querySelector('.caption')?.textContent.includes('Can I have'));await page.evaluate(()=>window.qaVideo=document.querySelector('video'));await page.getByRole('link',{name:'语法',exact:true}).click();await page.waitForFunction(()=>window.qaVideo.paused);
await page.getByPlaceholder('搜索语法点').fill('介词');await page.getByRole('button',{name:'介词',exact:true}).click();await page.getByRole('button',{name:'填空练习',exact:true}).click();await page.getByRole('textbox',{name:'填入单词'}).fill('at');await page.getByRole('button',{name:'检查答案',exact:true}).click();await page.getByText('答对了',{exact:true}).waitFor();
await page.goto(server.url+'/#sounds');
await page.locator('.phoneme-grid button').first().waitFor();
for(const [tab,accent] of [['美音 US','US'],['英音 UK','GB']]){
  await page.getByRole('button',{name:tab}).click();
  const count=await page.evaluate(async accent=>{
    const player=document.querySelector('main audio'),paths=new Set();
    for(const button of document.querySelectorAll('.phoneme-grid button')){
      button.click();
      await Promise.resolve();
      const symbol=button.firstChild.textContent.trim();
      if(!decodeURI(new URL(player.src).pathname).endsWith('/sounds/'+accent+'/phonemes/'+symbol+'.mp3'))throw Error(player.src);
      paths.add(player.src);
      if(accent==='GB'){
        for(const variant of ['GB','US'])paths.add('/assets/sounds/'+variant+'/sentences/'+symbol+'.mp3');
      }
      for(const word of document.querySelectorAll('aside .sound-word,aside .two button')){
        word.click();
        const label=word.textContent.trim().split(' ')[0].replace('听示范','');
        if(!new URL(player.src).pathname.endsWith('/sounds/'+accent+'/words/'+label+'.mp3'))throw Error(player.src);
        paths.add(player.src);
      }
    }
    const ctx=new AudioContext();
    for(const url of paths){
      const clip=await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      if(!clip.getChannelData(0).some(x=>Math.abs(x)>.05))throw Error(url);
    }
    await ctx.close();
    return paths.size;
  },accent);
  assert.equal(count,accent==='US'?105:194);
}
await page.locator('.phoneme-grid button').nth(1).click();
await page.locator('.practice-banner').click();
const sample=page.locator('main audio').first();
for(const [name,rate] of [['常速',1],['慢速 0.7×',.7],['A · 示范',null]]){
  await page.getByRole('button',{name,exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('main audio').currentTime>0);
  assert.equal(await sample.evaluate(a=>decodeURI(new URL(a.src).pathname)),'/assets/sounds/GB/sentences/ɪ.mp3');
  if(rate)assert.equal(await sample.evaluate(a=>a.playbackRate),rate);
}
const sentence=await page.locator('main p[lang=en]').innerText();
await page.getByRole('button',{name:'美音 US'}).click();
await page.waitForFunction(()=>document.querySelector('main audio').src.includes('/US/sentences/') && document.querySelector('main audio').currentTime>0,null,{timeout:4000});
assert.equal(await page.locator('main p[lang=en]').innerText(),sentence);
assert.equal(await sample.evaluate(a=>decodeURI(new URL(a.src).pathname)),'/assets/sounds/US/sentences/ɪ.mp3');
await page.addInitScript(()=>{
  window.qaStopped=0;window.qaDeny=false;
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{if(window.qaDeny)throw new DOMException('Denied','NotAllowedError');return {getTracks:()=>[{stop(){window.qaStopped++}}]}}});
  window.MediaRecorder=class {state='inactive';start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['fixture'],{type:'audio/webm'})});this.onstop?.()}};
});
await page.goto(server.url+'/#sounds/practice');await page.reload();await page.getByRole('button',{name:'开始跟读录音',exact:true}).click();await page.getByRole('button',{name:'停止录音',exact:true}).click({timeout:3000});const oldRecording=await page.locator('audio[aria-label="B · 我的录音"]').getAttribute('src');assert(oldRecording);
await page.evaluate(()=>window.qaDeny=true);await page.getByRole('button',{name:'开始跟读录音',exact:true}).click();await page.locator('.toast.bad').waitFor();assert.equal(await page.locator('audio[aria-label="B · 我的录音"]').getAttribute('src'),oldRecording);
await page.evaluate(()=>window.qaDeny=false);await page.getByRole('button',{name:'开始跟读录音',exact:true}).click();const stopped=await page.evaluate(()=>window.qaStopped);await page.getByRole('link',{name:'语法',exact:true}).click();await page.waitForFunction(before=>window.qaStopped>before,stopped);
const legacySettings=await page.request.put(server.url+'/api/settings',{data:{rate:.85,voice_us:'legacy-us',voice_gb:'legacy-gb'}});
assert(legacySettings.ok());
const checks=await legacySettings.json();
await page.goto(server.url+'/#settings/voice');
await page.reload();
await page.getByRole('heading',{name:'阿里云百炼配置'}).waitFor();
assert.equal(await page.getByLabel(/^(美音|英音)/).count(),0);
assert.equal(await page.getByRole('slider',{name:/语速/}).count(),0);
assert.equal(await page.getByText(/FFmpeg.*Node\.js/).count(),0);
await page.getByRole('link',{name:'全局设置',exact:true}).click();
await page.getByRole('heading',{name:'全局设置',exact:true}).waitFor();
await page.getByText(`FFmpeg ${checks.ffmpeg?'可用':'未找到'} · Node.js ${checks.node?'可用':'未找到'}`,{exact:true}).waitFor();
const rate=page.getByRole('slider',{name:/语速/});
await page.getByRole('slider',{name:'语速 0.85×'}).waitFor();
await rate.press('ArrowRight');
assert.equal(await rate.inputValue(),'0.9');
await page.getByRole('button',{name:'取消更改',exact:true}).click();
assert.equal(await rate.inputValue(),'0.85');
await rate.press('ArrowRight');
const savedRate=page.waitForResponse(response=>response.url()===server.url+'/api/settings' && response.request().method()==='PUT');
await page.getByRole('button',{name:'保存设置',exact:true}).click();
const saved=await (await savedRate).json();
assert.equal(saved.voice_us,'legacy-us');
assert.equal(saved.voice_gb,'legacy-gb');
await page.reload();
await page.getByRole('slider',{name:'语速 0.9×'}).waitFor();
assert.equal(await rate.inputValue(),'0.9');
assert.deepEqual(errors,[]);console.log('PASS: 24 routes x 4 widths, global and proxy settings, video refs/caption/cleanup, grammar input/answer, recording failure preservation/cleanup');
}finally{await browser.close();await server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
