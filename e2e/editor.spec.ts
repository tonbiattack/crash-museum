import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

test('validates a case, previews it, plays it, and keeps it out of history', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('museum-editor').click();
  await expect(page.getByTestId('editor-validate')).toBeVisible();

  await page.getByTestId('editor-template').click();
  await expect(page.getByTestId('editor-preview')).toContainText('接続プールの枯渇');
  await expect(page.getByTestId('editor-errors')).toHaveCount(0);

  await page.getByTestId('editor-play').click();
  await expect(page).toHaveURL(/\/cases\/editor-preview\/play$/);
  await expect(page.getByRole('heading', { level: 1, name: '接続プールの枯渇' })).toBeVisible();
  await expect(page.getByTestId('random-badge')).toHaveCount(0);
  await expect(page.getByTestId('play-briefing')).toBeVisible();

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

  await page.goto('/history');
  await expect(page.getByTestId('history-empty')).toBeVisible();
});

test('rejects invalid JSON with inline errors', async ({ page }) => {
  await page.goto('/editor');
  await page.getByTestId('editor-input').fill('{ "id": "broken" }');
  await page.getByTestId('editor-validate').click();
  await expect(page.getByTestId('editor-errors')).toBeVisible();
  await expect(page.getByTestId('editor-preview')).toContainText(
    '有効なケースを読み込むと、ここに概要が表示されます。',
  );

  await page.getByTestId('editor-input').fill('not json at all');
  await page.getByTestId('editor-validate').click();
  await expect(page.getByTestId('editor-errors')).toContainText('JSONとして読めません');
});

test('lists learning history and exports it as CSV and JSON', async ({ page }) => {
  await page.goto('/cases/db-pool-exhaustion/play');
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

  await page.goto('/history');
  await expect(page.getByTestId('history-row')).toHaveCount(1);
  await expect(page.getByTestId('history-table')).toContainText('接続プールの枯渇');
  await expect(page.getByTestId('history-table')).toContainText('クリア済み');

  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('history-export-csv').click(),
  ]);
  expect(csvDownload.suggestedFilename()).toBe('crash-museum-history.csv');
  const csv = await readFile((await csvDownload.path()) as string, 'utf8');
  expect(csv.split('\n')[0]).toBe('caseId,attempts,bestScore,lastScore,cleared,lastPlayedAt');
  expect(csv).toContain('db-pool-exhaustion,1,');

  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('history-export-json').click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toBe('crash-museum-history.json');
  const json = JSON.parse(await readFile((await jsonDownload.path()) as string, 'utf8'));
  expect(json.version).toBe(1);
  expect(json.runs).toHaveLength(1);
});
