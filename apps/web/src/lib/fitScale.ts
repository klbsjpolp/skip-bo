/**
 * Scale factor that makes content of `contentWidth` fit within `availableWidth`.
 * Never enlarges, and stays at 1 while nothing is measurable (hidden element,
 * jsdom). Rounded down so the result cannot overflow by a fraction of a pixel.
 */
export const computeFitScale = (availableWidth: number, contentWidth: number): number => {
  if (availableWidth <= 0 || contentWidth <= availableWidth) return 1;
  return Math.floor((availableWidth / contentWidth) * 1000) / 1000;
};
