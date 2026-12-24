import { expect, test } from '@playwright/test';

import { arrive } from './people';

test('on a phone the links slide in from a menu button', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await arrive(page, 'Ana');
  const button = page.getByRole('button', { name: 'Menu', exact: true });
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(button).toBeVisible();
  await expect(page.getByRole('link', { name: 'Walks' })).toHaveCount(0); // Not until the menu is open.

  await button.click();
  await expect(menu.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
  await expect(menu).toBeInViewport({ ratio: 1 });
  await menu.getByRole('link', { name: 'Walks' }).click();
  await expect(page).toHaveURL('/walks');
  await expect(menu).toBeHidden();

  // Every other way out.
  await button.click();
  await menu.getByRole('button', { name: 'Close menu' }).click();
  await expect(menu).toBeHidden();
  await button.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await page.mouse.click(5, 300); // Beside the menu.
  await expect(menu).toBeHidden();
  await button.click();
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(menu).toBeHidden();

  // Turned on its side, the row of links is back and nothing covers the page.
  await button.click();
  await page.setViewportSize({ width: 800, height: 400 });
  await expect(menu).toBeHidden();
  await expect(button).toBeHidden();
  await page.getByRole('link', { name: 'Food', exact: true }).click();
  await expect(page).toHaveURL('/food');
});

test('a list has its title while it loads', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
  await page.route('**/rest/v1/**', () => {}); // Never answers.
  for (const [path, title] of [['/', 'Today'], ['/walks', 'Walks'], ['/food', 'Food'], ['/pets', 'Pets'], ['/things', 'Things'], ['/friends', 'Friends']] as const) {
    await page.goto(path);
    await expect(page.getByText('Loading…')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  }
});

test('the bar has the tabs of the iPhone in order, and marks a section on its pages', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText('No pets yet')).toBeVisible();
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveText(['Today', 'Walks', 'Food', 'Pets', 'Things', 'Friends', 'AProfile and settings']); // The A stands for Ana's picture.
  await expect(links.last()).toHaveAccessibleName('Profile and settings');
  const marked = page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]');
  await expect(marked).toHaveText(['Today']);

  await page.goto('/pets/new');
  await expect(marked).toHaveText(['Pets']);
  await expect(marked).toHaveAttribute('aria-current', 'true');
  await page.goto('/settings');
  await expect(marked).toHaveAccessibleName('Profile and settings');
  await expect(marked).toHaveAttribute('aria-current', 'page');
});

test('an address that leads nowhere keeps the bar', async ({ page }) => {
  await arrive(page, 'Ana');
  await page.goto('/nowhere/at/all');
  await expect(page.getByRole('heading', { name: 'This page is not here' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Profile and settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Go to Today' }).click();
  await expect(page).toHaveURL('/');
});
