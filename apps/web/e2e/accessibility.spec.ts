import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { arrive, createAccount, unique } from './people';

/** What axe finds on this page, in both appearances, as short lines. */
async function problems(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const scheme of ['dark', 'light']) {
    await page.evaluate((preference) => localStorage.setItem('oevpets.theme', JSON.stringify({ preference })), scheme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-scheme', scheme);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('Loading…')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    for (const { id, nodes } of violations) {
      for (const { target } of nodes) found.push(`${new URL(page.url()).pathname} ${scheme}: ${id} at ${target.join(' ')}`);
    }
  }
  return found;
}

test('every page passes the automatic accessibility checks', async ({ page }) => {
  test.slow();
  // Each page is seen in both appearances, set in this browser. The account would put its own back.
  await page.route(/\/rpc\/(my|save)_settings$/, (route) => route.abort());
  const found: string[] = [];
  const check = async (path?: string) => {
    if (path) await page.goto(path);
    found.push(...(await problems(page)));
  };

  await check('/sign-in');
  await createAccount(page, `${unique()}@example.com`);
  await expect(page).toHaveURL('/welcome');
  await check();
  await page.context().clearCookies();

  await arrive(page, 'Ana');
  await expect(page.getByRole('button', { name: 'Create household' })).toBeVisible();
  await check();
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
  await check('/pets/new');
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Rex' })).toBeVisible();
  await page.getByLabel('Weight (kg)').fill('12.5');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('12.5 kg')).toBeVisible();

  await check('/meds/new');
  await page.goto('/pets');
  await page.getByRole('link', { name: /Rex/ }).click();
  await page.getByRole('link', { name: 'Add a medicine' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Drops');
  await page.getByLabel('Dose', { exact: true }).fill('2 drops');
  await page.getByRole('button', { name: 'Add medicine' }).click();
  await expect(page.getByRole('heading', { name: 'Drops' })).toBeVisible();
  await check();

  await check('/food/new');
  await page.getByLabel('Name', { exact: true }).fill('Kibble');
  await page.getByRole('button', { name: 'Add food' }).click();
  await expect(page.getByRole('heading', { name: 'Kibble' })).toBeVisible();
  await check();

  await check('/things/new');
  await page.getByRole('radio', { name: 'Gear' }).check({ force: true });
  await page.getByRole('button', { name: 'Collar', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Red collar');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Red collar' })).toBeVisible();
  await check();

  await check('/walks/new');
  await page.getByRole('button', { name: 'Add walk' }).click();
  await page.goto('/pets');
  await page.getByRole('link', { name: /Rex/ }).click();
  await expect(page.getByText('12.5 kg')).toBeVisible();
  await check();
  for (const path of ['/', '/walks', '/food', '/things', '/pets', '/friends', '/friends/share', '/things/wash', '/feedings/new', '/settings', '/settings/delete-account']) {
    await check(path);
  }
  expect([...new Set(found)]).toEqual([]);
});
