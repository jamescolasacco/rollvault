import type { Transition, Variants } from "framer-motion";

/**
 * Shared motion vocabulary.
 *
 * Everything animated in RollVault pulls from here rather than inventing its
 * own timing, so the whole app decelerates the same way. Durations mirror the
 * --dur-* tokens in globals.css.
 *
 * Note on reduced motion: MotionConfig is mounted with reducedMotion="user"
 * in app/providers.tsx, so Framer Motion neutralises transforms/opacity for
 * users who ask for it. Nothing here needs to check the preference itself.
 */

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

export const DUR = {
  instant: 0.08,
  fast: 0.14,
  base: 0.22,
  slow: 0.38,
  slower: 0.62,
} as const;

/** Default for anything entering or leaving. */
export const transition: Transition = {
  duration: DUR.base,
  ease: EASE_OUT,
};

export const fastTransition: Transition = {
  duration: DUR.fast,
  ease: EASE_OUT,
};

/** For things the user is directly manipulating — drags, lightbox zoom. */
export const spring: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 38,
  mass: 0.8,
};

/** Softer spring for larger surfaces (dialogs, panels). */
export const softSpring: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 30,
  mass: 0.9,
};

/** Standard entrance: rise and fade. */
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition },
  exit: { opacity: 0, y: 6, transition: fastTransition },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition },
  exit: { opacity: 0, transition: fastTransition },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: softSpring },
  exit: { opacity: 0, scale: 0.98, transition: fastTransition },
};

/**
 * Stagger container. Children should use `riseIn`.
 *
 * `staggerChildren` is kept small and capped by callers via slicing — a 36
 * frame roll staggered at 60ms would take over two seconds to finish
 * appearing, which reads as the page being slow rather than as choreography.
 */
export const stagger = (step = 0.04, delay = 0): Variants => ({
  hidden: {},
  visible: {
    transition: { staggerChildren: step, delayChildren: delay },
  },
});

/** Cap stagger index so long lists don't animate in for several seconds. */
export const MAX_STAGGER_INDEX = 12;

export function staggerDelay(index: number, step = 0.04) {
  return Math.min(index, MAX_STAGGER_INDEX) * step;
}
