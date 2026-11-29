'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import { ArrowUp, FolderGit2, GitBranch, PanelLeft, Paperclip, Square } from 'lucide-react';
import { createPortal } from 'react-dom';
import { previewColors } from '../lib/preview-colors';
import { themeCssVariables } from '../lib/t3-palette.mjs';
import { minecraftMobs, themes } from '../themes';
import { AppearanceControl } from './ui';
import { PreviewStyles } from './preview-styles';


const models = { OpenAI: '6.1 Sol High', Claude: 'Opus 5.5 High', Gemini: 'Gemini Pro', OpenCode: 'OpenCode' };
const icons = { Claude: 'text-[#d97757]', Gemini: 'text-[#5b87bf]' };
const emptyAgents = [];
const policy = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'";
const frameSource = '<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '"><title>Theme preview</title></head><body id="preview-root"></body></html>';


export function useTheme(source, initialConfig) {
  const [result, setResult] = useState({ config: initialConfig || null, error: false });

  useEffect(() => {
    if (initialConfig) return;
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(source, { signal: controller.signal });
        if (!response.ok) throw new Error(`Theme request returned ${response.status}`);
        const config = await response.json();
        setResult({ config, error: false });
      } catch {
        if (!controller.signal.aborted) setResult({ config: null, error: true });
      }
    }

    load();
    return () => controller.abort();
  }, [source, initialConfig]);

  return result;
}

// Provider marks as T3 Code renders them: Claude and Gemini by brand color, OpenCode by its logo.
function ProviderMark({ provider }) {
  if (provider === 'OpenCode') {
    return <svg viewBox="0 0 32 40" width="12" height="15" aria-hidden="true" data-provider-kind="opencode"><path fill="currentColor" d="M24 8H8V32H24V8ZM32 40H0V0H32V40Z" /></svg>;
  }
  if (provider === 'OpenAI') {
    return <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" data-provider-kind="openai"><path fill="currentColor" d="M12 3.2a4.6 4.6 0 0 1 4.3 3 4.6 4.6 0 0 1 3.6 6.4 4.6 4.6 0 0 1-3.8 6.9 4.6 4.6 0 0 1-8.2.3 4.6 4.6 0 0 1-3.7-6.6A4.6 4.6 0 0 1 8 6.1a4.6 4.6 0 0 1 4-2.9Zm0 4.1-3.6 2.1v4.2l3.6 2.1 3.6-2.1V9.4Z" /></svg>;
  }
  return <span className={icons[provider]} data-provider-kind={provider.toLowerCase()} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="14" height="14">{provider === 'Gemini'
      ? <path fill="currentColor" d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10Z" />
      : <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />}</svg>
  </span>;
}

