const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async () => {
  const server = await require('./browser-fixture.cjs').fixture();
  const browser = await chromium.launch({headless: true, executablePath: process.env.BROWSER_EXECUTABLE || undefined});
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.url + '/#settings/network');
    const region = page.getByRole('region', {name: 'YouTube 视频', exact: true});
    const input = region.locator('input[type=file]');
    await input.waitFor();
    await input.setInputFiles({name: 'cookies.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid-cookie-file')});
    await region.getByRole('alert').waitFor();
    const cookies = '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tfake-browser-session\n';
    await input.setInputFiles({name: 'cookies.txt', mimeType: 'text/plain', buffer: Buffer.from(cookies)});
    await region.getByText('Cookie 已导入，将用于后续解析、下载和字幕请求。', {exact: true}).waitFor();
    await page.reload();
    await region.getByText('已导入 Cookie（有效性需通过视频解析确认）', {exact: true}).waitFor();
    assert(!(await page.content()).includes('fake-browser-session'));
    await region.getByRole('button', {name: '清除 Cookie', exact: true}).click();
    await region.getByText('尚未导入 Cookie', {exact: true}).waitFor();
    assert(await region.getByRole('button', {name: '清除 Cookie', exact: true}).isDisabled());
    assert(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
    assert.deepEqual(errors, []);
    console.log('PASS: invalid import, valid import, persisted status, clear, no credential display, mobile layout');
  } finally {
    await browser.close();
    await server.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
