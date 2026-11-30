// Shared Framer Motion variants used across pages and atoms.

export const pageVariants = {
  initial: { opacity: 0, y: 12 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
}

export const listStagger = {
  enter: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
}

export const itemFadeUp = {
  initial: { opacity: 0, y: 10 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 260, damping: 24 },
  },
}

export const springPop = { type: 'spring', stiffness: 380, damping: 22 }

export const cardHover = {
  rest: { y: 0, boxShadow: '0 6px 24px -8px rgba(11,37,69,.10)' },
  hover: {
    y: -2,
    boxShadow: '0 12px 32px -12px rgba(11,37,69,.18)',
    transition: { type: 'spring', stiffness: 320, damping: 22 },
  },
}

export const fadeIn = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
}
