import { test, expect } from '@playwright/test';
import { fallback } from '../../src/components/landing/plasma/catalog';
import { startMockApi, type MockApi } from '../e2e/api-mock';

/**
 * The public website in Chromium against the mock API (port 8124, see
 * playwright.web.config.ts). Seeds one published, discoverable crux.
 */
let api: MockApi;
const ID = '5c0ffee5-0000-4000-8000-00000000c0de';

test.beforeAll(async () => {
  api = await startMockApi({ port: 8124 });
  api.state.cruxes[ID] = {
    id: ID,
    slug: 'garden-notes',
    title: 'Garden Notes',
    description: 'A small published page',
    type: 'workspace',
    kind: 'page',
    authorId: 'author-api-1',
    visibility: 'public',
    discoverable: true,
    meta: {
      publishedAt: '2026-09-01T00:00:00.000Z',
      publishedVersion: 2,
      tags: ['notes'],
      messages: [
        { role: 'user', content: 'write me a notes page', timestamp: '2026-09-01T00:00:00.000Z' },
        {
          role: 'assistant',
          content: 'Here are your notes.',
          timestamp: '2026-09-01T00:00:01.000Z',
        },
      ],
    },
    created: '2026-09-01T00:00:00.000Z',
    updated: '2026-09-01T00:00:00.000Z',
  };
  api.state.published[ID] = [
    { path: 'index.html', mime: 'text/html', bytes: Buffer.from('<h1>Garden Notes live</h1>') },
  ];
});
test.afterAll(async () => {
  await api?.close();
});

