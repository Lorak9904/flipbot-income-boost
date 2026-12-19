import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

const TEST_ITEM_UUID = 'item-e2e-1';
const TEST_IMAGE_DATA_URI = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const AUTH_USER = {
  id: 'u-e2e-1',
  name: 'E2E User',
  email: 'e2e@example.com',
  provider: 'email',
  language: 'en',
};

const CAPABILITY_OPERATIONS = [
  'connection',
  'connection_health',
  'import',
  'draft_creation',
  'metadata',
  'image_handling',
  'publish',
  'update',
  'delete',
  'sold_state_sync',
  'inventory_order_sync',
  'error_recovery',
  'disconnect',
  'sandbox_testing',
  'production_verification',
] as const;

function capabilitySet(
  integrationMethod: 'official_api' | 'session_based',
  overallStatus: 'beta' | 'experimental',
  unavailable: string[] = []
) {
  return {
    integration_method: integrationMethod,
    overall_status: overallStatus,
    capabilities: Object.fromEntries(
      CAPABILITY_OPERATIONS.map((operation) => [
        operation,
        unavailable.includes(operation)
          ? { status: 'unavailable', available: false, reason_code: 'operation_not_implemented' }
          : { status: overallStatus, available: true, reason_code: 'implemented_not_certified' },
      ])
    ),
  };
}

const mockMarketplaceCapabilities = {
  version: 1,
  statuses: ['certified', 'beta', 'experimental', 'unavailable'],
  operations: CAPABILITY_OPERATIONS,
  marketplaces: {
    allegro: capabilitySet('official_api', 'beta', ['import']),
    ebay: capabilitySet('official_api', 'beta'),
    etsy: capabilitySet('official_api', 'beta'),
    olx: capabilitySet('official_api', 'beta'),
    vinted: capabilitySet('session_based', 'experimental', ['publish', 'update', 'delete']),
    facebook: capabilitySet('session_based', 'experimental', ['publish', 'update', 'delete', 'import']),
  },
};

const mockItemsResponse = {
  items: [
    {
      id: TEST_ITEM_UUID,
      uuid: TEST_ITEM_UUID,
      title: 'E2E Jacket',
      description: 'Denim jacket used for local Playwright checks',
      price: 129.5,
      status: 'active',
      stage: 'published',
      brand: 'Levis',
      category: 'Jackets',
      condition: 'used',
      size: 'M',
      gender: 'men',
      images: [TEST_IMAGE_DATA_URI],
      platforms: ['olx', 'allegro', 'ebay'],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      published_at: '2026-01-03T00:00:00Z',
      publish_results: [
        {
          platform: 'allegro',
          status: 'success',
          listing_url: 'https://allegro.pl/oferta/e2e-jacket',
          external_id: 'A123',
          updated_at: '2026-01-03T00:00:00Z',
          message: 'Published successfully',
        },
      ],
    },
  ],
  total: 1,
  total_pages: 1,
  page: 1,
};

const mockItemDetail = mockItemsResponse.items[0];

const mockCredits = {
  plan: 'plus',
  effective_plan: 'plus',
  subscription_status: 'active',
  current_period_start: 1767225600,
  current_period_end: 1769904000,
  cancel_at_period_end: false,
  billing_interval: 'month',
  publish_credits_used: 3,
  publish_limit: 25,
  publish_remaining: 22,
  image_credits_used: 2,
  image_limit: 40,
  image_remaining: 38,
};

const ignoredConsoleErrorPatterns = [
  /ResizeObserver loop limit exceeded/i,
  /Non-Error promise rejection captured/i,
  /\[GSI_LOGGER\]: The given origin is not allowed for the given client ID\./i,
];

function makeJwtToken(expirationOffsetSeconds = 60 * 60 * 24) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: AUTH_USER.id,
      exp: Math.floor(Date.now() / 1000) + expirationOffsetSeconds,
    })
  ).toString('base64');
  return `${header}.${payload}.signature`;
}

