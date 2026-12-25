import { expect, test } from '@playwright/test';

import { arrive, opener } from './people';

test('two dogs eat from one pack', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();

  await page.getByRole('link', { name: 'Food', exact: true }).click();
  await opener(page, 'Add a food').click();
  await page.getByLabel('Name', { exact: true }).fill('Kibble');
  await page.getByRole('button', { name: 'Add food' }).click();
  await expect(page.getByText('No pack entered')).toBeVisible();
  await page.getByLabel('Grams in the pack').fill('2000');
  await page.getByRole('button', { name: 'Add pack' }).click();
  await expect(page.getByText('2 kg left')).toBeVisible();

  for (const [name, grams] of [['Rex', '120'], ['Luna', '80']] as const) {
    await page.getByRole('link', { name: 'Pets', exact: true }).click();
    await opener(page, 'Add a pet').click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add pet' }).click();
    await page.getByLabel('Grams', { exact: true }).fill(grams);
    await page.getByRole('button', { name: 'Add meal' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: `Kibble08:00 · ${grams} g` })).toBeVisible();
  }

  // Taken off the plan only after a question.
  await page.getByRole('button', { name: 'Remove 08:00 · Kibble · 80 g' }).click();
  await expect(page.getByRole('dialog').getByText(/^08:00 · Kibble · 80 g\./)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: /^Remove 08:00/ })).toHaveCount(0);
  await page.getByLabel('Grams', { exact: true }).fill('80');
  await page.getByRole('button', { name: 'Add meal' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Kibble08:00 · 80 g' })).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Feed Rex 120 g of Kibble, 08:00' }).click();
  await page.getByRole('button', { name: 'Feed Luna 80 g of Kibble, 08:00' }).click();
  await expect(page.getByRole('button', { name: /^Feed / })).toHaveCount(0);

  // Rex left some.
  await page.getByRole('link', { name: /Fed 120 g/ }).click();
  await page.getByLabel('Grams').fill('100');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('link', { name: /Fed 100 g/ })).toBeVisible();

  await page.getByRole('link', { name: 'Food', exact: true }).click();
  // 1820 g for 200 g a day.
  await expect(page.getByText(/1\.8 kg left, until about/)).toBeVisible();
  await page.getByRole('link', { name: /Kibble.*left/ }).click();
  await page.getByRole('radio', { name: 'Correct it' }).check({ force: true });
  await page.getByLabel('Grams that are left').fill('0');
  await page.getByRole('button', { name: 'Correct stock' }).click();
  await expect(page.getByText('Used up')).toBeVisible();

  await page.getByRole('button', { name: 'Remove food' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('No food yet')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText('Removed food 100 g')).toBeVisible();
});
