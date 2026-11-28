'use client';

import Link from 'next/link';
import { ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Download04Icon, FavouriteIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { Icon } from './glyph';
import { signIn } from 'next-auth/react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { GalleryPreview } from './theme-preview';
import { cn, field } from '../lib/cn';

const ease = [0.23, 1, 0.32, 1];

/** A number that rolls in from above or below when it changes. */
function Rolling({ value }) {
  const previous = useRef(value);
  const from = previous.current;
  const animate = typeof value === 'number' && typeof from === 'number' && value !== from;
  const direction = animate && value < from ? -1 : 1;
  useEffect(() => { previous.current = value; }, [value]);
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <motion.span key={String(value)} className="inline-block"
        initial={animate ? { y: direction * 9, opacity: 0, filter: 'blur(2px)' } : false}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.24, ease }}>
        {value}
      </motion.span>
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

  const cards = visible.map(theme => {
    const { slug } = theme;
    const counts = stats?.[slug];
    const handle = theme.github?.split('github.com/')[1];
    return (
      <article key={slug} aria-labelledby={slug + '-title'} data-carousel-card=""
        className="theme group/card flex w-[min(84vw,500px)] shrink-0 snap-center flex-col rounded-[22px] border border-line bg-surface p-1.5 shadow-card transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-[0_24px_60px_-30px_#000000aa]">
        <div className="overflow-hidden rounded-[17px] border border-line/60">
          <GalleryPreview slug={slug} theme={theme} />
        </div>
        <div className="flex flex-1 flex-col gap-1 px-3 pb-2 pt-3.5">
          <Link className="theme-title group/title flex items-center justify-between gap-3 rounded-md" href={'/' + slug}>
            <h2 id={slug + '-title'} className="truncate text-[18px] font-semibold tracking-[-0.025em]">{theme.name}</h2>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-muted transition-[transform,color,background-color,border-color] duration-300 ease-out-strong group-hover/title:-rotate-45 group-hover/title:border-ink group-hover/title:bg-ink group-hover/title:text-bg">
              <Icon icon={ArrowUpRight01Icon} size={15} className="rotate-45" />
            </span>
          </Link>
          <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-[1.3] text-muted">{theme.description}</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {theme.tags.map(value => (
              <button type="button" key={value} onClick={() => setTag(value)}
                className="h-6 rounded-full border border-line px-2 font-mono text-[10.5px] text-faint transition-[color,border-color,transform] duration-150 ease-out-strong hover:border-line-strong hover:text-ink active:scale-[.95]">
                {value}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-2 text-[13px]">
              {handle && <img src={`https://github.com/${handle}.png?size=40`} alt="" width={20} height={20} loading="lazy"
                className="size-5 shrink-0 rounded-full border border-line bg-surface-2" />}
              {theme.github
                ? <a href={theme.github} className="truncate font-medium text-ink-2 transition-colors hover:text-ink">{theme.author}</a>
                : <span className="truncate font-medium text-ink-2">{theme.author}</span>}
            </span>
            <div className="theme-engagement flex items-center gap-1">
              <button type="button" aria-pressed={likesAuth === 'signed-in' ? Boolean(counts?.liked) : undefined}
                aria-label={(likesAuth === 'sign-in' ? 'Sign in with GitHub to like ' : 'Like ') + theme.name}
                disabled={!counts || likesAuth === 'unavailable'} aria-disabled={busy || undefined} onClick={() => { if (!busy) like(slug); }}
                className={cn('relative inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-2.5 font-mono text-xs transition-[color,background-color,border-color,transform] duration-150 ease-out-strong hover:bg-surface-2 active:scale-[.94] disabled:opacity-60',
                  counts?.liked ? 'border-love/40 text-love' : 'text-muted hover:text-ink')}>
                <Burst trigger={bursts[slug]} />
                <motion.span key={bursts[slug] || 0} className="grid place-items-center"
                  initial={bursts[slug] ? { scale: 0.6 } : false} animate={{ scale: 1 }}
                  transition={{ type: 'spring', duration: 0.45, bounce: 0.5 }}>
                  <Icon icon={FavouriteIcon} size={14} strokeWidth={1.9} className={counts?.liked ? '[&_path]:fill-current' : undefined} />
                </motion.span>
                <Rolling value={counts?.likes ?? '–'} />
              </button>
              <a href={'/api/theme-download/' + slug} download onClick={event => download(event, slug)}
                aria-disabled={busy || undefined} aria-label={'Download ' + theme.name + ' JSON'}
                className="group/dl inline-flex h-8 items-center gap-1.5 rounded-full bg-ink pl-2.5 pr-3 font-mono text-xs text-bg transition-[opacity,transform] duration-150 ease-out-strong hover:opacity-90 active:scale-[.95]">
                <Icon icon={Download04Icon} size={14} strokeWidth={1.9} className="transition-transform duration-200 ease-out-strong group-hover/dl:translate-y-px" />
                <span className="download-count"><Rolling value={counts?.downloads ?? '–'} /></span>
              </a>
            </div>
          </div>
        </div>
      </article>
    );
  });

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className={cn(field, 'group flex h-10 items-center gap-2 rounded-full pl-3.5 pr-2 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-soft)] md:w-72')}>
          <Icon icon={Search01Icon} size={15} className="shrink-0 text-faint transition-colors group-focus-within:text-ink" />
          <input ref={searchRef} type="search" aria-label="Search themes" placeholder="Search themes" value={query} onChange={event => setQuery(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint focus-visible:outline-none" />
          <kbd aria-hidden="true" className="hidden h-6 min-w-6 place-items-center rounded-md border border-line bg-surface-2 px-1.5 font-mono text-[11px] text-faint group-focus-within:hidden sm:grid">/</kbd>
        </label>
        <TagFilter tags={tags} value={tag} onChange={setTag} />
      </div>
      {error && <p role="status" className="mb-4 text-[13px] text-muted">{error}</p>}
      {!visible.length && (
        <p className="rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center text-sm text-muted">
          No themes match. Try another search or tag.
        </p>
      )}
      {visible.length > 0 && <Carousel resetKey={tag + '|' + needle}>{cards}</Carousel>}
    </>
  );
}

