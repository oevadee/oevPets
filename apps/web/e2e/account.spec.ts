import { expect, test, type Page } from '@playwright/test';

/** Different on each run, so that the tests need no clean database. */
const unique = () => Math.random().toString(36).slice(2, 10);

async function createAccount(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByRole('radio', { name: 'Create account' }).check({ force: true });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct horse');
  await page.getByRole('button', { name: 'Create account' }).click();
}

async function chooseUsername(page: Page, name: string, username: string) {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Username').fill(username);
  await page.getByRole('button', { name: 'Continue' }).click();
}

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

  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByLabel('Username')).toHaveValue(`ana_${id}`);
  await page.getByLabel('Name', { exact: true }).fill('Ana K');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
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

test('an email and a username belong to one person', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `${id}@example.com`);
  await chooseUsername(page, 'Ben', `ben_${id}`);
  await expect(page.getByRole('heading', { name: 'Hi Ben' })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await createAccount(other, `${id}@example.com`);
  await expect(other.getByText('There is already an account with this email.')).toBeVisible();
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
