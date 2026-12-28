/**
 * Copies text from a page we do not control. False when nothing was copied.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Missing on http:// pages, and a permissions policy can block it elsewhere.
    return copyWithCommand(text);
  }
}

/**
 * Supplies the text through the copy event rather than a temporary textarea:
 * that keeps the user's selection and never puts the text where the page can
 * read it.
 */
function copyWithCommand(text: string): boolean {
  let supplied = false;
  const supply = (event: ClipboardEvent) => {
    if (!event.isTrusted || !event.clipboardData) return;
    event.clipboardData.setData('text/plain', text);
    event.preventDefault();
    event.stopImmediatePropagation();
    supplied = true;
  };

  window.addEventListener('copy', supply, true);
  try {
    return document.execCommand('copy') && supplied;
  } catch {
    return false;
  } finally {
    window.removeEventListener('copy', supply, true);
  }
}
