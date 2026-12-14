import { expect, test } from '@playwright/test';

test('plays a seed-generated case from the museum to a resolved result', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('challenge')).toBeVisible();

  await page.getByTestId('daily-start').click();
  await expect(page).toHaveURL(/\/cases\/random-\d{4}-\d{2}-\d{2}\/play$/);
  await expect(page.getByTestId('random-badge')).toBeVisible();

  await page.goto('/');
  await page.getByTestId('seed-input').fill('alpha-42');
  await page.getByTestId('seed-start').click();
  await expect(page).toHaveURL(/\/cases\/random-alpha-42\/play$/);
  await expect(page.getByTestId('random-badge')).toBeVisible();
  await expect(page.getByTestId('play-share')).toBeVisible();

  await page.goto('/cases/random-alpha-42/play');
  await expect(page.getByTestId('random-badge')).toBeVisible();
  const alphaTitle = await page.getByRole('heading', { level: 1 }).innerText();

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
  await expect(page.getByTestId('review-verdict')).toContainText('合格ラインを超えました');

  await page.getByTestId('play-share').click();
  await expect(page.getByTestId('terminal')).toContainText('URLをコピー');

  await page.reload();
  await expect(page.getByTestId('play-briefing')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(alphaTitle);
  await expect(page.getByTestId('random-badge')).toBeVisible();
});

test('reproduces the same case for the same seed and differs for another seed', async ({ page }) => {
  await page.goto('/cases/random-alpha-42/play');
  const first = await page.getByRole('heading', { level: 1 }).innerText();
  const firstBriefing = await page.getByTestId('play-briefing').locator('p').first().innerText();

  await page.goto('/cases/random-alpha-42/play');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(first);
  await expect(page.getByTestId('play-briefing').locator('p').first()).toHaveText(firstBriefing);

  await page.goto('/cases/random-beta-7/play');
  await expect(page.getByTestId('random-badge')).toBeVisible();
  const second = await page.getByRole('heading', { level: 1 }).innerText();
  expect(second).not.toBe(first);
});

test('rejects a malformed seed on the museum page', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('seed-input').fill('bad seed');
  await page.getByTestId('seed-start').click();
  await expect(page.getByText('seedは英数字と - _ のみ、1〜32文字で指定してください。')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
