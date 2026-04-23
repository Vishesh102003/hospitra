export const ease = {
  smooth:  [0.22, 1, 0.36, 1],
  snappy:  [0.32, 0.72, 0, 1],
  spring:  [0.43, 0.13, 0.23, 0.96],
  bounce:  [0.34, 1.56, 0.64, 1],
  inOut:   [0.4, 0, 0.2, 1],
};

export const duration = {
  fast: 0.18,
  base: 0.30,
  medium: 0.52,
  slow: 0.75,
  page: 0.55,
};

export const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.medium } },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const stagger = (delay = 0.08) => ({
  hidden: {},
  visible: { transition: { staggerChildren: delay } },
});

export const curtain = {
  initial: { scaleY: 1, originY: 0 },
  animate: { scaleY: 0, originY: 0, transition: { duration: duration.page, ease: ease.smooth } },
};

export const pageContent = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: duration.medium, ease: ease.smooth, delay: 0.08 } },
  exit: { opacity: 0, y: -10, transition: { duration: duration.fast, ease: ease.inOut } },
};
