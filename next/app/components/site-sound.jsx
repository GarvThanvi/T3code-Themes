'use client';

import { VolumeHighIcon, VolumeOffIcon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { EASE_OUT, SPRING_PRESS, SPRING_SWAP } from '@/lib/ease';
import { button } from '../lib/cn';
import { Icon } from './glyph';

// cues from the portfolio's Sensory UI soft pack at 0.32 volume, plus beUI's two copy ticks
const storageKey = 't3-themes-sound';
const SoundContext = createContext(null);
const controls = 'button, a[href], summary, input:is([type="button"], [type="submit"], [type="checkbox"], [type="file"], [type="radio"]), [data-sound]';

function getCue(target) {
  const control = target?.closest?.(controls);
  if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
  const cue = control.dataset.sound;
  if (cue) return cue === 'off' ? undefined : cue;
  if (control.matches('a[download], button[type="submit"], input[type="submit"]')) return 'confirm';
  if (control.matches('a[href]')) return 'forward';
  if (control.matches('[role="tab"], [aria-pressed]')) return 'tab';
  if (control.matches('[role="switch"], input:is([type="checkbox"], [type="radio"])')) return 'toggle';
  if (control.matches('[aria-expanded]')) return control.getAttribute('aria-expanded') === 'true' ? 'close' : 'open';
  return 'tap';
}

export function SiteSoundProvider({ children }) {
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const output = useRef({ context: null, buffers: new Map(), active: null, request: 0 });

  useEffect(() => {
    try {
      mutedRef.current = localStorage.getItem(storageKey) === 'off';
      setMuted(mutedRef.current);
    } catch {}
  }, []);

  const prepare = useCallback(() => {
    if (mutedRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const state = output.current;
      if (!state.context || state.context.state === 'closed') {
        state.context = new AudioContext();
        state.buffers.clear();
      }
      // browsers can ask for a click before they'll play anything, so wake audio before we await the clipboard
      if (state.context.state !== 'running') void state.context.resume().catch(() => {});
      return state.context;
    } catch {}
  }, []);

  const play = useCallback(async cue => {
    const context = prepare();
    if (!context) return;
    const state = output.current;
    const request = ++state.request;
    try {
      // one sound at a time - a fast click should take over from the previous one
      state.active?.stop();
      let buffer = state.buffers.get(cue);
      if (!buffer) {
        buffer = fetch('/sounds/' + cue + '.flac')
          .then(response => {
            if (!response.ok) throw new Error('Sound unavailable');
            return response.arrayBuffer();
          })
          .then(data => context.decodeAudioData(data))
          .catch(error => {
            state.buffers.delete(cue);
            throw error;
          });
        state.buffers.set(cue, buffer);
      }
      const decoded = await buffer;
      if (request !== state.request || mutedRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const source = context.createBufferSource();
      source.buffer = decoded;
      source.connect(context.destination);
      state.active = source;
      source.onended = () => {
        source.disconnect();
        if (state.active === source) state.active = null;
      };
      source.start();
    } catch {}
  }, [prepare]);

  const toggle = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    try { localStorage.setItem(storageKey, next ? 'off' : 'on'); } catch {}
    if (next) {
      output.current.request++;
      output.current.active?.stop();
    } else {
      void play('toggle');
    }
  }, [play]);

  const listen = useCallback(doc => {
    // same setup as the portfolio - one click listener, and data-sound when a control needs its own cue
    const onClick = event => {
      if (!event.isTrusted) return;
      const cue = getCue(event.target);
      if (cue) void play(cue);
    };
    doc.addEventListener('click', onClick, true);
    return () => doc.removeEventListener('click', onClick, true);
  }, [play]);

  useEffect(() => listen(document), [listen]);
  useEffect(() => {
    const state = output.current;
    return () => {
      state.request++;
      if (state.context && state.context.state !== 'closed') void state.context.close().catch(() => {});
    };
  }, []);

  const value = useMemo(() => ({ muted, toggle, play, prepare, listen }), [muted, toggle, play, prepare, listen]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSiteSound() {
  return useContext(SoundContext);
}

export function SoundToggle() {
  const { muted, toggle } = useSiteSound();
  const reduce = useReducedMotion();
  const pose = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.65, filter: 'blur(3px)' };
  return (
    <motion.button type="button" onClick={toggle} data-sound="off"
      aria-label="Mute sounds" aria-pressed={muted} title={muted ? 'Unmute sounds' : 'Mute sounds'}
      whileTap={reduce ? undefined : { scale: 0.93 }} transition={SPRING_PRESS}
      className={button({ size: 'icon', className: 'rounded-full motion-reduce:active:scale-100 aria-pressed:bg-surface-2 aria-pressed:text-muted' })}>
      <span className="relative size-[17px]" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.span key={muted ? 'muted' : 'sound'} className="absolute inset-0"
            initial={pose} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ ...pose, transition: { duration: 0.12, ease: EASE_OUT } }}
            transition={{ ...SPRING_SWAP, opacity: { duration: 0.12, ease: EASE_OUT } }}>
            <Icon icon={muted ? VolumeOffIcon : VolumeHighIcon} size={17} />
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