async function disableAnimations(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        scroll-behavior: auto !important;
      }
    `,
  });
}

function createRuntimeTracker(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedLocalImageRequests: string[] = [];

  const isLocalAsset = (url: string) =>
    (url.startsWith('http://127.0.0.1:4173/') || url.startsWith('http://localhost:4173/')) &&
    !url.endsWith('/favicon.ico');

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'image' && isLocalAsset(request.url())) {
      failedLocalImageRequests.push(`${request.url()} (request failed)`);
    }
  });

  page.on('response', (response) => {
    const request = response.request();
    if (
      request.resourceType() === 'image' &&
      isLocalAsset(response.url()) &&
      response.status() >= 400
    ) {
      failedLocalImageRequests.push(`${response.url()} (${response.status()})`);
    }
  });

  return {
    checkpoint: () => ({
      console: consoleErrors.length,
      page: pageErrors.length,
      images: failedLocalImageRequests.length,
    }),
    assertNoNewIssues: (checkpoint: { console: number; page: number; images: number }, context: string) => {
      const newConsoleErrors = consoleErrors
        .slice(checkpoint.console)
        .filter((entry) => !ignoredConsoleErrorPatterns.some((pattern) => pattern.test(entry)));
      const newPageErrors = pageErrors.slice(checkpoint.page);
      const newImageErrors = failedLocalImageRequests.slice(checkpoint.images);

      expect(newConsoleErrors, `Unexpected console errors on ${context}`).toEqual([]);
      expect(newPageErrors, `Unexpected uncaught runtime errors on ${context}`).toEqual([]);
      expect(newImageErrors, `Failed local image requests on ${context}`).toEqual([]);
    },
  };
}

async function assertNoBrokenLocalImages(page: Page) {
  await page.waitForLoadState('networkidle');
  const brokenImages = await page.evaluate(() => {
    return Array.from(document.images)
      .filter((img) => {
        if (!img.src) return false;
        try {
          const url = new URL(img.currentSrc || img.src, window.location.href);
          return url.origin === window.location.origin && url.pathname !== '/favicon.ico';
        } catch {
          return false;
        }
      })
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src);
  });

  expect(brokenImages).toEqual([]);
}

async function installCommonMocks(page: Page, { authenticated }: { authenticated: boolean }) {
  const authToken = makeJwtToken();

  await page.route('**/api/auth/facebook/config/**', route =>
    route.fulfill({ json: { app_id: null, version: 'v25.0' } }),
  );

  await page.route('**/api/cookies/visitor/ping/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' });
  });

  await page.route('**/api/auth/ping/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"status":"ok","last_seen_at":"2026-01-01T00:00:00Z"}',
    });
  });

  await page.route('**/api/observability/app-route/', async (route) => {
    await route.fulfill({ status: 204, body: '' });
  });

  await page.route('**/api/amazon/status/', route => route.fulfill({ json: { available: false } }));
  await page.route('**/api/platforms/health-check/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        checked_at: '2026-01-01T00:00:00Z',
        platforms: {
          facebook: { stored: false, status: null },
          olx: { stored: true, status: 'valid', reason: null },
          vinted: { stored: true, status: 'valid', reason: null },
          ebay: { stored: true, status: 'valid', reason: null },
          allegro: { stored: true, status: 'valid', reason: null },
        },
      }),
    });
  });

  await page.route('**/api/platforms/capabilities/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockMarketplaceCapabilities),
    });
  });

  await page.route('**/api/auth/user/', async (route) => {
    if (!authenticated) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Unauthorized' }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(AUTH_USER),
    });
  });

  await page.route('**/api/auth/refresh/', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ token: authToken }),
    });
  });

  await page.route('**/api/connected-platforms**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        facebook: false,
        olx: true,
        vinted: true,
        ebay: true,
        allegro: true,
      }),
    });
  });

  await page.route('**/api/items/stats/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_items: 1,
        published_items: 1,
        draft_items: 0,
        publish_success_rate: 100,
      }),
    });
  });

  await page.route(/\/api\/items\/\?.*$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockItemsResponse),
    });
  });

  await page.route('**/api/items/duplicate-suggestions/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ count: 0, suggestions: [] }),
    });
  });

  await page.route(new RegExp(`/api/items/${TEST_ITEM_UUID}/$`), async (route) => {
    const request = route.request();
    if (request.method() === 'DELETE') {
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockItemDetail),
    });
  });

  await page.route(new RegExp(`/api/items/${TEST_ITEM_UUID}/statistics/.*`), async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        item_id: TEST_ITEM_UUID,
        refreshed: false,
        platforms: {
          olx: {
            platform: 'olx',
            status: 'no_data',
            metrics: { summary: [], timeseries: [], native: {} },
          },
          allegro: {
            platform: 'allegro',
            status: 'success',
            captured_at: '2026-01-04T00:00:00Z',
            metrics: {
              summary: [{ key: 'views', label: 'Views', value: 12, kind: 'count' }],
              timeseries: [],
              native: {},
            },
          },
          ebay: {
            platform: 'ebay',
            status: 'unsupported',
            metrics: { summary: [], timeseries: [], native: {} },
          },
        },
      }),
    });
  });

  await page.route('**/api/statistics/platforms/*/', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        platform: 'olx',
        supported: true,
        summary: [
          { key: 'views', label: 'Views', value: 12, kind: 'count' },
          { key: 'phone_reveals', label: 'Phone reveals', value: 3, kind: 'count' },
          { key: 'watchers', label: 'Watchers', value: 2, kind: 'count' },
        ],
        items: [
          {
            item_id: TEST_ITEM_UUID,
            title: 'E2E Jacket',
            platform: 'olx',
            status: 'success',
            listing_url: 'https://www.olx.pl/d/oferta/e2e-jacket',
            captured_at: '2026-01-04T00:00:00Z',
            metrics: [
              { key: 'views', label: 'Views', value: 12, kind: 'count' },
              { key: 'phone_reveals', label: 'Phone reveals', value: 3, kind: 'count' },
              { key: 'watchers', label: 'Watchers', value: 2, kind: 'count' },
            ],
          },
        ],
      }),
    });
  });

  await page.route(/\/api\/credits\/transactions\/\?limit=\d+$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        count: 1,
        transactions: [
          {
            id: 1,
            action_type: 'publish_listing',
            amount: -1,
            balance_before: 23,
            balance_after: 22,
            metadata: { platform: 'allegro', draft_id: TEST_ITEM_UUID },
            created_at: '2026-01-01T00:00:00Z',
          },
        ],
      }),
    });
  });

  await page.route(/\/api\/credits\/$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCredits),
    });
  });

  await page.route('**/api/user/profile/**', async (route) => {
    const request = route.request();
    if (request.method() === 'PATCH') {
      const body = request.postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...body,
          address_city: body?.address_city || 'Warsaw',
          address_postal_code: body?.address_postal_code || '00-001',
          address_country: body?.address_country || 'Poland',
          address_street: body?.address_street || 'Marszalkowska 1',
          first_listing_coach_state: body?.first_listing_coach_state || {},
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: AUTH_USER.name,
        email: AUTH_USER.email,
        address_city: 'Warsaw',
        address_postal_code: '00-001',
        address_country: 'Poland',
        address_street: 'Marszalkowska 1',
        first_listing_coach_state: {},
      }),
    });
  });

  await page.route('https://eu.i.posthog.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

async function seedAuthenticatedSession(page: Page, { cookieConsent = true }: { cookieConsent?: boolean } = {}) {
  const token = makeJwtToken();
  await page.addInitScript(
    ({ user, authToken, cookieConsent: shouldSeedCookieConsent }) => {
      localStorage.setItem('flipit_token', authToken);
      localStorage.setItem('flipit_refresh_token', 'refresh-e2e');
      localStorage.setItem('flipit_user', JSON.stringify(user));
      if (shouldSeedCookieConsent) {
        localStorage.setItem('flipit_cookie_consent', 'essential');
      }
      document.cookie = 'lang=en; path=/; max-age=31536000';
    },
    { user: AUTH_USER, authToken: token, cookieConsent }
  );
}

async function preparePage(page: Page, { authenticated }: { authenticated: boolean }) {
  await installCommonMocks(page, { authenticated });
  if (authenticated) {
    await seedAuthenticatedSession(page);
  }
  return createRuntimeTracker(page);
}

async function mockNoFirstListingProgress(page: Page) {
  await page.route('**/api/platforms/health-check/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        checked_at: '2026-01-01T00:00:00Z',
        platforms: {
          facebook: { stored: false, status: null },
          olx: { stored: false, status: null },
          vinted: { stored: false, status: null },
          ebay: { stored: false, status: null },
          allegro: { stored: false, status: null },
        },
      }),
    });
  });
  await page.route('**/api/items/stats/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_items: 0,
        published_items: 0,
        draft_items: 0,
        publish_success_rate: 0,
      }),
    });
  });
  await page.route(/\/api\/items\/\?.*$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [],
        total: 0,
        total_pages: 1,
        page: 1,
      }),
    });
  });
}

test('public pages render and remain runtime-clean', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: false });
  const routes = ['/', '/pricing', '/how-it-works', '/faq', '/articles'];

  for (const route of routes) {
    const checkpoint = tracker.checkpoint();
    await page.goto(route);
    await disableAnimations(page);
    await expect(page).toHaveURL(route);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('h1').first()).toBeVisible();
    await assertNoBrokenLocalImages(page);
    tracker.assertNoNewIssues(checkpoint, route);
  }
});

test('English and Polish routes expose matching runtime SEO signals', async ({ page }) => {
  test.setTimeout(60_000);
  const tracker = await preparePage(page, { authenticated: false });
  const routePairs = [
    { en: '/', pl: '/pl' },
    { en: '/pricing', pl: '/pl/cennik' },
    { en: '/how-it-works', pl: '/pl/jak-to-dziala' },
    { en: '/faq', pl: '/pl/faq' },
    { en: '/articles', pl: '/pl/poradniki' },
  ];

  for (const pair of routePairs) {
    const plCheckpoint = tracker.checkpoint();
    await page.goto(pair.pl, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible();
    tracker.assertNoNewIssues(plCheckpoint, pair.pl);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://myflipit.live${pair.pl}`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      `https://myflipit.live${pair.en}`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="pl"]')).toHaveAttribute(
      'href',
      `https://myflipit.live${pair.pl}`,
    );

    const enCheckpoint = tracker.checkpoint();
    await page.goto(pair.en, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible();
    tracker.assertNoNewIssues(enCheckpoint, pair.en);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://myflipit.live${pair.en}`,
    );
  }
});

