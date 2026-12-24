import { expect, test } from '@playwright/test';

import { arrive, opener } from './people';

const ago = (days: number) => {
  const date = new Date(Date.now() - days * 86_400_000);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((value) => String(value).padStart(2, '0')).join('-');
};

test('several things are washed at once, and a collar is checked', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await opener(page, 'Add a pet').click();
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Rex' })).toBeVisible();

  for (const [name, kind] of [['Ball', 'Toy'], ['Blanket', 'Bedding']] as const) {
    await page.getByRole('link', { name: 'Things', exact: true }).click();
    await opener(page, 'Add a thing').click();
    await page.getByRole('radio', { name: kind }).check({ force: true });
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }

  // Both went into the machine 40 days ago, so both are due again.
  await page.getByRole('link', { name: 'Things', exact: true }).click();
  await page.getByRole('link', { name: 'Log a wash' }).click();
  await page.getByRole('button', { name: 'Log as washed' }).click();
  await expect(page.getByText('Choose what was washed.')).toBeVisible();
  await page.getByRole('button', { name: 'Ball' }).click();
  await page.getByRole('button', { name: 'Blanket' }).click();
  await page.getByLabel('Day').fill(ago(40));
  await page.getByRole('button', { name: 'Log 2 as washed' }).click();
  await expect(page.getByText(/due since/)).toHaveCount(2);

  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'All 2 washed today' }).click();
  await expect(page.getByText('To wash')).toHaveCount(0);

  // It was not washed after all, and neither was what was with it.
  await page.getByRole('link', { name: 'Things', exact: true }).click();
  await page.getByRole('link', { name: /Ball/ }).click();
  await page.getByRole('button', { name: /^Delete the wash of/ }).first().click();
  await expect(page.getByText('It is also deleted for Blanket.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('button', { name: 'All 2 washed today' })).toBeVisible();

  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await page.getByRole('link', { name: /Rex/ }).click();
  await page.getByRole('link', { name: 'Add a thing' }).click();
  await page.getByRole('radio', { name: 'Gear' }).check({ force: true });
  await page.getByRole('button', { name: 'Collar', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Red collar');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText(/two fingers under the collar/)).toBeVisible();
  await page.getByRole('button', { name: 'Too tight on Rex' }).click();
  await expect(page.getByText('Check it today')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('link', { name: /Red collar.*Too tight/ })).toBeVisible();
  await page.getByRole('link', { name: /Red collar/ }).click();
  await page.getByRole('button', { name: 'Fits on Rex' }).click();
  await expect(page.getByText(/^Next check/)).toBeVisible();

  await page.getByRole('button', { name: 'Put away' }).click();
  await expect(page.getByRole('button', { name: 'Use it again' })).toBeVisible();
  await page.getByRole('link', { name: 'Things', exact: true }).click();
  await expect(page.getByText('Put away (1)')).toBeVisible();
});

test('the page for a wash opens when the household is the last to load', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();

  const last = ['washes', 'items', 'households'];
  await page.route(/\/rest\/v1\/(washes|items|households)\?/, async (route) => {
    const place = last.findIndex((table) => route.request().url().includes(`/${table}?`));
    const response = await route.fetch();
    await page.waitForTimeout(place * 300);
    await route.fulfill({ response });
  });
  await page.goto('/things/wash');
  await expect(page.getByText('Nothing to wash yet')).toBeVisible();
});

test('what cannot be loaded says so, instead of looking empty', async ({ page }) => {
  test.slow(); // The app tries a few times before it gives up.
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await opener(page, 'Add a pet').click();
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Rex' })).toBeVisible();

  for (const [path, table] of [['/food', 'feedings'], ['/things', 'washes'], ['/friends', 'shown_pets']] as const) {
    const calls = new RegExp(`/rest/v1/${table}\\?`);
    await page.route(calls, (route) => route.fulfill({ status: 400, json: { code: 'XX000', message: 'Broken' } }));
    await page.goto(path);
    const again = page.getByRole('button', { name: 'Try again' });
    await expect(again).toBeVisible({ timeout: 20_000 });
    await page.unroute(calls);
    await again.click();
    await expect(again).toHaveCount(0);
  }
  await expect(page.getByRole('switch', { name: 'Rex' })).toBeVisible();
});
