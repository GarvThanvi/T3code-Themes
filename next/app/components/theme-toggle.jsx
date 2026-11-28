'use client';

import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { button } from '../lib/cn';

export const modeKey = 't3-themes-site-mode';

// Runs before the first paint so the page never flashes the wrong appearance.
export const appearanceScript = `try{var s=localStorage.getItem('${modeKey}');document.documentElement.dataset.appearance=s==='light'||s==='dark'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}`;

function readAppearance() {
  return document.documentElement.dataset.appearance === 'light' ? 'light' : 'dark';
}

/**
 * The circle reveal follows Skiper UI's theme toggle (skiper-ui.com, skiper26):
 * a View Transition whose new snapshot is clipped to a circle growing out of
 * the button. Browsers without View Transitions switch instantly.
 */
export function ThemeToggle() {
  const [appearance, setAppearance] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    setAppearance(readAppearance());
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      let saved = null;
      try { saved = localStorage.getItem(modeKey); } catch {}
      if (saved) return;
      document.documentElement.dataset.appearance = preference.matches ? 'dark' : 'light';
      setAppearance(readAppearance());
    };
    preference.addEventListener('change', follow);
    return () => preference.removeEventListener('change', follow);
  }, []);

  function apply(next) {
    document.documentElement.dataset.appearance = next;
    setAppearance(next);
    try { localStorage.setItem(modeKey, next); } catch {}
  }

  function toggle() {
    const next = readAppearance() === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) return apply(next);
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    root.style.setProperty('--reveal-x', x + 'px');
    root.style.setProperty('--reveal-y', y + 'px');
    root.style.setProperty('--reveal-r', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    root.dataset.themeTransition = '';
    const transition = document.startViewTransition(() => flushSync(() => apply(next)));
    transition.finished.finally(() => delete root.dataset.themeTransition);
  }

  const dark = appearance !== 'light';
  return (
    <button ref={ref} type="button" onClick={toggle}
      aria-label={dark ? 'Switch to light appearance' : 'Switch to dark appearance'}
      title={dark ? 'Light appearance' : 'Dark appearance'}
      className={button({ variant: 'secondary', size: 'icon', className: 'relative overflow-hidden rounded-full' })}>
      <AnimatePresence initial={false} mode="popLayout">
        {appearance && (
          <motion.span key={dark ? 'moon' : 'sun'} className="grid place-items-center"
            initial={{ opacity: 0, scale: 0.6, rotate: -60, filter: 'blur(3px)' }}
            animate={{ opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.6, rotate: 60, filter: 'blur(3px)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
            {dark ? <Moon size={16} strokeWidth={1.8} aria-hidden="true" /> : <Sun size={16} strokeWidth={1.8} aria-hidden="true" />}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
