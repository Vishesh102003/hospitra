export const ease = {
  smooth:  [0.22, 1, 0.36, 1],
  snappy:  [0.32, 0.72, 0, 1],
  spring:  [0.43, 0.13, 0.23, 0.96],
  bounce:  [0.34, 1.56, 0.64, 1],
  inOut:   [0.4, 0, 0.2, 1],
  out:     [0, 0, 0.2, 1],
  elastic: [0.68, -0.55, 0.265, 1.55],
};

export const duration = {
  flash:  0.1,
  fast:   0.18,
  base:   0.30,
  medium: 0.52,
  slow:   0.75,
  page:   0.55,
  hero:   0.8,
};

export const spring = {
  soft:   { type: 'spring', stiffness: 120, damping: 20 },
  medium: { type: 'spring', stiffness: 210, damping: 22 },
  snappy: { type: 'spring', stiffness: 360, damping: 28 },
  bouncy: { type: 'spring', stiffness: 400, damping: 17 },
  gentle: { type: 'spring', stiffness: 80,  damping: 20 },
  card:   { type: 'spring', stiffness: 260, damping: 24 },
  wobbly: { type: 'spring', stiffness: 180, damping: 12 },
  stiff:  { type: 'spring', stiffness: 500, damping: 30 },
};

export const fadeUp = {
  hidden:  { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const fadeDown = {
  hidden:  { opacity: 0, y: -24 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const fadeIn = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.medium } },
};

export const scaleIn = {
  hidden:  { opacity: 0, scale: 0.90 },
  visible: { opacity: 1, scale: 1, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const scaleRotate = {
  hidden:  { opacity: 0, scale: 0.7, rotate: -10 },
  visible: { opacity: 1, scale: 1, rotate: 0, transition: { duration: duration.slow, ease: ease.bounce } },
};

export const slideLeft = {
  hidden:  { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const slideRight = {
  hidden:  { opacity: 0, x: -40 },
  visible: { opacity: 1, x: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const flipIn = {
  hidden:  { opacity: 0, rotateY: 90 },
  visible: { opacity: 1, rotateY: 0, transition: { duration: duration.slow, ease: ease.smooth } },
};

export const popIn = {
  hidden:  { opacity: 0, scale: 0.5 },
  visible: { opacity: 1, scale: 1, transition: { ...spring.bouncy } },
};

export const blurIn = {
  hidden:  { opacity: 0, filter: 'blur(10px)', y: 16 },
  visible: { opacity: 1, filter: 'blur(0px)', y: 0, transition: { duration: duration.medium, ease: ease.smooth } },
};

export const bounceIn = {
  hidden:  { opacity: 0, scale: 0, y: 20 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { ...spring.bouncy } },
};

export const stagger = (delay = 0.08) => ({
  hidden:  {},
  visible: { transition: { staggerChildren: delay } },
});

export const staggerUp = (delay = 0.08) => ({
  hidden:  {},
  visible: { transition: { staggerChildren: delay, delayChildren: 0.1 } },
});

export const curtain = {
  initial: { scaleY: 1, originY: 0 },
  animate: { scaleY: 0, originY: 0, transition: { duration: duration.page, ease: ease.smooth } },
};

export const pageContent = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: duration.medium, ease: ease.smooth, delay: 0.08 } },
  exit:    { opacity: 0, y: -10, transition: { duration: duration.fast, ease: ease.inOut } },
};

export const cardHover = {
  y: -6,
  scale: 1.015,
  transition: spring.card,
};

export const cardTap = {
  scale: 0.975,
  transition: { duration: duration.fast },
};

export const magneticGlow = {
  boxShadow: [
    '0 0 0px 0px rgba(13,148,136,0)',
    '0 0 32px 8px rgba(13,148,136,0.45)',
    '0 0 0px 0px rgba(13,148,136,0)',
  ],
  transition: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
};

export const float = (delay = 0) => ({
  y: [0, -12, 0],
  transition: { duration: 4, repeat: Infinity, ease: 'easeInOut', delay },
});

export const pulseGlow = {
  scale: [1, 1.05, 1],
  opacity: [0.9, 1, 0.9],
  transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
};

export const cursorBlink = {
  opacity: [1, 0, 1],
  transition: { duration: 1, repeat: Infinity },
};

export const wiggle = {
  rotate: [0, -3, 3, -3, 0],
  transition: { duration: 0.5, ease: 'easeInOut' },
};

export const drawLine = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: { pathLength: 1, opacity: 1, transition: { duration: 1.5, ease: ease.smooth } },
};
