import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

mkdirSync('screens', { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const url = 'http://127.0.0.1:8080/studio/';
const errors = [];

async function open(width, height, options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'dark', ...options });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function capture(page, name, fullPage = false) {
  // Keep long mobile pages below SwiftShader's 8192-pixel texture limit.
  await page.screenshot({ path: `screens/${name}.png`, fullPage, scale: fullPage ? 'css' : 'device' });
}

async function checkPixels(page, selector, name) {
  // Isolate the actual rendered surface: the poster, background, pins and SVG
  // must not contribute pixels to the WebGL assertion.
  const style = await page.addStyleTag({ content: `
    .stage { background: black }
    .stage::before, .stage > :not(${selector}) { visibility: hidden }
  ` });
  const image = PNG.sync.read(await page.locator(selector).screenshot({ path: `screens/${name}.png` }));
  await style.evaluate(el => el.remove());
  const { data, width, height } = image;
  let terrain = 0, gold = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (b > 95 && g > 55 && b > r + 35) terrain++;
    if (r > 190 && g > 110 && b < 150) gold++;
  }
  console.log(name, { width, height, terrain, gold });
  assert(terrain > width * height * .09, `${name}: missing relief`);
  assert(gold > width * height * .001, `${name}: missing Colombia`);
}

async function checkWidth(page) {
  const sizes = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.equal(sizes[0], sizes[1], `Overflow: ${sizes}`);
}

async function checkAccess(page, name) {
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const violations = await page.evaluate(async () => (await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
  })).violations);
  writeFileSync(`screens/${name}-accessibility.json`, JSON.stringify(violations, null, 2));
  for (const item of violations) errors.push(`${name}: ${item.id}: ${item.nodes.map(n => n.target).join(', ')}`);
}

try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844], ['tablet', 768, 1024]]) {
    const phone = name === 'mobile';
    const page = await open(width, height, { hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    const canvas = page.locator('canvas');
    await page.locator('.tools').waitFor();
    console.log(name, 'deferred images', await page.evaluate(() =>
      [...document.images].filter(img => !img.complete).map(img => img.getAttribute('src'))));
    await capture(page, name);
    for (const img of await page.locator('img[loading=lazy]').all()) await img.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth));
    await page.locator('#contact').scrollIntoViewIfNeeded();
    assert(await page.locator('a[href^="mailto:"]').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    await capture(page, `${name}-contact`);
    await page.evaluate(() => scrollTo(0, 0));
    await capture(page, `${name}-full`, true);
    await checkPixels(page, 'canvas', `${name}-webgl`);
    await checkWidth(page);
    await checkAccess(page, name);
    await page.getByRole('button', { name: 'Pause' }).click();
    const before = await canvas.screenshot();
    await page.locator('[data-action="in"]').click();
    assert(!before.equals(await canvas.screenshot()), 'Zoom must change the terrain');
    await page.locator('[data-action="reset"]').click();
    const home = page.getByRole('button', { name: /Bogotá/ });
    if (phone) await home.tap();
    else await home.click();
    assert.equal(await home.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#selection a').getAttribute('href'), '#contact');
    await capture(page, `${name}-bogota`);
    const button = page.locator('.pin').nth(1);
    if (phone) await button.tap();
    else {
      await button.focus();
      await page.keyboard.press('Enter');
    }
    await page.locator('#selection a').waitFor();
    assert.equal(await home.getAttribute('aria-pressed'), 'false');
    assert.match(await page.locator('#selection a').innerText(), /Superior Controller/);
    await capture(page, `${name}-selected`);
    await page.locator('#selection a').click();
    assert.equal(new URL(page.url()).hash, '#superior');
    for (const [category, total] of [['mobile', 2], ['web', 1], ['desktop', 3], ['all', 6]]) {
      await page.locator(`[data-filter="${category}"]`).click();
      assert.equal(await page.locator('article:visible').count(), total);
      assert.equal(await page.locator('.pin:visible').count(), total);
      assert.equal(await page.locator('.pair').isVisible(), category !== 'web');
    }
    assert.equal(await page.locator('a[href$="/releases/latest"]').count(), 5);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
    await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.locator('.relief').waitFor();
    assert(await page.locator('.tools').isHidden());
    await page.close();
  }
  const page = await open(1440, 900, { reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
  await capture(page, 'reduced-motion');
  const paused = await page.locator('.stage').screenshot();
  await page.waitForTimeout(300);
  assert(paused.equals(await page.locator('.stage').screenshot()));
  for (const width of [320, 559, 560, 561, 959, 960, 961, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await checkWidth(page);
  }
  await page.addStyleTag({ content: 'html {font-size:200%}' });
  await checkWidth(page);
  await page.close();
  for (const width of [1440, 390]) {
    const fallback = await browser.newPage({ viewport: { width, height: 900 } });
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type.startsWith('webgl') ? null : get.call(this, type, ...args);
      };
    });
    await fallback.goto(url);
    await fallback.getByText(/Static map/).waitFor({ timeout: 10000 });
    await capture(fallback, `fallback-${width}`);
    await checkPixels(fallback, '.relief', `static-${width}`);
    await fallback.locator('.pin').first().click();
    assert.equal(await fallback.locator('#selection a').getAttribute('href'), '#stolas');
    await fallback.close();
  }
  const plain = await open(320, 800, { javaScriptEnabled: false });
  await checkWidth(plain);
  assert.equal(await plain.locator('article:visible').count(), 6);
  assert(await plain.locator('.relief').isVisible());
  await capture(plain, 'no-script');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
