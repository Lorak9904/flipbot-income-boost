import { expect, Page, test } from '@playwright/test';

const AUTH_USER = {
  id: 'vinted-recovery-user',
  name: 'Vinted Recovery User',
  email: 'vinted-recovery@example.com',
  provider: 'email',
  language: 'en',
};
const TEST_ITEM_UUID = 'vinted-recovery-item';
const TEST_IMAGE_DATA_URI = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

function makeJwtToken() {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: AUTH_USER.id,
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString('base64');
  return `${header}.${payload}.signature`;
}

async function prepareAuthenticatedPage(page: Page) {
  const token = makeJwtToken();
  await page.addInitScript(
    ({ authToken, user }) => {
      localStorage.setItem('flipit_token', authToken);
      localStorage.setItem('flipit_refresh_token', 'refresh-e2e');
      localStorage.setItem('flipit_user', JSON.stringify(user));
      localStorage.setItem('flipit_cookie_consent', 'essential');
    },
    { authToken: token, user: AUTH_USER },
  );

  await page.route('**/api/auth/user/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(AUTH_USER),
    }),
  );
  await page.route('**/api/auth/ping/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }),
  );
  await page.route('**/api/cookies/visitor/ping/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' }),
  );
  await page.route('**/api/observability/app-route/', (route) =>
    route.fulfill({ status: 204, body: '' }),
  );
  await page.route('**/api/credits/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        plan: 'start',
        publish_remaining: 5,
        image_remaining: 5,
      }),
    }),
  );
  await page.route('**/api/user/profile/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(AUTH_USER),
    }),
  );
  await page.route('**/api/items/stats/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"total_items":0,"published_items":0,"draft_items":0}',
    }),
  );
  await page.route(/\/api\/items\/\?.*$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"items":[],"total":0,"total_pages":0,"page":1}',
    }),
  );
  await page.route('**/api/platforms/health-check/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        platforms: {
          facebook: { stored: false, status: null },
          olx: { stored: false, status: null, accounts: [], countries: [] },
          vinted: { stored: false, status: null, invalid_reason: null },
          ebay: { stored: false, status: null },
          allegro: { stored: false, status: null },
          etsy: { stored: false, status: null, app_configured: true },
        },
      }),
    }),
  );
  await page.route('**/api/platforms/capabilities/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        statuses: ['certified', 'beta', 'experimental', 'unavailable'],
        operations: [],
        marketplaces: Object.fromEntries(
          ['facebook', 'olx', 'vinted', 'ebay', 'allegro', 'etsy'].map((platform) => [
            platform,
            {
              integration_method:
                platform === 'vinted' || platform === 'facebook'
                  ? 'session_based'
                  : 'official_api',
              overall_status: 'experimental',
              capabilities: {},
            },
          ]),
        ),
      }),
    }),
  );
}

test('canonical Vinted 403 keeps the modal open, then verified retry returns to the listing', async ({
  page,
}) => {
  await prepareAuthenticatedPage(page);
  let attempts = 0;
  await page.route('**/api/manual-connect/', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          reason: 'forbidden',
          error_code: 'vinted_verification_required',
          action_required: 'verify_vinted_session',
          detail: "Complete Vinted's security check in your browser, then try connecting again.",
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ connected: true, status: 'valid' }),
    });
  });

  await page.goto(
    '/connect-accounts?reconnect=vinted&reason=verification_required&returnTo=%2Fuser%2Fitems',
  );
  const modal = page.getByRole('dialog');
  await expect(modal.getByRole('heading', { name: 'Verify your Vinted connection' })).toBeVisible();
  await expect(modal.getByRole('link', { name: 'Open Vinted' })).toHaveAttribute('href', 'https://www.vinted.pl/');
  await modal.getByPlaceholder('Paste Vinted cookies here...').fill('cookie=value');
  await modal.getByRole('button', { name: 'Update connection' }).click();

  const warning = page.locator('[data-sonner-toast][data-type="warning"][data-visible="true"]').filter({
    hasText: "Complete Vinted's security check",
  }).first();
  await expect(warning).toBeVisible();
  await expect(modal).toBeVisible();
  await expect(page).toHaveURL(/\/connect-accounts/);

  await modal.getByRole('button', { name: 'Update connection' }).click();
  await expect(page).toHaveURL('/user/items');
  expect(attempts).toBe(2);
});

test('Vinted reconnect notices use warning only for explicit verification reason', async ({ page }) => {
  await prepareAuthenticatedPage(page);

  await page.goto('/connect-accounts?reconnect=vinted&reason=verification_required');
  await expect(
    page.locator('[data-sonner-toast][data-type="warning"][data-visible="true"]').filter({
      hasText: 'Vinted verification required',
    }).first(),
  ).toBeVisible();

  await page.goto('/connect-accounts?reconnect=vinted&reason=auth_failed');
  await expect(
    page.locator('[data-sonner-toast][data-type="error"][data-visible="true"]').filter({
      hasText: 'Vinted Reconnection Required',
    }).first(),
  ).toBeVisible();
});

