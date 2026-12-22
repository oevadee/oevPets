import { expect, test } from '@playwright/test';

import { arrive } from './people';

/** Such as `08:00`. */
const clock = (at: Date) => [at.getHours(), at.getMinutes()].map((value) => String(value).padStart(2, '0')).join(':');

test('two people cannot both give the same dose', async ({ page, browser }) => {
  // Nothing is due before a schedule is made, and a dose can be given a little early.
  const time = clock(new Date(Date.now() + 60_000));
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await page.getByRole('link', { name: 'Add a pet' }).first().click();
  await page.getByLabel('Name', { exact: true }).fill('Rex');
  await page.getByRole('button', { name: 'Add pet' }).click();

  await page.getByRole('link', { name: 'Add a medicine' }).click();
  await page.getByRole('button', { name: 'Add medicine' }).click();
  await expect(page.getByText('Enter the dose, in up to 100 characters.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Apoquel');
  await page.getByLabel('Dose', { exact: true }).fill('1 tablet');
  await page.getByLabel('Time', { exact: true }).fill(time);
  await page.getByRole('button', { name: 'Add medicine' }).click();
  await expect(page.getByText(`1 tablet · Every day at ${time}`)).toBeVisible();

  // Sam joins, and both look at Today.
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Invite somebody' }).click();
  const code = (await page.locator('.code').textContent())!;
  const other = await browser.newContext();
  const sam = await other.newPage();
  await arrive(sam, 'Sam');
  await sam.getByLabel(/code/i).fill(code);
  await sam.getByRole('button', { name: 'Join household' }).click();
  const give = { name: `Give Rex 1 tablet of Apoquel, ${time}` };
  await expect(sam.getByRole('button', give)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('button', give)).toBeVisible();

  // At the same moment.
  await Promise.all([page.getByRole('button', give).click(), sam.getByRole('button', give).click()]);
  await expect(page.getByRole('button', give)).toHaveCount(0);
  await expect(sam.getByRole('button', give)).toHaveCount(0);
  const refusals = async () => (await page.getByText(/^Already given by Sam at/).count()) + (await sam.getByText(/^Already given by Ana at/).count());
  await expect.poll(refusals).toBe(1);
  await sam.reload();
  await expect(sam.getByRole('link', { name: /^Given at/ })).toHaveCount(1);

  // It was skipped after all.
  await sam.getByRole('link', { name: /^Given at/ }).click();
  await sam.getByRole('radio', { name: 'Skipped' }).check({ force: true });
  await sam.getByRole('button', { name: 'Save' }).click();
  await expect(sam.getByRole('link', { name: /^Skipped at/ })).toBeVisible();
  await other.close();
});

test('a schedule changes after what was given today, and a medicine is stopped', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await page.getByRole('link', { name: 'Pets', exact: true }).click();
  await page.getByRole('link', { name: 'Add a pet' }).first().click();
  await page.getByLabel('Name', { exact: true }).fill('Luna');
  await page.getByRole('button', { name: 'Add pet' }).click();
  await page.getByRole('link', { name: 'Add a medicine' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Drops');
  await page.getByLabel('Dose', { exact: true }).fill('2 drops');
  await page.getByRole('radio', { name: 'As needed' }).check({ force: true });
  await page.getByRole('button', { name: 'Add medicine' }).click();

  await page.getByRole('link', { name: 'Log a dose' }).click();
  await page.getByRole('button', { name: 'Log' }).click();
  await expect(page.getByRole('link', { name: /^Given / })).toBeVisible();

  await page.getByRole('link', { name: /^Change 2 drops/ }).click();
  await page.getByLabel('Dose', { exact: true }).fill('3 drops');
  await page.getByRole('button', { name: 'Change schedule' }).click();
  await expect(page.getByText('3 drops · As needed')).toBeVisible();
  await expect(page.getByText('2 drops · As needed')).toHaveCount(0);

  await page.getByRole('button', { name: 'Stop this medicine' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('link', { name: 'Add a medicine' })).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText(/Drops · 2 drops · Given at/)).toBeVisible();
});
