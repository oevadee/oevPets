import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { arrive, createAccount, opener, PHOTO, unique } from './people';

test('somebody exports everything, and leaves for good', async ({ page, browser }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await opener(page, 'Add a pet').click();
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await page.getByLabel('Photo').setInputFiles({ name: 'rex.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(page.locator('img.pet-photo')).toBeVisible();
  const photo = (await page.locator('img.pet-photo').getAttribute('src'))!;

  await page.getByRole('link', { name: 'Profile and settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^oevpets-\d{4}-\d\d-\d\d\.json$/);
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toMatchObject({ pets: [{ name: 'Rex' }], walks: [] });

  // Ben joins, so the household outlives Ana.
  await page.getByRole('button', { name: 'Invite somebody' }).click();
  const code = await page.locator('.code').innerText();
  const ben = await (await browser.newContext()).newPage();
  await arrive(ben, 'Ben');
  await ben.getByLabel('Code').fill(code);
  await ben.getByRole('button', { name: 'Join household' }).click();
  await expect(ben.getByRole('link', { name: /Rex/ })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/settings/delete-account');
  await expect(page.getByText('Ben becomes the owner.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/sign-in');

  expect((await page.request.get(photo)).ok()).toBe(true); // Ben still has it.
  await ben.goto('/settings');
  await expect(ben.getByRole('button', { name: 'Invite somebody' })).toBeVisible(); // Only an owner has it.

  // Ben is the last one, so everything goes.
  await ben.getByRole('button', { name: 'Delete account' }).click();
  await expect(ben).toHaveURL('/settings/delete-account');
  await expect(ben.getByText(/is deleted, with its pets/)).toBeVisible();
  await ben.getByRole('button', { name: 'Delete account' }).click();
  await ben.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(ben).toHaveURL('/sign-in');
  expect((await page.request.get(photo)).ok()).toBe(false);
});

test('a deleted account cannot sign in, and its email is free again', async ({ page }) => {
  const email = `${unique()}@example.com`;
  await createAccount(page, email);
  await page.getByLabel('Name', { exact: true }).fill('Ana');
  await page.getByLabel('Username').fill(`u_${unique()}`);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('link', { name: 'Profile and settings' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/settings/delete-account');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The email or password is not right.')).toBeVisible();
  await createAccount(page, email);
  await expect(page).toHaveURL('/welcome');
});
