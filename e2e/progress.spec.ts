import { expect, test } from '@playwright/test';

async function resolveDBCase(page: import('@playwright/test').Page) {
  await page.getByTestId('play-start').click();
  await page.getByTestId('action-read-app-logs').click();
  await page.getByTestId('action-inspect-pool').click();
  await page.getByTestId('action-inspect-batch').click();
  await page.getByTestId('diagnosis-option-connection-leak').check();
  await page.getByTestId('diagnosis-submit').click();
  await page.getByTestId('action-raise-pool').click();
  await page.getByTestId('action-stop-batch').click();
  await page.getByTestId('play-wait').click();
  await expect(page.getByTestId('play-result')).toBeVisible();
}

test('keeps learning progress across reloads and resets it on request', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('case-progress-db-pool-exhaustion')).toHaveText('未挑戦');

  await page.getByRole('link', { name: '接続プールの枯渇', exact: true }).click();
  await resolveDBCase(page);

  await page.goto('/');
  const progress = page.getByTestId('case-progress-db-pool-exhaustion');
  await expect(progress).toContainText('クリア済み');
  await expect(progress).toContainText(/最高 \d+ 点/);

  await page.reload();
  await expect(page.getByTestId('case-progress-db-pool-exhaustion')).toContainText('クリア済み');

  await page.getByTestId('progress-reset').click();
  await expect(page.getByRole('alertdialog')).toContainText('元に戻せません');
  await page.getByTestId('progress-reset-confirm').click();
  await expect(page.getByTestId('case-progress-db-pool-exhaustion')).toHaveText('未挑戦');
  await page.reload();
  await expect(page.getByTestId('case-progress-db-pool-exhaustion')).toHaveText('未挑戦');
});

test('recovers from corrupted progress data without crashing', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('crash-museum.progress', '{not valid json');
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: '博物館' })).toBeVisible();
  await expect(page.getByTestId('case-card')).toHaveCount(1);
  await expect(page.getByTestId('case-progress-db-pool-exhaustion')).toHaveText('未挑戦');
});

test('filters the case list by search text and category', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('case-count')).toHaveText('1 件');

  await page.getByTestId('case-search').fill('プール');
  await expect(page.getByTestId('case-card')).toHaveCount(1);

  await page.getByTestId('case-search').fill('該当なしの語');
  await expect(page.getByTestId('case-card')).toHaveCount(0);
  await expect(page.getByTestId('case-filter-empty')).toBeVisible();
  await expect(page.getByTestId('case-count')).toHaveText('0 件');

  await page.getByTestId('case-search').fill('');
  await page.getByTestId('filter-category').selectOption('database');
  await expect(page.getByTestId('case-card')).toHaveCount(1);
  await page.getByTestId('filter-difficulty').selectOption('3');
  await expect(page.getByTestId('case-card')).toHaveCount(0);
  await page.getByTestId('filter-difficulty').selectOption('2');
  await expect(page.getByTestId('case-card')).toHaveCount(1);
  await page.getByTestId('filter-source').selectOption('real');
  await expect(page.getByTestId('case-card')).toHaveCount(0);
  await page.getByTestId('filter-source').selectOption('fictional');
  await expect(page.getByTestId('case-card')).toHaveCount(1);
});
