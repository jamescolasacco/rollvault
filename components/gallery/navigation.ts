/** Hash links use one-based frame numbers. Ignore other anchors or stale links. */
export function linkedFrame(hash: string, count: number) {
  const match = /^#frame-([1-9]\d*)$/.exec(hash);
  const index = match ? Number(match[1]) - 1 : -1;
  return index >= 0 && index < count ? index : null;
}

/** A deliberate horizontal drag or a short flick. Ignore taps and vertical drags. */
export function swipeStep(offset: { x: number; y: number }, velocityX: number) {
  const distance = Math.abs(offset.x);
  if (distance <= Math.abs(offset.y) || distance < 12) return 0;
  if (distance >= 80) return -Math.sign(offset.x);
  return Math.abs(velocityX) >= 400 ? -Math.sign(velocityX) : 0;
}

/** Limit panning to the overhang on each side of a centred photo. */
export function panLimit(image: number, viewport: number, zoom: number) {
  return Math.max(0, (image * zoom - viewport) / 2);
}
