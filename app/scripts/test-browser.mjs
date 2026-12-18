// Run against the production build without a server, credentials or live endpoints.
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const origin = 'https://blur.test';
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const photos = Array.from({ length: 100 }, (_, i) => ({
  id: 'p' + i, title: 'Frame ' + i, author: 'Fixture', src: '/api/gallery/photos/p' + i + '/image',
  formatId: 'ff', camera: 'Canon EOS R5', lens: 'RF 50mm', focal: 50, aperture: 1.8,
  tags: ['Portrait'], hasThumbnail: true, subjectWidthM: 2, subjectPreset: 'full-body',
}));

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce',
      colorScheme: engine === webkit ? 'dark' : 'light', serviceWorkers: 'block',
    });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    let galleryEnabled = true;
    let overrides = { landing: true };
    let catalogRequests = 0;
    const galleryRequests = [];
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const json = (data) => route.fulfill({ json: data });
      if (path === '/catalog/latest' || path === '/catalog.fallback.json') {
        catalogRequests++;
        // Exercise the bundled fallback.
        if (path === '/catalog/latest') return route.abort();
        return route.fulfill({ path: dist + path });
      }
      if (url.origin !== origin) return route.abort();
      if (path.startsWith('/assets/') || path.startsWith('/favicon.')) return route.fulfill({ path: dist + path });
      if (!path.startsWith('/api/')) return route.fulfill({ path: dist + '/index.html' });
      if (path === '/api/feature-flags') {
        if (!galleryEnabled) await new Promise((resolve) => setTimeout(resolve, 300));
        return json({ flags: { gallery: galleryEnabled, ...overrides } });
      }
      if (path === '/api/gallery') {
        galleryRequests.push(url);
        const limit = Number(url.searchParams.get('limit')) || 100;
        return json({ photos: photos.slice(0, limit), nextCursor: null });
      }
      if (path === '/api/gallery/albums/demo') return json({ album: { slug: 'demo', title: 'Demo' }, photos });
      if (path.includes('/photos/')) return route.fulfill({
        contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="400"/>',
      });
      if (path === '/api/gallery/reactions') return json({ reactions: [] });
      if (path === '/api/gallery/albums') return json({ albums: [] });
      return route.fulfill({ status: 404, json: { error: 'Unavailable' } });
    });

    const go = (path) => page.goto(origin + path);
    const button = (name) => page.getByRole('button', { name, exact: true });
    await go('/');
    const hero = page.locator('a[href="/gallery/photo/p0"]').first();
    await hero.waitFor();
    assert.equal(galleryRequests.length, 1);
    assert.equal(galleryRequests[0].searchParams.get('limit'), '8');
    assert.equal(catalogRequests, 0);
    await hero.click();
    for (const path of ['/gallery', '/g/demo']) {
      if (path !== '/gallery') await go(path + '/photo/p0');
      await page.getByRole('dialog').waitFor();
      for (const key of ['Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) {
        await page.keyboard.press(key);
        assert(await page.evaluate(() => !!document.activeElement.closest('dialog')));
      }
      const equivalent = page.getByRole('button', { name: /^Equivalent on,/ });
      await equivalent.click();
      await page.getByRole('textbox', { name: 'Search Equivalent on' }).fill('micro');
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor();
      assert.equal(await equivalent.getAttribute('aria-expanded'), 'false');
      assert(await equivalent.evaluate((e) => e === document.activeElement));
      await page.getByRole('dialog').getByRole('button', { name: 'Next', exact: true }).press('ArrowRight');
      await page.waitForURL(origin + path + '/photo/p1');
      await page.reload();
      await page.getByRole('dialog').getByAltText('Frame 1', { exact: true }).first().waitFor();
      await page.keyboard.press('Escape');
      await page.waitForURL(origin + path);
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      const cards = page.locator('img[alt^="Frame "]');
      await cards.first().waitFor();
      assert.equal(await cards.count(), 40);
      await cards.first().click();
      await page.getByRole('dialog').waitFor();
      await page.goBack();
      await page.waitForURL(origin + path);
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
    }
    galleryEnabled = false;
    const before = galleryRequests.length;
    await go('/gallery');
    await page.getByText('Gallery is disabled').waitFor();
    assert.equal(galleryRequests.length, before);
    galleryEnabled = true;
    const beforeEmbed = catalogRequests;
    await go('/embed/photos');
    await page.getByText(/This embed has no photos/).waitFor();
    assert.equal(catalogRequests, beforeEmbed);

    overrides = { compare: false, albums: false };
    await go('/');
    await page.waitForURL(origin + '/gallery');
    assert.equal(await page.locator('header').getByRole('button', { name: /host.*albums/i }).count(), 0);

    // Missing landing flag also covers an older flags endpoint during rollout.
    overrides = {};
    await page.setViewportSize({ width: 320, height: 844 });
    await go('/');
    await page.waitForURL(origin + '/compare');
    const header = page.locator('header').first();
    await header.getByRole('button', { name: /^sign in$/i }).waitFor();
    await header.getByRole('button', { name: /host albums/i }).waitFor();
    assert(await header.evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.equal(await page.locator('nav:visible a').first().getAttribute('href'), '/compare');
    await page.setViewportSize({ width: 390, height: 844 });
    const fallback = page.waitForResponse(origin + '/catalog.fallback.json');
    const frame = page.locator('.compare-tools button').first().locator('div.border').first();
    assert(await frame.evaluate((el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('div');
      probe.style.color = 'var(--control-edge)';
      document.body.append(probe);
      const matches = getComputedStyle(probe).color === style.borderTopColor;
      probe.remove();
      return matches;
    }), 'Framing selector lost its control border');
    const choose = button('Choose camera and lens');
    const target = await choose.boundingBox();
    assert(target && target.height >= 44 && target.y + target.height < 790);
    await choose.click();
    assert((await fallback).ok());
    await page.waitForFunction(() => document.activeElement?.textContent.includes('Select camera'));
    await button('Manual').click();
    await button('Add to compare').click();
    const plot = page.locator('svg[role=slider]');
    for (const width of [320, 390, 768, 1023, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const open of [false, true]) {
        if (open) await button('Gallery examples').click();
        // Let the responsive observer and panel transitions settle.
        await page.waitForTimeout(400);
        const bounds = await plot.locator('path.visx-linepath').first().boundingBox();
        assert(bounds?.width > 200 && bounds.height > 0, 'Invisible curve at ' + width);
        assert(await page.locator('main').evaluate((m) => m.scrollWidth <= m.clientWidth));
        await plot.press('Home');
        const value = async () => Number(await plot.getAttribute('aria-valuenow'));
        const start = await value();
        await plot.press('ArrowRight');
        assert(await value() > start);
        if (open) await button('Gallery examples').click();
      }
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'passed landing, gallery, public album, flags, embed and Compare');
  } finally {
    await browser.close();
  }
}
