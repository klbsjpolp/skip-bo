import { useLayoutEffect, useRef } from 'react';
import { computeFitScale } from '@/lib/fitScale';
import { cn } from '@/lib/utils';

/**
 * The turn-state prompt between the construction piles and the local seat. It
 * must never wrap: a second line pushes the player area down and back up on
 * every message change. Long messages (wide uppercase theme fonts, narrow
 * phones) are shrunk with a transform instead of a smaller font size, so the
 * line height — and therefore the board layout — stays put.
 */
export const GameStatusMessage = ({ text, compact = false }: { text: string; compact?: boolean }) => {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    // Both refs are attached before any layout effect runs.
    const container = containerRef.current!;
    const label = labelRef.current!;

    const fit = () => {
      const scale = computeFitScale(container.clientWidth, label.offsetWidth);
      label.style.transform = scale < 1 ? `scale(${scale})` : '';
    };

    fit();
    // Observing the label too catches late web fonts and theme switches.
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    observer.observe(label);
    return () => observer.disconnect();
  }, [text]);

  return (
    // `compact` tightens the margins on tables of 3 or 4, where every row of a
    // phone screen is spoken for. A polite live region: a screen reader reads
    // each new status (whose turn it is, a win) without the player having to
    // come back to the heading. Mounted for the whole game, so every change
    // is announced.
    <h1
      ref={containerRef}
      className={cn(compact ? 'my-2 lg:my-4' : 'my-4 lg:my-6')}
      aria-live="polite"
      aria-atomic="true"
      data-testid="game-message"
    >
      {/* An overflowing line starts at the left edge whatever the theme's
          text-align, so scaling from the left lands exactly in the box. */}
      <span ref={labelRef} className="inline-block origin-left whitespace-nowrap">
        {text}
      </span>
    </h1>
  );
};
