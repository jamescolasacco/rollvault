import type { CSSProperties, ReactNode } from "react";
import { MAX_STAGGER_INDEX } from "@/lib/motion";

// Keep the server-rendered page visible even if hydration is delayed or
// interrupted. CSS handles the short entrance and reduced-motion preference.
export function Reveal({
  children,
  index = 0,
  delay = 0,
  step = 0.04,
  className,
}: {
  children: ReactNode;
  index?: number;
  delay?: number;
  step?: number;
  className?: string;
}) {
  const stagger = Math.min(index, MAX_STAGGER_INDEX) * step;
  const style: CSSProperties = { animationDelay: `${Math.min(delay + stagger, 0.24)}s` };
  return <div data-reveal="" style={style} className={className}>{children}</div>;
}