/**
 * A row of cards that snaps each one to the center. Cards scale, dim and blur
 * as they move toward the edges, where a soft glass mask takes them. Drag,
 * use the arrows, or focus the row and press ← and →.
 */
function Carousel({ children, resetKey }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const count = Array.isArray(children) ? children.length : 1;
  const drag = useRef(null);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    // Open on the second card on wide screens so the row has neighbours on both sides.
    const cards = el.querySelectorAll('[data-carousel-card]');
    const start = cards.length > 2 && el.clientWidth > 900 ? cards[1] : null;
    el.scrollTo({ left: start ? start.offsetLeft + start.offsetWidth / 2 - el.clientWidth / 2 : 0 });
    let raf = 0;
    const update = () => {
      raf = 0;
      const center = el.scrollLeft + el.clientWidth / 2;
      let best = 0, bestDistance = Infinity;
      [...el.querySelectorAll('[data-carousel-card]')].forEach((card, i) => {
        const mid = card.offsetLeft + card.offsetWidth / 2;
        const distance = Math.abs(mid - center);
        const t = Math.min(1, distance / (el.clientWidth * 0.55));
        card.style.setProperty('scale', String(1 - t * 0.08));
        card.style.setProperty('opacity', String(1 - t * 0.45));
        card.style.setProperty('filter', t > 0.05 ? `blur(${(t * 1.6).toFixed(2)}px) saturate(${1 - t * 0.4})` : 'none');
        if (distance < bestDistance) { bestDistance = distance; best = i; }
      });
      setIndex(best);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { el.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, [resetKey, count]);

  function go(next) {
    const el = track.current;
    const cards = el.querySelectorAll('[data-carousel-card]');
    const target = cards[Math.max(0, Math.min(cards.length - 1, next))];
    if (target) el.scrollTo({ left: target.offsetLeft + target.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' });
  }

  // Mouse drag; touch and trackpads scroll natively.
  function onPointerDown(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a, button, input, label, select, iframe')) return;
    drag.current = { x: event.clientX, left: track.current.scrollLeft, moved: false };
    track.current.style.scrollSnapType = 'none';
  }
  function onPointerMove(event) {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    if (Math.abs(dx) > 3) drag.current.moved = true;
    track.current.scrollLeft = drag.current.left - dx;
  }
  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    track.current.style.scrollSnapType = '';
    go(index);
  }

  const pad = 'calc(50% - min(42vw, 250px))';
  return (
    <div className="relative -mx-4 sm:-mx-6 lg:mx-[calc(-50vw+50%)]">
      <div ref={track} role="group" aria-roledescription="carousel" aria-label="Themes" tabIndex={0}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1); }
          if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1); }
        }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}
        style={{ paddingInline: pad, scrollPaddingInline: pad }}
        className="theme-grid flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain py-6 [scrollbar-width:none] focus-visible:outline-none [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,#000_9%,#000_91%,transparent)] cursor-grab active:cursor-grabbing">
        {children}
      </div>
      <div className="mt-2 flex items-center justify-center gap-4">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous theme"
          className="grid size-9 place-items-center rounded-full border border-line text-muted transition-[color,border-color,transform] duration-150 ease-out-strong hover:border-line-strong hover:text-ink active:scale-95 disabled:opacity-35">
          <Icon icon={ArrowLeft01Icon} size={16} />
        </button>
        <p className="min-w-[7ch] text-center font-mono text-[13px] tabular-nums text-muted" aria-live="polite">
          <span className="text-ink">{String(index + 1).padStart(2, '0')}</span> / {String(count).padStart(2, '0')}
        </p>
        <button type="button" onClick={() => go(index + 1)} disabled={index >= count - 1} aria-label="Next theme"
          className="grid size-9 place-items-center rounded-full border border-line text-muted transition-[color,border-color,transform] duration-150 ease-out-strong hover:border-line-strong hover:text-ink active:scale-95 disabled:opacity-35">
          <Icon icon={ArrowRight01Icon} size={16} />
        </button>
      </div>
    </div>
  );
}
