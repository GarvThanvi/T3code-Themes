'use client';

import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import { Download04Icon, Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons';
import { Icon as Glyph } from './glyph';
import { motion } from 'motion/react';
import { useId } from 'react';
import { useSiteSound } from './site-sound';
import { button, cn } from '../lib/cn';

const appearances = [{ value: 'light', label: 'Light', glyph: Sun03Icon }, { value: 'dark', label: 'Dark', glyph: Moon02Icon }];
const thumbSpring = { type: 'spring', duration: 0.32, bounce: 0.15 };

export function AppearanceControl({ label, appearance, onChange, disabled, compact = false }) {
  const id = useId();
  return (
    <fieldset
      className={cn('mode-control relative m-0 flex min-w-0 rounded-[9px] border border-line bg-surface-2 p-0.5 disabled:opacity-55', compact && 'mode-compact')}
      disabled={disabled}
    >
      <legend className="sr-only">{label}</legend>
      {appearances.map(({ value, label: mode, glyph }) => {
        const checked = appearance === value;
        return (
          <label key={value} className="relative" title={compact ? mode + ' appearance' : undefined}>
            <input
              type="radio"
              name={id}
              value={value}
              aria-label={compact ? mode + ' site appearance' : undefined}
              checked={checked}
              onChange={() => onChange(value)}
              className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
            />
            {checked && (
              <motion.span layoutId={id} transition={thumbSpring} aria-hidden="true"
                className="absolute inset-0 rounded-[7px] border border-line bg-surface shadow-[0_1px_2px_#0000001f]" />
            )}
            <span className={cn(
              'relative flex items-center justify-center gap-1.5 rounded-[7px] text-xs font-medium text-muted transition-colors duration-150',
              'peer-hover:text-ink peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
              compact ? 'h-7 w-8 max-sm:h-9 max-sm:w-9' : 'h-8 min-w-16 px-2.5 max-sm:h-10',
            )}>
              <Glyph icon={glyph} size={14} strokeWidth={1.8} />{!compact && <span className="max-[500px]:sr-only">{mode}</span>}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

export function DownloadAction({ href, disabled, form }) {
  const content = <><Glyph icon={Download04Icon} size={16} aria-hidden="true" /> Download JSON</>;
  const className = button({ variant: 'primary', className: 'download max-[500px]:gap-1.5 max-[500px]:px-2.5 max-[500px]:text-[13px]' });
  return href ? (
    <a className={className} href={href} download>{content}</a>
  ) : (
    <button className={className} type="submit" form={form} disabled={disabled}>{content}</button>
  );
}

export function RangeField({ name, label, value, onChange, disabled, min = 0, max = 100, unit = '%' }) {
  const id = useId();
  const { play } = useSiteSound();
  return (
    <div className="range-field grid grid-cols-[1fr_auto] items-center pt-2 text-[13px]">
      <span id={id} className="inline-flex items-center gap-2 text-ink-2">{label}</span>
      <output aria-hidden="true" className="font-mono text-xs tabular-nums text-muted">{value}{unit}</output>
      <Slider.Root
        className="range relative col-span-full flex h-8 w-full cursor-pointer touch-none select-none items-center data-[disabled]:cursor-default data-[disabled]:opacity-50"
        min={min} max={max} value={[value]} disabled={disabled} onValueChange={([next]) => onChange(name, next)} onValueCommit={() => void play('subtle')}
      >
        <Slider.Track className="relative h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
          <Slider.Range className="absolute h-full rounded-full bg-ink" />
        </Slider.Track>
        <Slider.Thumb
          className="block size-4 rounded-full border border-line-strong bg-surface shadow-[0_1px_3px_#0000003d] transition-transform duration-150 ease-out-strong hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-labelledby={id} aria-valuetext={value + unit}
        />
      </Slider.Root>
    </div>
  );
}

export function SwitchField({ label, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="switch-field flex min-h-11 items-center justify-between gap-2 text-[13px] text-ink-2">
      <label htmlFor={id}>{label}</label>
      <Switch.Root
        className="switch group relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-line bg-surface-3 p-0.5 transition-colors duration-200 data-[state=checked]:border-transparent data-[state=checked]:bg-ink disabled:opacity-50"
        id={id} checked={checked} onCheckedChange={onChange} disabled={disabled}
      >
        <Switch.Thumb className="block size-[18px] rounded-full bg-surface shadow-[0_1px_2px_#0000003d] transition-transform duration-200 ease-out-strong data-[state=checked]:translate-x-4 data-[state=checked]:bg-bg" />
      </Switch.Root>
    </div>
  );
}
