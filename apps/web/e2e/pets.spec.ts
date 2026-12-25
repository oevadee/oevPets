import { expect, test, type Page } from '@playwright/test';

import { arrive, opener, PHOTO } from './people';

async function addPet(page: Page, type: string, name: string) {
  await opener(page, 'Add a pet').click();
  await page.getByRole('radio', { name: type }).check({ force: true });
  await page.getByLabel('Name', { exact: true }).fill(name);
}

test('two people take care of the same pets, and a third sees none', async ({ page, browser }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();

  // A dog walks from the start.
  await addPet(page, 'Dog', 'Rex');
  await expect(page.getByRole('switch', { name: 'Goes for walks' })).toBeChecked();
  await page.getByLabel('Breed').fill('Beagle');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Rex' })).toBeVisible();
  await expect(page.getByText('Dog · Beagle')).toBeVisible();

  await page.getByLabel('Weight (kg)').fill('12,5');
  await page.getByRole('button', { name: 'Add weight' }).click();
  await expect(page.getByText('12.5 kg')).toBeVisible();
  await page.getByLabel('Photo').setInputFiles({ name: 'rex.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(page.locator('img.pet-photo')).toBeVisible();
  expect(await page.locator('img.pet-photo').evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBe(2);
  const petUrl = page.url();

  // A cat only walks when somebody says so, and that is kept.
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await addPet(page, 'Cat', 'Tom');
  const walks = page.getByRole('switch', { name: 'Goes for walks' });
  await expect(walks).not.toBeChecked();
  await walks.click();
  await page.getByRole('button', { name: 'Add pet' }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(walks).toBeChecked();

  await page.getByRole('link', { name: 'Profile and settings' }).click();
  await page.getByRole('button', { name: 'Invite somebody' }).click();
  const code = await page.locator('.code').innerText();

  const ben = await (await browser.newContext()).newPage();
  await arrive(ben, 'Ben');
  await ben.getByLabel('Code').fill('AAAA-AAAA');
  await ben.getByRole('button', { name: 'Join household' }).click();
  await expect(ben.getByText('This code does not work.')).toBeVisible();
  await ben.getByLabel('Code').fill(code.toLowerCase());
  await ben.getByRole('button', { name: 'Join household' }).click();
  await ben.getByRole('link', { name: 'Rex' }).click();
  await expect(ben.getByText('12.5 kg')).toBeVisible();
  await expect(ben.locator('img.pet-photo')).toBeVisible();

  const eve = await (await browser.newContext()).newPage();
  await arrive(eve, 'Eve');
  await expect(eve.getByRole('button', { name: 'Create household' })).toBeVisible();
  await eve.goto(petUrl);
  await expect(eve.getByText('This pet is not here')).toBeVisible();

  // Ana cannot leave as the only owner, but can remove Ben.
  await page.reload();
  await page.getByRole('button', { name: 'Leave' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(page.getByText('You are the only owner')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Remove Ben' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Remove Ben' })).toHaveCount(0);
  await ben.reload();
  await expect(ben.getByText('This pet is not here')).toBeVisible();
});

test('the form keeps mistakes out, and a removed pet is gone', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await addPet(page, 'Dog', '');
  await page.getByLabel('Birth date').fill('2999-01-01');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByText('Enter a name of up to 40 characters.')).toBeVisible();
  await expect(page.getByText('The birth date cannot be in the future.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByLabel('Birth date').fill('2020-01-01');
  await page.getByRole('button', { name: 'Add pet' }).click();

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove pet' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
});

test('typed work and what was measured only go after a question', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  const dialog = page.getByRole('dialog');
  const cancel = page.getByRole('button', { name: 'Cancel' });

  // Nothing typed, nothing to ask.
  await opener(page, 'Add a pet').click();
  await cancel.click();
  await expect(page).toHaveURL('/');

  await addPet(page, 'Cat', 'Tom');
  await cancel.click();
  await expect(dialog.getByText('Discard your changes?')).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Tom');
  await cancel.click();
  await dialog.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();

  await addPet(page, 'Dog', 'Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await page.getByLabel('Weight (kg)').fill('12.5');
  await page.getByRole('button', { name: 'Add weight' }).click();
  const remove = page.getByRole('button', { name: 'Delete 12.5 kg' });
  await remove.click();
  await expect(dialog.getByText(/^12\.5 kg · /)).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(remove).toBeVisible();
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(remove).toHaveCount(0);
});
