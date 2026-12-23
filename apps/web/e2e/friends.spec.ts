import { expect, test } from '@playwright/test';

import { chooseUsername, createAccount, PHOTO, unique } from './people';

test('friends see only the pet that is shown, until one blocks the other', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `ana${id}@example.com`);
  await chooseUsername(page, 'Ana', `ana_${id}`);
  await page.getByRole('button', { name: 'Create household' }).click();
  for (const name of ['Rex', 'Tom']) {
    await page.getByRole('link', { name: 'Pets', exact: true }).click();
    await page.getByRole('link', { name: 'Add a pet' }).first().click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add pet' }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await page.getByRole('link', { name: /Rex/ }).click();
  await page.getByLabel('Photo').setInputFiles({ name: 'rex.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(page.locator('img.pet-photo')).toBeVisible();

  await page.getByRole('link', { name: 'Friends' }).click();
  const rex = page.getByRole('switch', { name: 'Rex' });
  await expect(rex).not.toBeChecked();
  await rex.click();
  await expect(rex).toBeChecked();

  const ben = await (await browser.newContext()).newPage();
  await createAccount(ben, `ben${id}@example.com`);
  await chooseUsername(ben, 'Ben', `ben_${id}`);
  await ben.getByRole('button', { name: 'Create household' }).click();
  await ben.getByRole('link', { name: 'Friends' }).click();
  await ben.getByLabel('Their username').fill(`nobody_${id}`);
  await ben.getByRole('button', { name: 'Send request' }).click();
  await expect(ben.getByText('There is nobody with this username.')).toBeVisible();
  await ben.getByLabel('Their username').fill(`@Ana_${id}`);
  await ben.getByRole('button', { name: 'Send request' }).click();
  await expect(ben.getByText('Your request is sent.')).toBeVisible();
  await expect(ben.getByText('Waiting for an answer')).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Ben wants to be friends' }).click();
  await page.getByRole('button', { name: 'Accept Ben' }).click();
  await expect(page.getByRole('link', { name: /Ben.*Shows no pets/ })).toBeVisible();

  await ben.reload();
  await ben.getByRole('link', { name: /Ana.*Rex/ }).click();
  await expect(ben.getByText('Rex')).toBeVisible();
  await expect(ben.locator('img.pet-photo')).toBeVisible();
  await expect(ben.getByText('Tom')).toHaveCount(0);

  await page.getByRole('link', { name: /Ben/ }).click();
  await page.getByRole('button', { name: 'Block' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Block' }).click();
  await expect(page.getByRole('heading', { name: 'Blocked' })).toBeVisible();
  await ben.goto('/friends');
  await expect(ben.getByText('Nobody yet.')).toBeVisible();
  await ben.getByLabel('Their username').fill(`ana_${id}`);
  await ben.getByRole('button', { name: 'Send request' }).click();
  await expect(ben.getByText('There is nobody with this username.')).toBeVisible();
});
