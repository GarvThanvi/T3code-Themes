import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Link from 'next/link';
import localFont from 'next/font/local';
import { Bricolage_Grotesque } from 'next/font/google';
import { HeaderShell, SiteNavigation } from './components/site-controls';
import { PreviewStylesProvider } from './components/preview-styles';
import { appearanceScript } from './components/theme-toggle';
import { githubSignInAvailable } from './lib/github-auth';
import { cn, container } from './lib/cn';
import './globals.css';

const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap' });

// Departure Mono by Helena Zhang, SIL Open Font License 1.1.
const departure = localFont({
  src: '../public/assets/departure-mono.woff2',
  variable: '--font-departure',
  display: 'swap',
});

export const metadata = {
  title: { default: 'Themes for T3 Code', template: '%s · T3 Code themes' },
  description: 'Browse, customize, and download animated and static themes for T3 Code.',
  icons: { icon: '/assets/mark.svg' },
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0a0a0a' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

function Wordmark() {
  return (
    <Link href="/" className="group inline-flex h-11 items-center gap-2.5 rounded-lg text-[15px] font-semibold tracking-[-0.02em]">
      <span className="grid size-7 place-items-center rounded-[8px] bg-ink text-bg shadow-[inset_0_1px_0_#ffffff30] transition-transform duration-300 ease-out-strong group-active:scale-95">
        <svg viewBox="0 0 32 32" width="20" height="20" aria-hidden="true">
          <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="16" cy="16" r="3.6" fill="currentColor" className="origin-center [transform-box:fill-box] transition-transform duration-300 ease-out-strong group-hover:scale-125" />
        </svg>
      </span>
      <span className="tracking-[-0.03em]">T3 Code <span className="font-mono text-[13px] font-normal tracking-normal text-muted">themes</span></span>
    </Link>
  );
}

export default async function RootLayout({ children }) {
  const previewCss = await readFile(join(process.cwd(), 'app', 'preview-frame.css'), 'utf8');
  return (
    <html lang="en" suppressHydrationWarning className={cn(bricolage.variable, departure.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
      </head>
      <body>
        <a href="#main"
          className="fixed left-3 top-3 z-50 -translate-y-[200%] rounded-lg bg-ink px-3 py-2 text-sm font-medium text-bg transition-transform focus:translate-y-0">
          Skip to content
        </a>
        <HeaderShell>
          <div className={cn(container, '[body:has(.studio)_&]:max-w-[1480px] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 sm:h-16 sm:flex-nowrap sm:py-0')}>
            <Wordmark />
            <SiteNavigation githubSignInAvailable={githubSignInAvailable} />
          </div>
        </HeaderShell>
        <PreviewStylesProvider css={previewCss}>{children}</PreviewStylesProvider>
        <footer className="site-footer relative mt-auto w-full overflow-hidden border-t border-line">
          <span aria-hidden="true"
            className="pointer-events-none absolute -top-px left-0 animate-swim select-none font-mono text-[11px] leading-none whitespace-pre text-faint">
            {'><(((°>'}
          </span>
          <div className={cn(container, '[body:has(.studio)_&]:max-w-[1480px] flex flex-col gap-3 py-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between')}>
            <p>
              Made by <a className="font-medium text-ink-2 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-ink" href="https://russel.is-a.dev">Russel</a>
              <span className="text-faint"> · theme switch inspired by </span>
              <a className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink" href="https://skiper-ui.com">Skiper UI</a>
            </p>
            <a className="inline-flex items-center gap-1.5 transition-colors hover:text-ink" href="https://github.com/wrestle-R/T3code-Themes">
              Source on GitHub <span aria-hidden="true" className="font-mono">↗</span>
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