test('language switch preserves an in-progress add-item form', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.goto('/pl/dodaj-ogloszenie');

  await page.getByLabel('Tytuł').fill('Tytuł zachowany przy zmianie języka');
  await page.getByLabel('Oczekiwana cena').fill('125');
  await page.getByTitle('Przełącz na angielski').click();

  await expect(page).toHaveURL('/add-item');
  await expect(page.getByLabel('Title')).toHaveValue('Tytuł zachowany przy zmianie języka');
  await expect(page.getByLabel('Expected Price')).toHaveValue('125');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('protected route redirects to login when unauthenticated', async ({ page }) => {
  await preparePage(page, { authenticated: false });
  await page.goto('/user/items');
  await expect(page).toHaveURL('/login?returnTo=%2Fuser%2Fitems');
});

test('email login flow stores token and opens My Listings', async ({ page }) => {
  await preparePage(page, { authenticated: false });

  await page.route('**/api/auth/login/email/', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        userData: {
          id: AUTH_USER.id,
          name: AUTH_USER.name,
          email: AUTH_USER.email,
          language: AUTH_USER.language,
        },
        token: 'test-access-token',
        refresh_token: 'test-refresh-token',
      }),
    });
  });

  await page.goto('/login');
  await page.locator('#email').fill(AUTH_USER.email);
  await page.locator('#password').fill('strong-pass-123');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();

  await expect(page).toHaveURL('/user/items');
  const token = await page.evaluate(() => localStorage.getItem('flipit_token'));
  expect(token).toBe('test-access-token');
});

test('authenticated pages render expected core sections', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: true });

  const assertions = [
    {
      route: '/connect-accounts',
      assert: async () => {
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.getByRole('heading', { name: /OLX/i })).toBeVisible();
        await expect(page.getByRole('heading', { name: /^Vinted$/i })).toBeVisible();
      },
    },
    {
      route: '/add-item',
      assert: async () => {
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.getByRole('heading', { name: /^Add photos/ })).toBeVisible();
      },
    },
    {
      route: '/settings',
      assert: async () => {
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.getByRole('heading', { name: /Subscription & Credits/i })).toBeVisible();
        await expect(page.getByText(/Listings Remaining/i)).toBeVisible();
      },
    },
  ];

  for (const entry of assertions) {
    const checkpoint = tracker.checkpoint();
    await page.goto(entry.route);
    await expect(page).toHaveURL(entry.route);
    await entry.assert();
    await assertNoBrokenLocalImages(page);
    tracker.assertNoNewIssues(checkpoint, entry.route);
  }
});

test('Allegro reconnect explains the missing seller permission without blocking other accounts', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.route('**/api/platforms/health-check/**', route => route.fulfill({ json: {
    platforms: { allegro: { stored: true, connected: true, status: 'valid', reason: 'allegro_settings_consent_required' } },
  } }));
  await page.goto('/connect-accounts');
  await expect(page.getByText('Reconnect to load shipping rates, returns and warranty policies.')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: /Reconnect/ }).first()).toBeEnabled();
  await expect(page.getByText(/Amazon\.pl/)).toHaveCount(0);
});

