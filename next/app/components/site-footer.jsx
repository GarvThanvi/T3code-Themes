import Link from 'next/link';
import { AsciiField } from './ascii-field';
import { cn, container } from '../lib/cn';

const linkClass = 'text-muted transition-colors duration-150 hover:text-ink';

export function SiteFooter() {
  return (
    <footer className="site-footer relative mt-auto w-full overflow-hidden border-t border-line [body:has(.studio)_&]:hidden">
      <div className={cn(container, 'grid gap-10 pt-14 sm:grid-cols-[1fr_auto]')}>
        <div className="max-w-sm">
          <img src="/brand/mark.svg" alt="" width={36} height={36} className="size-9 rounded-[10px] shadow-[0_0_0_1px_var(--line)]" />
          <p className="mt-4 text-[15px] text-ink-2">Living themes for T3 Code. Preview them, tune them, drop the JSON in.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-14 gap-y-2.5 text-sm sm:grid-cols-[auto_auto]">
          <p className="col-span-full mb-1 font-mono text-[11px] uppercase tracking-[0.14em] text-faint sm:col-span-1">Gallery</p>
          <p className="mb-1 hidden font-mono text-[11px] uppercase tracking-[0.14em] text-faint sm:block">Project</p>
          <Link href="/" className={linkClass}>Collection</Link>
          <a href="https://github.com/wrestle-R/T3code-Themes" className={linkClass}>Source on GitHub</a>
          <Link href="/submit" className={linkClass}>Submit a theme</Link>
          <a href="https://github.com/wrestle-R/T3code-Themes/blob/main/CONTRIBUTING.md" className={linkClass}>Contributing</a>
        </div>
      </div>

      <div aria-hidden="true" className="relative mt-10 select-none">
        <AsciiField variant="tide" className="pointer-events-none absolute inset-x-0 bottom-0 block h-[62%] w-full [mask-image:linear-gradient(to_bottom,transparent,#000_35%)]" />
        <p className="pixel-word relative block whitespace-nowrap text-center text-[clamp(64px,19vw,300px)] leading-[0.85] tracking-[-0.06em] [word-spacing:-0.12em]">
          T3 themes
        </p>
      </div>

      <div className={cn(container, 'relative flex flex-col gap-2 border-t border-line py-5 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between')}>
        <p>
          Made by <a className="font-medium text-ink-2 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-ink" href="https://russel.is-a.dev">Russel</a>
        </p>
        <p className="inline-flex items-center gap-2 text-faint">
          Press <kbd className="grid h-5 min-w-5 place-items-center rounded-[5px] border border-line bg-surface-2 px-1 font-mono text-[11px] text-muted">D</kbd> to switch the lights
        </p>
      </div>
    </footer>
  );
}