test.describe('public site', () => {
  test('launch signup validates email and remembers the return without sending mail', async ({
    page,
  }) => {
    // This journey reloads the animated production page several times.
    test.setTimeout(120_000);
    const submissions: URLSearchParams[] = [];
    await page.route('https://tech.us13.list-manage.com/**', async (route) => {
      submissions.push(new URLSearchParams(route.request().postData() ?? ''));
      await route.fulfill({
        status: 302,
        headers: { location: new URL('/subscribed', page.url()).href },
      });
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Crux Garden', exact: true })).toBeVisible();
    await expect(page.getByText('From the Cloud to the Garden', { exact: true })).toBeVisible();
    const github = page.getByRole('link', { name: /GitHub/ });
    await expect(github).toHaveAttribute('href', 'https://github.com/CruxGarden');
    await expect(github).toHaveAttribute('target', '_blank');
    await expect(github.locator('img')).toHaveJSProperty('naturalWidth', 24);
    const icon = await github.boundingBox();
    expect(icon!.x + icon!.width).toBe(page.viewportSize()!.width - 20);
    await expect(page.getByRole('link', { name: 'Downloads' })).toHaveAttribute(
      'href',
      '/#downloads',
    );
    await expect(page.locator('form')).toHaveAttribute(
      'action',
      'https://tech.us13.list-manage.com/subscribe/post?u=4c2e196117cdb095809f3bb3b&id=f31692b207&f_id=008b35e5f0',
    );
    await page.screenshot({ path: test.info().outputPath('landing-desktop.png') });
    const email = page.getByRole('textbox', { name: 'Email address' });
    await expect(email).toHaveAttribute('placeholder', 'Email');
    await email.fill('invalid');
    await page.getByRole('button', { name: 'Follow', exact: true }).click();
    expect(await email.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false);
    expect(submissions).toHaveLength(0);
    await email.fill('reader@example.invalid');
    await page.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Thank you, we will notify you at launch');
    expect(submissions).toHaveLength(1);
    expect(submissions[0].get('EMAIL')).toBe('reader@example.invalid');
    expect(submissions[0].get('tags')).toBe('7209613,7209430');
    expect(submissions[0].get('b_4c2e196117cdb095809f3bb3b_f31692b207')).toBe('');
    await page.goto('/');
    await expect(page.getByRole('status')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Follow', exact: true })).toHaveCount(0);
    await page.goto('/?reset');
    await expect(email).toBeVisible();
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  test('direct subscription return is remembered on a fresh visit', async ({ page }) => {
    await page.goto('/subscribed');
    await expect(page.getByRole('status')).toHaveText('Thank you, we will notify you at launch');
    await page.goto('/');
    await expect(page.getByRole('status')).toBeVisible();
  });

  test('launch signup remains usable on a phone with reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('textbox', { name: 'Email address' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeInViewport();
    await expect(page.getByRole('combobox', { name: 'Lighting' })).toBeInViewport();
    await page.screenshot({ path: 'e2e-web/.results/public-entry-mobile.png' });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => document.fonts.ready);
    const github = page.getByRole('link', { name: /GitHub/ });
    await expect(github).toBeInViewport();
    const nav = page.getByRole('navigation', { name: 'Main', exact: true });
    expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect((await nav.boundingBox())!.height).toBeLessThanOrEqual(44);
    const downloads = page.getByRole('link', { name: 'Downloads' });
    const position = await downloads.boundingBox();
    const iconPosition = await github.boundingBox();
    await downloads.click();
    const home = page.getByRole('link', { name: 'Home', exact: true });
    await expect(home).toBeInViewport();
    expect(await home.boundingBox()).toEqual(position);
    expect(await github.boundingBox()).toEqual(iconPosition);
    await expect(page.getByRole('combobox', { name: 'Lighting' })).toBeInViewport();
    await expect(page.getByRole('button', { name: /animation/ })).toHaveCount(0);
  });

  test('Plans: Free has no domain line, Gardener does; billing return pages read right', async ({
    page,
  }) => {
    await page.goto('/plans');
    await expect(page.getByRole('heading', { name: 'Plans' })).toBeVisible();
    await expect(page.getByTestId('plans-free').getByText(/Your own domains/)).toHaveCount(0);
    await expect(page.getByTestId('plans-gardener').getByText(/Your own domains/)).toBeVisible();
    await expect(
      page.getByTestId('plans-gardener_plus').getByText(/Your own domains/),
    ).toBeVisible();
    await page.goto('/billing/success?session_id=cs_test_123');
    await expect(page.getByRole('heading', { name: 'Return to your Garden' })).toBeVisible();
    await expect(page.getByText('Your plan is active.', { exact: false })).toHaveCount(0);
    await expect(page.getByText(/this page alone does not confirm payment/)).toBeVisible();
    await page.goto('/billing/cancel');
    await expect(page.getByRole('heading', { name: 'Checkout closed' })).toBeVisible();
  });

  test('Explore Home, a published Crux and a creator profile', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.getByRole('link', { name: 'Explore Home', exact: true })).toHaveAttribute(
      'href',
      '/explore',
    );
    await expect(page.getByRole('link', { name: 'Get Crux Garden', exact: true })).toHaveAttribute(
      'href',
      '/#download',
    );
    await expect(page.getByRole('navigation', { name: 'Garden and Explore' })).toHaveCount(0);
    await expect(page.getByText('Garden Notes').first()).toBeVisible();
    await page.goto('/@tester/garden-notes');
    await expect(page.getByText('Garden Notes').first()).toBeVisible({ timeout: 30_000 });
    // the served page renders (in an iframe) and the conversation is one click away
    const frame = page.frameLocator('iframe').first();
    await expect(frame.getByText('Garden Notes live')).toBeVisible({ timeout: 30_000 });
    await page.goto('/@tester');
    await expect(page.getByText('tester').first()).toBeVisible();
    await expect(page.getByText('Garden Notes').first()).toBeVisible();
  });
});

test('direct Explore links load; creation loading, failure and retry stay useful', async ({
  page,
}) => {
  await page.goto('/explore');
  await expect(page.getByText('Garden Notes').first()).toBeVisible();
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/authors/tester/cruxes/garden-notes', async (route) => {
    await waiting;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
  });
  await page.getByRole('link', { name: 'Garden Notes', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Loading creation…');
  release();
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Not found', exact: true })).toHaveCount(0);
  await page.unroute('**/authors/tester/cruxes/garden-notes');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.frameLocator('iframe').first().getByText('Garden Notes live')).toBeVisible();
  await page.goto('/@nobody/missing');
  await expect(page.getByRole('heading', { name: 'Not found', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Explore Home', exact: true }).first().click();
  await expect(page.getByText('Garden Notes').first()).toBeVisible();
});

test('Garden outages offer retry, and Explore clears pending search', async ({ page }) => {
  await page.route('**/authors/tester', (route) => route.fulfill({ status: 500, body: '{}' }));
  await page.goto('/@tester');
  await expect(page.getByRole('heading', { name: "Couldn't reach this creator" })).toBeVisible();
  await page.unroute('**/authors/tester');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Garden Notes').first()).toBeVisible();
  await page.goto('/explore?q=old');
  const search = page.getByPlaceholder(/search/i).first();
  await search.fill('pending');
  await page.getByRole('button', { name: 'Clear search', exact: true }).click();
  await page.waitForTimeout(400);
  await expect(search).toHaveValue('');
  expect(new URL(page.url()).searchParams.get('q')).toBeNull();
  await search.fill('notes');
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('notes');
  await page.getByRole('link', { name: 'Explore Home', exact: true }).click();
  await expect(page.getByText('Looking…', { exact: true })).toBeHidden();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(search).toHaveValue('');
  await expect(page.getByTestId(`explore-crux-${ID}`)).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue('notes');
  await page.goForward();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Looking…', { exact: true })).toBeHidden();
});

test('public Gardens load another page on demand and preserve results on refusal', async ({
  page,
}) => {
  let failMore = true;
  await page.route('**/authors/tester/cruxes?*', async (route) => {
    const currentPage = Number(new URL(route.request().url()).searchParams.get('page'));
    expect(new URL(route.request().url()).searchParams.get('perPage')).toBe('24');
    if (currentPage === 2 && failMore) return route.fulfill({ status: 503, body: '{}' });
    const crux = {
      ...api.state.cruxes[ID],
      id: currentPage === 1 ? ID : 'other',
      title: currentPage === 1 ? 'First page' : 'Second page',
      slug: currentPage === 1 ? 'first' : 'second',
    };
    await route.fulfill({
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'Pagination',
        Pagination: JSON.stringify({ lastPage: 2, currentPage }),
      },
      body: JSON.stringify([crux]),
    });
  });
  await page.goto('/@tester');
  await expect(page.getByText('First page', { exact: true })).toBeVisible();
  await expect(page.getByText('Second page', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more Cruxes' }).click();
  await expect(page.getByRole('alert')).toContainText('Couldn’t load more');
  await expect(page.getByText('First page', { exact: true })).toBeVisible();
  failMore = false;
  await page.getByRole('button', { name: 'Try loading more again' }).click();
  await expect(page.getByText('Second page', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load more Cruxes' })).toHaveCount(0);
});

test('the garden can hold any light, pause and return to local time', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date(2026, 11, 13, 12, 30));
  await page.goto('/');
  const select = page.getByRole('combobox', { name: 'Lighting' });
  await expect(select).toHaveValue('Auto');
  await expect(select.locator('option')).toHaveText([
    'Auto',
    'Dawn',
    'Daylight',
    'Twilight',
    'Evening',
    'Night',
    'Midnight',
  ]);
  const landing = page.locator('.plasma-landing');
  for (const [choice, expected] of [
    ['Dawn', '#513e49'],
    ['Day', '#405942'],
    ['Twilight', '#514439'],
    ['Evening', '#18352f'],
    ['Night', '#112236'],
    ['Midnight', '#161616'],
    ['Auto', '#405942'],
  ] as const) {
    await select.selectOption(choice);
    expect(
      await landing.evaluate((el) => getComputedStyle(el).getPropertyValue('--panel').trim()),
    ).toBe(expected);
  }
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible();
  await expect(page.locator('audio')).toHaveCount(0);
});
test('mobile uses stills without playback and desktop handles unavailable acceleration', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(fn, canvas, args) {
        if (args[0] === 'webgl2') {
          if (canvas.closest('.plasma-landing')) canvas.dataset.attempted = 'yes';
          return null;
        }
        return Reflect.apply(fn, canvas, args);
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const play = page.getByRole('button', { name: 'Play animation' });
  await expect(page.getByRole('link', { name: /GitHub/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /animation/ })).toHaveCount(0);
  const select = page.getByRole('combobox', { name: 'Lighting' });
  await expect(select).toBeInViewport();
  await select.selectOption('Midnight');
  await expect(page.locator('.canopy')).toHaveCSS('filter', 'none');
  await expect(page.locator('.sky-silver')).toHaveCSS('opacity', '1');
  // Measure the poster seen without WebGL. Neutral sky, colored glass and petals.
  const chroma = await page.locator('.sky-silver').evaluate(async (layer) => {
    const image = new Image();
    image.src = getComputedStyle(layer).backgroundImage.slice(5, -2);
    await image.decode();
    const canvas = document.createElement('canvas');
    const w = (canvas.width = image.naturalWidth);
    const h = (canvas.height = image.naturalHeight);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    function range(x: number, y: number, width: number, height: number) {
      const { data } = ctx.getImageData(w * x, h * y, w * width, h * height);
      let peak = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!,
          g = data[i + 1]!,
          b = data[i + 2]!;
        peak = Math.max(peak, Math.max(r, g, b) - Math.min(r, g, b));
      }
      return peak;
    }
    return {
      sky: range(0.3, 0.1, 0.4, 0.14),
      gyro: range(0.36, 0.4, 0.28, 0.2),
      petal: range(0, 0.65, 0.25, 0.3),
    };
  });
  expect(chroma.sky).toBeLessThan(6);
  expect(chroma.gyro).toBeGreaterThan(14);
  expect(chroma.petal).toBeGreaterThan(6);

  await expect(page.locator('.sky-blue')).toHaveCSS('opacity', '0');
  await expect(page.locator('.plasma-landing canvas')).not.toHaveAttribute('data-attempted', 'yes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(play).toBeVisible();
  await expect(select).toHaveValue('Midnight');
  expect(await play.boundingBox()).toMatchObject({ x: 20, y: 740 });
  expect(await select.boundingBox()).toMatchObject({ x: 68, y: 740 });
  await select.selectOption('Midnight');
  await expect(page.locator('.sky-silver')).toHaveCSS('opacity', '1');
  await expect(page.locator('.sky-blue')).toHaveCSS('opacity', '0');
  await select.selectOption('Night');
  await expect(page.locator('.canopy')).toHaveCSS('filter', 'none');
  await expect(page.locator('.sky-blue')).toHaveCSS('opacity', '1');
  await select.selectOption('Evening');
  await expect(page.locator('.sky-blue')).toHaveCSS('opacity', '0');
  await select.selectOption('Twilight');
  await expect(page.locator('.sky-amber')).toHaveCSS('opacity', '1');
  await expect(page.locator('.canopy')).toHaveCSS('filter', 'none');
  await select.selectOption('Dawn');
  await expect(page.locator('.sky-rose')).toHaveCSS('opacity', '1');
  await play.click();
  await expect(page.getByRole('button', { name: /animation/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Follow' })).toBeInViewport();
  await expect(page.getByRole('textbox', { name: 'Email address' })).toBeInViewport();
});

test('public creations explain their purpose and published process, and creator pages stay readable on a phone', async ({
  page,
}) => {
  await page.goto('/@tester/garden-notes');
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  const details = page.getByRole('complementary', { name: 'About this creation' });
  await expect(details.getByRole('heading', { name: 'Garden Notes' })).toBeVisible();
  await expect(details.getByRole('link', { name: 'By @tester' })).toHaveAttribute(
    'href',
    '/@tester',
  );
  await expect(details.getByText('Slug', { exact: true })).not.toBeVisible();
  await expect(details.getByRole('link', { name: 'Get started with Crux Garden' })).toHaveAttribute(
    'href',
    '/docs/start/get-started/',
  );
  await details.getByText('How this was made', { exact: true }).click();
  await expect(details.getByText('write me a notes page', { exact: true })).toBeVisible();
  await expect(details.getByText('Here are your notes.', { exact: true })).toBeVisible();
  await page.screenshot({ path: '../docs/product-review/2026-09-30/polished-public-details.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.route('**/authors/tester', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: {
        ...(await response.json()),
        displayName: 'River Moss',
        bio: 'I make little places for ideas, drawings and things worth sharing. '.repeat(15),
        meta: {},
      },
    });
  });
  await page.goto('/@tester');
  await expect(page.getByRole('heading', { name: 'River Moss', exact: true })).toBeVisible();
  await expect(page.getByText('R', { exact: true }).first()).toBeVisible();
  const more = page.getByRole('button', { name: 'Read full bio', exact: true });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(page.getByRole('button', { name: 'Show less' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await page.getByRole('button', { name: 'Show less' }).click();
  const creation = page.getByTestId(`explore-crux-${ID}`);
  expect((await creation.boundingBox())!.width).toBeGreaterThan(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: '../docs/product-review/2026-09-30/polished-creator-phone.png' });
});

test('a creator Garden presents tools and Moods with their own actions and category filters', async ({
  page,
}) => {
  const ids = ['5c0ffee5-0000-4000-8000-000000000001', '5c0ffee5-0000-4000-8000-000000000002'];
  const slugs = ['creator-tool-test', 'creator-mood-test'];
  for (const [i, kind] of ['tool', 'mood'].entries())
    api.state.cruxes[ids[i]!] = {
      ...api.state.cruxes[ID],
      id: ids[i],
      kind,
      title: kind === 'tool' ? 'Pocket Notes Tool' : 'Meadow Mood',
      slug: slugs[i],
      meta: { publishedAt: '2026-10-01', template: 'unknown-community-tool' },
    };
  try {
    api.state.published[ids[0]!] = [
      {
        path: '_crux/tool-package.zip',
        mime: 'application/zip',
        bytes: Buffer.from('download fixture'),
      },
    ];
    await page.goto('/tester/creator-tool-test');
    await expect(
      page.getByRole('heading', { name: 'Pocket Notes Tool', exact: true }),
    ).toBeVisible();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .cruxtool', exact: true }).click();
    expect((await downloaded).suggestedFilename()).toBe('creator-tool-test.cruxtool');
    await page.goto('/tester/creator-mood-test');
    await expect(page.getByRole('button', { name: 'Download .cruxmood' })).toBeDisabled();
    await expect(page.getByRole('status')).toContainText('missing its installable file');
    await page.goto('/tester');
    await expect(page.getByTestId('explore-tool-unknown-community-tool')).toBeVisible();
    await expect(page.getByTestId(`explore-mood-${ids[1]}`)).toBeVisible();
    await expect(
      page
        .getByTestId('explore-tool-unknown-community-tool')
        .getByRole('link', { name: 'Open in Garden' }),
    ).toHaveAttribute('href', `crux-garden://install/tool/${ids[0]}`);
    await expect(
      page.getByTestId(`explore-mood-${ids[1]}`).getByRole('link', { name: 'Open in Garden' }),
    ).toHaveAttribute('href', `crux-garden://install/mood/${ids[1]}`);
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
    await expect(page.getByTestId('explore-tool-unknown-community-tool')).toBeVisible();
    await expect(page.getByTestId(`explore-mood-${ids[1]}`)).toHaveCount(0);
    await page.getByRole('button', { name: 'Moods', exact: true }).click();
    await expect(page.getByTestId(`explore-mood-${ids[1]}`)).toBeVisible();
    await expect(page.getByTestId('explore-tool-unknown-community-tool')).toHaveCount(0);
    await page.getByRole('button', { name: 'Creations', exact: true }).click();
    await expect(page.getByText('Garden Notes', { exact: true }).first()).toBeVisible();
    expect(api.log.some((l) => l.includes('/authors/tester/cruxes'))).toBe(true);
  } finally {
    for (const id of ids) {
      delete api.state.cruxes[id];
      delete api.state.published[id];
    }
  }
});

test('download leads to actual release installers and explains the shortest first-website path', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/CruxGarden/app/releases/latest', (route) =>
    route.fulfill({
      json: {
        tag_name: 'v1.0.0',
        draft: false,
        prerelease: false,
        assets: [
          {
            name: 'Crux.Garden-1.0.0-arm64.dmg',
            browser_download_url:
              'https://github.com/CruxGarden/app/releases/download/v1.0.0/Crux.Garden-1.0.0-arm64.dmg',
          },
          {
            name: 'Crux.Garden-1.0.0-win-x64.exe',
            browser_download_url:
              'https://github.com/CruxGarden/app/releases/download/v1.0.0/Crux.Garden-1.0.0-win-x64.exe',
          },
          {
            name: 'Crux.Garden-1.0.0-x64.dmg',
            browser_download_url: 'https://elsewhere.invalid/installer.dmg',
          },
        ],
      },
    }),
  );
  await page.goto('/#download');
  await expect(page).toHaveURL(/\/#download$/);
  await expect(page.getByRole('heading', { name: 'Your first website starts here' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Download for Mac · Apple silicon' }),
  ).toHaveAttribute(
    'href',
    'https://github.com/CruxGarden/app/releases/download/v1.0.0/Crux.Garden-1.0.0-arm64.dmg',
  );
  await expect(page.getByRole('link', { name: 'Download for Windows' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download for Mac · Intel' })).toHaveCount(0);
  await expect(page.getByText('Make my home page', { exact: true })).toBeVisible();
  await expect(page.getByText('A local test Garden is available', { exact: false })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('download.png'), fullPage: true });
});

test('download failure has a useful retry and never offers a draft release', async ({ page }) => {
  let requests = 0;
  await page.route('https://api.github.com/repos/CruxGarden/app/releases/latest', (route) => {
    requests++;
    return route.fulfill({
      status: requests === 1 ? 503 : 200,
      json:
        requests === 1
          ? {}
          : {
              draft: true,
              assets: [
                {
                  name: 'Crux.Garden-1.0.0-arm64.dmg',
                  browser_download_url:
                    'https://github.com/CruxGarden/app/releases/download/v1.0.0/app.dmg',
                },
              ],
            },
    });
  });
  await page.goto('/#download');
  await expect(page.getByRole('status')).toContainText(
    'couldn’t find an available public installer',
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => requests).toBe(2);
  await expect(page.getByRole('link', { name: /^Download for/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Check releases' })).toHaveAttribute(
    'href',
    'https://github.com/CruxGarden/app/releases',
  );
});

test('legal pages render, are linked from the public footer and from the teaser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/explore');
  const legal = page.getByRole('navigation', { name: 'Legal' });
  for (const [name, path, phrase] of [
    ['Terms', '/terms', 'What you make is yours'],
    ['Privacy', '/privacy', 'What stays on your device'],
    ['Contact', '/contact', 'Report a published creation'],
  ] as const) {
    await legal.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: phrase })).toBeVisible();
    await expect(page.getByText(/Last updated \d+ \w+ \d{4}/)).toBeVisible();
    await expect(page).toHaveTitle(`${name} — Crux Garden`);
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(
      new RegExp(`${path}$`),
    );
    // Readable on a phone: the page never scrolls sideways.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  // No contact address is configured in this build, so the issue tracker is offered.
  await expect(page.getByRole('link', { name: 'GitHub issues' })).toHaveAttribute(
    'href',
    'https://github.com/CruxGarden/app/issues',
  );
  // A word that is also a page is never read as somebody's garden.
  await expect(page.getByText('Creator not found')).toHaveCount(0);

  await page.goto('/plans');
  await page
    .getByRole('navigation', { name: 'Legal' })
    .getByRole('link', { name: 'Privacy' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  await page.goto('/plans');
  await expect(page.getByText(/By subscribing you agree to the/)).toBeVisible();
  // Leaving a page puts the site's own title back.
  await page.goto('/terms');
  await page.getByRole('link', { name: 'Crux Garden', exact: true }).first().click();
  await expect(page).toHaveTitle('Crux Garden');
});

test('a visitor can report a published creation; refusals keep what they wrote', async ({
  page,
}) => {
  api.state.reports = [];
  await page.goto('/@tester/garden-notes');
  await expect(page).toHaveTitle('Garden Notes — Crux Garden');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    /\/tester\/garden-notes$/,
  );
  const trigger = page.getByRole('button', { name: 'Report', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Report this creation' });
  await expect(dialog).toBeVisible();

  // A reason is required before anything is sent.
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Choose a reason for the report.');
  expect(api.state.reports).toHaveLength(0);

  await dialog.getByLabel('What is wrong with it?').selectOption('spam');
  await dialog.getByLabel('Details (optional)').fill('Sells tickets that do not exist.');
  await dialog.getByLabel(/Your email/).fill('reader@example.invalid');

  // Too many reports: said plainly, and the form is untouched.
  api.state.reportStatus = 429;
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('alert')).toContainText(/try again later/i);
  await expect(dialog.getByLabel('Details (optional)')).toHaveValue(
    'Sells tickets that do not exist.',
  );

  // A server failure: the same, and closing and reopening still keeps the draft.
  api.state.reportStatus = 500;
  await dialog.getByRole('button', { name: 'Send again' }).click();
  await expect(dialog.getByRole('alert')).toContainText('could not be sent');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('Details (optional)')).toHaveValue(
    'Sells tickets that do not exist.',
  );
  await expect(dialog.getByLabel('What is wrong with it?')).toHaveValue('spam');

  api.state.reportStatus = undefined;
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('status')).toContainText('Your report was sent');
  expect(api.state.reports).toEqual([
    {
      cruxId: ID,
      reason: 'spam',
      details: 'Sells tickets that do not exist.',
      email: 'reader@example.invalid',
    },
  ]);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(trigger).toBeFocused();

  // A garden page is not a creation: nothing to report there.
  await page.goto('/@tester');
  await expect(page.getByRole('button', { name: 'Report', exact: true })).toHaveCount(0);
});

test('public previews follow the target machine and keep the signup separate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Downloads' }).click();
  await expect(page.getByRole('button', { name: 'App', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'OS', exact: true }).click();
  await page.getByRole('combobox', { name: 'Target computer' }).selectOption('arm64');
  await expect(page.getByRole('link', { name: 'Download ISO' })).toHaveAttribute(
    'href',
    /-arm64\.iso$/,
  );
  await expect(page.getByRole('link', { name: /Direct disk/ })).toHaveAttribute(
    'href',
    /-arm64\.raw\.zst$/,
  );
  for (const product of ['App', 'Installer']) {
    await page.getByRole('button', { name: product, exact: true }).click();
    await page.locator('#platform').selectOption('arm64');
    await expect(page.getByRole('link', { name: /(?:Download|Released) .* RPM/ })).toHaveAttribute(
      'href',
      new RegExp((product === 'App' ? 'home' : 'installer') + '-preview-.*-aarch64.rpm$'),
    );
    await expect(page.getByRole('link', { name: /Direct disk/ })).toHaveCount(0);
  }
  await page.setViewportSize({ width: 360, height: 760 });
  await expect
    .poll(() =>
      page.locator('.gyro-space').evaluate((mark) => {
        const width = getComputedStyle(mark.closest('.plasma-landing')!).getPropertyValue(
          '--poster-width',
        );
        return Math.abs((parseFloat(width) * 249.6) / 800 - mark.getBoundingClientRect().width);
      }),
    )
    .toBeLessThan(1);
  await expect(page.getByRole('link', { name: 'Verify and install' })).toBeVisible();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Email address' })).toBeVisible();
});

test('Mac and Windows visitors see compatible choices before downloading', async ({ page }) => {
  await page.route('https://iso.crux.garden/testing/latest.json', (route) => route.abort());
  await page.route('https://iso.crux.garden/os-vpreview/channel.json', (route) => route.abort());
  await page.goto('/#downloads');
  await expect(page.getByText('Guided setup · Private profiles · Conversations')).toBeVisible();
  const limits = page
    .getByText('PIN required. Local imports only. Dropbox and OneDrive sign-in unavailable.')
    .filter({ visible: true });
  await expect(limits).toHaveCount(1);
  await page.getByRole('button', { name: 'OS', exact: true }).click();
  await expect(limits).toHaveCount(1);
  const platform = page.locator('#platform');
  for (const [machine, arch] of [
    ['apple', 'arm64'],
    ['intel', 'x86_64'],
    ['windows', 'x86_64'],
    ['winarm', 'arm64'],
  ] as const) {
    await platform.selectOption(machine);
    await expect(page.getByRole('link', { name: 'Download ISO' })).toHaveAttribute(
      'href',
      new RegExp('-' + arch + '\\.iso$'),
    );
    await expect(page.getByRole('link', { name: /Unsigned test ISO/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Test guide/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Direct disk/ })).toHaveCount(
      machine.startsWith('win') ? 1 : 0,
    );
  }
  await page.getByRole('button', { name: 'App', exact: true }).click();
  await expect(page.getByRole('link', { name: /Unsigned test ISO/ })).toHaveCount(0);
  await platform.selectOption('mac');
  await expect(page.getByRole('link', { name: /RPM/ })).toHaveCount(0);
  for (const [host, filename] of [
    ['mac', 'macOS-arm64.dmg'],
    ['macIntel', 'macOS-x86_64.dmg'],
    ['windows', 'Windows-x64.exe'],
    ['x86_64', 'Fedora44-x86_64.rpm'],
    ['arm64', 'Fedora44-aarch64.rpm'],
  ]) {
    await platform.selectOption(host);
    await expect(page.getByRole('link', { name: 'Download test app' })).toHaveAttribute(
      'href',
      'https://iso.crux.garden/testing/home/0.1.478/Crux-Garden-Home-0.1.478-' + filename,
    );
    if (host.startsWith('mac')) {
      const base = 'https://iso.crux.garden/testing/home/0.1.478/';
      await expect(page.getByRole('link', { name: /Checksums/ })).toHaveAttribute(
        'href',
        base + 'SHA256SUMS',
      );
      await expect(page.getByRole('link', { name: 'Verify and install' })).toHaveAttribute(
        'href',
        base + 'TESTING.txt',
      );
    }
    await expect(page.getByText(/Unsigned test build/)).toBeVisible();
    await expect(page.getByText(/virtual machine/).filter({ visible: true })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Installer' }).click();
  await platform.selectOption('macIntel');
  await expect(page.getByRole('button', { name: 'View OS images' })).toBeVisible();
  await expect(limits).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Download test installer' })).toHaveCount(0);
  for (const [host, file] of [
    ['mac', 'Crux-Garden-Installer.dmg'],
    ['windows', 'Crux-Garden-Installer-Setup-x64.exe'],
    ['x86_64', 'crux-garden-installer-preview-0.1.81-x86_64.rpm'],
    ['arm64', 'crux-garden-installer-preview-0.1.81-aarch64.rpm'],
  ]) {
    await platform.selectOption(host);
    const base = 'https://iso.crux.garden/testing/installer/0.1.81/';
    await expect(page.getByRole('link', { name: 'Download test installer' })).toHaveAttribute(
      'href',
      base + file,
    );
    await expect(page.getByRole('link', { name: 'Verify and install' })).toHaveAttribute(
      'href',
      base + 'TESTING.txt',
    );
    await expect(page.getByText(/Unsigned test helper/)).toBeVisible();
  }
  await platform.selectOption('windows');
  await expect(page.getByRole('link', { name: /RPM/ })).toHaveCount(0);
  await platform.selectOption('x86_64');
  await expect(page.getByRole('link', { name: /Installer RPM/ })).toHaveAttribute(
    'href',
    /-x86_64.rpm$/,
  );
  await page.getByRole('button', { name: 'OS', exact: true }).click();
  await expect(platform).toHaveValue('winarm');
});

test('manual light starts on selection and survives navigation without moving controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const light = page.getByLabel('Lighting');
  const canvas = await page.locator('.plasma-landing canvas').elementHandle();
  await page.evaluate(() => document.fonts.ready);
  const follow = page.getByRole('button', { name: 'Follow' });
  await light.selectOption('Day');
  await expect(follow).toHaveCSS('background-color', 'rgb(183, 203, 181)');
  // Read inside one browser task, before any queued animation frame can run.
  const first = await light.evaluate((el: HTMLSelectElement) => {
    el.value = 'Midnight';
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return getComputedStyle(document.querySelector('.row button')!).backgroundColor;
  });
  expect(first).not.toBe('rgb(183, 203, 181)');
  expect(first).not.toBe('rgb(171, 171, 171)');
  await expect(follow).toHaveCSS('background-color', 'rgb(171, 171, 171)');
  await page.getByRole('link', { name: 'Downloads' }).click();
  await expect(light).toHaveValue('Midnight');
  expect(await canvas?.evaluate((el) => el.isConnected)).toBe(true);
  await light.selectOption('Dawn');
  await expect(page.locator('.downloads .primary')).toHaveCSS(
    'background-color',
    'rgb(206, 185, 193)',
  );
  expect(
    await page
      .locator('.switches [aria-pressed="true"], .downloads .primary')
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor)),
  ).toEqual(['rgb(121, 83, 100)', 'rgb(206, 185, 193)']);
  await light.selectOption('Midnight');
  const controls = () =>
    page.locator('.downloads, .switches, .primary, .gyro-space').evaluateAll((els) =>
      els.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1280, 820, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const back = await page.getByRole('link', { name: 'Home', exact: true }).boundingBox();
    const icon = await page.getByRole('link', { name: /GitHub/ }).boundingBox();
    expect(icon!.x + icon!.width).toBe(width - 20);
    expect(back!.x + back!.width).toBe(icon!.x - 6);
    if (width === 390) {
      await expect(light).toHaveValue('Midnight');
      await expect(page.locator('.canopy')).toHaveCSS('filter', 'none');
    } else expect((await light.boundingBox())!.y).toBe(740);
    const bounds = await controls();
    for (const name of ['App', 'Installer', 'OS']) {
      await page.getByRole('button', { name, exact: true }).click();
      expect(await controls()).toEqual(bounds);
    }
  }
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(light).toHaveValue('Midnight');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(light).toHaveValue('Midnight');
  expect(await canvas?.evaluate((el) => el.isConnected)).toBe(true);
});
test('Downloads follows new test packages without changing the signed OS links', async ({
  page,
}) => {
  const home = fallback.tests.home + 1;
  const installer = fallback.tests.installer + 1;
  await page.route('https://iso.crux.garden/testing/latest.json', (r) =>
    r.fulfill({
      json: { schema: 1, home, installer, arm64: { run: 53000000001, bytes: 2999999999 } },
    }),
  );
  await page.route('https://iso.crux.garden/os-vpreview/channel.json', (r) =>
    r.fulfill({ json: { data: 'invalid', signature: 'invalid' } }),
  );
  await page.goto('/#downloads');
  await expect(page.locator('.downloads .primary')).toHaveAttribute(
    'href',
    new RegExp(String.raw`/testing/home/0\.1\.${home}/`),
  );
  const limits = page
    .getByText('PIN required. Local imports only. Dropbox and OneDrive sign-in unavailable.')
    .filter({ visible: true });
  await expect(limits).toHaveCount(1);
  await page.getByRole('button', { name: 'Installer', exact: true }).click();
  await page.locator('#platform').selectOption('windows');
  await expect(page.locator('.downloads .primary')).toHaveAttribute(
    'href',
    new RegExp(String.raw`/testing/installer/0\.1\.${installer}/`),
  );
  await expect(limits).toHaveCount(0);
  await page.getByRole('button', { name: 'OS', exact: true }).click();
  await expect(limits).toHaveCount(1);
  await page.locator('#platform').selectOption('arm64');
  await expect(page.getByRole('link', { name: /Unsigned test ISO/ })).toHaveAttribute(
    'href',
    /53000000001\/arm64\//,
  );
  await expect(page.getByRole('link', { name: /Test guide/ })).toHaveAttribute(
    'href',
    'https://iso.crux.garden/testing/os/53000000001/arm64/TESTING.txt',
  );
  await page.locator('#platform').selectOption('x86_64');
  await expect(page.getByRole('link', { name: /Unsigned test ISO/ })).toHaveCount(0);
  await expect(page.locator('.downloads .primary')).toHaveAttribute(
    'href',
    /os-v0\.2\.0-alpha\.466\//,
  );
});
