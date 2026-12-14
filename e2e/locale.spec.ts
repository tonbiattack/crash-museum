import { expect, test, type Page } from '@playwright/test';

type Playbook = { slug: string; diagnosis: string; actions: string[] };

/**
 * The intended route through each shipped case. Mirrors `src/cases/fixtures.ts`;
 * a case that cannot be completed from its own evidence stops this test.
 */
const playbooks: Playbook[] = [
  {
    slug: 'db-pool-exhaustion',
    diagnosis: 'connection-leak',
    actions: ['read-app-logs', 'inspect-pool', 'inspect-batch', 'raise-pool', 'stop-batch', 'add-pool-alarm'],
  },
  {
    slug: 'deploy-config-5xx',
    diagnosis: 'bad-config',
    actions: ['read-deploy-diff', 'inspect-pods', 'inspect-healthchecks', 'rollback-release', 'add-config-check'],
  },
  {
    slug: 'meta-bgp-withdrawal',
    diagnosis: 'bgp-withdrawal',
    actions: ['check-looking-glass', 'query-dns', 'use-oob', 'restore-routes', 'drill'],
  },
  {
    slug: 'cloudflare-waf-regex',
    diagnosis: 'waf-regex',
    actions: ['check-edge-cpu', 'check-waf-deploy', 'review-rule', 'bypass-waf', 'add-regex-timeout'],
  },
  {
    slug: 'gitlab-db-deletion',
    diagnosis: 'primary-deleted',
    actions: ['check-primary', 'check-replica', 'inspect-backups', 'stop-writes', 'restore-snapshot', 'add-backup-monitoring'],
  },
];

async function completeCase(page: Page, playbook: Playbook): Promise<void> {
  await page.goto(`/cases/${playbook.slug}/play`);
  await expect(page.getByTestId('play-briefing')).toBeVisible();
  await page.getByTestId('play-start').click();

  // Diagnose first so that a mitigation which resolves the case cannot lock the
  // panel before the test has submitted anything.
  await page.getByTestId(`diagnosis-option-${playbook.diagnosis}`).check();
  await page.getByTestId('diagnosis-submit').click();
  await expect(page.getByTestId('diagnosis-current')).toBeVisible();

  for (const action of playbook.actions) {
    await page.getByTestId(`action-${action}`).click();
  }

  const result = page.getByTestId('play-result');
  const waitButton = page.getByTestId('play-wait');
  for (let step = 0; step < 80; step += 1) {
    if (await result.isVisible()) break;
    if (!(await waitButton.isEnabled())) break;
    await waitButton.click({ timeout: 2_000 }).catch(() => undefined);
  }

  await expect(page.getByTestId('play-result')).toBeVisible();
  await expect(page.getByTestId('review-verdict')).not.toBeEmpty();
}

for (const locale of ['ja', 'en'] as const) {
  test(`completes every case in ${locale}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/');

    if (locale === 'en') {
      await page.getByTestId('locale-switch').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    } else {
      await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    }

    for (const playbook of playbooks) {
      await completeCase(page, playbook);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
    }
  });
}

test('keeps the chosen language across reloads and deep links', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('locale-switch').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Museum');

  await page.goto('/cases/db-pool-exhaustion/play');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('play-start')).toHaveText(/Start/);
});