test('Allegro settings reject writes until base and seller reads recover', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  let outage = 'base';
  let writes = 0;
  await page.route('**/api/platforms/allegro/**', route => {
    const base = route.request().url().endsWith('/allegro/settings/');
    if (route.request().method() !== 'GET') writes += 1;
    if (outage === (base ? 'base' : 'seller')) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: base
      ? { platform: 'allegro', margin: 1.15, surcharge: 0, address_city: 'Warsaw' }
      : { marketplace_id: 'allegro-pl', shipping_rates_id: 'retired-rate' } });
  });
  await page.route('**/api/allegro/**', route => route.fulfill({ json: { shippingRates: [{ id: 'alternate', name: 'Other rate' }] } }));
  await page.goto('/platform-settings/allegro');
  for (const next of ['seller', 'recovered']) {
    await expect(page.getByText('Failed to load settings', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save Settings' })).toHaveCount(0);
    outage = next;
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
  }
  await expect(page.locator('#allegro-shipping_rates_id')).toContainText('retired-rate');
  await expect(page.getByRole('button', { name: 'Save Settings' })).toBeEnabled();
  expect(writes).toBe(0);
});

test('eBay readiness cannot show a stale success on refresh failure', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  let offline = false;
  await page.route('**/api/platforms/ebay/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/settings/')) return route.fulfill({ json: { platform: 'ebay', margin: 1, surcharge: 0 } });
    if (path.endsWith('/policies/')) return route.fulfill({ json: [] });
    if (path.endsWith('/readiness/')) return offline
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { ready: true, marketplace_id: 'EBAY_PL', sections: [] } });
    return route.fulfill({ json: {} });
  });
  await page.goto('/platform-settings/ebay');
  const ready = page.getByText('eBay publishing setup is ready');
  await expect(ready).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create dispatch location' })).toBeVisible();
  offline = true;
  await page.getByRole('button', { name: 'Refresh options' }).click();
  await expect(page.getByText(/Could not verify eBay readiness/)).toBeVisible();
  await expect(ready).toHaveCount(0);
  await expect(page.getByText('eBay options refreshed')).toHaveCount(0);
});

test('Amazon catalog checks an existing ASIN without publishing', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const calls: string[] = [];
  await page.route('**/api/amazon/status/', route => route.fulfill({ json: { available: true, marketplace: 'PL', currency: 'PLN' } }));
  await page.route('**/api/amazon/search/', route => {
    calls.push('search');
    expect(route.request().postDataJSON()).toEqual({ type: 'keywords', query: 'camera' });
    return route.fulfill({ json: { items: [
      { asin: 'B000TEST12', title: 'Digital camera', brand: 'Example', url: 'https://www.amazon.pl/dp/B000TEST12' },
    ] } });
  });
  await page.route('**/api/amazon/preview/', route => {
    calls.push('preview');
    expect(route.request().postDataJSON()).toEqual({
      asin: 'B000TEST12', sku: 'Camera-1', quantity: 1, price: '49.99', condition: 'used_good',
    });
    return route.fulfill({ json: { status: 'VALID', issues: [] } });
  });
  await page.route('**/api/items/publish/', route => { calls.push('publish'); return route.abort(); });
  await page.goto('/connect-accounts');
  await page.getByText('Amazon.pl — search and validate an offer').click();
  await page.getByLabel('Product or code').fill('camera');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: /Digital camera/ }).click();
  await page.getByLabel('SKU').fill('Camera-1');
  await page.getByLabel('Price (PLN)').fill('49,99');
  await page.getByRole('combobox', { name: 'Condition', exact: true }).selectOption('used_good');
  await page.getByRole('button', { name: 'Validate offer' }).click();
  await expect(page.getByText('Validation passed. Nothing was published.')).toBeVisible();
  await page.getByLabel('Price (PLN)').fill('50');
  await expect(page.getByText('Validation passed. Nothing was published.')).toHaveCount(0);
  await page.getByLabel('Price (PLN)').fill('0');
  await page.getByRole('button', { name: 'Validate offer' }).click();
  await expect(page.getByLabel('Price (PLN)')).toBeFocused();
  await page.getByLabel('Product or code').fill('keyboard');
  await expect(page.getByRole('button', { name: 'Validate offer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Digital camera/ })).toHaveCount(0);
  expect(calls).toEqual(['search', 'preview']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('marketplace capabilities gate writes and explain integration maturity', async ({ page }) => {
  await preparePage(page, { authenticated: true });

  await page.goto('/connect-accounts');
  await expect(page.getByText('Publishing from FlipIt unavailable').first()).toBeVisible();
  await page.getByRole('button', { name: 'OLX connection actions' }).click();
  await expect(page.getByRole('menu')).toContainText('Official marketplace API');
  await expect(page.getByRole('menu')).not.toContainText(/Experimental|Beta|Certified/);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Vinted connection actions' }).click();
  await expect(page.getByRole('menu')).toContainText('Session-based connection');
  await expect(page.getByRole('menu')).toContainText('Experimental');

  await page.goto(`/add-item?edit=${TEST_ITEM_UUID}&mode=republish`);
  await expect(page.getByRole('checkbox', { name: 'OLX', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Vinted/ })).toHaveCount(0);

  await page.goto('/user/items');
  await page.getByRole('button', { name: 'Import listings' }).click();
  await expect(page.getByRole('menuitem').filter({ hasText: 'Etsy' })).toBeEnabled();
  await expect(page.getByRole('menuitem').filter({ hasText: 'eBay' })).toBeEnabled();
});

test('single-platform import stops when connection health cannot be loaded', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.route('**/api/platforms/health-check/**', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"unavailable"}' });
  });

  let ebayImportRequests = 0;
  await page.route('**/api/ebay/sync/**', async (route) => {
    ebayImportRequests += 1;
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/user/items');
  await page.getByRole('button', { name: 'Import listings' }).click();
  const ebayItem = page.getByRole('menuitem').filter({ hasText: 'eBay' });
  await expect(ebayItem).toBeEnabled();
  await ebayItem.click();
  await expect(page.getByText('Connection status could not be checked. Try again before importing.')).toBeVisible();
  expect(ebayImportRequests).toBe(0);
});

test('marketplace capabilities filter update and delete targets', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  const itemWithRestrictedMarketplace = {
    ...mockItemDetail,
    publish_results: [
      ...mockItemDetail.publish_results,
      { platform: 'vinted', status: 'success', external_id: 'vinted-e2e-1' },
    ],
    platform_sync_status: {
      allegro: { dirty: true },
      vinted: { dirty: true },
    },
  };
  await page.route(new RegExp(`/api/items/${TEST_ITEM_UUID}/$`), async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(itemWithRestrictedMarketplace),
    });
  });

  let removalPlatforms: string[] | undefined;
  await page.route(`**/api/items/${TEST_ITEM_UUID}/remove-from-marketplaces/`, async (route) => {
    removalPlatforms = (route.request().postDataJSON() as { platforms?: string[] }).platforms;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: { allegro: { status: 'removed' } } }),
    });
  });

  await page.goto(`/user/items/${TEST_ITEM_UUID}`);
  await page.getByRole('button', { name: 'Listing actions' }).last().click();
  await expect(page.getByRole('menuitem', { name: /Publish changes to Allegro/ })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Publish changes to Vinted/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Remove from marketplaces' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove from marketplaces' });
  await expect(dialog.getByText('Manual removal is still required on: Vinted.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove from marketplaces' }).click();
  await expect.poll(() => removalPlatforms).toEqual(['allegro']);
});

