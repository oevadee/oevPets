import { expect, test } from '@playwright/test';

import { chooseUsername, createAccount, unique } from './people';

test('a new person creates an account, signs out and comes back', async ({ page }) => {
  const id = unique();
  await page.goto('/settings');
  await expect(page).toHaveURL('/sign-in'); // Signed out, there is nothing else to see.

  await createAccount(page, `${id}@example.com`);
  await expect(page).toHaveURL('/welcome');
  await page.goto('/');
  await expect(page).toHaveURL('/welcome'); // No way around the username.
  await chooseUsername(page, 'Ana', `Ana_${id}`);
  await expect(page.getByRole('heading', { name: 'Hi Ana' })).toBeVisible();

  await page.getByRole('link', { name: 'Profile and settings' }).click();
  await expect(page.getByLabel('Username')).toHaveValue(`ana_${id}`);
  await page.getByLabel('Name', { exact: true }).fill('Ana K');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.getByLabel('Email').fill(`${id}@example.com`);
  await page.getByLabel('Password').fill('not my password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The email or password is not right.')).toBeVisible();
  await page.getByLabel('Password').fill('correct horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hi Ana K' })).toBeVisible();
});

test('a theme picked in one browser shows in another', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `${id}@example.com`);
  await chooseUsername(page, 'Ana', `ana_${id}`);
  await expect(page.getByRole('heading', { name: 'Hi Ana' })).toBeVisible();
  await page.goto('/settings');
  const saved = page.waitForResponse((response) => response.url().endsWith('/rpc/save_settings') && response.ok());
  await page.getByRole('radio', { name: 'Cobalt' }).check({ force: true });
  await saved;

  const other = await (await browser.newContext()).newPage();
  await other.goto('/sign-in');
  await other.getByLabel('Email').fill(`${id}@example.com`);
  await other.getByLabel('Password').fill('correct horse');
  await other.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByRole('heading', { name: 'Hi Ana' })).toBeVisible();
  await other.goto('/settings');
  await expect(other.getByRole('radio', { name: 'Cobalt' })).toBeChecked();
});

test('an email and a username belong to one person', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `${id}@example.com`);
  await chooseUsername(page, 'Ben', `ben_${id}`);
  await expect(page.getByRole('heading', { name: 'Hi Ben' })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await createAccount(other, `${id}@example.com`);
  await expect(other.getByText(/There is an account with this email already/)).toBeVisible();
  await createAccount(other, `2${id}@example.com`);
  await chooseUsername(other, 'Eve', `BEN_${id}`);
  await expect(other.getByText('Somebody already has this username.')).toBeVisible();
});

test('a saved light theme shows from the first paint', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.addInitScript(() =>
    localStorage.setItem('oevpets.theme', JSON.stringify({ preference: 'light', accentTheme: 'cobalt' })),
  );
  // Without the scripts of the app, only what the server sent is there.
  await page.route('**/_next/**/*.js*', (route) => route.abort());
  await page.goto('/sign-in');
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'light');
  await page.unroute('**/_next/**/*.js*');
  errors.length = 0;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'light');
  expect(errors).toEqual([]);
});
