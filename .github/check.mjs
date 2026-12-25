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
  page.on('pageerror', error => { console.error(error); errors.push(error.message); });
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (['error', 'warning'].includes(msg.type())) console.log(msg.text());
  });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  page.on('request', request => {
    if ((request.url().startsWith(`${url}game/`) || /\.mp4(?:$|\?)/i.test(request.url())) && !request.isNavigationRequest() &&
        !page.url().startsWith(`${url}game/`)) errors.push(`Game loaded before navigation: ${request.url()}`);
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function capture(page, name) {
  await page.screenshot({ path: `screens/${name}.png` });
}

async function readyHero(page) {
  await page.locator('.stage canvas').waitFor();
  await page.evaluate(async () => {
    const ocean = new Image();
    ocean.src = 'art/ocean.svg';
    await Promise.all([document.fonts.ready, ...[ocean, ...document.querySelectorAll('header img, .stage img')].map(img => img.decode())]);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  // Scroll changes the camera, which reprojects Bogotá until the terrain settles.
  await page.waitForFunction(async () => {
    const marker = document.querySelector('.origin');
    const start = marker.style.cssText;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return scrollY === 0 && start && start === marker.style.cssText;
  });
}

async function captureFull(page, name) {
  await page.evaluate(() => scrollTo(0, 0));
  await readyHero(page);
  const box = await page.locator('.stage').boundingBox();
  // Keep long mobile pages below SwiftShader's 8192-pixel texture limit.
  const shot = await page.screenshot({ path: `screens/${name}-full.png`, fullPage: true, scale: 'css' });
  const image = PNG.sync.read(shot);
  const area = new PNG({ width: Math.floor(box.width), height: Math.floor(box.height) });
  PNG.bitblt(image, area, Math.floor(box.x), Math.floor(box.y), area.width, area.height, 0, 0);
  checkRelief(area, `${name}-full`, true);
}

async function checkStill(page, locator, name) {
  const first = PNG.sync.read(await locator.screenshot({ path: `screens/${name}-first.png` }));
  await page.waitForTimeout(300);
  const after = PNG.sync.read(await locator.screenshot({ path: `screens/${name}-second.png` }));
  assert.equal(first.width, after.width);
  assert.equal(first.height, after.height);
  // SwiftShader may round a composited channel up or down by one level.
  assert(first.data.every((value, i) => Math.abs(value - after.data[i]) <= 1), `${name} changed while idle`);
}

async function checkPixels(page, selector, name, checkIdle = false) {
  // Isolate the actual rendered surface: the poster, background, pins and SVG
  // must not contribute pixels to the WebGL assertion.
  const style = await page.addStyleTag({ content: `
    .stage { background: black }
    .stage::before, .stage > :not(${selector}) { visibility: hidden }
  ` });
  const surface = page.locator(`.stage ${selector}`);
  const image = PNG.sync.read(await surface.screenshot({ path: `screens/${name}.png` }));
  if (checkIdle) await checkStill(page, surface, `${name}-isolated`);
  await style.evaluate(el => el.remove());
  if (selector === 'canvas' && !image.data.some((value, i) => i % 4 === 2 && value > 95)) {
    console.log('Empty rendered surface:', await surface.evaluate(el => {
      const gl = el.getContext('webgl2');
      const pixels = new Uint8Array(el.width * el.height * 4);
      gl.readPixels(0, 0, el.width, el.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return {
        lost: gl.isContextLost(), error: gl.getError(), rect: el.getBoundingClientRect().toJSON(),
        origin: document.querySelector('.origin').style.cssText,
        opaque: pixels.filter((v, i) => i % 4 === 3 && v > 0).length
      };
    }));
    await capture(page, `${name}-diagnostic`);
  }
  checkRelief(image, name);
  return image;
}

function checkRelief({ data, width, height }, name, composed = false) {
  let terrain = 0, gold = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (b > 95 && g > (composed ? 85 : 55) && b > r + 35) terrain++;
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

async function checkContact(page, name) {
  const email = 'juanes.reich@gmail.com';
  assert.equal(await page.locator(`a[href="mailto:${email}"]`).count(), 2);
  assert.equal(await page.locator('#email').innerText(), email);
  assert.equal(await page.locator('.public a').getAttribute('href'), 'https://github.com/JUANES545/studio/issues/new');
  await page.locator('nav a[href="#contact"]').click();
  assert(await page.locator('#email').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#copy').click();
  await page.getByText('Email address copied.').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), email);
  await capture(page, `${name}-contact`);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.locator('#copy').click();
  await page.getByText(/Clipboard unavailable/).waitFor();
  assert.equal(await page.evaluate(() => getSelection().toString()), email);
  await page.evaluate(() => getSelection().removeAllRanges());
}

async function checkPass(page, name) {
  await page.locator('#andes').waitFor();
  const style = await page.addStyleTag({ content: 'header, main, footer, #motion, .skip {visibility:hidden}' });
  const sky = page.locator('#andes');
  const first = PNG.sync.read(await sky.screenshot());
  await page.mouse.move(30, 200);
  await page.waitForTimeout(460);
  const second = PNG.sync.read(await sky.screenshot({ path: `screens/${name}-pass.png` }));
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(460);
  const third = PNG.sync.read(await sky.screenshot());
  await style.evaluate(el => el.remove());
  function differences(a, b) {
    let changed = 0;
    for (let i = 2; i < a.data.length; i += 4) {
      if (Math.abs(a.data[i] - b.data[i]) > 12) changed++;
    }
    return changed;
  }
  const pointer = differences(first, second), scroll = differences(second, third);
  console.log(name, 'background pixels changed', { pointer, scroll });
  assert(pointer > 1000 && scroll > 1000);
}

async function checkDemo(page, name, phone) {
  const output = page.locator('#bridge output');
  const play = page.locator('[data-key="toggle"]');
  await page.locator('#bridge').evaluate(el => el.scrollIntoView({ block: 'center' }));
  if (phone) await play.tap();
  else await play.press('Enter');
  assert.match(await output.innerText(), /Bogotá · Playing · 50%/);
  await page.locator('[data-key="next"]').click();
  await page.locator('[data-key="up"]').click();
  assert.match(await output.innerText(), /Los Andes · Playing · 60%/);
  await capture(page, `${name}-demo`);
  await play.click();
  assert.match(await output.innerText(), /Paused/);
}

async function checkAccess(page, name) {
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const violations = await page.evaluate(async () => (await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
  })).violations);
  writeFileSync(`screens/${name}-accessibility.json`, JSON.stringify(violations, null, 2));
  for (const item of violations) errors.push(`${name}: ${item.id}: ${item.nodes.map(n => n.target).join(', ')}`);
}

async function checkGameLinks(page) {
  assert.doesNotMatch(await page.content(), /WebJuan|PortfolioGame|\bUnity\b|Portfolio Game/i);
  assert.equal(await page.locator('a[href="./game/"]').count(), 2);
  assert.equal(await page.locator('.intro .primary').getAttribute('href'), './game/');
  assert.equal(await page.locator('.intro .primary').innerText(), 'Play Cordillera Drive');
  assert.equal(await page.locator('#game + #work').count(), 1);
  assert.equal(await page.locator('#game h2').innerText(), 'Cordillera Drive');
  assert.equal(await page.locator('#work a[href="./game/"], #work #game, #game[data-category]').count(), 0);
  for (const link of ['.intro .primary', '.intro a[href="#work"]']) {
    assert(await page.locator(link).evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
        r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), `First viewport must expose ${link}`);
  }
  assert.deepEqual(await page.locator('#game a').evaluateAll(links => links.map(a => a.href)),
    [`${url}game/`, 'https://github.com/JUANES545/studio/tree/master/game']);
  assert.equal(await page.locator('#game #cat').getAttribute('href'), './game/');
}

async function checkRoundTrip(page, name) {
  const websites = {
    amon: ['https://juanes545.github.io/amon-view/', 'https://juanes545.github.io/amon-view/demo.html'],
    solventa: ['https://appetize.io/app/b_gtzqvlruilrgvlrll4wschl6wy'],
    'solventa-web': ['https://juanes545.github.io/solventa-web/']
  };
  for (const [id,urls] of Object.entries(websites)) {
    for (const link of urls) assert.equal(await page.locator(`#${id} a[href="${link}"]`).count(),1);
  }
  const projects = await page.locator('[data-category]').evaluateAll(entries => entries.map(el => ({
    id: el.id,
    title: el.querySelector('h3, dt').textContent.replace(' ↗', ''),
    source: el.querySelector('.actions a[href^="https://github.com/"]:last-child, dt a').href
  })));
  const image = page.locator('#cat img');
  assert.equal(await image.getAttribute('loading'), 'lazy');
  await page.locator('#game').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await image.evaluate(el => el.decode());
  await capture(page, `${name}-headliner`);
  assert.equal(projects.length, 9);
  for (const selector of ['#cat', '.drive']) {
    const play = page.locator(selector);
    if (name === 'mobile') await play.tap();
    else await play.press('Enter');
    await page.waitForURL(`${url}game/`);
    await page.locator('#route').waitFor();
    assert.equal(await page.locator('#projects, #browse, #all').count(), 0);
    assert(await page.locator('#catalog').isHidden());
    const stops = await page.locator('#catalog details').evaluateAll(entries => entries.map(el => ({
      id: el.id, title: el.querySelector('summary').textContent,
      source: el.querySelector(':scope > a[href^="https://github.com/"]').href
    })));
    assert.deepEqual(stops, projects.filter(p => ['stolas','superior','amon','deck','agent'].includes(p.id)));
    for (const link of websites.amon) assert.equal(await page.locator(`#amon a[href="${link}"]`).count(), 1);
    if (selector === '#cat') await capture(page, `${name}-game-street`);
    await page.locator('#guide').click();
    assert.equal(await page.locator('#catalog details:visible').count(), 0);
    await page.getByRole('link', { name: 'Contact', exact: true }).click();
    await page.waitForURL(`${url}#contact`);
    await page.waitForFunction(() => {
      const rect = document.querySelector('#email').getBoundingClientRect();
      return rect.top > 0 && rect.bottom <= innerHeight;
    });
    if (selector === '#cat') await capture(page, `${name}-return`);
  }
}

try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844], ['tablet', 768, 1024]]) {
    const phone = name === 'mobile';
    const page = await open(width, height, { hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    const canvas = page.locator('.stage canvas');
    await page.locator('.tools').waitFor();
    await readyHero(page);
    assert(await canvas.evaluate(el => el.getContext('webgl2').getContextAttributes().preserveDrawingBuffer));
    assert.match(await page.title(), /Senior Software Engineer/);
    assert.equal(await page.locator('.role').innerText(), 'Senior Software Engineer');
    await checkGameLinks(page);
    assert.deepEqual(await page.locator('[data-category]').evaluateAll(items => items.map(el => el.id)),
      ['stolas','superior','amon','deck','agent','focus','solventa','solventa-web','vinilos']);
    console.log(name, 'deferred images', await page.evaluate(() =>
      [...document.images].filter(img => !img.complete).map(img => img.getAttribute('src'))));
    await capture(page, name);
    const initial = await checkPixels(page, 'canvas', `${name}-initial`);
    if (name === 'desktop') {
      const area = await canvas.boundingBox();
      await page.mouse.move(area.x + area.width * .39, area.y + area.height * .34);
      await page.waitForTimeout(500);
      const lit = await checkPixels(page, 'canvas', 'desktop-light');
      const brighter = lit.data.filter((value, i) => i % 4 === 1 && value > initial.data[i] + 25).length;
      console.log('Brighter terrain pixels after pointer movement:', brighter);
      assert(brighter > 3000, 'Side light did not respond to pointer');
      await page.getByRole('button', { name: 'Stolas Captions' }).hover();
      assert.match(await page.locator('#selection p').innerText(), /offline/);
      await page.locator('[data-action="reset"]').click();
    }
    for (const img of await page.locator('img[loading=lazy]:visible').all()) await img.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.images].every(img => img.hidden || (img.complete && img.naturalWidth)));
    await page.locator('.intro a[href="#work"]').click();
    assert.equal(new URL(page.url()).hash, '#work');
    await capture(page, `${name}-work`);
    await checkDemo(page, name, phone);
    await checkContact(page, name);
    await page.evaluate(() => scrollTo(0, 0));
    await readyHero(page);
    await checkPixels(page, 'canvas', `${name}-before-full`);
    await captureFull(page, name);
    await checkPixels(page, 'canvas', `${name}-webgl`);
    for (let i = 0; i < 3; i++) {
      await page.locator('#contact').evaluate(el => el.scrollIntoView());
      await page.waitForFunction(() => document.querySelector('.stage').getBoundingClientRect().bottom < 0);
      await page.evaluate(() => scrollTo(0, 0));
      await checkPixels(page, 'canvas', `${name}-return-${i}`);
    }
    await checkWidth(page);
    await checkAccess(page, name);
    await checkPass(page, name);
    await page.getByRole('button', { name: 'Pause motion' }).click();
    assert(await page.locator('#andes').isHidden());
    await page.evaluate(() => scrollTo(0, 0));
    const before = await canvas.screenshot();
    await page.locator('[data-action="in"]').click();
    assert(!before.equals(await canvas.screenshot()), 'Zoom must change the terrain');
    await page.locator('[data-action="reset"]').click();
    const home = page.getByRole('button', { name: /Bogotá/ });
    if (phone) await home.tap();
    else await home.click();
    assert.equal(await home.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#selection .detail').getAttribute('href'), '#contact');
    await capture(page, `${name}-bogota`);
    const button = page.locator('.pin').nth(1);
    if (phone) await button.tap();
    else {
      await button.focus();
      await page.keyboard.press('Enter');
    }
    await page.locator('#selection .detail').waitFor();
    assert.equal(await home.getAttribute('aria-pressed'), 'false');
    assert.match(await page.locator('#selection .detail').innerText(), /Superior Controller/);
    assert.match(await page.locator('#selection .try').getAttribute('href'), /Superior-Controller\/releases\/latest$/);
    await capture(page, `${name}-selected`);
    await page.locator('#selection .detail').click();
    assert.equal(new URL(page.url()).hash, '#superior');
    for (const [category, total, academic] of [['mobile', 2, 3], ['web', 0, 1], ['desktop', 3, 0], ['all', 5, 4]]) {
      await page.locator(`[data-filter="${category}"]`).click();
      assert.equal(await page.locator('article:visible').count(), total);
      assert.equal(await page.locator('.pin:visible').count(), total + 1);
      assert(await page.locator('#game').isVisible());
      assert(await page.getByRole('button', { name: 'Cordillera Drive', exact: true }).isVisible());
      assert.equal(await page.locator('.academic dt:visible').count(), academic);
      assert.equal(await page.locator('.pair').isVisible(), category !== 'web');
    }
    assert.equal(await page.locator('article a[href$="/releases/latest"]').count(), 5);
    await page.getByRole('button', { name: 'Cordillera Drive', exact: true }).click();
    assert.equal(await page.locator('#selection .detail').getAttribute('href'), '#game');
    assert.equal(await page.locator('#selection .try').evaluate(el => el.href), `${url}game/`);
    for (const hash of ['cat', 'game']) {
      await page.locator('[data-filter="desktop"]').click();
      assert(await page.locator('#game').isVisible());
      await page.evaluate(id => { location.hash = id; }, hash);
      await page.locator(`#${hash}:target`).waitFor();
      assert(await page.locator('#game #cat').isVisible());
      assert.equal(await page.locator('[data-filter="desktop"]').getAttribute('aria-pressed'), 'true');
    }
    await page.locator('#motion').click();
    await page.locator('#andes').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Resume motion' }).waitFor();
    assert(await page.locator('#andes').isHidden());
    await canvas.evaluate(el => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.locator('.relief').waitFor();
    assert(await page.locator('.tools').isHidden());
    await page.close();
    if (name !== 'tablet') {
      const trip = await open(width, height, { hasTouch: phone, isMobile: phone });
      await checkRoundTrip(trip, name);
      await trip.close();
    }
  }
  const page = await open(1440, 900, { reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Resume motion' }).waitFor();
  await readyHero(page);
  await capture(page, 'reduced-motion');
  // Compare the composed map before checkPixels hides and repaints the ocean SVG.
  const connections = await page.locator('.paths').innerHTML();
  await checkStill(page, page.locator('.stage'), 'paused');
  await checkPixels(page, 'canvas', 'reduced-webgl', true);
  assert.equal(await page.locator('.paths').innerHTML(), connections);
  for (const img of await page.locator('img[loading=lazy]:visible').all()) await img.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.images].every(img => img.hidden || (img.complete && img.naturalWidth)));
  await captureFull(page, 'reduced-motion');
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
    await checkGameLinks(fallback);
    await fallback.getByText(/Static map/).waitFor({ timeout: 10000 });
    await capture(fallback, `fallback-${width}`);
    await checkPixels(fallback, '.relief', `static-${width}`);
    await fallback.locator('.pin').first().click();
    assert.equal(await fallback.locator('#selection .detail').getAttribute('href'), '#stolas');
    assert(await fallback.locator('#andes').isHidden());
    await checkDemo(fallback, `fallback-${width}`, false);
    await fallback.close();
  }
  const plain = await open(320, 800, { javaScriptEnabled: false });
  await checkGameLinks(plain);
  await checkWidth(plain);
  assert.equal(await plain.locator('#work article:visible').count(), 5);
  assert(await plain.locator('#cat').isVisible());
  assert(await plain.locator('.relief').isVisible());
  await capture(plain, 'no-script');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
