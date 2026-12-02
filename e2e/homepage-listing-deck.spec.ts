import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
});

test('one homepage deck advances every three seconds while hovered', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?compare=motion');
  const deck = page.locator('.listing-deck');
  await expect(deck).toHaveCount(1);
  await deck.hover();
  const interval = await deck.evaluate(frame => new Promise<number>(resolve => {
    let first = 0;
    frame.addEventListener('animationstart', function record(event) {
      if ((event as AnimationEvent).animationName !== 'listing-card-rise') return;
      const now = performance.now();
      if (first === 0) first = now;
      else {
        frame.removeEventListener('animationstart', record);
        resolve(now - first);
      }
    });
  }));
  expect(Math.abs(interval - 3000)).toBeLessThan(200);
});

test('standalone shuffle accepts the next selection on its landing frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const deck = page.locator('.listing-deck-frame');
  await expect(deck).toHaveCount(1);
  const landing = await deck.evaluate(frame => new Promise(resolve => {
    const buttons = frame.querySelectorAll<HTMLButtonElement>('button[aria-pressed]');
    frame.addEventListener('animationend', function onLanding(event) {
      if ((event as AnimationEvent).animationName !== 'listing-card-rise') return;
      frame.removeEventListener('animationend', onLanding);
      requestAnimationFrame(() => {
        const enabled = buttons[2].getAttribute('aria-disabled') === 'false';
        buttons[2].click();
        resolve({ enabled, seconds: (event as AnimationEvent).elapsedTime });
      });
    });
    buttons[1].click();
  }));
  expect(landing).toEqual({ enabled: true, seconds: expect.closeTo(0.68, 3) });
  await expect(deck.getByRole('button', { name: 'Wireless over-ear headphones' })).toHaveAttribute('aria-pressed', 'true');
});

test('the first photo hints once and a drag holds the listing until release', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const photo = page.locator('[data-comparison-hint]');
  await expect(photo).toHaveCount(1);
  const stops = await photo.evaluate(el => {
    const hint = el.getAnimations()[0];
    hint.pause();
    return [0, 384, 864, 1200].map(time => {
      hint.currentTime = 500 + time;
      return parseFloat(getComputedStyle(el).getPropertyValue('--listing-split'));
    });
  });
  expect(stops).toEqual([50, 38, 58, 50]);
  const slider = page.getByRole('slider');
  await slider.hover();
  await expect(photo).toHaveCount(0);
  await page.mouse.down();
  const fill = page.locator('.listing-deck-progress');
  await expect(fill).toHaveCSS('animation-play-state', 'paused');
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(fill).toHaveCSS('animation-play-state', 'running');
  const chair = page.getByRole('button', { name: 'Bentwood rocking chair' });
  await chair.click();
  await expect(chair).toHaveAttribute('aria-pressed', 'true');
  await expect(photo).toHaveCount(0);
});

test('each photo hints on its first appearance only', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const choices = page.locator('.listing-deck-frame button[aria-pressed]');
  const hint = page.locator('[data-state="front"] [data-comparison-hint]');
  await expect(hint).toHaveCount(1);
  for (let step = 1; step < 8; step++) {
    const choice = choices.nth(step % 4);
    await choice.click();
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(hint).toHaveCount(step < 4 ? 1 : 0);
  }
});

test('the original round dot drains vertically and resumes after a pause', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const fill = page.locator('.listing-deck-progress');
  expect(await fill.evaluate(el => [el.offsetWidth, el.offsetHeight, getComputedStyle(el).backgroundOrigin])).toEqual([10, 10, 'border-box']);
  const progress = () => fill.evaluate(el => 1 - parseFloat(getComputedStyle(el).backgroundSize.split(' ')[1]) / 100);
  await expect.poll(progress).toBeGreaterThan(0.1);
  await page.getByRole('button', { name: 'Pause listing animation' }).click();
  await expect(fill).toHaveCSS('animation-play-state', 'paused');
  const pausedAt = await progress();
  await fill.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  expect(await progress()).toBeCloseTo(pausedAt, 3);
  await page.getByRole('button', { name: 'Play listing animation' }).click();
  await expect.poll(progress).toBeGreaterThan(pausedAt);
  await page.getByRole('button', { name: 'Vintage leather jacket' }).click();
  await expect(page.getByRole('button', { name: 'Vintage leather jacket' }).locator('.listing-deck-progress')).toHaveCSS('animation-play-state', 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(fill).toHaveCount(0);
});

