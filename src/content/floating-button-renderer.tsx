/**
 * Floating Button Renderer
 * Handles rendering the floating button in Shadow DOM for content script isolation
 */

import ReactDOM from 'react-dom/client';
import FloatingButton from './FloatingButton';

// Global button state
let buttonContainer: HTMLDivElement | null = null;
let shadowRoot: ShadowRoot | null = null;
let reactRoot: ReactDOM.Root | null = null;

interface ButtonPosition {
  x: number;
  y: number;
}

/**
 * Initialize button container with Shadow DOM
 */
function initializeButtonContainer() {
  if (buttonContainer) return;

  // Create container
  buttonContainer = document.createElement('div');
  buttonContainer.id = 'ai-translator-floating-btn-root';

  // Attach Shadow DOM for style isolation
  shadowRoot = buttonContainer.attachShadow({ mode: 'open' });

  // Add styles to Shadow DOM
  const style = document.createElement('style');
  style.textContent = `
    /* Reset and base styles */
    *, ::before, ::after {
      box-sizing: border-box;
    }

    /* Floating button styles */
    .floating-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 6px;
      background: linear-gradient(135deg, #2563eb 0%, #9333ea 100%);
      border: none;
      border-radius: 8px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.4);
      transition: all 0.2s ease;
      animation: fadeInScale 0.15s ease-out;
    }

    .floating-button:hover {
      transform: scale(1.1);
      box-shadow: 0 6px 16px rgba(37, 99, 235, 0.5);
    }

    .floating-button:active {
      transform: scale(0.95);
    }

    .w-4 { width: 1rem; }
    .h-4 { height: 1rem; }
    .text-white { color: #fff; }

    @keyframes fadeInScale {
      from {
        opacity: 0;
        transform: scale(0.8);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }
  `;

  shadowRoot.appendChild(style);

  // Create React root container
  const reactContainer = document.createElement('div');
  shadowRoot.appendChild(reactContainer);

  // Create React root
  reactRoot = ReactDOM.createRoot(reactContainer);

  // Append to body
  document.body.appendChild(buttonContainer);
}

/**
 * Calculate button position near selection
 */
function calculateButtonPosition(selection: Selection): ButtonPosition {
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();

  // Position button to the right of selection end, slightly above
  let x = rect.right + 8;
  let y = rect.top - 8;

  // Keep within viewport
  const buttonSize = 32;
  const padding = 10;

  // Adjust if too close to right edge
  if (x + buttonSize + padding > window.innerWidth) {
    x = rect.left - buttonSize - 8;
  }

  // Adjust if too close to top
  if (y < padding) {
    y = rect.bottom + 8;
  }

  // Ensure minimum bounds
  x = Math.max(padding, x);
  y = Math.max(padding, y);

  return { x, y };
}

/**
 * Show floating button near selection
 */
export function showFloatingButton(onClick: () => void) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;

  const position = calculateButtonPosition(selection);

  initializeButtonContainer();

  if (reactRoot) {
    reactRoot.render(
      <FloatingButton
        position={position}
        onClick={() => {
          hideFloatingButton();
          onClick();
        }}
      />
    );
  }
}

/**
 * Hide floating button
 */
export function hideFloatingButton() {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }

  if (buttonContainer && buttonContainer.parentNode) {
    buttonContainer.parentNode.removeChild(buttonContainer);
  }

  buttonContainer = null;
  shadowRoot = null;
}

/**
 * Check if button is currently shown
 */
export function isFloatingButtonShown(): boolean {
  return buttonContainer !== null && document.body.contains(buttonContainer);
}
