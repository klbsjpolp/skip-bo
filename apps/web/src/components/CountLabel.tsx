import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface CountLabelProps extends HTMLAttributes<HTMLHeadingElement> {
  label: string;
  count: number;
  /** Widest count this label can show; its length is reserved up front. */
  maxDigits: number;
}

/**
 * Vertical pile label with a live count, e.g. "Retrait (12)".
 *
 * Its length along the pile is reserved for `maxDigits` digits, so a count
 * gaining a digit (9 → 10 in the Retrait, 100 → 99 in the Pioche) never
 * resizes the label. On narrow screens the label is longer than the card it
 * names, so it — not the card — sets the row height, and a resize pushed the
 * whole board down.
 */
export function CountLabel({ label, count, maxDigits, className, ...props }: CountLabelProps) {
  return (
    <h2 className={cn('vertical-text', className)} {...props}>
      <span className="count-label" data-reserve={`${label} (${'0'.repeat(Math.max(1, maxDigits))})`}>
        <span>
          {label} ({count})
        </span>
      </span>
    </h2>
  );
}