test('capability API failure is visible and fails closed for marketplace writes', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.route('**/api/platforms/capabilities/**', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"unavailable"}' });
  });

  await page.goto('/connect-accounts');
  await expect(page.getByText('Marketplace availability could not be checked. Try again.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect', exact: true }).first()).toBeDisabled();

  await page.goto(`/add-item?edit=${TEST_ITEM_UUID}&mode=republish`);
  await expect(page.getByText('Marketplace availability could not be checked. Try again.')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /OLX/ })).toHaveCount(0);

  await page.goto(`/user/items/${TEST_ITEM_UUID}`);
  await expect(page.getByRole('button', { name: /Edit listing|Manage listing/ })).toBeEnabled();
});

test('first listing coach waits until cookie choice is complete', async ({ page }) => {
  await installCommonMocks(page, { authenticated: true });
  await seedAuthenticatedSession(page, { cookieConsent: false });

  await page.goto('/connect-accounts');

  await expect(page.getByText(/FlipIt uses essential browser data/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /First steps|Checking/i })).toBeHidden();
});

test('first listing coach auto-opens before first marketplace connection and can be restored from settings', async ({ page }) => {
  await installCommonMocks(page, { authenticated: true });
  await seedAuthenticatedSession(page);
  await mockNoFirstListingProgress(page);

  await page.goto('/connect-accounts');

  await expect(page.getByText('Choose a marketplace')).toBeVisible();

  await page.getByRole('button', { name: 'Options' }).click();
  await page.getByRole('menuitem', { name: /Hide/i }).click();

  await expect(page.getByText('First steps hidden', { exact: true })).toBeVisible();
  await expect(page.getByText('Open them again from Settings or Tutorials.', { exact: true })).toBeVisible();
  await expect(page.getByText('Choose a marketplace')).toBeHidden();

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'First steps' })).toBeVisible();

  await page.getByRole('button', { name: /Continue/i }).click();

  await expect(page.getByText('Choose a marketplace')).toBeVisible();
});

test('first listing coach launcher toggles and hides before marketplace redirect', async ({ page }) => {
  await installCommonMocks(page, { authenticated: true });
  await seedAuthenticatedSession(page);
  await mockNoFirstListingProgress(page);

  await page.goto('/connect-accounts');

  await expect(page.getByText('Choose a marketplace')).toBeVisible();

  await page.getByRole('button', { name: /First steps 0\/4/i }).click();
  await expect(page.getByText('Choose a marketplace')).toBeHidden();

  await page.getByRole('button', { name: /First steps 0\/4/i }).click();
  await expect(page.getByText('Choose a marketplace')).toBeVisible();

  await page.getByRole('link', { name: /Connect marketplace/i }).click();

  await expect(page).toHaveURL('/connect-accounts');
  await expect(page.getByText('Choose a marketplace')).toBeHidden();
});

test('user items and item detail load with mocked data', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: true });
  const listCheckpoint = tracker.checkpoint();

  await page.goto('/user/items');
  await expect(page).toHaveURL('/user/items');
  await expect(page.getByText('E2E Jacket')).toBeVisible();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
  tracker.assertNoNewIssues(listCheckpoint, '/user/items');

  const detailCheckpoint = tracker.checkpoint();
  await page.goto(`/user/items/${TEST_ITEM_UUID}`);
  await expect(page).toHaveURL(`/user/items/${TEST_ITEM_UUID}`);
  await expect(page.getByText('E2E Jacket')).toBeVisible();
  await expect(page.getByText(/Publishing Status/i)).toBeVisible();
  await expect(page.getByText('Allegro').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /View live listing/i })).toBeVisible();
  await assertNoBrokenLocalImages(page);
  tracker.assertNoNewIssues(detailCheckpoint, `/user/items/${TEST_ITEM_UUID}`);
});

