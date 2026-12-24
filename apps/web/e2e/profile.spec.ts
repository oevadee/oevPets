import { expect, test, type Page } from '@playwright/test';

import { arrive, chooseUsername, createAccount, PHOTO, unique } from './people';

const toProfile = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Profile and settings' });
const picture = { name: 'ana.png', mimeType: 'image/png', buffer: PHOTO };

test('a picture shows in the bar and to friends, until it is removed', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `ana${id}@example.com`);
  await chooseUsername(page, 'Ana', `ana_${id}`);
  await page.getByRole('button', { name: 'Create household' }).click();
  await toProfile(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Profile and settings');
  await expect(page.locator('dl')).toHaveText('Pets0Walks0Friends0');
  await expect(page.getByText('oevPets 0.', { exact: false })).toBeVisible();

  await page.getByLabel('Photo').setInputFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('words') });
  await expect(page.getByText('This picture cannot be opened. Try a JPEG or PNG.')).toBeVisible();
  await page.getByLabel('Photo').setInputFiles(picture);
  const inBar = toProfile(page).locator('img');
  await expect(inBar).toHaveJSProperty('complete', true);
  const link = (await inBar.getAttribute('src'))!;
  expect((await page.request.get(link)).headers()['content-type']).toBe('image/jpeg');
  await expect(page.getByText('This picture cannot be opened')).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: `@ana_${id}` }).locator('img')).toHaveAttribute('src', link); // In the household.

  const ben = await (await browser.newContext()).newPage();
  await createAccount(ben, `ben${id}@example.com`);
  await chooseUsername(ben, 'Ben', `ben_${id}`);
  await ben.getByRole('link', { name: 'Friends' }).click();
  await ben.getByLabel('Their username').fill(`ana_${id}`);
  await ben.getByRole('button', { name: 'Send request' }).click();
  await expect(ben.getByRole('link', { name: /Ana/ }).locator('img')).toHaveAttribute('src', link);

  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByRole('button', { name: 'Add photo' })).toBeVisible();
  await expect(inBar).toHaveCount(0);
  expect((await page.request.get(link)).ok()).toBe(false);
});

test('a picture that could not be sent says so', async ({ page }) => {
  await arrive(page, 'Ana');
  await toProfile(page).click();
  await page.route('**/storage/v1/object/avatars/**', (route) => route.abort());
  await page.getByLabel('Photo').setInputFiles(picture);
  await expect(page.getByText('Could not send the photo. Check your connection and try again.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add photo' })).toBeEnabled();
});

test('a change made elsewhere shows after coming back, and keeps what is being typed', async ({ page }) => {
  await page.clock.install();
  await arrive(page, 'Ana');
  await toProfile(page).click();
  const name = page.locator('.oev-profile h2');
  await expect(name).toHaveText('Ana');

  const elsewhere = await page.context().newPage();
  await elsewhere.goto('/settings');
  await elsewhere.getByLabel('Name', { exact: true }).fill('Ana K');
  await elsewhere.getByRole('button', { name: 'Save' }).click();
  await expect(elsewhere.getByRole('button', { name: 'Saved' })).toBeVisible();
  await elsewhere.close();

  await page.getByLabel('Username').fill('half_typ');
  await page.clock.fastForward(61_000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(name).toHaveText('Ana K');
  await expect(page.getByLabel('Username')).toHaveValue('half_typ');
});

test('a forgotten password gives the same answer for every email', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByText('Type your email first, then choose Forgot password.')).toBeVisible();
  await page.getByLabel('Email').fill(`nobody${unique()}@example.com`);
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('status')).toHaveText(/If there is an account with this email, a link is on its way\./);
});
