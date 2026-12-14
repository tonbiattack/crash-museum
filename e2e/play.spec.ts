import { expect, test } from '@playwright/test';

test('plays the DB pool case from the museum to a resolved result', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '接続プールの枯渇', exact: true }).click();

  await expect(page.getByRole('heading', { level: 1, name: '接続プールの枯渇' })).toBeVisible();
  await expect(page.getByTestId('play-briefing')).toBeVisible();
  await page.getByTestId('play-start').click();
  await expect(page.getByTestId('play-phase')).toContainText('調査中');

  await page.getByTestId('action-read-app-logs').click();
  await expect(page.getByTestId('evidence-count')).toContainText('1 / 4');
  await expect(page.getByTestId('action-inspect-pool')).toBeEnabled();

  await page.getByTestId('action-inspect-pool').click();
  await expect(page.getByTestId('evidence-count')).toContainText('2 / 4');

  await page.getByTestId('action-inspect-batch').click();
  await expect(page.getByTestId('evidence-count')).toContainText('3 / 4');

  await page.getByTestId('diagnosis-option-connection-leak').check();
  await page.getByTestId('diagnosis-submit').click();
  await expect(page.getByTestId('diagnosis-current')).toContainText('バッチの接続解放漏れ');
  await expect(page.getByTestId('terminal')).toContainText('原因を「バッチの接続解放漏れ」と判断しました。');

  await page.getByTestId('action-raise-pool').click();
  await page.getByTestId('action-stop-batch').click();
  await page.getByTestId('play-wait').click();

  await expect(page.getByTestId('play-result')).toBeVisible();
  await expect(page.getByTestId('review-verdict')).toContainText('合格ラインを超えました');
  await expect(page.getByTestId('review-line-diagnosis')).toContainText('30 / 30');
  await expect(page.getByTestId('review-timeline')).toContainText(
    '原因を「バッチの接続解放漏れ」と診断',
  );
  await expect(page.getByTestId('review-alternatives')).toContainText('ロールバック');

  await page.getByTestId('play-again').click();
  await expect(page.getByTestId('play-briefing')).toBeVisible();
  await expect(page.getByTestId('play-clock')).toHaveCount(0);
});

test('shows the tutorial, selects a node, spends a hint, and restarts the case', async ({ page }) => {
  await page.goto('/cases/db-pool-exhaustion/play');
  await page.getByTestId('play-briefing-tutorial').click();
  await expect(page.getByTestId('tutorial')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tutorial')).toHaveCount(0);

  await page.getByTestId('play-briefing-tutorial').click();
  await page.getByTestId('tutorial-next').click();
  await page.getByTestId('tutorial-next').click();
  await page.getByTestId('tutorial-next').click();
  await page.getByTestId('tutorial-next').click();
  await expect(page.getByTestId('tutorial')).toHaveCount(0);

  await page.getByTestId('play-start').click();
  await page.getByTestId('node-batch').click();
  await expect(page.getByTestId('node-detail')).toContainText('夜間バッチ');
  await expect(page.getByTestId('node-detail')).toContainText('障害の影響を受けています。');

  await page.getByTestId('play-hint').click();
  await expect(page.getByTestId('terminal')).toContainText('ヒント：');

  await page.getByTestId('play-reset').click();
  await page.getByTestId('play-reset-confirm').click();
  await expect(page.getByTestId('play-briefing')).toBeVisible();
  await expect(page.getByTestId('play-clock')).toHaveCount(0);
});

test('shows the skip link on the first Tab and moves focus into the content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: '本文へスキップ' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('shows a not-found message for an unknown case', async ({ page }) => {
  await page.goto('/cases/no-such-case/play');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ケースが見つかりません');
  await page.getByRole('link', { name: '博物館へ戻る' }).click();
  await expect(page).toHaveURL(/\/$/);
});
