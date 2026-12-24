import { expect, test } from '@playwright/test';

import { chooseUsername, createAccount, opener, PHOTO, unique } from './people';

test('friends see only the pet that is shown, until one blocks the other', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `ana${id}@example.com`);
  await chooseUsername(page, 'Ana', `ana_${id}`);
  await page.getByRole('button', { name: 'Create household' }).click();
  for (const name of ['Rex', 'Tom']) {
    await page.getByRole('link', { name: 'Pets', exact: true }).click();
    await opener(page, 'Add a pet').click();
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
  await page.getByText('People', { exact: true }).click();
  await expect(page.getByRole('link', { name: /Ben.*Shows no pets/ })).toBeVisible();

  await ben.reload();
  await ben.getByText('People', { exact: true }).click();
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

test('friends see a shared walk and photo, answer it, and report what is not right', async ({ page, browser }) => {
  const id = unique();
  await createAccount(page, `ana${id}@example.com`);
  await chooseUsername(page, 'Ana', `ana_${id}`);
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
  await page.goto('/pets/new');
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Rex' })).toBeVisible();
  await page.goto('/walks/new');
  await page.getByLabel('Note').fill('Private note');
  await page.getByRole('button', { name: 'Add walk' }).click();
  await page.getByRole('link', { name: /Rex/ }).click();
  await expect(page.getByRole('heading', { name: 'Edit walk' })).toBeVisible();
  const walk = page.url();
  await expect(page.getByRole('link', { name: 'Share with friends' })).toHaveCount(0);

  const ben = await (await browser.newContext()).newPage();
  await createAccount(ben, `ben${id}@example.com`);
  await chooseUsername(ben, 'Ben', `ben_${id}`);
  await ben.getByRole('button', { name: 'Create household' }).click();
  await ben.getByRole('link', { name: 'Friends' }).click();
  await ben.getByLabel('Their username').fill(`ana_${id}`);
  await ben.getByRole('button', { name: 'Send request' }).click();
  await expect(ben.getByText('Your request is sent.')).toBeVisible();
  await page.goto('/friends');
  await page.getByRole('button', { name: 'Accept Ben' }).click();
  await expect(page.getByText('Nothing shared yet')).toBeVisible();

  await page.goto(walk);
  await page.getByRole('link', { name: 'Share with friends' }).click();
  await page.getByLabel('Say something').fill('Lots of snow');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByText('Lots of snow')).toBeVisible();
  await page.goto(walk);
  await expect(page.getByText('You shared this walk')).toBeVisible();

  await page.goto('/friends/share');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByText('Choose a photo.')).toBeVisible();
  await page.getByLabel('Photo', { exact: true }).setInputFiles({ name: 'rex.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(page.getByAltText('The photo that you chose')).toBeVisible();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(2);

  await ben.reload();
  await expect(ben.getByRole('article')).toHaveCount(2);
  await expect(ben.getByAltText('Photo from Ana')).toHaveJSProperty('complete', true);
  const shared = ben.getByRole('article').filter({ hasText: 'Lots of snow' });
  await expect(shared).toContainText('Rex · 30 min');
  await expect(ben.getByText('Private note')).toHaveCount(0);
  await shared.getByRole('button', { name: 'Heart, 0' }).click();
  await expect(shared.getByRole('button', { name: 'Heart, 1' })).toBeVisible();
  await shared.getByRole('button', { name: 'Comments 0' }).click();
  await shared.getByLabel('Your comment').fill('Good dog');
  await shared.getByRole('button', { name: 'Send' }).click();
  await expect(shared.getByRole('button', { name: 'Comments 1' })).toBeVisible();
  await expect(shared.getByLabel('Your comment')).toHaveValue('');
  await shared.getByLabel('Your comment').fill('Wrong dog');
  await shared.getByRole('button', { name: 'Send' }).click();
  await expect(shared.getByText('Wrong dog', { exact: true })).toBeVisible();
  await shared.getByRole('button', { name: 'Delete the comment from you' }).last().click();
  await expect(ben.getByRole('dialog').getByText('You: “Wrong dog”')).toBeVisible();
  await ben.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(shared.getByText('Wrong dog', { exact: true })).toHaveCount(0);

  await ben.getByRole('article').filter({ has: ben.getByAltText('Photo from Ana') }).getByRole('button', { name: 'Report' }).click();
  await ben.getByRole('button', { name: 'It is spam' }).click();
  await expect(ben.getByRole('article')).toHaveCount(1);

  await page.reload();
  const mine = page.getByRole('article').filter({ hasText: 'Lots of snow' });
  await mine.getByRole('button', { name: 'Comments 1' }).click();
  await expect(mine.getByText('Good dog')).toBeVisible();
  await mine.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Lots of snow')).toHaveCount(0);
  await ben.reload();
  await expect(ben.getByText('Nothing shared yet')).toBeVisible();
});