test('invalid Vinted credentials are shown as an error and keep the modal open', async ({ page }) => {
  await prepareAuthenticatedPage(page);
  await page.route('**/api/manual-connect/', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({
        reason: 'auth_failed',
        error_code: 'vinted_auth_failed',
        action_required: 'reconnect_vinted',
        detail: 'Vinted rejected these connection details. Please update them and try again.',
      }),
    }),
  );

  await page.goto('/connect-accounts?reconnect=vinted&reason=auth_failed');
  const modal = page.getByRole('dialog');
  await modal.getByPlaceholder('Paste Vinted cookies here...').fill('expired-cookie=value');
  await modal.getByRole('button', { name: 'Connect Vinted' }).click();

  await expect(
    page.locator('[data-sonner-toast][data-type="error"][data-visible="true"]').filter({
      hasText: 'Vinted rejected these connection details',
    }).first(),
  ).toBeVisible();
  await expect(modal).toBeVisible();
});

test('all-failure Vinted publish envelope keeps the review form ready to retry', async ({ page }) => {
  await prepareAuthenticatedPage(page);
  await page.route('**/api/platforms/health-check/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        platforms: {
          facebook: { stored: false, status: null },
          olx: { stored: false, status: null, accounts: [], countries: [] },
          vinted: { stored: true, status: 'valid', invalid_reason: null },
          ebay: { stored: false, status: null },
          allegro: { stored: false, status: null },
          etsy: { stored: false, status: null, app_configured: true },
        },
      }),
    }),
  );
  await page.route('**/api/platforms/capabilities/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        statuses: ['certified', 'beta', 'experimental', 'unavailable'],
        operations: ['publish'],
        marketplaces: {
          facebook: { integration_method: 'session_based', overall_status: 'unavailable', capabilities: {} },
          olx: { integration_method: 'official_api', overall_status: 'unavailable', capabilities: {} },
          vinted: {
            integration_method: 'session_based',
            overall_status: 'experimental',
            capabilities: {
              publish: { status: 'experimental', available: true, reason_code: 'implemented_not_certified' },
            },
          },
          ebay: { integration_method: 'official_api', overall_status: 'unavailable', capabilities: {} },
          allegro: { integration_method: 'official_api', overall_status: 'unavailable', capabilities: {} },
          etsy: { integration_method: 'official_api', overall_status: 'unavailable', capabilities: {} },
        },
      }),
    }),
  );
  await page.route(new RegExp(`/api/items/${TEST_ITEM_UUID}/$`), (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: TEST_ITEM_UUID,
        uuid: TEST_ITEM_UUID,
        title: 'Vinted retry jacket',
        description: 'A jacket ready for a Vinted retry.',
        price: 49,
        currency: 'PLN',
        status: 'draft',
        stage: 'draft',
        brand: 'Other',
        category: 'Jackets',
        condition: 'good',
        size: 'M',
        images: [TEST_IMAGE_DATA_URI],
        platform_listing_overrides: { vinted: { catalog_id: 123 } },
        marketplace_attributes: {
          vinted: { platform: 'vinted', category_id: 123, fields: [], values: {} },
        },
        platforms: [],
        publish_results: [],
      }),
    }),
  );
  await page.route('**/api/vinted/categories/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ categories: [], fields: [], values: {}, category_id: 123 }),
    }),
  );
  let publishAttempts = 0;
  await page.route('**/api/items/publish/', (route) => {
    publishAttempts += 1;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        uuid: TEST_ITEM_UUID,
        reason: 'forbidden',
        detail: "Complete Vinted's security check in your browser, then try again.",
        error_code: 'vinted_verification_required',
        action_required: 'verify_vinted_session',
        platforms: { vinted: 'error' },
        platform_details: {
          vinted: {
            platform: 'vinted',
            status: 'error',
            reason: 'forbidden',
            detail: "Complete Vinted's security check in your browser, then try again.",
            error_code: 'vinted_verification_required',
            action_required: 'verify_vinted_session',
          },
        },
      }),
    });
  });

  await page.goto(`/add-item?edit=${TEST_ITEM_UUID}&mode=republish&publish=vinted`);
  const publishButton = page.getByRole('button', { name: 'Publish Item' });
  await expect(publishButton).toBeVisible();
  await publishButton.click();
  await page.getByRole('button', { name: 'Confirm and publish' }).click();

  await expect.poll(() => publishAttempts).toBe(1);
  await expect(page).toHaveURL(new RegExp(`/add-item\\?edit=${TEST_ITEM_UUID}`));
  await expect(page.getByText('Vinted verification required').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Publishing result' })).toBeVisible();
  await expect(publishButton).toBeDisabled();
});

