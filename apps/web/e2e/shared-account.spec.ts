import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { unique } from './people';

const key = /NEXT_PUBLIC_SUPABASE_KEY=(.*)/.exec(readFileSync('.env.local', 'utf8'))![1]!;
const url = 'http://127.0.0.1:54321';

test('an account from oevFits works here once its profile is confirmed, and leaving here keeps it', async ({ page, request }) => {
  const id = unique();
  const login = { email: `${id}@example.com`, password: 'correct horse' };
  const signUp = await request.post(`${url}/auth/v1/signup`, { headers: { apikey: key }, data: login });
  const { access_token: token, user } = await signUp.json();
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
  // Filled in already. Until it is saved, friends cannot find them here.
  await expect(page).toHaveURL('/welcome');
  await expect(page.getByLabel('Username')).toHaveValue(`f_${id}`);
  const isHere = async () => {
    const mine = await request.get(`${url}/rest/v1/profiles?user_id=eq.${user.id}`, { headers: { ...headers, 'Accept-Profile': 'pets' } });
    return (await mine.json()).length === 1;
  };
  expect(await isHere()).toBe(false);
  await page.getByLabel('Name', { exact: true }).fill('Ana');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Create household' })).toBeVisible();
  expect(await isHere()).toBe(true);

  await page.goto('/settings/delete-account');
  await expect(page.getByText(/Your login, name and picture stay for oevFits\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete oevFits too' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL('/sign-in');
  const kept = await request.post(`${url}/rest/v1/rpc/my_account`, { headers, data: {} });
  expect(await kept.json()).toMatchObject([{ username: `f_${id}` }]);
});

test('a name from oevFits is filled in for somebody new here', async ({ page, request }) => {
  const id = unique();
  const login = { email: `${id}@example.com`, password: 'correct horse' };
  const signUp = await request.post(`${url}/auth/v1/signup`, { headers: { apikey: key }, data: login });
  const { access_token: token } = await signUp.json();
  const now = Date.now();
  const saved = await request.post(`${url}/rest/v1/profiles`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    data: { id: 'me', display_name: 'Ana', created_at: now, updated_at: now },
  });
  expect(saved.ok()).toBe(true);

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(login.email);
  await page.getByLabel('Password').fill(login.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/welcome');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ana');
  await page.getByLabel('Username').fill(`u_${id}`);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Hi Ana' })).toBeVisible();
});
