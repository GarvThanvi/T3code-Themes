'use client';

import { motion } from 'motion/react';

const ease = [0.23, 1, 0.32, 1];
const group = (stagger, delay) => ({ hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: delay } } });
const item = {
  hidden: { opacity: 0, y: 16, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.7, ease } },
};

/** Reveals its RevealItem children one after another, blurred in, as the group scrolls into view. */
export function Reveal({ as = 'div', stagger = 0.08, delay = 0, children, ...props }) {
  const Component = motion[as];
  return (
    <Component initial="hidden" whileInView="show" viewport={{ once: true, margin: '0px 0px -12% 0px' }} variants={group(stagger, delay)} {...props}>
      {children}
    </Component>
  );
}

export function RevealItem({ as = 'div', children, ...props }) {
  const Component = motion[as];
  return <Component variants={item} {...props}>{children}</Component>;
}
