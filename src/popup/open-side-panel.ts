import { browserAPI, runtime, supportsSidebarAction } from '@/shared/browser-api';
import { errorMessage, reportError } from '@/shared/logger';
import type { ExtensionMessage, OpenSidePanelPayload } from '@/shared/types';

/**
 * Must be called straight from the click handler: browsers open the panel only
 * while they are still handling a user's action.
 */
export async function openSidePanel(windowId: number | undefined): Promise<boolean> {
  try {
    if (supportsSidebarAction()) {
      // Firefox does not count a message to the worker as part of the click.
      const host = browserAPI as unknown as { sidebarAction: { open: () => Promise<void> } };
      await host.sidebarAction.open();
      return true;
    }
    const answer = await runtime.sendMessage<{ success?: boolean } | undefined>({
      type: 'OPEN_SIDE_PANEL',
      payload: { windowId }
    } satisfies ExtensionMessage<OpenSidePanelPayload>);
    return Boolean(answer?.success);
  } catch (error) {
    reportError('open side panel', errorMessage(error));
    return false;
  }
}
