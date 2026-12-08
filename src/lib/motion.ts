export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const contentTransition = { duration: 0.24, ease: EASE_OUT };

export const springSnappy = { type: "spring" as const, stiffness: 520, damping: 36, mass: 0.8 };

export const springGentle = { type: "spring" as const, stiffness: 260, damping: 30 };

export const viewEnter = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: contentTransition,
};

export const popoverMotion = {
  initial: { opacity: 0, scale: 0.97, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.12 } },
  transition: { duration: 0.16, ease: EASE_OUT },
};

export function stepVariants(direction: 1 | -1) {
  return {
    initial: { opacity: 0, x: direction * 14 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: direction * -14 },
    transition: contentTransition,
  };
}
