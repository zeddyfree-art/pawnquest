import { expect, test } from '@playwright/test';

// Only in a build that has a leaderboard (VITE_LEADERBOARD_URL); its server is faked here.
const URL_ = (process.env.VITE_LEADERBOARD_URL ?? '').replace(/\/+$/, '');
test.skip(!URL_, 'no leaderboard in this build');

test('join the ranking, see yourself among friends, and leave again', async ({ page }) => {
  const friend = { id: 'f'.repeat(16), name: 'Friend', cls: 'bard', rating: 900, peak: 950, wins: 9, draws: 1, losses: 2 };
  const mine = new Map<string, object>();
  await page.route(`${URL_}/**`, (route) => {
    const req = route.request();
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, PUT, DELETE' };
    const id = req.url().split('/scores/')[1];
    if (req.method() === 'PUT') mine.set(id, { id, ...req.postDataJSON() });
    if (req.method() === 'DELETE') mine.delete(id);
    return req.method() === 'GET' ? route.fulfill({ headers, json: { entries: [friend, ...mine.values()] } }) : route.fulfill({ status: 204, headers });
  });
  await page.goto('/');
  await page.getByLabel('Name').fill('Tester');
  await page.getByRole('button', { name: 'Begin your quest' }).click();
  await page.getByRole('button', { name: 'Ranking' }).click();
  await expect(page.locator('.ranking li')).toHaveCount(1);
  expect(mine.size).toBe(0); // nothing is sent before joining
  await page.getByRole('button', { name: 'Join the ranking' }).click();
  await expect(page.locator('.ranking li.you')).toContainText('Tester (you)');
  await page.getByRole('button', { name: 'Leave the ranking' }).click();
  await page.getByRole('button', { name: 'Yes, remove me' }).click();
  await expect(page.locator('.ranking li')).toHaveCount(1);
  expect(mine.size).toBe(0);
});
