const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
const server=await require('./browser-fixture.cjs').fixture();
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || undefined});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
  let browserReports=0;page.on('request',r=>{if(r.url().includes('/request-logs/browser'))browserReports++});
  const wav=Buffer.alloc(44+1600);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  await page.route('https://help-static-aliyun-doc.aliyuncs.com/**',r=>r.fulfill({contentType:'audio/wav',body:wav}));
  await page.route('https://media.example/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'}));
  await page.goto(server.url+'/#settings/logs');
  await page.getByText('暂无请求日志。',{exact:true}).waitFor();
  assert(await page.getByRole('button',{name:'清除全部日志',exact:true}).isDisabled());
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const image=new Image();image.onload=resolve;image.onerror=reject;
    image.src='https://media.example/image.svg?token=private-browser-token&size=1';document.body.append(image);
  }));
  await page.getByRole('link',{name:'语音配置',exact:true}).click();
  await page.locator('.voice-detail audio').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.querySelector('.voice-detail audio')?.readyState>=1);
  assert.equal((await (await page.request.get(server.url+'/api/settings/request-logs')).json()).total,0,'cover/official preview loads do not create logs');
  assert.equal(browserReports,0,'browser resource reporting is removed');
  const seed=`
import sys
from linggua.db import storage_context
from linggua.request_log import record
with storage_context(sys.argv[1]):
 for index in range(35):
  category=('文本大模型','语音配音','YouTube解析')[index%3]
  record(category,'POST','https://service.example/'+('long-path-'*35)+'api?signature=private-log-signature',
         {'extractor':'yt-dlp','json':{'index':index,'api_key':'private-log-key'}})
`;
  require('node:child_process').execFileSync(require('node:path').resolve('.venv/Scripts/python.exe'),['-c',seed,server.directory],{windowsHide:true});
  await page.getByRole('link',{name:'请求日志',exact:true}).click();
  await page.locator('.request-log-item').first().waitFor();
  assert.equal(await page.locator('.request-log-item').count(),30);
  assert(!/private-log-signature|private-browser-token|private-log-key/.test(await page.locator('.request-logs').textContent()));
  await page.locator('.request-log-item details').first().locator('summary').click();
  assert.match(await page.locator('.request-log-item pre').first().textContent(),/已隐藏/);
  await page.getByRole('button',{name:'下一页',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.request-log-item').length<30);
  await page.getByRole('combobox',{name:'请求分类',exact:true}).selectOption('语音配音');
  await page.waitForFunction(()=>[...document.querySelectorAll('.request-log-item .tag')].every(item=>item.textContent==='语音配音'));
  const result=await (await page.request.get(server.url+'/api/settings/request-logs?category='+encodeURIComponent('语音配音'))).json();
  await page.getByLabel('请求日期',{exact:true}).fill(result.items[0].created.slice(0,10));
  await page.getByRole('button',{name:'刷新日志',exact:true}).click();
  await page.locator('.request-log-item').first().waitFor();
  await page.getByRole('combobox',{name:'请求分类',exact:true}).selectOption('');
  await page.getByLabel('请求日期',{exact:true}).fill('');
  await page.reload();
  await page.locator('.request-log-item').first().waitFor();
  assert.equal(await page.locator('.request-log-item').count(),30,'logs survive reload');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:1000});
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'request log overflow '+width);
  }
  require('node:fs').mkdirSync('.qa-architecture',{recursive:true});
  await page.screenshot({path:'.qa-architecture/request-logs-mobile.png',fullPage:false});
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:'.qa-architecture/request-logs-desktop.png',fullPage:false});
  const count=(await (await page.request.get(server.url+'/api/settings/request-logs')).json()).total;
  page.once('dialog',dialog=>dialog.dismiss());
  await page.getByRole('button',{name:'清除全部日志',exact:true}).click();
  assert.equal((await (await page.request.get(server.url+'/api/settings/request-logs')).json()).total,count);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'清除全部日志',exact:true}).click();
  await page.getByText('暂无请求日志。',{exact:true}).waitFor();
  assert.equal((await (await page.request.get(server.url+'/api/settings/request-logs')).json()).total,0);
  assert.deepEqual(errors,[]);
  console.log('PASS: three log categories, external resources/official preview excluded, redaction, filters/paging, persistence, physical clear, four widths');
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