function School({ agents }) {
  const running = agents.filter(agent => agent.running).length;
  const done = agents.length - running;
  const summary = [running && `${running} working`, done && `${done} done`].filter(Boolean).join(' · ');
  const label = `${agents.length} ${agents.length === 1 ? 'subagent' : 'subagents'}`;

  return (
    <div data-timeline-row-kind="event" className="preview-event-row">
      <div className="studio-group" data-slot="collapsible" data-subagent-group="">
        <button type="button" tabIndex={-1} data-slot="collapsible-trigger" aria-expanded="true" aria-description={summary} aria-label={label}
          className={running ? 'is-active' : undefined}>
          <span aria-hidden="true" className="subagent-avatars">
            {agents.slice(0, 3).map((agent, slot) => (
              <span key={slot} className="subagent-avatar"><ProviderMark provider={agent.provider} /></span>
            ))}
          </span>
          <span className="subagent-label">
            <span className="subagent-title">{label}</span>
            <span className={running ? 'subagent-status text-info' : 'subagent-status'}>{summary}</span>
          </span>
          <span className="subagent-time" aria-hidden="true">{running ? '0:37' : '1:12'}</span>
          <svg className="subagent-chevron" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div data-slot="collapsible-panel" hidden>
          {agents.map((agent, slot) => (
            <div key={slot} data-v2-item-type="subagent" aria-description={agent.running ? 'Running' : 'Completed'}>
              <span aria-hidden="true">
                <span className={icons[agent.provider]} data-provider-kind={agent.provider.toLowerCase()} />
                <span className={agent.running ? 'bg-info' : 'bg-success'} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const sampleThreads = ['Review recent changes', 'Draft release notes', 'Explore the theme API'];

function PreviewConversation({ slug, parent, agents, conversation, activity, reasoning, mob, onMobChange, studio }) {
  const isMinecraft = slug === 'minecraft';
  const [provider, model = models[parent]] = parent.split('|');
  const pickerLabel = reasoning ? `${model.replace(/ (?:low|medium|high|max)$/i, '')}, ${reasoning}` : model;
  const working = activity === 'Coding' || activity === 'Reasoning';
  const status = { Idle: 'Settled', Coding: 'Working 37s', Reasoning: 'Thinking', Approval: 'Needs approval', Error: 'Tool failed', Background: 'Other thread working' };
  const title = conversation ? 'Refine the workspace' : 'New thread';
  const showTimeline = conversation || agents.length > 0;

  const canvas = (
    <div data-chat-canvas="" data-chat-workspace-drop-target="true" className="preview-canvas" data-preview-scene={slug} data-preview-conversation={conversation || undefined} data-mc-activity={isMinecraft ? activity : undefined}>
      <div className="demo" data-workspace-area="conversation" role="region" aria-label="Conversation">
        <div className="chat-canvas" data-assistant-citation-viewport="true">
          {showTimeline && <div className="messages-timeline-scroll preview-messages" aria-label="Sample conversation" tabIndex={0}>
            <div className="messages-timeline-row-frame">
              <div className="chat-content-lane" data-timeline-root="true">
                {conversation && <>
                  <div data-timeline-row-kind="message" data-message-role="user" data-message-id="m1" className="preview-user-row">
                    <div className="preview-user-group">
                      <div data-user-message-bubble=""><div className="chat-markdown user-message-markdown"><p>Can we make the workspace easier to scan?</p></div></div>
                    </div>
                  </div>
                  <div data-timeline-row-kind="message" data-message-role="assistant" data-message-id="m2" className="preview-assistant-row">
                    <div className="chat-markdown"><p>I grouped recent threads by project and moved the branch name next to the composer.</p></div>
                  </div>
                </>}
                {agents.length > 0 && <School agents={agents} />}
              </div>
            </div>
          </div>}
        </div>
      </div>
      <div className="preview-composer" data-workspace-area="composer" data-chat-composer-overlay="true">
        <div className="composer-spacer" aria-hidden="true" />
        <div className="chat-composer-lane">
          <div className="new-thread" data-chat-composer-stack="true">
            {!conversation && <h1 className="preview-hero">What should we build?</h1>}
            <div data-slot="composer-shell">
              <div data-slot="composer-host">
                <form data-chat-composer-form="true" onSubmit={event => event.preventDefault()}>
                  <div className="composer" data-chat-composer-main-surface="true">
                    <div data-chat-composer-surface="true" data-chat-composer-mobile-collapsed="false">
                      <div data-chat-composer-body="true" className="composer-body">Ask anything. @ files, $ skills, / commands</div>
                      <div className="composer-tools" data-chat-composer-footer="true" aria-hidden={!onMobChange || undefined}>
                        <span className="composer-attach"><Paperclip size={15} aria-hidden="true" /></span>
                        <div className="composer-actions" data-chat-composer-actions="right">
                          <div data-chat-composer-controls="footer" data-chat-composer-footer-controls="true">
                            {onMobChange && <select className="mob-select" aria-label="Mob buddy" value={mob} onChange={event => onMobChange(event.target.value)}>
                              <option value="auto">Match model</option>
                              {Object.entries(minecraftMobs).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                            </select>}
                            <span className="composer-picker" data-chat-provider-model-picker="true" aria-label={`${provider} ${pickerLabel}`}><span data-chat-provider-model-picker-icon="" aria-hidden="true"><ProviderMark provider={provider} /></span><span data-chat-provider-model-picker-label="true">{pickerLabel}</span></span>
                          </div>
                          <span className="submit" aria-hidden="true">
                            {isMinecraft && working ? <Square size={10} fill="currentColor" /> : <ArrowUp size={14} strokeWidth={1.8} />}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </form>
              </div>
            </div>
            <div className="checkout" data-slot="composer-context-strip">
              {isMinecraft
                ? <span className="preview-branch"><GitBranch size={12} aria-hidden="true" /> workbench</span>
                : <>
                  <span className="context-local">Local</span>
                  <span className="context-branch"><GitBranch size={13} aria-hidden="true" /> main</span>
                  <span className="context-access">Supervised</span>
                </>}
              {isMinecraft && <><span data-mc-preview-status="" role={onMobChange ? 'status' : undefined}>{status[activity]}</span>
                {conversation && <span className="diff-counts" aria-label="84 additions, 16 deletions">
                  <span className="text-diff-addition-foreground">+84</span>
                  <span className="text-diff-deletion-foreground">−16</span>
                </span>}</>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (!studio) {
    return <div className="preview-workspace" data-preview-scene={slug} data-preview-conversation={conversation || undefined} data-mc-activity={isMinecraft ? activity : undefined}>{canvas}</div>;
  }

  return (
    <div className="preview-shell" data-slot="sidebar-wrapper">
      <aside className="preview-rail" data-slot="sidebar" data-side="left" data-state="expanded" aria-label="Sample sidebar">
        <div data-slot="sidebar-container" data-app-sidebar="" data-workspace-area="sidebar">
          <div data-slot="sidebar-inner" data-sidebar="sidebar" className="preview-sidebar-inner">
            <div className="preview-app"><span className="preview-app-mark" aria-hidden="true">T3</span><strong>T3 Code</strong><PanelLeft size={15} aria-hidden="true" /></div>
            <span className="preview-shelf" data-sidebar-row={working ? 'shelf:working' : 'shelf:settled'}>{working ? 'Working' : 'Recent'}</span>
            <ul className="preview-thread-list">
              <li data-thread-item="preview">
                <div role="button" tabIndex={-1} className="preview-thread-card" data-sidebar-row="thread:preview" aria-current="page">
                  <span>{title}</span>
                  {working && <span className="text-info-foreground"><svg width="8" height="8" aria-hidden="true"><circle cx="4" cy="4" r="3" fill="currentColor" /></svg> {status[activity]}</span>}
                </div>
              </li>
              {sampleThreads.map(name => (
                <li key={name} data-thread-item={name}><div role="button" tabIndex={-1} className="preview-thread-row" data-sidebar-row={'thread:' + name}>{name}</div></li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
      <main className="preview-workspace" data-slot="sidebar-inset" data-preview-scene={slug} data-preview-conversation={conversation || undefined}
        data-mc-activity={isMinecraft ? activity : undefined}>
        <div className="preview-column" data-chat-column="">
          <header className="preview-topline" data-chat-header="">
            <nav aria-label="Breadcrumb"><ol>
              <li className="preview-crumb-project"><FolderGit2 size={14} aria-hidden="true" /> t3-themes</li>
              <li aria-hidden="true" className="preview-crumb-sep">/</li>
              <li><h2>{title}</h2></li>
            </ol></nav>
          </header>
          {conversation && <aside className="preview-details" data-thread-details-card="" data-workspace-area="details" aria-label="Sample thread details">
            <strong>Thread details</strong><span><GitBranch size={13} aria-hidden="true" /> main</span><span>3 changed files</span>
          </aside>}
          {canvas}
        </div>
      </main>
    </div>
  );
}

export function ThemePreview({ slug, theme = themes[slug], config, error, appearance, onAppearanceChange, studio = false, parent = 'OpenAI', agents = emptyAgents, activity = 'Idle', reasoning, mob, onMobChange }) {
  const previewCss = useContext(PreviewStyles);
  const [frame, setFrame] = useState(null);
  const [conversation, setConversation] = useState(studio && slug === 'virar-fast');
  const preview = useRef(null);
  const iframe = useRef(null);
  const ready = Boolean(previewCss && config && frame);
  const viewport = useRef(null);
  const [scale, setScale] = useState(studio ? 1 : 0.5);

  // Gallery cards draw a desktop-sized window and scale it down, so proportions match the app.
  useEffect(() => {
    if (studio || !viewport.current) return;
    const sized = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / 640)));
    sized.observe(viewport.current);
    return () => sized.disconnect();
  }, [studio]);

  function attachLoadedFrame() {
    const next = iframe.current?.contentDocument;
    if (next?.body?.id === 'preview-root' && next.readyState === 'complete') setFrame(next);
  }

  // The frame can finish loading before React hydrates the page.
  useEffect(attachLoadedFrame, []);

  useEffect(() => {
    if (!frame) return;
    frame.documentElement.classList.toggle('dark', appearance === 'dark');
    frame.documentElement.dataset.themeId = slug;
  }, [frame, appearance, slug]);

  useEffect(() => {
    if (!frame) return;

    let visible = !('IntersectionObserver' in window);
    const updatePlayback = () => frame.documentElement.toggleAttribute('data-paused', !visible || document.hidden);
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }) : null;

    observer?.observe(preview.current);
    updatePlayback();
    document.addEventListener('visibilitychange', updatePlayback);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', updatePlayback);
    };
  }, [frame]);

  return (
    <div className={studio ? 'preview flex min-w-0 flex-col min-[900px]:h-full min-[900px]:min-h-0' : 'preview group/preview relative flex min-w-0 flex-col'} data-theme={slug} data-preview-appearance={appearance} aria-busy={!ready && !error} ref={preview}>
      <div className={studio
        ? 'preview-toolbar flex h-[46px] items-center justify-between gap-3 border-b border-line bg-surface pl-3.5 pr-1.5'
        : 'preview-toolbar absolute right-2 top-2 z-10 flex items-center gap-2 rounded-[11px] bg-black/35 p-0.5 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover/preview:opacity-100 focus-within:opacity-100 max-sm:opacity-100'}>
        {studio ? <div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="flex gap-1.5 max-[420px]:hidden"><i className="size-2.5 rounded-full bg-[#ff5f57]" /><i className="size-2.5 rounded-full bg-[#febc2e]" /><i className="size-2.5 rounded-full bg-[#28c840]" /></span><label className="preview-state flex items-center gap-2 text-xs text-muted"><span className="max-[640px]:sr-only">Scene</span>
          <select aria-label="Preview conversation state" value={conversation ? 'conversation' : 'new'} onChange={event => setConversation(event.target.value === 'conversation')} disabled={!ready}
            className="h-8 max-w-36 min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-xs text-ink outline-none transition-colors hover:border-line-strong focus-visible:border-accent">
            <option value="new">New thread</option><option value="conversation">Conversation</option>
          </select></label></div> : <span className="window-title sr-only">
            <span aria-hidden="true" className={'size-1.5 rounded-full transition-colors duration-300 ' + (ready ? 'bg-emerald-500 shadow-[0_0_0_3px_#10b98126]' : 'bg-faint')} />
            Live preview
          </span>}
        <AppearanceControl label={theme.name + ' preview appearance'} appearance={appearance} onChange={onAppearanceChange} disabled={!ready} compact={!studio} />
      </div>
      <div className={studio ? 'preview-viewport studio-viewport relative h-[var(--preview-height)] w-full flex-none overflow-hidden bg-[#101010] min-[900px]:h-auto min-[900px]:min-h-0 min-[900px]:flex-1' : 'preview-viewport relative aspect-[1.6] min-h-44 w-full flex-none overflow-hidden bg-[#101010]'}
        ref={viewport}>
        <iframe
          title={`Live ${theme.name} preview`}
          sandbox="allow-same-origin"
          tabIndex={studio ? 0 : -1}
          srcDoc={frameSource}
          ref={iframe}
          onLoad={attachLoadedFrame}
          className="block size-full origin-top-left border-0"
          style={studio ? undefined : { width: 100 / scale + '%', height: 100 / scale + '%', transform: `scale(${scale})` }}
        />
        {!ready && (
          <p className="preview-status absolute inset-0 grid place-items-center bg-surface-2 p-6 text-center text-sm text-muted" role="status">
            {error ? 'Preview unavailable. You can still download the original theme.' : <span className="inline-flex items-center gap-2 font-mono text-xs"><span className="size-1.5 animate-pulse rounded-full bg-faint" />Loading preview…</span>}
          </p>
        )}
        <noscript><p className="preview-status absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">Enable JavaScript to use the live preview.</p></noscript>
      </div>
      {ready && createPortal(
        <>
          <style>{previewCss}</style>
          <style>{`
            :root:not(.dark) { ${themeCssVariables(previewColors(config, 'light'))} }
            :root.dark { ${themeCssVariables(previewColors(config, 'dark'))} }
            ${config.css}
          `}</style>
        </>,
        frame.head,
      )}
      {ready && createPortal(<PreviewConversation slug={slug} parent={parent} agents={agents} conversation={conversation}
        activity={activity} reasoning={reasoning} mob={mob} onMobChange={onMobChange} studio={studio} />, frame.body)}
    </div>
  );
}

export function GalleryPreview({ slug, theme }) {
  const { config, error } = useTheme(theme.download);
  const [appearance, setAppearance] = useState(theme.galleryAppearance || theme.appearance || 'dark');
  return <ThemePreview slug={slug} theme={theme} config={config} error={error} appearance={appearance} onAppearanceChange={setAppearance} parent={theme.previewProvider} />;
}
