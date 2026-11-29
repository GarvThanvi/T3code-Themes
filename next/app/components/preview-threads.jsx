// Sample threads for the studio preview, written the way T3 Code shows a
// conversation: the user's bubble, the agent's work log, then its reply.

const C = ({ children }) => <code>{children}</code>;

export const previewThreads = [
  {
    id: 'review',
    title: 'Review recent changes',
    branch: 'preview-sidebar',
    changed: '4 changed files',
    turns: [
      { role: 'user', text: 'Review the changes on this branch before I open the PR.' },
      {
        role: 'work', time: '38s', steps: [
          { kind: 'command', text: 'git diff main --stat' },
          { kind: 'read', text: 'Read 4 files' },
          { kind: 'search', text: 'Searched for revokeObjectURL' },
        ],
      },
      {
        role: 'assistant', body: <>
          <p>Mostly solid. Three things are worth fixing before the PR:</p>
          <ol>
            <li><C>theme-preview.jsx</C> drops the wrapper around <C>data-chat-canvas</C>, so themes that frame the chat lose their border.</li>
            <li>The download handler revokes the blob URL right after <C>click()</C>. Safari can cancel the download, so revoke it a second later.</li>
            <li><C>catalog.js</C> reads every community file on each request. Cache the parsed list per build.</li>
          </ol>
          <p>Want me to fix the first two?</p>
        </>,
      },
      { role: 'user', text: 'Yes, fix both.' },
      {
        role: 'work', time: '1m 04s', steps: [
          { kind: 'edit', text: 'Edited app/components/theme-preview.jsx', add: 9, del: 3 },
          { kind: 'edit', text: 'Edited app/components/theme-studio.jsx', add: 2, del: 1 },
          { kind: 'command', text: 'npm run test:browser', note: '24 passed' },
        ],
      },
      { role: 'assistant', body: <p>Done. The wrapper is back, the blob URL now lives for a second after the click, and the browser tests pass.</p> },
    ],
  },
  {
    id: 'release',
    title: 'Draft release notes',
    branch: 'main',
    changed: '1 changed file',
    turns: [
      { role: 'user', text: 'Draft release notes for 0.4 from the PRs merged this week.' },
      {
        role: 'work', time: '21s', steps: [
          { kind: 'command', text: 'gh pr list --state merged --limit 20' },
          { kind: 'read', text: 'Read CHANGELOG.md' },
        ],
      },
      {
        role: 'assistant', body: <>
          <h3>0.4</h3>
          <p><strong>New</strong></p>
          <ul>
            <li>Five ASCII themes drawn with the romeiro.dev scene renderer, each with a creature per provider.</li>
            <li>Sign in with GitHub to like themes and see your submissions under My themes.</li>
          </ul>
          <p><strong>Fixed</strong></p>
          <ul>
            <li>Santa flies forward in Nightfall.</li>
            <li>Virar Fast keeps its whole railway in the preview.</li>
          </ul>
          <p>I left out the two dependency bumps. Should they go under a Maintenance heading?</p>
        </>,
      },
    ],
  },
  {
    id: 'theme-api',
    title: 'Explore the theme API',
    branch: 'main',
    changed: 'No changes',
    turns: [
      { role: 'user', text: 'How can a theme react to the model I pick?' },
      {
        role: 'work', time: '17s', steps: [
          { kind: 'search', text: 'Searched for data-chat-provider-model-picker' },
          { kind: 'read', text: 'Read 2 files' },
        ],
      },
      {
        role: 'assistant', body: <>
          <p>The composer's model picker names the provider and model in its <C>aria-label</C>, and the conversation shares a parent with the composer, so a theme can match it with <C>:has()</C>:</p>
          <pre><code>{'[data-chat-canvas]:has([data-chat-provider-model-picker][aria-label*="claude" i]) {\n  --accent: #d97757;\n}'}</code></pre>
          <p>Subagents appear as avatars in the subagent group, one span per agent, so <C>span:nth-child(2)</C> is the second one. A running subagent carries <C>.text-info</C> on its status.</p>
        </>,
      },
    ],
  },
];
