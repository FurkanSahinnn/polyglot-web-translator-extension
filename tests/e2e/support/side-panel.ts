import type { BrowserContext, CDPSession } from '@playwright/test';

/** Chrome's real side panel. Playwright does not list it, but the debugger does. */
export async function openSidePanel(context: BrowserContext): Promise<{ text(): Promise<string> }> {
  const session = await context.newCDPSession(context.pages()[0]);
  const targetId = await findTarget(session);
  const { sessionId } = await session.send('Target.attachToTarget', { targetId });

  let lastId = 0;
  const waiting = new Map<number, (value: string) => void>();
  session.on('Target.receivedMessageFromTarget', (event) => {
    const { id, result } = JSON.parse(event.message);
    waiting.get(id)?.(result?.result?.value ?? '');
  });

  return {
    text: () =>
      new Promise((resolve, reject) => {
        const id = ++lastId;
        waiting.set(id, resolve);
        const params = { expression: 'document.body.innerText' };
        const message = JSON.stringify({ id, method: 'Runtime.evaluate', params });
        session.send('Target.sendMessageToTarget', { sessionId, message }).catch(reject);
      })
  };
}

async function findTarget(session: CDPSession): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const { targetInfos } = await session.send('Target.getTargets');
    const panel = targetInfos.find(({ url }) => url.includes('/sidepanel/'));
    if (panel) return panel.targetId;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The side panel did not open.');
}
