'use client';

// adapted from beUI's MIT copy button (beui.dev/micro-interactions/copy-button)
import { Copy01Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { TextMorph } from '@/components/motion/text-morph';
import { EASE_OUT, SPRING_PRESS, SPRING_SWAP } from '@/lib/ease';
import { button } from '../lib/cn';
import { Icon } from './glyph';
import { useSiteSound } from './site-sound';

const fade = { duration: 0.12, ease: EASE_OUT };
const face = {
  enter: reduce => ({ opacity: 0, scale: reduce ? 1 : 0.5, filter: reduce ? 'blur(0px)' : 'blur(4px)' }),
  center: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  exit: reduce => ({ ...face.enter(reduce), transition: fade }),
};
const draw = { duration: 0.28, ease: EASE_OUT, delay: 0.06 };

export function CopyJson({ value, disabled }) {
  const reduce = Boolean(useReducedMotion());
  const { prepare, play } = useSiteSound();
  const [feedback, setFeedback] = useState(null);
  const attempt = useRef(0);
  const timer = useRef();
  const copied = feedback?.copied;

  useEffect(() => () => {
    attempt.current++;
    clearTimeout(timer.current);
  }, []);

  async function copy() {
    const id = ++attempt.current;
    prepare();
    let success = false;
    try {
      await navigator.clipboard.writeText(value());
      success = true;
    } catch {}
    if (id !== attempt.current) return;
    // only show the check once the JSON actually makes it to the clipboard
    clearTimeout(timer.current);
    setFeedback({ id, copied: success });
    if (success) {
      void play('copy');
      timer.current = setTimeout(() => setFeedback(null), 1600);
    }
  }

  return (
    <>
      <motion.button type="button" disabled={disabled} onClick={copy} data-sound="off"
        className={button({ className: 'rounded-full gap-1.5 duration-200 max-[500px]:px-2.5 max-[500px]:gap-1 max-[500px]:text-[12px] motion-reduce:active:scale-100 ' +
          (copied ? 'border-accent/30 bg-accent-soft text-ink hover:not-disabled:border-accent/30 hover:not-disabled:bg-accent-soft' : '') })}
        whileTap={reduce ? undefined : { scale: 0.95 }} transition={SPRING_PRESS}>
        <span aria-hidden="true" className="relative size-4 shrink-0">
          <AnimatePresence initial={false} custom={reduce}>
            <motion.span key={copied ? 'check' : 'copy'} custom={reduce} variants={face}
              initial="enter" animate="center" exit="exit" transition={{ ...SPRING_SWAP, opacity: fade }}
              className="absolute inset-0 inline-flex items-center justify-center">
              {copied ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round" className="size-4">
                  <motion.path d="M4.5 12.5l5 5L19.5 7" initial={{ pathLength: reduce ? 1 : 0 }}
                    animate={{ pathLength: 1 }} transition={reduce ? { duration: 0 } : draw} />
                </svg>
              ) : <Icon icon={Copy01Icon} size={15} />}
            </motion.span>
          </AnimatePresence>
        </span>
        <TextMorph>{copied ? 'Copied JSON' : 'Copy JSON'}</TextMorph>
      </motion.button>
      <span role="status" className="sr-only">
        {feedback && <span key={feedback.id}>{copied ? 'Copied JSON to the clipboard.' : 'Could not copy JSON. Try downloading it instead.'}</span>}
      </span>
    </>
  );
}
