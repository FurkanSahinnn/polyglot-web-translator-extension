import { expect, test } from './support/fixtures';
import { SHIPPED } from './support/paths';

test('first run: from nothing to a translation by Claude Code', async ({ polyglot, computer }) => {
  await computer.pinTools();
  const page = polyglot.welcome;
  await page.getByRole('button', { name: 'Use a tool on this computer' }).click();
  await expect(page.getByRole('heading', { name: 'Install the bridge' })).toBeVisible();

  // Run exactly what the page tells the user to run, except that it is not on npm here.
  const command = await page.getByText(/^npx polyglot-bridge/).innerText();
  const [npx, name, ...args] = command.split(' ');
  expect([npx, name]).toEqual(['npx', 'polyglot-bridge@latest']);
  expect(args).toEqual(['install', '--extension-id', polyglot.id]);
  await computer.bridge(...args);

  // The page notices without a click.
  await expect(page.getByRole('heading', { name: 'Choose a tool' })).toBeVisible();
  await page.getByLabel('Translate into').selectOption('tr');
  await page.getByRole('button', { name: 'Use Claude Code' }).click();

  await expect(page.getByRole('heading', { name: 'You’re ready to translate' })).toBeVisible();
  await expect(page.getByText('Hello, how are you today?').first()).toBeVisible();
  await expect(page.getByText('Alt+Shift+Y')).toBeVisible();
  await page.getByRole('button', { name: 'Finish setup' }).click();

  await expect(page.getByRole('heading', { name: 'Polyglot settings' })).toBeVisible();
  const { preferences } = await polyglot.storage();
  expect(preferences).toMatchObject({ defaultProvider: 'claude-cli', defaultTargetLang: 'tr' });
});

test.describe('the build as it ships', () => {
  test.use({ extension: SHIPPED });

  test('asks before it may reach programs on the computer', async ({ polyglot }) => {
    const page = polyglot.welcome;
    await page.getByRole('button', { name: 'Use a tool on this computer' }).click();
    await expect(page.getByRole('button', { name: 'Allow connection' })).toBeVisible();
    expect(await page.evaluate(() => chrome.permissions.getAll())).toMatchObject({
      permissions: expect.not.arrayContaining(['nativeMessaging'])
    });
  });
});
