'use client';

import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { SharedLayoutBg } from '@/components/motion/shared-layout-bg';
import { Icon } from './glyph';
import { cn } from '../lib/cn';

const panelSpring = { type: 'spring', stiffness: 520, damping: 38, mass: 0.6 };

/**
 * A select whose highlight glides between options (the shared layout
 * background from romeiro.dev). `options` is a list of { value, label, icon? };
 * an entry with `group` and `options` starts a labelled group.
 */
export function GlideSelect({ value, onChange, options, label, disabled, size = 'md', align = 'start', className, triggerClassName }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const id = useId();
  const reduce = useReducedMotion();
  const groups = options.some(option => option.options) ? options : [{ options }];
  const flat = groups.flatMap(group => group.options);
  const selected = flat.find(option => option.value === value) || flat[0];

  useEffect(() => {
    if (!open) return;
    const close = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    // Focus the chosen option so arrow keys start from it.
    requestAnimationFrame(() => list.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true }));
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  function choose(next) {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
    if (next !== value) onChange(next);
  }

  function onListKey(event) {
    const items = [...list.current.querySelectorAll('[role="option"]')];
    const at = items.indexOf(document.activeElement);
    const move = step => { event.preventDefault(); items[(at + step + items.length) % items.length]?.focus(); };
    if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Home') { event.preventDefault(); items[0]?.focus(); }
    else if (event.key === 'End') { event.preventDefault(); items.at(-1)?.focus(); }
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    else if (event.key === 'Tab') setOpen(false);
  }

  return (
    <div ref={root} className={cn('glide-select relative inline-flex min-w-0', className)}>
      <button ref={trigger} type="button" disabled={disabled} data-value={selected?.value} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={label}
        onClick={() => setOpen(current => !current)}
        onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true); } }}
        className={cn('group/glide inline-flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 text-ink outline-none',
          'transition-[border-color,background-color,transform] duration-150 ease-out-strong hover:border-line-strong focus-visible:border-accent active:scale-[.98] disabled:opacity-50',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-[13px]', triggerClassName)}>
        <span className="flex min-w-0 items-center gap-2 truncate">{selected?.icon}{selected?.label}</span>
        <Icon icon={ArrowDown01Icon} size={14} aria-hidden="true" className={cn('shrink-0 text-muted transition-transform duration-200 ease-out-strong', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div ref={list} id={id} role="listbox" aria-label={label} onKeyDown={onListKey}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97, transition: { duration: 0.12 } }}
            transition={panelSpring}
            className={cn('absolute top-[calc(100%+6px)] z-50 grid max-h-[min(360px,60vh)] min-w-full gap-1 overflow-auto rounded-xl border border-line-strong bg-surface p-1 shadow-[0_18px_40px_-12px_#000a]',
              align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left')}>
            {groups.map((group, index) => (
              <div key={group.group || index} role={group.group ? 'group' : undefined} aria-label={group.group}>
                {group.group && <p className="px-2.5 pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{group.group}</p>}
                <SharedLayoutBg inset={0} className="gap-0.5" pillClassName="rounded-lg bg-surface-2">
                  {group.options.map(option => {
                    const active = option.value === selected?.value;
                    return (
                      <div key={option.value}>
                        <button type="button" role="option" data-value={option.value} aria-selected={active} tabIndex={-1} onClick={() => choose(option.value)}
                          className={cn('flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-left text-[13px] outline-none transition-colors',
                            active ? 'text-ink' : 'text-ink-2 hover:text-ink focus-visible:text-ink')}>
                          {option.icon}
                          <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          <Icon icon={Tick02Icon} size={14} aria-hidden="true" className={cn('shrink-0 text-ink transition-opacity', active ? 'opacity-100' : 'opacity-0')} />
                        </button>
                      </div>
                    );
                  })}
                </SharedLayoutBg>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
