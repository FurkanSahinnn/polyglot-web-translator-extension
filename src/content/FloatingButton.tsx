/**
 * Floating Button Component
 * A small button that appears near selected text to trigger translation
 */

interface FloatingButtonProps {
  position: { x: number; y: number };
  onClick: () => void;
}

export default function FloatingButton({ position, onClick }: FloatingButtonProps) {
  return (
    <button
      id="ai-translator-floating-btn"
      onClick={onClick}
      style={{
        position: 'fixed',
        top: `${position.y}px`,
        left: `${position.x}px`,
        zIndex: 2147483646
      }}
      className="floating-button"
      title="Translate with AI"
    >
      <svg
        className="w-4 h-4 text-white"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
        />
      </svg>
    </button>
  );
}
