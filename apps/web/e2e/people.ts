import type { Locator, Page } from '@playwright/test';

/** A red square. */
export const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==',
  'base64',
);

/** Different on each run, so that the tests need no clean database. */
export const unique = () => Math.random().toString(36).slice(2, 10);

export async function createAccount(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct horse');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
}

export async function chooseUsername(page: Page, name: string, username: string) {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Username').fill(username);
  await page.getByRole('button', { name: 'Continue' }).click();
}

/** What opens a form from a list: a link beside the title, or the button of the list when it is empty. */
export const opener = (page: Page, name: string): Locator =>
  page.getByRole('link', { name, exact: true }).or(page.getByRole('button', { name, exact: true }));

/** Signs somebody up, all the way into the app. */
export async function arrive(page: Page, name: string) {
  const id = unique();
  await createAccount(page, `${id}@example.com`);
  await chooseUsername(page, name, `u_${id}`);
}