test('authenticated user items preserves the shared visual foundation', async ({ page }, testInfo) => {
  const tracker = await preparePage(page, { authenticated: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ userId }) => {
    sessionStorage.setItem(`flipit_first_listing_coach_minimized:${userId}`, 'true');
    sessionStorage.setItem(`flipit_first_listing_coach_intro:${userId}`, 'true');
  }, { userId: AUTH_USER.id });
  const viewports = [
    { name: 'desktop', width: 1440, height: 1024, screenshot: true },
    { name: 'desktop-boundary', width: 1280, height: 1024, screenshot: false },
    { name: 'mobile', width: 390, height: 844, screenshot: true },
  ] as const;

  for (const viewport of viewports) {
    const checkpoint = tracker.checkpoint();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/user/items');
    await disableAnimations(page);

    await expect(page).toHaveURL('/user/items');
    const listingCard = page.locator('article').filter({ hasText: 'E2E Jacket' });
    await expect(listingCard).toBeVisible();
    await expect(listingCard.locator('..')).toHaveCSS('opacity', '1');
    await expect(page.getByRole('button', { name: 'Refresh statuses', exact: true })).toBeVisible();
    const navigationToggle = page.getByRole('button', { name: 'Toggle navigation' });
    if (viewport.width >= 1280) {
      await expect(navigationToggle).toBeHidden();
    } else {
      await expect(navigationToggle).toBeVisible();
    }

    const foundation = await page.evaluate(() => {
      const backgroundStyle = getComputedStyle(document.body);
      const navigationContainer = document.querySelector('nav')?.firstElementChild;
      const navigationBounds = navigationContainer?.getBoundingClientRect();
      const visibleNavigationGroups = navigationContainer
        ? Array.from(navigationContainer.children)
            .filter((element) => getComputedStyle(element).display !== 'none')
            .map((element) => element.getBoundingClientRect())
        : [];
      return {
        viewportWidth: document.documentElement.clientWidth,
        contentWidth: document.documentElement.scrollWidth,
        backgroundColor: backgroundStyle.backgroundColor,
        backgroundImage: backgroundStyle.backgroundImage,
        animationName: backgroundStyle.animationName,
        navigationWithinContainer: Boolean(navigationBounds) && visibleNavigationGroups.every(
          (bounds) => bounds.left >= navigationBounds.left - 1 && bounds.right <= navigationBounds.right + 1
        ),
        navigationGroupsOverlap: visibleNavigationGroups.some((bounds, index) => {
          const nextBounds = visibleNavigationGroups[index + 1];
          return Boolean(nextBounds && bounds.right > nextBounds.left + 1);
        }),
      };
    });

    expect(foundation.contentWidth).toBeLessThanOrEqual(foundation.viewportWidth);
    expect(foundation.backgroundColor).toBe('rgb(239, 237, 231)');
    expect(foundation.backgroundImage).toBe('none');
    expect(foundation.animationName).toBe('none');
    expect(foundation.navigationWithinContainer).toBe(true);
    expect(foundation.navigationGroupsOverlap).toBe(false);
    tracker.assertNoNewIssues(checkpoint, `/user/items (${viewport.name})`);

    if (viewport.screenshot) {
      await listingCard.scrollIntoViewIfNeeded();
      await expect(listingCard).toBeInViewport();
      await page.screenshot({
        path: testInfo.outputPath(`authenticated-user-items-${viewport.name}.png`),
        fullPage: false,
      });
    }
  }
});

