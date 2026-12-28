import { openSidePanel } from './support/side-panel';
import { SENTENCE, expect, selectParagraph, test, type Polyglot } from './support/fixtures';

test.beforeEach(({ ready }) => ready);

async function translateOnPage(polyglot: Polyglot) {
  const { page, overlay } = await polyglot.visit();
  await selectParagraph(page);
  await expect.poll(() => overlay.hasTrigger()).toBe(true);
  await overlay.clickTrigger();
  return overlay;
}

test('the popup translates, and Cancel stops it', async ({ polyglot, computer }) => {
  const popup = await polyglot.open('popup');
  await popup.getByRole('textbox', { name: 'Text to translate' }).fill(SENTENCE);
  await popup.keyboard.press('Control+Enter');
  await expect(popup.getByRole('article')).toContainText(SENTENCE);
  await expect(popup.getByRole('article')).toContainText('Claude Code');

  computer.setMode('claude', 'slow');
  await popup.getByRole('button', { name: /^Translate/ }).click();
  await expect(popup.getByText('Claude Code is translating…').first()).toBeVisible();
  await popup.getByRole('button', { name: 'Cancel' }).click();
  await expect(popup.getByRole('button', { name: /^Translate/ })).toBeVisible();
});

test('the side panel shows what is translated on a page', async ({ polyglot }) => {
  await polyglot.preferences({ displayMode: 'sidepanel' });
  const { page, overlay } = await polyglot.visit();
  const popup = await polyglot.open('popup');
  await popup.getByRole('button', { name: 'History and side panel' }).click();
  const panel = await openSidePanel(polyglot.context);
  await expect.poll(() => panel.text()).toContain('Your translation appears here');

  await page.bringToFront();
  await selectParagraph(page);
  await expect.poll(() => overlay.hasTrigger()).toBe(true);
  await overlay.clickTrigger();
  await expect.poll(() => panel.text()).toContain('between the markers');
  expect(await panel.text()).toContain(SENTENCE);
  expect(await overlay.cardText()).toBeNull();
});

test('with history off, nothing is saved', async ({ polyglot }) => {
  const options = await polyglot.open('options', '#preferences');
  await options.getByRole('switch', { name: 'Save translation history' }).click();
  await expect
    .poll(async () => (await polyglot.storage()).preferences?.saveHistory)
    .toBe(false);

  const overlay = await translateOnPage(polyglot);
  await expect.poll(() => overlay.cardText()).toContain('Claude Code · claude-haiku');
  const stored = JSON.stringify(await polyglot.storage());
  expect(stored).not.toContain(SENTENCE);
});
