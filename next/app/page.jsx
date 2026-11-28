import Link from 'next/link';
import { ArrowDown01Icon, ArrowRight02Icon, Cursor01Icon, Download04Icon, FileCodeIcon, PaintBoardIcon } from '@hugeicons/core-free-icons';
import { Icon } from './components/glyph';
import { getCatalog } from './lib/catalog';
import { ThemeGallery } from './components/theme-gallery';
import { NightPond } from './components/night-pond';
import { DitherGlow } from './components/dither-glow';
import { button, cn, container, eyebrow } from './lib/cn';

const steps = [
  { glyph: Download04Icon, title: 'Download', body: 'Grab the JSON for any theme, or tune it in the studio and download your version.' },
  { glyph: FileCodeIcon, title: 'Import', body: <>In T3 Code, open <b className="font-medium text-ink">Settings → Appearance</b> and choose <b className="font-medium text-ink">Import a file</b>.</> },
  { glyph: PaintBoardIcon, title: 'Apply', body: 'Open your JSON and pick the theme. Light and Dark both come along for the ride.' },
];

export default async function Collection() {
  const catalog = (await getCatalog()).filter(theme => theme.listed !== false);
  return (
    <main id="main">
      <section aria-labelledby="hero-title"
        className="relative isolate -mt-[var(--header-h)] min-h-[640px] overflow-hidden pt-[var(--header-h)] sm:min-h-[760px]">
        <NightPond horizon={0.66}
          className="absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,#000_62%,transparent_96%)]" />
        <div className={cn(container, 'pointer-events-none flex flex-col items-start pb-56 pt-14 sm:pb-64 sm:pt-24')}>
          <p className={cn(eyebrow, 'pointer-events-auto flex animate-rise items-center gap-2 rounded-full border border-line bg-surface/70 py-1 pl-2 pr-3 backdrop-blur-md')}>
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            {catalog.length} live themes
          </p>
          <h1 id="hero-title"
            className="mt-6 max-w-3xl animate-rise text-balance text-[44px] font-semibold leading-[0.98] tracking-[-0.045em] [animation-delay:60ms] sm:text-[64px] lg:text-[76px]">
            Themes that bring <span className="pixel-word">T3 Code</span> to life
          </h1>
          <p className="mt-5 max-w-xl animate-rise text-pretty text-base text-muted [animation-delay:120ms] sm:text-lg">
            Swimming koi, falling snow, roaming mobs. Preview every theme live, tune it in the studio, then drop the JSON into T3 Code.
          </p>
          <div className="pointer-events-auto mt-8 flex animate-rise flex-wrap items-center gap-3 [animation-delay:180ms]">
            <a href="#themes" className={button({ variant: 'primary', className: 'rounded-full pl-5 pr-4' })}>
              Browse themes <Icon icon={ArrowDown01Icon} size={16} aria-hidden="true" />
            </a>
            <Link href="/submit" className={button({ variant: 'secondary', className: 'rounded-full bg-surface/70 px-5 backdrop-blur-md' })}>
              Share yours
            </Link>
          </div>
        </div>
        <p className={cn(eyebrow, 'pointer-events-none absolute bottom-14 right-4 hidden items-center gap-1.5 normal-case tracking-normal text-faint sm:right-8 sm:flex')}>
          <Icon icon={Cursor01Icon} size={13} aria-hidden="true" /> click the pond
        </p>
      </section>

      <section id="themes" aria-labelledby="gallery-title" className={cn(container, 'relative -mt-10 pb-8')}>
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>01 · Collection</p>
            <h2 id="gallery-title" className="mt-2 text-[28px] font-semibold tracking-[-0.035em] sm:text-[32px]">Themes for T3 Code</h2>
          </div>
          <a href="#install" className="group inline-flex h-9 items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-ink">
            How to install <Icon icon={ArrowDown01Icon} size={14} aria-hidden="true" className="transition-transform duration-200 ease-out-strong group-hover:translate-y-0.5" />
          </a>
        </header>
        <ThemeGallery catalog={catalog} />
      </section>

      <section id="install" aria-labelledby="install-title" className={cn(container, 'py-16 sm:py-24')}>
        <p className={eyebrow}>02 · Install</p>
        <h2 id="install-title" className="mt-2 text-[28px] font-semibold tracking-[-0.035em] sm:text-[32px]">Install a theme</h2>
        <p className="mt-2 max-w-lg text-muted">Three steps and you’re swimming. Switch between Light and Dark any time in <b className="font-medium text-ink-2">Settings → Appearance</b>.</p>
        <ol className="mt-8 grid gap-3 md:grid-cols-3">
          {steps.map(({ glyph, title, body }, index) => (
            <li key={title} className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-[10px] border border-line bg-surface-2 text-ink-2 transition-transform duration-300 ease-out-strong group-hover:-rotate-6">
                  <Icon icon={glyph} size={17} />
                </span>
                <span className="font-mono text-xs text-faint">0{index + 1}</span>
              </div>
              <strong className="mt-5 block text-[15px] font-semibold tracking-[-0.01em]">{title}</strong>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{body}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="about" aria-labelledby="about-title" className={cn(container, 'pb-20 sm:pb-28')}>
        <div className="group relative isolate overflow-hidden rounded-3xl border border-line bg-surface p-8 shadow-card sm:p-12">
          <DitherGlow className="pointer-events-none absolute inset-0 -z-10 size-full text-accent opacity-25" />
          <p className={eyebrow}>03 · Share</p>
          <h2 id="about-title" className="mt-2 max-w-md text-balance text-[28px] font-semibold leading-tight tracking-[-0.035em] sm:text-[36px]">
            Made something that <span className="pixel-word">moves</span>? Share a theme.
          </h2>
          <p className="mt-3 max-w-md text-muted">
            Sign in with GitHub, drop in your theme JSON and we’ll open the pull request for you.
          </p>
          <Link href="/submit" className={button({ variant: 'primary', className: 'group/cta mt-7 rounded-full pl-5 pr-4' })}>
            Submit your theme JSON
            <Icon icon={ArrowRight02Icon} size={16} aria-hidden="true" className="transition-transform duration-200 ease-out-strong group-hover/cta:translate-x-0.5" />
          </Link>
        </div>
      </section>
    </main>
  );
}
