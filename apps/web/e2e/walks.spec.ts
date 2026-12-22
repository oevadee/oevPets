import { expect, test, type Page } from '@playwright/test';

import { arrive } from './people';

async function addDog(page: Page, name: string) {
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await page.getByRole('link', { name: 'Add a pet' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('a walk with two dogs shows today, in the stats and in the history', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
  await addDog(page, 'Rex');
  await addDog(page, 'Luna');

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText('No walk yet')).toHaveCount(2);
  await page.getByRole('link', { name: 'Log a walk' }).click();
  await page.getByLabel('Minutes').fill('0');
  await page.getByRole('button', { name: 'Add walk' }).click();
  await expect(page.getByText('Choose who went for a walk.')).toBeVisible();
  await expect(page.getByText('Enter how many minutes it took')).toBeVisible();

  // Just now, so that it is today at whatever time this runs.
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, '0');
  await page.getByLabel('Started').fill(
    `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T${two(now.getHours())}:${two(now.getMinutes())}`,
  );
  await page.getByRole('button', { name: 'Rex' }).click();
  await page.getByRole('button', { name: 'Luna' }).click();
  await page.getByRole('button', { name: 'Rex poop' }).click();
  await page.getByLabel('Minutes').fill('45');
  await page.getByLabel('Distance (km)').fill('2,5');
  await page.getByRole('button', { name: 'Add walk' }).click();

  await expect(page).toHaveURL('/walks');
  await expect(page.getByText('Rex poop', { exact: true })).toBeVisible();
  await page.mouse.move(0, 0); // Resting on a bar shows that week.
  await expect(page.locator('.chart-value')).toContainText('45 min this week');
  await page.getByRole('radio', { name: 'Distance' }).check({ force: true });
  await expect(page.locator('.chart-value')).toContainText('2.5 km');

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText('1 walk · 45 min · 2.5 km')).toHaveCount(2);

  // Changed to Rex alone.
  await page.getByRole('link', { name: 'Walks' }).click();
  await page.getByRole('link', { name: /Rex, Luna/ }).click();
  await expect(page.getByLabel('Distance (km)')).toHaveValue('2.5');
  await page.getByRole('button', { name: 'Luna', exact: true }).click();
  await page.getByLabel('Minutes').fill('50');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('group', { name: 'Show walks of' }).getByRole('button', { name: 'Luna' }).click();
  await expect(page.getByText('No walks yet.')).toBeVisible();
  await page.getByRole('group', { name: 'Show walks of' }).getByRole('button', { name: 'All' }).click();
  await expect(page.locator('.chart-value')).toContainText('50 min');

  await page.getByRole('link', { name: /Rex/ }).click();
  await page.getByRole('button', { name: 'Delete walk' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No walks yet.')).toBeVisible();
});
