'use client';

import Link from 'next/link';
import { ArrowUpRight, Download, Heart, Search } from 'lucide-react';
import { signIn } from 'next-auth/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { GalleryPreview } from './theme-preview';
import { cn, field } from '../lib/cn';

const ease = [0.23, 1, 0.32, 1];

/** A number that rolls up or down when it changes. */
function Rolling({ value }) {
  const previous = useRef(value);
  const direction = typeof value === 'number' && typeof previous.current === 'number' && value < previous.current ? -1 : 1;
  useEffect(() => { previous.current = value; }, [value]);
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={String(value)} className="inline-block"
          initial={{ y: direction * 10, opacity: 0, filter: 'blur(2px)' }}
          animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: direction * -10, opacity: 0, filter: 'blur(2px)' }}
          transition={{ duration: 0.22, ease }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Burst({ trigger }) {
  if (!trigger) return null;
  return (
    <span key={trigger} aria-hidden="true" className="pointer-events-none absolute left-[18px] top-1/2">
      {Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
        return (
          <motion.span key={i} className="absolute size-1 rounded-full bg-love"
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(angle) * 15, y: Math.sin(angle) * 15, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.5, ease }} />
        );
      })}
    </span>
  );
}

function TagFilter({ tags, value, onChange }) {
  return (
    <div role="group" aria-label="Filter by tag" className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
      {['', ...tags].map(tag => {
        const active = value === tag;
        return (
          <button key={tag || 'all'} type="button" aria-pressed={active} onClick={() => onChange(tag)}
            className={cn('relative h-9 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-[color,transform] duration-150 ease-out-strong active:scale-[.97]',
              active ? 'text-bg' : 'text-muted hover:text-ink')}>
            {active && <motion.span layoutId="tag-pill" aria-hidden="true" transition={{ type: 'spring', duration: 0.35, bounce: 0.12 }}
              className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{tag || 'All'}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeGallery({ catalog }) {
  const [stats, setStats] = useState(null);
  const [likesAuth, setLikesAuth] = useState(null);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bursts, setBursts] = useState({});
  const searchRef = useRef(null);
  const tags = [...new Set(catalog.flatMap(theme => theme.tags))].sort();
  const needle = query.trim().toLowerCase();
  const visible = catalog.filter(theme => (!tag || theme.tags.includes(tag)) &&
    [theme.name, theme.description, theme.author, ...theme.tags].some(value => value.toLowerCase().includes(needle)))
    .sort((left, right) => (stats?.[right.slug]?.likes || 0) - (stats?.[left.slug]?.likes || 0));

  async function refresh() {
    const response = await fetch('/api/theme-stats', { cache: 'no-store' });
    if (!response.ok) throw new Error('Counts are temporarily unavailable.');
    setLikesAuth(response.headers.get('X-Theme-Likes-Auth'));
    setStats(await response.json());
  }

  useEffect(() => {
    refresh().catch(() => setError('Likes and download counts are temporarily unavailable.'));
  }, []);

  // "/" jumps to search, like most docs sites.
  useEffect(() => {
    const onKey = event => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function changeSession() {
    setBusy(true);
    setError('');
    try {
      await signIn('github', { callbackUrl: '/' });
    } catch {
      setError('Could not connect to sign-in. Try again.');
      setBusy(false);
    }
  }

  async function like(slug) {
    if (likesAuth === 'sign-in') return changeSession();
    const previous = stats[slug];
    const liked = !previous.liked;
    if (liked) setBursts(current => ({ ...current, [slug]: (current[slug] || 0) + 1 }));
    setBusy(true);
    setError('');
    setStats({ ...stats, [slug]: { ...previous, liked, likes: previous.likes + (liked ? 1 : -1) } });
    try {
      const response = await fetch('/api/theme-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, liked }),
      });
      if (response.status === 401) {
        setLikesAuth('sign-in');
        setStats(Object.fromEntries(Object.entries(stats).map(([key, counts]) => [key, { ...counts, liked: false }])));
        setError('Your session expired. Sign in with GitHub to like themes.');
        return;
      }
      if (!response.ok) throw new Error();
      setStats(await response.json());
    } catch {
      setStats(stats);
      setError('Could not save your like. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function download(event, slug) {
    event.preventDefault();
    if (busy) return;
    const previous = stats?.[slug];
    setBusy(true);
    setError('');
    if (previous) setStats({ ...stats, [slug]: { ...previous, downloads: previous.downloads + 1 } });
    try {
      const response = await fetch(event.currentTarget.href);
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = slug + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await refresh().catch(() => {
        if (previous) setStats(stats);
      });
    } catch {
      if (previous) setStats(stats);
      setError('Could not download the theme. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className={cn(field, 'group flex h-10 items-center gap-2 rounded-full pl-3.5 pr-2 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-soft)] md:w-72')}>
          <Search size={15} aria-hidden="true" className="shrink-0 text-faint transition-colors group-focus-within:text-ink" />
          <input ref={searchRef} type="search" aria-label="Search themes" placeholder="Search themes" value={query} onChange={event => setQuery(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint focus-visible:outline-none" />
          <kbd aria-hidden="true" className="hidden h-6 min-w-6 place-items-center rounded-md border border-line bg-surface-2 px-1.5 font-mono text-[11px] text-faint group-focus-within:hidden sm:grid">/</kbd>
        </label>
        <div className="flex min-w-0 items-center gap-3">
          <TagFilter tags={tags} value={tag} onChange={setTag} />
          <p className="hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-faint lg:block">Most liked first</p>
        </div>
      </div>
      {error && <p role="status" className="mb-4 text-[13px] text-muted">{error}</p>}
      {!visible.length && (
        <p className="rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center text-sm text-muted">
          No themes match. Try another search or tag.
        </p>
      )}
      <motion.div layout className="theme-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        <AnimatePresence initial={false} mode="popLayout">
          {visible.map((theme, index) => {
            const { slug } = theme;
            const counts = stats?.[slug];
            const handle = theme.github?.split('github.com/')[1];
            return (
              <motion.article layout key={slug} aria-labelledby={slug + '-title'}
                initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.97, filter: 'blur(4px)' }}
                transition={{ duration: 0.4, ease, delay: Math.min(index, 6) * 0.04 }}
                className="theme group/card flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-[0_8px_30px_-12px_#00000038]">
                <GalleryPreview slug={slug} theme={theme} />
                <div className="flex flex-1 flex-col gap-4 px-4 pb-3 pt-4">
                  <header>
                    <Link className="theme-title group/title flex items-center justify-between gap-3 rounded-md" href={'/' + slug}>
                      <h2 id={slug + '-title'} className="text-[17px] font-semibold tracking-[-0.025em]">{theme.name}</h2>
                      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-[transform,color,background-color,border-color] duration-200 ease-out-strong group-hover/title:-translate-y-px group-hover/title:translate-x-px group-hover/title:border-ink group-hover/title:bg-ink group-hover/title:text-bg">
                        <ArrowUpRight size={14} />
                      </span>
                    </Link>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{theme.description}</p>
                  </header>
                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {handle && <img src={`https://github.com/${handle}.png?size=40`} alt="" width={18} height={18} loading="lazy"
                        className="size-[18px] rounded-full border border-line bg-surface-2" />}
                      {theme.github
                        ? <a href={theme.github} className="font-medium text-ink-2 underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current">{theme.author}</a>
                        : <span className="font-medium text-ink-2">{theme.author}</span>}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {theme.tags.map(value => (
                        <button type="button" key={value} onClick={() => setTag(value)}
                          className="h-6 rounded-md border border-line bg-surface-2 px-2 font-mono text-[11px] text-muted transition-[color,border-color,transform] duration-150 ease-out-strong hover:border-line-strong hover:text-ink active:scale-[.96]">
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="theme-engagement flex items-center justify-between gap-2 border-t border-line px-2 py-1.5">
                  <button type="button" aria-pressed={likesAuth === 'signed-in' ? Boolean(counts?.liked) : undefined}
                    aria-label={(likesAuth === 'sign-in' ? 'Sign in with GitHub to like ' : 'Like ') + theme.name}
                    disabled={!counts || likesAuth === 'unavailable'} aria-disabled={busy || undefined} onClick={() => { if (!busy) like(slug); }}
                    className={cn('relative inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-mono text-xs font-medium transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-2 active:scale-[.95] disabled:opacity-60',
                      counts?.liked ? 'text-love' : 'text-muted hover:text-ink')}>
                    <Burst trigger={bursts[slug]} />
                    <motion.span key={bursts[slug] || 0} className="grid place-items-center"
                      initial={bursts[slug] ? { scale: 0.6 } : false} animate={{ scale: 1 }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.5 }}>
                      <Heart size={15} strokeWidth={1.9} fill={counts?.liked ? 'currentColor' : 'none'} aria-hidden="true" />
                    </motion.span>
                    <Rolling value={counts?.likes ?? '–'} />
                  </button>
                  <a href={'/api/theme-download/' + slug} download onClick={event => download(event, slug)}
                    aria-disabled={busy || undefined} aria-label={'Download ' + theme.name + ' JSON'}
                    className="group/dl inline-flex h-9 items-center gap-2 rounded-lg pl-2.5 pr-1.5 text-[13px] font-medium text-ink-2 transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-2 hover:text-ink active:scale-[.97]">
                    <Download size={15} strokeWidth={1.9} aria-hidden="true" className="transition-transform duration-200 ease-out-strong group-hover/dl:translate-y-px" />
                    <span>Download</span>
                    <span className="download-count rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted"><Rolling value={counts?.downloads ?? '–'} /></span>
                  </a>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
