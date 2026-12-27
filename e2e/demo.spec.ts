import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const card = (page: Page, title: string) => page.locator('.task-card', { hasText: title });

async function login(page: Page, role: RegExp) {
  await page.goto('login');
  await button(page, role).click();
  await button(page, 'Zaloguj się').click();
  await expect(page.getByRole('heading', { name: 'Moje Projekty' })).toBeVisible();
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('dialog', (dialog) => dialog.accept());
});

test('użytkownik widzi tylko projekty swoich zespołów', async ({ page }) => {
  await login(page, /^Użytkownik/);
  await expect(page.getByText('Nowy sklep internetowy')).toBeVisible();
  await expect(page.getByText('Aplikacja mobilna')).toBeHidden();
});

test('zadanie użytkownika czeka na zatwierdzenie', async ({ page }) => {
  await login(page, /^Użytkownik/);
  await page.goto('projects/p-shop');
  await page.getByPlaceholder('Co jest do zrobienia?').fill('Zadanie testowe');
  await page.locator('form select').first().selectOption('u-user');
  await button(page, 'Utwórz Zadanie').click();
  await expect(card(page, 'Zadanie testowe').getByText('Oczekiwanie')).toBeVisible();
  await expect(button(page, 'Zatwierdź')).toHaveCount(0);
});

test('załącznik można pobrać, a zły typ pliku jest odrzucony', async ({ page }) => {
  await login(page, /^Użytkownik/);
  await page.goto('projects/p-shop');
  const file = card(page, 'Wyszukiwarka').locator('input[type=file]');
  await file.setInputFiles({ name: 'notatka.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await expect(page.getByRole('link', { name: /notatka.txt/ })).toBeVisible();
  await file.setInputFiles({ name: 'program.exe', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await expect(page.getByText('Niedozwolony typ pliku.')).toBeVisible();
});

test('moderator zatwierdza zadanie i przesuwa je dalej', async ({ page }) => {
  await login(page, /^Moderator/);
  await page.goto('projects/p-shop');
  await card(page, 'Tryb ciemny').getByRole('button', { name: 'Zatwierdź' }).click();
  await card(page, 'Tryb ciemny').getByRole('button', { name: /Rozpocznij/ }).click();
  await expect(card(page, 'Tryb ciemny').getByRole('button', { name: /Zakończ/ })).toBeVisible();
});

test('wiadomość na czacie pojawia się raz', async ({ page }) => {
  await login(page, /^Moderator/);
  await page.locator('.chat-toggle').click();
  await page.getByPlaceholder('Wiadomość...').fill('Cześć zespole');
  await page.keyboard.press('Enter');
  await expect(page.locator('.message', { hasText: 'Cześć zespole' })).toHaveCount(1);
});

test('administrator zmienia rolę użytkownika', async ({ page }) => {
  await login(page, /^Admin/);
  await page.goto('users');
  await page.locator('tr', { hasText: 'ola.projektant' }).getByRole('button', { name: 'Awansuj na moderatora' }).click();
  await expect(page.getByText('Zmieniono rolę')).toBeVisible();
});

test('tablica mieści się na telefonie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, /^Moderator/);
  await page.goto('projects/p-shop');
  await expect(card(page, 'Makieta koszyka')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