test('Polish listing detail and statistics use localized UI labels', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: true });

  const detailCheckpoint = tracker.checkpoint();
  await page.goto(`/pl/moje-ogloszenia/${TEST_ITEM_UUID}`);
  await expect(page.getByRole('heading', { name: 'Dane ogłoszenia' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Publikacja na platformach' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Otwórz ofertę/i })).toBeVisible();
  await expect(page.getByText('Publishing status', { exact: true })).toHaveCount(0);
  tracker.assertNoNewIssues(detailCheckpoint, `/pl/moje-ogloszenia/${TEST_ITEM_UUID}`);

  const statsCheckpoint = tracker.checkpoint();
  await page.goto('/pl/statystyki');
  await expect(page.getByText('Wyświetlenia', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Odsłonięcia numeru telefonu', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Obserwujący', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Phone reveals', { exact: true })).toHaveCount(0);
  tracker.assertNoNewIssues(statsCheckpoint, '/pl/statystyki');
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileListing = page.getByRole('main').getByRole('listitem').filter({ hasText: 'E2E Jacket' });
  await expect(mobileListing.getByRole('link', { name: 'E2E Jacket' })).toBeVisible();
  await expect(mobileListing.getByText('Wyświetlenia', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('Polish credit history uses localized actions, dates, and metadata labels', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.setViewportSize({ width: 390, height: 525 });
  await page.goto('/pl/ustawienia');

  await page.getByRole('button', { name: /Zobacz historię transakcji/i }).click();
  await expect(page.getByRole('heading', { name: /Historia transakcji kredytowych/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wszystkie', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Publikacja ogłoszenia', { exact: true })).toBeVisible();
  await expect(page.getByText('Platforma:', { exact: true })).toBeVisible();
  await expect(page.getByText('ID ogłoszenia:', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Saldo: 23/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zamknij' })).toBeVisible();
  await expect(page.getByText('Publish Listing', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Zamknij' }).click();
  await page.getByRole('button', { name: 'Zmień plan' }).click();
  await expect(page.getByRole('heading', { name: 'Zarządzaj subskrypcją' })).toBeVisible();
  await expect(page.getByText('Bezpieczne płatności przez Stripe', { exact: true })).toBeVisible();
  await expect(page.getByText('30 ogłoszeń miesięcznie', { exact: true })).toBeVisible();
  await expect(page.getByText('Secure payments powered by Stripe', { exact: true })).toHaveCount(0);
});

test('mobile marketplace settings show existing defaults and save edits', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.route('**/api/platforms/olx/settings/', route => {
    if (route.request().method() === 'PATCH') {
      return route.fulfill({ json: route.request().postDataJSON() });
    }
    return route.fulfill({ json: { platform: 'olx', address_city: 'Warsaw', margin: 1.15, surcharge: 0 } });
  });
  await page.goto('/platform-settings/olx');
  await expect(page.getByRole('heading', { name: 'OLX settings', exact: true })).toBeVisible();
  await expect(page.getByLabel('Margin Multiplier')).toHaveValue('1.15');
  const city = page.getByLabel('City', { exact: true });
  await expect(city).toHaveValue('Warsaw');
  await expect(city).toHaveCSS('color', 'rgb(37, 37, 36)');
  await city.fill('Poznań');
  const saved = page.waitForRequest(request => request.method() === 'PATCH' && request.url().endsWith('/api/platforms/olx/settings/'));
  await page.getByRole('button', { name: 'Save Settings' }).click();
  expect((await saved).postDataJSON()).toMatchObject({ address_city: 'Poznań', margin: 1.15 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const coach = page.getByRole('button', { name: /^First steps/ });
  await expect(coach).toHaveAttribute('aria-expanded', 'false');
  await coach.click();
  const minimize = page.getByRole('button', { name: 'Minimize', exact: true });
  await minimize.press('Escape');
  await expect(coach).toHaveAttribute('aria-expanded', 'false');
  await expect(coach).toBeFocused();
});

test('mobile marketplace removal confirmation returns keyboard focus on cancellation', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.setViewportSize({ width: 390, height: 525 });
  await page.goto(`/user/items/${TEST_ITEM_UUID}`);
  const trigger = page.getByRole('button', { name: 'Remove from platform', exact: true });
  await trigger.click();
  const confirmation = page.getByRole('alertdialog', { name: 'Remove the Allegro listing?' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('The FlipIt listing and its other marketplace listings stay available.');
  await expect(confirmation.getByRole('button', { name: 'Remove from Allegro' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('draft price comparison only changes the price after explicit same-currency approval', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  const writes: string[] = [];
  await page.route('**/api/items/**', route => {
    if (route.request().method() !== 'GET') writes.push(route.request().url());
    return route.fulfill({ json: { ...mockItemDetail, title: 'Sony headphones', currency: 'USD', price: 80,
      status: 'draft', stage: 'draft', platforms: [], publish_results: [] } });
  });
  let currency = 'PLN';
  await page.route('**/api/price-checks/', route => route.fulfill({ json: {
    id: 'check', status: 'completed', query: 'Sony headphones', currency, marketplace_id: currency === 'PLN' ? 'EBAY_PL' : 'EBAY_US',
    stats: {}, sampled_items: [90, 100, 120, 140, 150].map(price => ({
      provider_item_id: String(price), title: 'Headphones', price: String(price), currency, condition: 'Used',
    })),
  } }));
  await page.goto(`/add-item?edit=${TEST_ITEM_UUID}`);
  const price = page.locator('#price');
  await expect(price).toHaveValue(/^80(\.00)?$/);
  await page.getByRole('button', { name: 'Compare prices', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const query = dialog.getByLabel('What are you pricing?');
  await expect(query).toHaveValue('Sony headphones');
  await query.press('Enter');
  await expect(dialog.getByText(/Draft currency differs/)).toBeVisible();
  await expect(price).toHaveValue(/^80(\.00)?$/);
  currency = 'USD';
  await query.press('Enter');
  await dialog.getByRole('button', { name: /Use median/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(price).toHaveValue('120.00');
  expect(writes).toEqual([]);
});

test('listing shows a missing price and requires eBay price correction before a new confirmation', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.route(new RegExp(`/api/items/${TEST_ITEM_UUID}/$`), route => route.fulfill({ json: {
    ...mockItemDetail,
    status: 'draft',
    stage: 'draft',
    currency: 'USD',
    platforms: [],
    publish_results: [],
    platform_listing_overrides: { ebay: { category_id: '123', marketplace_id: 'EBAY_PL' } },
  } }));
  await page.route('**/api/platforms/ebay/attributes/**', route => route.fulfill({ json: { fields: [] } }));
  const payloads: { platforms: string[]; currency: string }[] = [];
  await page.route('**/api/items/publish/', route => {
    payloads.push(route.request().postDataJSON());
    const first = payloads.length === 1;
    return route.fulfill({ json: {
      uuid: TEST_ITEM_UUID,
      platforms: { ebay: first ? 'error' : 'success' },
      platform_details: { ebay: first
        ? { status: 'error', status_code: 422, code: 'ebay_currency_marketplace_mismatch', action_key: 'edit_price', retryable: false, message: 'eBay Poland requires PLN.' }
        : { status: 'success', external_id: 'ebay-123', listing_url: 'https://www.ebay.pl/itm/123' } },
    } });
  });
  await page.goto(`/add-item?edit=${TEST_ITEM_UUID}&mode=republish&publish=ebay`);
  const price = page.locator('#price');
  await price.clear();
  await page.getByRole('button', { name: 'Review marketplaces' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter a price above zero');
  await expect(price).toBeFocused();
  await price.fill('49.99');
  await expect(price).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Publish Item' }).click();
  await page.getByRole('button', { name: 'Confirm and publish' }).click();
  await page.getByRole('button', { name: 'Review price' }).click();
  const currency = page.getByRole('combobox', { name: 'Currency', exact: true });
  await expect(currency).toBeFocused();
  await page.getByRole('button', { name: 'Publish Item' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(payloads).toHaveLength(1);
  await currency.click();
  await page.getByRole('option', { name: 'PLN' }).click();
  await page.getByRole('button', { name: 'Publish Item' }).click();
  await page.getByRole('button', { name: 'Confirm and publish' }).click();
  await expect.poll(() => payloads.length).toBe(2);
  expect(payloads[1]).toMatchObject({ platforms: ['ebay'], currency: 'PLN' });
});

test('core Polish authenticated pages do not overflow at mobile width', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of [
    '/pl/dodaj-ogloszenie',
    '/pl/moje-ogloszenia',
    `/pl/moje-ogloszenia/${TEST_ITEM_UUID}`,
    '/pl/ustawienia',
  ]) {
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `Horizontal overflow on ${route}`).toBeLessThanOrEqual(1);
  }
});

test('empty user items add button opens add page without modal', async ({ page }) => {
  await preparePage(page, { authenticated: true });
  await page.route(/\/api\/items\/\?.*$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [],
        total: 0,
        total_pages: 1,
        page: 1,
      }),
    });
  });

  await page.goto('/user/items?status=blocked');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL('/user/items');
  await page.getByRole('button', { name: 'Add your first item' }).click();

  await expect(page).toHaveURL('/add-item');
  expect(new URL(page.url()).searchParams.has('modal')).toBe(false);
});

test('pricing page uses solid primary and restrained accent styling', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: false });
  const checkpoint = tracker.checkpoint();

  await page.goto('/pricing');
  await expect(page).toHaveURL('/pricing');

  const featuredCard = page.locator('[data-pricing-card-index="1"]');
  const paidPrice = featuredCard.getByTestId('paid-plan-price');
  const primaryCta = page.getByRole('button', { name: 'Start Plus', exact: true });
  await expect(featuredCard).toBeVisible();
  await expect(paidPrice).toBeVisible();
  await expect(primaryCta).toBeVisible();
  await expect(paidPrice).toHaveCSS('background-image', 'none');
  await expect(primaryCta).toHaveCSS('background-color', 'rgb(37, 37, 36)');
  await expect(primaryCta).toHaveCSS('transform', 'none');
  tracker.assertNoNewIssues(checkpoint, '/pricing');
});

test('core pages have no critical accessibility violations', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: true });

  const routes = ['/', '/pricing', '/settings'];

  for (const route of routes) {
    const checkpoint = tracker.checkpoint();
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .include('main')
      .disableRules(['color-contrast'])
      .analyze();
    const criticalViolations = results.violations.filter((violation) => violation.impact === 'critical');

    expect(
      criticalViolations,
      `Critical accessibility violations found on ${route}: ${JSON.stringify(
        criticalViolations.map((violation) => violation.id)
      )}`
    ).toEqual([]);
    tracker.assertNoNewIssues(checkpoint, `${route} (a11y run)`);
  }
});

test('capture visual checkpoints for pricing and how-it-works', async ({ page }, testInfo) => {
  await preparePage(page, { authenticated: false });

  await page.goto('/pricing');
  await disableAnimations(page);
  await expect(page.locator('h1')).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('pricing-page.png'),
    fullPage: true,
  });

  await page.goto('/how-it-works');
  await disableAnimations(page);
  await expect(page.locator('h1')).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('how-it-works-page.png'),
    fullPage: true,
  });
});
test('mobile seller guides have working article contents and a way back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
  await page.goto('/articles');
  await page.getByRole('main').getByRole('link', { name: /Product Relister for Vinted/i }).click();
  await expect(page).toHaveURL(/\/articles\/product-relister-for-vinted$/);
  const contents = page.getByRole('navigation', { name: 'In this guide' });
  const articleTitle = page.getByRole('heading', { level: 1 });
  expect((await articleTitle.boundingBox())!.y).toBeLessThan((await contents.boundingBox())!.y);
  const firstSection = contents.getByRole('link').first();
  const sectionName = await firstSection.textContent();
  await firstSection.click();
  await expect(page).toHaveURL(/#guide-section-1$/);
  await expect(page.getByRole('heading', { name: sectionName ?? '', exact: true })).toBeInViewport();
  await page.reload();
  await expect(page.getByRole('heading', { name: sectionName ?? '', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('link', { name: 'Back to seller guides' }).click();
  await expect(page).toHaveURL(/\/articles$/);
});

test('mobile seller workflows lead to the listing walkthrough and registration', async ({ page }) => {
  const tracker = await preparePage(page, { authenticated: false });
  await page.setViewportSize({ width: 390, height: 844 });
  const checkpoint = tracker.checkpoint();
  await page.goto('/success-stories');
  await expect(page.getByRole('link', { name: 'Read the catalogue guide' })).toHaveAttribute('href', '/articles/reuse-product-catalogue-across-marketplaces');
  await page.getByRole('link', { name: 'Explore the workflow' }).click();
  await expect(page.getByRole('heading', { name: 'How it works', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Brown leather shoulder bag' })).toBeVisible();
  await assertNoBrokenLocalImages(page);
  await page.getByRole('main').getByRole('link', { name: 'Get started', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Create your first listing' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('main').getByRole('link', { name: 'Create your account' }).click();
  await expect(page).toHaveURL(/\/login\?register=1$/);
  tracker.assertNoNewIssues(checkpoint, 'seller workflow to registration');
});

test('FAQ questions use keyboard disclosure and link to current rates', async ({ page }) => {
  await preparePage(page, { authenticated: false });
  await page.goto('/faq');
  const disclosure = page.locator('details').filter({ hasText: 'How do plans and credits work?' });
  const question = disclosure.locator('summary');
  await expect(disclosure).toHaveJSProperty('open', false);
  await question.press('Enter');
  await expect(disclosure).toHaveJSProperty('open', true);
  await expect(page.getByRole('link', { name: 'Compare plans' })).toHaveAttribute('href', '/pricing');
});

test('mobile policies expose document sections and cookie preferences through the footer', async ({ page }) => {
  await preparePage(page, { authenticated: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/terms');
  const contents = page.getByRole('navigation', { name: 'On this page' });
  await contents.getByRole('link', { name: '1. Service provider and contact' }).click();
  await expect(page.getByRole('heading', { name: '1. Service provider and contact' })).toBeInViewport();
  await page.getByRole('link', { name: 'Cookie preferences' }).click();
  await expect(page).toHaveURL(/\/cookies#cookie-preferences$/);
  await expect(page.getByRole('heading', { name: 'Optional technology settings' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('Polish screens reflow at 320 pixels and the viewport width of 200% desktop zoom', async ({ page }) => {
  test.setTimeout(60_000);
  await preparePage(page, { authenticated: true });
  const routes = [
    '/pl',
    '/pl/cennik',
    '/pl/poradniki/relister-produktow-vinted',
    '/pl/polacz-konta',
    '/pl/ustawienia',
    '/pl/statystyki',
    '/pl/dodaj-ogloszenie',
  ];
  for (const width of [320, 640]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of routes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(width);
    }
  }
});
