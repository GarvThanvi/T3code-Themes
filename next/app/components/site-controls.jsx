'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SessionProvider, signIn, signOut, useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { SoundToggle } from './site-sound';
import { ThemeToggle } from './theme-toggle';
import { button, cn } from '../lib/cn';

export function GithubMark({ size = 16 }) {
  // GitHub mark from Primer Octicons
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} fill="currentColor">
      <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
    </svg>
  );
}

export function SiteNavigation({ githubSignInAvailable }) {
  return (
    <SessionProvider session={githubSignInAvailable ? undefined : null} refetchOnWindowFocus={githubSignInAvailable}>
      <Navigation githubSignInAvailable={githubSignInAvailable} />
    </SessionProvider>
  );
}

function NavLink({ href, current, children }) {
  return (
    <Link href={href} aria-current={current ? 'page' : undefined}
      className={cn('relative inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors duration-150',
        current ? 'text-ink' : 'text-muted hover:text-ink')}>
      {current && <motion.span layoutId="nav-pill" transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }} aria-hidden="true"
        className="absolute inset-0 rounded-full border border-line bg-surface shadow-[0_1px_2px_#0000001a]" />}
      <span className="relative">{children}</span>
    </Link>
  );
}

function Navigation({ githubSignInAvailable }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const signedIn = Boolean(session?.githubId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function changeSession() {
    setPending(true);
    setError('');
    try {
      if (signedIn) await signOut({ callbackUrl: '/' });
      else await signIn('github', { callbackUrl: pathname });
    } catch {
      setError('GitHub sign-in is unavailable. Try again.');
      setPending(false);
    }
  }

  return (
    <>
      <nav aria-label="Main navigation"
        className="order-last flex w-full justify-center sm:order-none sm:w-auto">
        <div className="flex items-center gap-0.5 rounded-full border border-line/70 bg-surface-2/60 p-0.5 backdrop-blur-md">
          <NavLink href="/" current={pathname === '/'}>Collection</NavLink>
          <NavLink href="/submit" current={pathname === '/submit'}>Submit</NavLink>
          {signedIn && <NavLink href="/my-themes" current={pathname === '/my-themes'}>My themes</NavLink>}
        </div>
      </nav>
      <div className="flex items-center gap-2">
        {error && <span role="status" className="hidden text-xs text-muted md:inline">{error}</span>}
        {githubSignInAvailable && status !== 'loading' && (
          <button type="button" disabled={pending} onClick={changeSession}
            aria-label={signedIn ? 'Sign out' : 'Sign in with GitHub'}
            className={button({ variant: 'secondary', size: 'sm', className: 'site-session h-9 rounded-full px-3 max-[420px]:w-9 max-[420px]:px-0' })}>
            <GithubMark />
            <span className="max-[420px]:sr-only">{signedIn ? 'Sign out' : 'Sign in'}</span>
          </button>
        )}
        <ThemeToggle />
        <SoundToggle />
      </div>
    </>
  );
}

export function HeaderShell({ children }) {
  const [scrolled, setScrolled] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    // Pages that paint behind the header read its height.
    const sized = new ResizeObserver(([entry]) => {
      document.documentElement.style.setProperty('--header-h', entry.borderBoxSize[0].blockSize + 'px');
    });
    sized.observe(ref.current);
    return () => { window.removeEventListener('scroll', update); sized.disconnect(); };
  }, []);
  return (
    <header ref={ref} data-scrolled={scrolled || undefined}
      className="site-header sticky top-0 z-40 w-full border-b border-transparent transition-[background-color,border-color,backdrop-filter] duration-300 data-scrolled:border-line data-scrolled:bg-bg/75 data-scrolled:backdrop-blur-xl">
      {children}
    </header>
  );
}
