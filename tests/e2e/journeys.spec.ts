import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
async function accessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}
const password = 'browser-test-password';
async function register(page: Page, name: string, email: string) {
  await page.goto('/register');
  await accessible(page);
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: false }).fill(password);
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Your story, in your words.' }),
  ).toBeVisible();
}
test('registration, profile persistence, filtering, empty state and logout', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await register(
    page,
    'Browser Founder',
    'journey-' + info.project.name + '@example.test',
  );
  await page.getByLabel('Company name', { exact: true }).fill('Browser Works');
  await page.getByLabel('Skills', { exact: true }).fill('engineering, design');
  await page
    .getByLabel('Industry (comma-separated)', { exact: true })
    .fill('saas');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Profile saved.');
  await accessible(page);
  await page.reload();
  await expect(page.getByLabel('Company name', { exact: true })).toHaveValue(
    'Browser Works',
  );
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Interested', exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: 'test-results/discovery-' + info.project.name + '.png',
    fullPage: true,
  });
  await accessible(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByLabel('Industry', { exact: true }).fill('no-such-industry');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(
    page.getByRole('heading', { name: 'You are all caught up.' }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Industry', { exact: true })).toHaveValue(
    'no-such-industry',
  );
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Sign in to FounderMatch' }),
  ).toBeVisible();
  await page.goto('/profile');
  await expect(
    page.getByRole('heading', { name: 'Sign in to FounderMatch' }),
  ).toBeVisible();
  await page
    .getByLabel('Email', { exact: true })
    .fill('journey-' + info.project.name + '@example.test');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Meet the people behind the ideas.' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
async function post(request: APIRequestContext, path: string, data: unknown) {
  return request.post('/api' + path, {
    data,
    headers: {
      Origin: 'http://127.0.0.1:5100',
      'X-Requested-With': 'FounderMatch',
    },
  });
}
test('failed decisions keep the card, mutual interest unlocks contact', async ({
  page,
  browser,
}, info) => {
  const suffix = info.project.name;
  await register(page, 'Match Sender', 'sender-' + suffix + '@example.test');
  const other = await browser.newContext({ baseURL: 'http://127.0.0.1:5100' }),
    otherPage = await other.newPage();
  try {
    await register(
      otherPage,
      'Match Receiver',
      'receiver-' + suffix + '@example.test',
    );
    await otherPage
      .getByLabel('Industry (comma-separated)', { exact: true })
      .fill('pair-' + suffix);
    await otherPage
      .getByRole('button', { name: 'Save profile', exact: true })
      .click();
    await expect(otherPage.getByRole('status')).toHaveText('Profile saved.');
    const sender = await (await page.request.get('/api/auth/me')).json();
    const receiver = await (await otherPage.request.get('/api/auth/me')).json();
    await post(other.request, '/decisions/' + sender.id, { decision: 'like' });
    await page.getByRole('link', { name: 'Discover', exact: true }).click();
    await page.getByLabel('Industry', { exact: true }).fill('pair-' + suffix);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(
      page.getByRole('heading', { name: 'Match Receiver', exact: true }),
    ).toBeVisible();
    await page.route('**/api/decisions/*', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Temporarily unavailable' }),
      }),
    );
    await page.getByRole('button', { name: 'Interested', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(
      'Temporarily unavailable',
    );
    await expect(
      page.getByRole('heading', { name: 'Match Receiver', exact: true }),
    ).toBeVisible();
    await page.unroute('**/api/decisions/*');
    await page.getByRole('button', { name: 'Interested', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'matched!' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Matches', exact: true }).click();
    await expect(
      page.getByRole('link', { name: 'Email Match', exact: true }),
    ).toHaveAttribute('href', 'mailto:' + encodeURIComponent(receiver.email));
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Match Receiver', exact: true }),
    ).toBeVisible();
    await otherPage.getByRole('link', { name: 'Matches', exact: true }).click();
    await expect(
      otherPage.getByRole('heading', { name: 'Match Sender', exact: true }),
    ).toBeVisible();
  } finally {
    await other.close();
  }
});

test('failed filters remove stale cards, and long profiles do not overflow', async ({
  page,
}, info) => {
  await register(
    page,
    'Filter Reviewer',
    'filter-' + info.project.name + '@example.test',
  );
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Interested', exact: true }),
  ).toBeVisible();
  await page.route('**/api/founders/discover?*', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Discovery is temporarily unavailable' }),
    }),
  );
  await page.getByLabel('Industry', { exact: true }).fill('healthcare');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'temporarily unavailable',
  );
  await expect(
    page.getByRole('button', { name: 'Interested', exact: true }),
  ).toHaveCount(0);
  await page.unroute('**/api/founders/discover?*');
  await page.getByRole('button', { name: 'Reload profiles' }).click();
  await expect(
    page.getByRole('heading', { name: 'Maya Chen', exact: true }),
  ).toBeVisible();
  await accessible(page);
  await page.route('**/api/founders/discover?*', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.items[0].name = 'W'.repeat(100);
    data.items[0].profile.companyName = 'W'.repeat(120);
    data.items[0].profile.tagline = 'W'.repeat(180);
    data.items[0].profile.skills = ['W'.repeat(50)];
    await route.fulfill({ response, json: data });
  });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'W'.repeat(100), exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('profile status reflects edits and late saves cannot reverse logout', async ({
  page,
}, info) => {
  await register(
    page,
    'Save Reviewer',
    'save-' + info.project.name + '@example.test',
  );
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Profile saved.');
  await page.getByLabel('Company name', { exact: true }).fill('Unsaved draft');
  await expect(page.getByText('Profile saved.', { exact: true })).toHaveCount(
    0,
  );
  let release!: () => void, intercepted!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const reached = new Promise<void>((resolve) => {
    intercepted = resolve;
  });
  await page.route('**/api/founders/profile', async (route) => {
    const response = await route.fetch();
    intercepted();
    await gate;
    await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await reached;
  await expect(page.getByLabel('Company name', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Sign in to FounderMatch' }),
  ).toBeVisible();
  const complete = page.waitForResponse((r) =>
    r.url().endsWith('/api/founders/profile'),
  );
  release();
  await complete;
  await expect(
    page.getByRole('heading', { name: 'Sign in to FounderMatch' }),
  ).toBeVisible();
  await accessible(page);
});
