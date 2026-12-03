import { useLayoutEffect, useRef } from 'react';
import { computeFitScale } from '@/lib/fitScale';

/**
 * The turn-state prompt between the construction piles and the local seat. It
 * must never wrap: a second line pushes the player area down and back up on
 * every message change. Long messages (wide uppercase theme fonts, narrow
 * phones) are shrunk with a transform instead of a smaller font size, so the
 * line height — and therefore the board layout — stays put.
 */
export const GameStatusMessage = ({ text }: { text: string }) => {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const label = labelRef.current;
    if (!container || !label) return;

    const fit = () => {
      const scale = computeFitScale(container.clientWidth, label.offsetWidth);
      label.style.transform = scale < 1 ? `scale(${scale})` : '';
    };

    fit();
    if (typeof ResizeObserver === 'undefined') return;

    // Observing the label too catches late web fonts and theme switches.
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    observer.observe(label);
    return () => observer.disconnect();
  }, [text]);

  return (
    <h1 ref={containerRef} className="my-4 lg:my-6" data-testid="game-message">
      {/* An overflowing line starts at the left edge whatever the theme's
          text-align, so scaling from the left lands exactly in the box. */}
      <span ref={labelRef} className="inline-block origin-left whitespace-nowrap">
        {text}
      </span>
    </h1>
  );
};
