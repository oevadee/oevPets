import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { unique } from './people';

const key = /NEXT_PUBLIC_SUPABASE_KEY=(.*)/.exec(readFileSync('.env.local', 'utf8'))![1]!;
const url = 'http://127.0.0.1:54321';

test('an account from oevFits works here, with its username, and leaving here keeps it', async ({ page, request }) => {
  const id = unique();
  const login = { email: `${id}@example.com`, password: 'correct horse' };
  const signUp = await request.post(`${url}/auth/v1/signup`, { headers: { apikey: key }, data: login });
  const { access_token: token } = await signUp.json();
  const headers = { apikey: key, Authorization: `Bearer ${token}` };
  const claimed = await request.post(`${url}/rest/v1/rpc/claim_username`, { headers, data: { p_username: `f_${id}` } });
  expect(await claimed.json()).toBe('ok');

  const signIn = async () => {
    await page.getByLabel('Email').fill(login.email);
    await page.getByLabel('Password').fill(login.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
  };
  await page.goto('/sign-in');
  await signIn();
  await expect(page.getByRole('button', { name: 'Create household' })).toBeVisible(); // Not asked for a username.

  await page.goto('/settings/delete-account');
  await expect(page.getByText(/Your login stays for oevFits\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete oevFits too' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/sign-in');
  const kept = await request.post(`${url}/rest/v1/rpc/my_account`, { headers, data: {} });
  expect(await kept.json()).toMatchObject([{ username: `f_${id}` }]);
});
