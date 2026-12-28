import { SENTENCE, expect, selectParagraph, test, type Polyglot } from './support/fixtures';

const KEY = 'AIzaTestKeyThatIsLongEnough';
const TRANSLATION = 'Hızlı kahverengi tilki tembel köpeğin üzerinden atlar.';

/** Answers like Google. Returns the requests that carried a text. */
async function fakeGemini({ context }: Polyglot): Promise<{ url: string; key?: string }[]> {
  const translations: { url: string; key?: string }[] = [];
  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const request = route.request();
    const key = (await request.allHeaders())['x-goog-api-key'];
    if (key !== KEY) {
      return route.fulfill({ status: 400, json: { error: { message: 'bad key', details: [{ reason: 'API_KEY_INVALID' }] } } });
    }
    if (request.method() === 'GET') {
      const model = (name: string) => ({ name: `models/${name}`, displayName: name, supportedGenerationMethods: ['generateContent'] });
      return route.fulfill({ json: { models: [model('gemini-9-flash'), model('gemini-9-pro')] } });
    }
    translations.push({ url: request.url(), key });
    const event = (text: string, finishReason?: string) =>
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason }] })}\n\n`;
    const [start, end] = [TRANSLATION.slice(0, 20), TRANSLATION.slice(20)];
    return route.fulfill({ contentType: 'text/event-stream', body: event(start) + event(end, 'STOP') });
  });
  return translations;
}

test('first run with an API key, then a translation on a page', async ({ polyglot, computer }) => {
  const requests = await fakeGemini(polyglot);
  const page = polyglot.welcome;
  await page.getByRole('button', { name: 'Use an API key' }).click();
  await page.getByRole('button', { name: /Google Gemini/ }).click();
  await page.getByRole('button', { name: 'Turkish' }).click();

  await page.getByLabel('API key').fill('AIzaSomebodyElsesKey123');
  await expect(page.getByText('Google Gemini rejected the API key')).toBeVisible();
  await page.getByLabel('API key').fill(KEY);
  await expect(page.getByRole('heading', { name: 'You’re ready to translate' })).toBeVisible();
  await expect(page.getByText(TRANSLATION)).toBeVisible();

  const { page: site, overlay } = await polyglot.visit();
  await selectParagraph(site);
  await expect.poll(() => overlay.hasTrigger()).toBe(true);
  await overlay.clickTrigger();
  await expect.poll(() => overlay.cardText()).toContain(TRANSLATION);

  expect(requests.length).toBe(2);
  expect(requests[1].url).toContain('/gemini-9-flash:streamGenerateContent');
  expect((await polyglot.storage()).history).toMatchObject([{ originalText: SENTENCE, translation: TRANSLATION }]);
  expect(computer.calls('claude')).toEqual([]);
});

test('changing settings in several places loses nothing', async ({ polyglot, computer }) => {
  await fakeGemini(polyglot);
  await computer.installBridge(polyglot.id);
  await polyglot.worker.evaluate((key) => chrome.storage.local.set({ apiKeys: { gemini: key } }), KEY);

  const page = polyglot.welcome;
  await page.reload();
  const row = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('button', { name }) });
  await expect(row('Google Gemini')).toContainText('Ready');
  const gemini = row('Google Gemini');
  await gemini.getByRole('radio', { name: 'I choose' }).click();
  await gemini.getByLabel('Model', { exact: true }).selectOption('gemini-9-pro');

  await row('Codex').getByRole('button').first().click();
  await expect(row('Codex').getByRole('option', { name: 'GPT B' })).toBeAttached();
  await row('Codex').getByLabel('Model').selectOption('gpt-b');

  const popup = await polyglot.open('popup');
  await popup.getByLabel('Translate into').selectOption('de');
  await page.getByRole('button', { name: 'Preferences' }).click();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.getByRole('switch', { name: 'Button next to selected text' }).click();
  await popup.getByLabel('Provider', { exact: true }).selectOption('codex-cli');
  await page.getByLabel('Language of Polyglot').selectOption('tr');
  await expect(page.getByRole('heading', { name: 'Polyglot ayarları' })).toBeVisible();

  await expect
    .poll(async () => (await polyglot.storage()).preferences)
    .toMatchObject({
      selectedModels: { gemini: 'gemini-9-pro', 'codex-cli': 'gpt-b' },
      modelSelection: { gemini: 'manual' },
      defaultProvider: 'codex-cli',
      defaultTargetLang: 'de',
      theme: 'dark',
      language: 'tr',
      enableFloatingButton: false
    });
  expect((await polyglot.storage()).apiKeys).toEqual({ gemini: KEY });

  // The chosen model is the one that is used.
  await popup.getByRole('textbox').fill(SENTENCE);
  await popup.getByRole('button', { name: /^Çevir/ }).click();
  await expect(popup.getByRole('article')).toContainText('gpt-b');
});