test('connected accounts recover from a failed load and show OLX country health independently', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepareAuthenticatedPage(page);
  let available = false;
  await page.route('**/api/platforms/health-check/**', route => {
    if (!available) return route.fulfill({ status: 503, json: { detail: 'Unavailable' } });
    return route.fulfill({ json: { platforms: {
      olx: { stored: true, status: 'valid', accounts: [
        { country_code: 'PL', country_name: 'Poland', stored: true, connected: true, valid: true },
        { country_code: 'RO', country_name: 'Romania', stored: true, connected: false, needs_reconnect: true },
      ] },
      vinted: { stored: true, status: 'invalid', invalid_reason: 'verification_required' },
    } } });
  });

  await page.goto('/connect-accounts');
  await expect(page.getByRole('alert')).toHaveText('Could not load marketplace connections.');
  await expect(page.getByRole('button', { name: 'First steps 0/4' })).toHaveAttribute('aria-expanded', 'false');
  available = true;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText('Poland (PL) · Connected')).toBeVisible();
  await expect(page.getByText('Romania (RO) · Reconnect')).toBeVisible();
  await expect(page.getByText('Verification required', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review verification' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('OLX connections require configured countries and never assume Poland', async ({ page }) => {
  await prepareAuthenticatedPage(page);
  let configured = false;
  const country = { country_code: 'RO', country_name: 'Romania', currency: 'RON', base_url: 'https://www.olx.ro' };
  await page.route('**/api/platforms/health-check/**', route => route.fulfill({ json: {
    platforms: { olx: { stored: false, countries: configured ? [country] : [], accounts: [] } },
  } }));
  await page.route('**/api/platforms/capabilities/**', route => route.fulfill({ json: {
    marketplaces: Object.fromEntries(['olx', 'ebay', 'allegro', 'etsy', 'vinted', 'facebook'].map(provider => [provider, {
      integration_method: 'official_api',
      overall_status: configured ? 'beta' : 'unavailable',
      capabilities: { connection: {
        available: configured && provider === 'olx',
        reason_code: !configured && ['olx', 'ebay', 'allegro'].includes(provider) ? `${provider}_app_config_missing` : null,
      } },
    }])),
  } }));
  await page.goto('/connect-accounts');
  await expect(page.getByText(/OLX connection is unavailable/)).toBeVisible();
  await expect(page.getByText(/setting up the eBay connection/)).toBeVisible();
  await expect(page.getByText(/setting up the Allegro connection/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect', exact: true }).first()).toBeDisabled();
  await page.getByRole('button', { name: 'OLX connection actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Connect' })).toBeDisabled();
  configured = true;
  await page.reload();
  await page.getByRole('button', { name: 'Connect', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /Poland/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: /Connect: Romania/ }).click();
  await expect(dialog.getByRole('heading')).toHaveText('Continue with OLX: Romania (RO)');
});

test('OLX handoff confirms the country and offers a return only after the account is connected', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepareAuthenticatedPage(page);
  let connected = false;
  const country = { country_code: 'PL', country_name: 'Poland', currency: 'PLN', base_url: 'https://www.olx.pl' };
  await page.route('**/api/platforms/health-check/**', route =>
    route.fulfill({ json: { platforms: { olx: {
      stored: connected,
      status: connected ? 'valid' : null,
      countries: [country],
      accounts: connected ? [{ ...country, connected: true, stored: true, status: 'valid' }] : [],
    } } } }),
  );
  await page.route('**/api/platforms/capabilities/**', route => route.fulfill({ json: {
    marketplaces: Object.fromEntries(['olx', 'ebay', 'allegro', 'etsy', 'vinted', 'facebook'].map(provider => [provider, {
      integration_method: 'official_api',
      overall_status: 'experimental',
      capabilities: { connection: { available: provider === 'olx', status: 'experimental', reason_code: null } },
    }])),
  } }));
  let providerRequests = 0;
  await page.route('**/api/olx/connect/?country=PL', route => {
    providerRequests += 1;
    return route.fulfill({ json: { auth_url: new URL('/test-olx-handoff', route.request().url()).href } });
  });
  await page.route('**/test-olx-handoff', route => {
    connected = true;
    return route.fulfill({ status: 302, headers: { location: '/connect-accounts?platform=olx&status=connected&country=PL' } });
  });

  await page.goto('/connect-accounts?returnTo=%2Fuser%2Fitems');
  await page.getByRole('main').getByRole('button', { name: 'Connect', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Connect: Poland/ }).click();
  await expect(page.getByRole('heading', { name: 'Continue with OLX: Poland (PL)' })).toBeVisible();
  expect(providerRequests).toBe(0);
  await page.getByRole('button', { name: 'Continue to OLX' }).click();
  const confirmed = page.getByRole('region', { name: 'OLX connection confirmed' });
  await expect(confirmed.getByRole('heading')).toHaveText('Connected to OLX · Poland (PL)');
  await confirmed.getByRole('link', { name: 'Return to listing' }).click();
  await expect(page).toHaveURL('/user/items');
  expect(providerRequests).toBe(1);
});