test('homepage shuffles whole card faces through the handoff', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const deck = page.locator('.listing-deck-frame');
  await deck.getByRole('button', { name: 'Vintage leather jacket' }).click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(deck.getByRole('button', { name: 'Play listing animation' })).toBeVisible();
  const samples = await deck.evaluate(async frame => {
    frame.querySelector<HTMLButtonElement>('button[aria-label="Wireless over-ear headphones"]')!.click();
    await new Promise(requestAnimationFrame);
    const incoming = frame.querySelector<HTMLElement>('[data-state="incoming"]')!;
    const outgoing = frame.querySelector<HTMLElement>('[data-state="outgoing"]')!;
    const motions = [incoming, outgoing].flatMap(card => card.getAnimations({ subtree: true }));
    motions.forEach(motion => motion.pause());
    return [190, 325, 360, 396, 600].map(time => {
      motions.forEach(motion => { motion.currentTime = time; });
      return {
        whole: [incoming, outgoing].every(card => getComputedStyle(card.firstElementChild!).clipPath === 'none'),
        opacity: Number(getComputedStyle(outgoing).opacity),
      };
    });
  });
  expect(samples.every(sample => sample.whole)).toBe(true);
  expect(samples[1].opacity).toBe(1);
  expect(samples[2].opacity).toBeGreaterThan(0);
  expect(samples[2].opacity).toBeLessThan(1);
  expect(samples[3].opacity).toBe(0);
});

test('homepage rotates the sample listing and pauses on request', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const bag = page.getByRole('button', { name: 'Brown leather shoulder bag' });
  const chair = page.getByRole('button', { name: 'Bentwood rocking chair' });
  const headphones = page.getByRole('button', { name: 'Wireless over-ear headphones' });
  await expect(bag).toHaveAttribute('aria-pressed', 'true');
  const marketList = page.getByRole('list', { name: 'Marketplaces', exact: true });
  const selectedIn = (name: string) => marketList.getByRole('listitem').filter({ hasText: name }).getByRole('img', { name: 'Selected', exact: true });
  await expect(page.locator('.listing-deck-card[aria-hidden="false"]').getByText('2 selected for this listing')).toBeVisible();
  await expect(selectedIn('Vinted')).toHaveCount(1);
  const flag = page.locator('nav img[src="/flags/pl.svg"]').first();
  await expect(flag).toBeVisible();
  await expect.poll(() => flag.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(chair).toHaveAttribute('aria-pressed', 'true', { timeout: 10000 });
  const activeImages = page.locator('.listing-deck-card[aria-hidden="false"] img[src^="/homepage/"]');
  await expect.poll(() => activeImages.evaluateAll(images => images.map(img => [(img as HTMLImageElement).naturalWidth, img.getAttribute('src')]))).toEqual([
    [768, '/homepage/bentwood-rocker-original.webp'], [768, '/homepage/bentwood-rocker-enhanced.webp'],
  ]);
  await expect(selectedIn('Facebook Marketplace')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pause listing animation' }).click();
  await expect(page.getByRole('button', { name: 'Play listing animation' })).toBeVisible();
  await headphones.click();
  await expect(headphones).toHaveAttribute('aria-pressed', 'true');
  await expect(activeImages.first()).toHaveAttribute('src', '/homepage/headphones-original.webp');
  await expect(activeImages.last()).toHaveAttribute('src', '/homepage/headphones-enhanced.webp');
  await expect(marketList.getByRole('img', { name: 'Selected', exact: true })).toHaveCount(2);
  await expect(selectedIn('eBay')).toHaveCount(1);
  await expect(selectedIn('Allegro')).toHaveCount(1);
  const jacket = page.getByRole('button', { name: 'Vintage leather jacket' });
  await jacket.click();
  await expect(jacket).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => activeImages.evaluateAll(images => images.map(img => [(img as HTMLImageElement).naturalWidth, img.getAttribute('src')]))).toEqual([
    [768, '/homepage/leather-jacket-floor.webp'], [768, '/homepage/leather-jacket-hanger.webp'],
  ]);
  await expect(selectedIn('Vinted')).toHaveCount(1);
  await expect(selectedIn('eBay')).toHaveCount(1);
  await page.getByRole('link', { name: 'Review listing', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?register=1/);
});

test('Polish mobile homepage keeps the demo available with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pl');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wstrzymaj animację ogłoszeń' })).toHaveCount(0);
  const signup = page.locator('header, nav').getByRole('link', { name: 'Załóż konto', exact: true });
  await expect(signup).toBeVisible();
  const marketplaceStrip = page.locator('#marketplaces');
  await expect(marketplaceStrip.locator('img')).toHaveCount(5);
  await expect.poll(() => marketplaceStrip.locator('img').evaluateAll(nodes =>
    nodes.every(node => (node as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const position = () => marketplaceStrip.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
  const originalY = await position();
  const chair = page.getByRole('button', { name: 'Fotel bujany z giętego drewna' });
  await chair.click();
  await expect(chair).toHaveAttribute('aria-pressed', 'true');
  const jacket = page.getByRole('button', { name: 'Skórzana kurtka vintage' });
  await jacket.click();
  await expect(jacket).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('slider')).toBeVisible();
  expect(Math.abs(await position() - originalY)).toBeLessThan(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
