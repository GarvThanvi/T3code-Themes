"""Build the Nightfall T3 Code theme with snowfall and warm fairy lights on the composer box."""
from base64 import b64decode, b64encode
from io import BytesIO
import json
from pathlib import Path
import subprocess
import tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DOWNLOAD = ROOT / 'public/downloads/nightfall-christmas.json'
INSTALLED = Path.home() / '.t3/userdata/themes/nightfall-christmas.json'

RENDER_HTML = r"""<!doctype html><html><body><script>
function rng(seed) { let n=seed; return ()=>((n=(1664525*n+1013904223)>>>0)/4294967296); }
const W=1044,H=90;
function renderMode(dark, accumulation=true) {
 const base=document.createElement('canvas'),glow=document.createElement('canvas');
 base.width=glow.width=W;base.height=glow.height=H;
 const c=base.getContext('2d'),g=glow.getContext('2d');
 // Thin, softly shaded snow settling directly on the rim, tapered at the corners.
 const edge=x=>Math.min(1,Math.max(0,(x-10)/100),Math.max(0,(W-10-x)/100));
 const top=x=>37-(9+3*Math.sin((x-162)*Math.PI/120)+2*Math.cos((x-162)*Math.PI/60))*edge(x);
 c.beginPath();c.moveTo(10,42);for(let x=10;x<W-10;x++)c.lineTo(x,42+(top(x)-42)*edge(x));for(let x=W-10;x>=10;x--)c.lineTo(x,42+2*edge(x));c.closePath();
 const snow=c.createLinearGradient(0,23,0,44);snow.addColorStop(0,dark?'#f5fbff':'#ffffff');snow.addColorStop(.6,'#e8f1f4');snow.addColorStop(1,'#aebfc6');c.fillStyle=snow;if(accumulation)c.fill();
 // Reference window: dark green scalloped cable with round red, green and gold bulbs.
 const colors=['#c9454b','#d9b65d','#399b62','#d9b65d','#399b62','#c9454b','#d9b65d','#399b62'];
 const wire=x=>42+12*Math.sin((x-162)*Math.PI/90)**2;
 c.beginPath();for(let x=20;x<W-20;x++)x===20?c.moveTo(x,wire(x)):c.lineTo(x,wire(x));c.strokeStyle='#345243';c.lineWidth=2;c.stroke();
 for(let i=0,x=72;x<W-25;x+=90,i++) {const y=wire(x),color=colors[i%colors.length];
 c.fillStyle='#314d3e';c.fillRect(x-2,y-1,4,5);
 c.fillStyle=color;c.beginPath();c.arc(x,y+7,5.5,0,Math.PI*2);c.fill();
 c.fillStyle='rgba(255,255,235,.35)';c.beginPath();c.arc(x-1.6,y+5,1.5,0,Math.PI*2);c.fill();
 const h=g.createRadialGradient(x,y+7,0,x,y+7,13);h.addColorStop(0,color+'55');h.addColorStop(1,color+'00');g.fillStyle=h;g.fillRect(x-13,y-6,26,26);
 }
 return {base:base.toDataURL(),glow:glow.toDataURL()};
}
window.__renderNightfall=()=>({dark:renderMode(true),light:renderMode(false),bare:renderMode(true,false)});
</script></body></html>"""


def png_b64_to_webp_url(data_url):
    raw = data_url.split(',', 1)[1]
    img = Image.open(BytesIO(b64decode(raw)))
    # Supersampled 3x (1044x90) -> 2x Retina (696x60) for crisp anti-aliasing & compact WebP size
    img = img.resize((696, 60), Image.Resampling.LANCZOS)
    out = BytesIO()
    img.save(out, 'WEBP', quality=85, alpha_quality=95, method=6)
    return 'url("data:image/webp;base64,' + b64encode(out.getvalue()).decode() + '")'


def render_assets():
    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / 'render.html'
        html_path.write_text(RENDER_HTML)
        script = f"""
const {{ chromium }} = require({json.dumps(str(ROOT / 'node_modules/playwright'))});
(async () => {{
  const browser = await chromium.launch({{ executablePath: process.env.CHROME_PATH || undefined }});
  try {{
    const page = await browser.newPage();
    await page.goto({json.dumps(html_path.as_uri())});
    const out = await page.evaluate(() => window.__renderNightfall());
    process.stdout.write(JSON.stringify(out));
  }} finally {{
    await browser.close();
  }}
}})();
"""
        raw = subprocess.check_output(['node', '-e', script], cwd=ROOT)
    data = json.loads(raw)
    return {
        mode: {
            'base': png_b64_to_webp_url(data[mode]['base']),
            'glow': png_b64_to_webp_url(data[mode]['glow']),
        }
        for mode in ('dark', 'light', 'bare')
    }


def palette(dark):
    # The Nightfall desktop app's settings palette (desktop/ui/settings.css).
    if dark:
        canvas, ink, muted = '#191816', '#fff6e8', '#cbbfb0'
        chrome, surface, raised, overlay = '#141311', '#1f1d1a', '#24211e', '#342a26'
        sidebar, message, border, code = '#141311', '#332c27', '#51443c', '#141311'
        accent, accent_ink, focus = '#f1bd75', '#21170a', '#f1bd75'
        action, action_ink = '#752b38', '#fff6ed'
        error, warning, update = '#ffb7b7', '#f1bd75', '#96c39d'
        selected, selected_ink = '#54252c', '#ffe6df'
    else:
        canvas, ink, muted = '#fff8ec', '#382820', '#68574a'
        chrome, surface, raised, overlay = '#f6ecdd', '#fffcf5', '#fffcf5', '#eee0cf'
        sidebar, message, border, code = '#f6ecdd', '#f3e8d8', '#e4d2bd', '#f6ecdd'
        accent, accent_ink, focus = '#8a4f0c', '#fff6ed', '#8a4f0c'
        action, action_ink = '#762b38', '#fff6ed'
        error, warning, update = '#8b2133', '#8a4f0c', '#367651'
        selected, selected_ink = '#eed3d0', '#62232e'
    return {
        'canvas': canvas, 'text': ink, 'textMuted': muted, 'chrome': chrome,
        'toolbar': chrome, 'toolbarForeground': ink, 'toolbarBorder': border,
        'toolbarControl': raised, 'toolbarControlForeground': ink, 'toolbarControlHover': overlay,
        'sidebar': sidebar, 'sidebarForeground': ink, 'sidebarMutedForeground': muted,
        'sidebarRowActive': selected, 'sidebarRowSelected': selected, 'sidebarRowHover': overlay,
        'sidebarBorder': border, 'sidebarControlSurface': raised,
        'surface': surface, 'surfaceRaised': raised, 'surfaceOverlay': overlay,
        'messageSurface': message, 'messageForeground': ink,
        'accent': accent, 'accentForeground': accent_ink,
        'accentSurface': selected, 'accentSurfaceForeground': selected_ink,
        'focus': focus, 'border': border,
        'codeBackground': code, 'codeForeground': ink,
        'input': raised, 'muted': overlay, 'mutedForeground': muted,
        'secondary': raised, 'secondaryForeground': ink, 'secondaryLabel': muted,
        'placeholder': muted, 'iconMuted': muted,
        'messageAction': action, 'messageActionForeground': action_ink, 'messageActionHover': '#903646' if dark else '#8e3443',
        'error': error, 'errorForeground': accent_ink, 'errorSurface': overlay,
        'warning': warning, 'warningForeground': accent_ink, 'warningSurface': overlay,
        'update': update, 'updateForeground': accent_ink, 'updateSurface': overlay,
        'terminalBackground': code, 'terminalForeground': ink,
        'terminalCursor': accent, 'terminalSelection': overlay,
    }


def snowman_css():
    from urllib.parse import quote
    def image(mark, light):
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="64" height="88" viewBox="0 0 64 88"><defs><radialGradient id="s" cx=".32" cy=".23" r=".85"><stop stop-color="#ffffff"/><stop offset=".68" stop-color="#ffffff"/><stop offset="1" stop-color="#e5edf1"/></radialGradient></defs><ellipse cx="32" cy="83" rx="25" ry="3" fill="#8296a0" opacity=".2"/><path d="M17 51L5 40m42 11l12-13" stroke="#786452" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="32" cy="65" rx="20" ry="18" fill="url(#s)"/><circle cx="32" cy="43" r="15" fill="url(#s)"/><circle cx="32" cy="24" r="12" fill="url(#s)"/><path d="M20 18v-9q12-6 24 0v9" fill="{mark}"/><path d="M17 18h30" stroke="{mark}" stroke-width="5" stroke-linecap="round"/><path d="M22 35q10 5 21 0v7q-10 5-21 0z" fill="{mark}"/><path d="M39 41v13l6 3V40" fill="{mark}"/><g fill="#302a2a"><circle cx="28" cy="24" r="1.3"/><circle cx="36" cy="24" r="1.3"/><circle cx="32" cy="53" r="1.5"/><circle cx="32" cy="63" r="1.5"/><circle cx="32" cy="73" r="1.5"/></g><path d="M32 27l8 2-8 1" fill="#d68849"/><path d="M28 31q4 3 8 0" fill="none" stroke="#585253" stroke-width="1"/></svg>'''
        return 'url("data:image/svg+xml,' + quote(svg) + '")'
    providers = {
        'openai': ('#302a2a', '#e3e5e6', '[data-provider-kind="openai"]'),
        'claude': ('#b45e43', '#e3d8c1', ':is([data-provider-kind="claude"],[class*="text-[#d97757]"],[style*="#d97757" i])'),
        'gemini': ('#3269c8', '#a9d7ff', ':is([data-provider-kind="gemini"],[class*="text-[#5b87bf]"],[style*="#5b87bf" i],img[src*="gemini" i],svg[viewBox="0 0 128 128"] image)'),
        'opencode': ('#94566c', '#eed6df', ':is([data-provider-kind="opencode"],svg[viewBox="0 0 32 40"])'),
    }
    host='[data-workspace-area="conversation"]:not([data-side-chat-pane] *)'
    group='[data-subagent-group]:not([data-side-chat-pane] *) > [aria-expanded] > [aria-hidden="true"] > span'
    target=host+' > [data-assistant-citation-viewport]'
    css=host+' { --nightfall-agent-count: 0; '+''.join(f'--nightfall-{name}: {image(mark,light)};' for name,(mark,light,icon) in providers.items())+' }\n'
    for i in range(1,9):
        badge=f'{group}:nth-child({i})'
        css+=f'{host}:has({badge}) {{ --nightfall-agent-count: {i}; --nightfall-agent-{i}: var(--nightfall-openai); }}\n'
        for provider,(mark,light,icon) in providers.items():
            css+=f'{host}:has({badge} {icon}) {{ --nightfall-agent-{i}: var(--nightfall-{provider}); }}\n'
    for i in range(1,9):
        css+=f'{host}:has([data-subagent-group] > [aria-expanded="true"] ~ [data-slot="collapsible-panel"] [data-v2-item-type="subagent"]:nth-child({i})[aria-description="Completed"]) {{ --nightfall-agent-{i}: none !important; }}\n'
    css+=host+' { --nightfall-main: var(--nightfall-openai); }\n'
    for provider,(mark,light,icon) in providers.items():
        css+=f'[data-chat-canvas]:has(> [data-workspace-area="composer"] [data-chat-provider-model-picker][aria-label*="{provider}" i]) > {host}, {host}:has([data-chat-provider-model-picker][aria-label*="{provider}" i]) {{ --nightfall-main: var(--nightfall-{provider}); }}\n'
    css+=f'[data-chat-canvas]:has(> [data-workspace-area="composer"] [data-chat-provider-model-picker][aria-label*="antigravity" i]) > {host} {{ --nightfall-main: var(--nightfall-gemini); }}\n'
    css+=target+' { position: relative; min-height: 100%; }\n' 
    standalone='[data-v2-item-type="subagent"]:not([data-subagent-group] *, [data-side-chat-pane] *):is([aria-description="Running"], [aria-description="Queued"], [aria-description="Waiting"])'
    css+=f'{host}:has({standalone}) {{ --nightfall-agent-1: var(--nightfall-openai); }}\n'
    for provider,(mark,light,icon) in providers.items():
        css+=f'{host}:has({standalone} {icon}) {{ --nightfall-agent-1: var(--nightfall-{provider}); }}\n'
        css+=f'[data-chat-canvas]:has(> [data-workspace-area="composer"] [data-chat-provider-model-picker] {icon}) > {host}, {host}:has([data-chat-provider-model-picker] {icon}) {{ --nightfall-main: var(--nightfall-{provider}); }}\n'
    positions=['5% bottom','95% bottom','14% bottom','85% bottom','23% bottom','76% bottom','32% bottom','67% bottom','41% bottom']
    css+=target+'::after { content: ""; position: absolute; inset: auto 0 12px; height: 116px; pointer-events: none !important; z-index: 1; opacity: var(--nightfall-snowmen, 1); background-repeat: no-repeat; background-image: var(--nightfall-main),'+','.join(f'var(--nightfall-agent-{i},none)' for i in range(1,9))+'; background-size: clamp(28px,7vw,48px) auto,clamp(26px,6vw,42px) auto,clamp(27px,6.5vw,46px) auto,clamp(25px,6vw,40px) auto,clamp(26px,6vw,44px) auto,clamp(26px,6vw,42px) auto,clamp(27px,6.5vw,46px) auto,clamp(25px,6vw,40px) auto,clamp(26px,6vw,44px) auto; background-position: '+','.join(p.replace('bottom', f'calc(100% - {offset}px)') for p,offset in zip(positions,[4,18,29,2,12,34,1,19,32]))+'; }\n'
    return css


RED, GOLD, SNOW, DARK, BROWN = '#c72938', '#f2ad45', '#f0f7ff', '#14332f', '#8f5730'


def svg_url(svg):
    from urllib.parse import quote
    return 'url("data:image/svg+xml,' + quote(svg) + '")'


def santa_svg():
    """Santa's sleigh and three reindeer, after santa() in the desktop app's scene.rs."""
    x, y = 60, 60
    parts = [
        f'<polyline points="{x-39},{y+28} {x-25},{y+34} {x+28},{y+34} {x+43},{y+23}" fill="none" stroke="{GOLD}" stroke-width="3" stroke-linecap="round"/>',
        f'<polygon points="{x-35},{y+2} {x-24},{y+23} {x+26},{y+23} {x+38},{y-6} {x+24},{y+7}" fill="{RED}"/>',
        f'<rect x="{x-31}" y="{y-12}" width="18" height="16" fill="#24755e"/><rect x="{x-23}" y="{y-12}" width="3" height="16" fill="{GOLD}"/>',
        f'<ellipse cx="{x+8}" cy="{y-6}" rx="13" ry="17" fill="{RED}"/>',
        f'<circle cx="{x+13}" cy="{y-24}" r="9" fill="#f7c49e"/>',
        f'<polygon points="{x+6},{y-23} {x+23},{y-20} {x+13},{y-7}" fill="{SNOW}"/>',
        f'<polygon points="{x+4},{y-29} {x+21},{y-30} {x+8},{y-46} {x-1},{y-39}" fill="{RED}"/>',
        f'<circle cx="{x-1}" cy="{y-39}" r="3" fill="{SNOW}"/><line x1="{x+4}" y1="{y-29}" x2="{x+22}" y2="{y-29}" stroke="{SNOW}" stroke-width="3"/>',
        f'<line x1="{x+22}" y1="{y-5}" x2="{x+180}" y2="{y-17}" stroke="{BROWN}" stroke-width="1" opacity=".9"/>',
    ]
    for i in range(3):
        dx, dy = x + 70 + i * 49, y - 10 - i * 3
        nose = RED if i == 2 else DARK
        deer = [
            f'<ellipse cx="{dx}" cy="{dy}" rx="17" ry="8" fill="{BROWN}"/>',
            f'<line x1="{dx+11}" y1="{dy}" x2="{dx+20}" y2="{dy-19}" stroke="{BROWN}" stroke-width="7" stroke-linecap="round"/>',
            f'<ellipse cx="{dx+23}" cy="{dy-20}" rx="8" ry="5" fill="{BROWN}"/><circle cx="{dx+30}" cy="{dy-20}" r="2" fill="{nose}"/>',
        ]
        for side in (-1, 1):
            deer.append(f'<polyline points="{dx+side*10},{dy+3} {dx+side*13},{dy+14} {dx+side*19},{dy+17}" fill="none" stroke="{BROWN}" stroke-width="2.5" stroke-linecap="round"/>')
        for a in (0, 6):
            deer.append(f'<polyline points="{dx+20+a},{dy-24} {dx+17+a},{dy-37} {dx+11+a},{dy-40}" fill="none" stroke="{GOLD}" stroke-width="1.5"/><line x1="{dx+18+a}" y1="{dy-32}" x2="{dx+23+a}" y2="{dy-38}" stroke="{GOLD}" stroke-width="1.4"/>')
        parts.append(f'<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0;0 3;0 0" dur="1.{2 + i}s" repeatCount="indefinite"/>{"".join(deer)}</g>')
    for i in range(14):
        parts.append(f'<circle cx="{x-45-i*7}" cy="{y+8+((i*37)%30)-15}" r="{1+((i*13)%7)/2.4:.1f}" fill="#fad475" opacity=".6"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 0 340 110">{"".join(parts)}</svg>'


def moon_svg():
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="g"><stop offset=".45" stop-color="#f6e7bf" stop-opacity=".35"/>'
            '<stop offset="1" stop-color="#f6e7bf" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="60" r="60" fill="url(#g)"/>'
            '<circle cx="60" cy="60" r="30" fill="#f4e4bb"/><circle cx="50" cy="52" r="6" fill="#e3cf9e"/><circle cx="70" cy="68" r="4" fill="#e3cf9e"/><circle cx="66" cy="47" r="2.5" fill="#e3cf9e"/></svg>')


def tree_svg():
    """A tree after tree() in scene.rs: trunk, three tiers, a star and baubles."""
    x, y, parts = 40, 118, []
    parts.append(f'<rect x="{x-4}" y="{y-20}" width="8" height="20" fill="#5c3824"/>')
    for i, green in enumerate(('#17543d', '#175e3d', '#17683d')):
        h, w = 32 + i * 19, 30 - i * 7
        parts.append(f'<polygon points="{x-w},{y-(9+i*18)} {x},{y-(h+32)} {x+w},{y-(9+i*18)}" fill="{green}"/>')
    parts.append(f'<polygon points="{x},{y-113} {x+2.4},{y-107} {x+7},{y-106} {x+3.5},{y-103} {x+4.5},{y-98} {x},{y-101} {x-4.5},{y-98} {x-3.5},{y-103} {x-7},{y-106} {x-2.4},{y-107}" fill="{GOLD}"/>')
    for i in range(7):
        yy, xx = 25 + i * 9, (-1 if i % 2 == 0 else 1) * (19 - i * 2)
        parts.append(f'<circle cx="{x+xx}" cy="{y-yy}" r="2.5" fill="{(RED, GOLD, SNOW)[i % 3]}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 120">{"".join(parts)}</svg>'


def gift_svg(color):
    """A gift after gift() in scene.rs."""
    x, y = 20, 42
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 44"><rect x="{x-14}" y="{y-25}" width="28" height="25" fill="{color}"/>'
            f'<rect x="{x-16}" y="{y-28}" width="32" height="6" fill="{color}"/><rect x="{x-2}" y="{y-28}" width="4" height="28" fill="{GOLD}"/>'
            f'<rect x="{x-14}" y="{y-16}" width="28" height="3" fill="{GOLD}"/>'
            f'<polyline points="{x},{y-28} {x-9},{y-38} {x-12},{y-32} {x},{y-28} {x+9},{y-38} {x+12},{y-32} {x},{y-28}" fill="none" stroke="{GOLD}" stroke-width="2" stroke-linejoin="round"/></svg>')


def art_css():
    from base64 import b64encode
    jua = b64encode((ROOT / 'scripts/assets/nightfall/jua-subset.woff2').read_bytes()).decode()
    host = '[data-workspace-area="conversation"]:not([data-side-chat-pane] *)'
    target = host + ' > [data-assistant-citation-viewport]'
    header = '[data-chat-header]:not([data-side-chat-pane] *)'
    layers = 'var(--nightfall-sleigh), var(--nightfall-moon), var(--nightfall-tree), var(--nightfall-tree), var(--nightfall-gift-red), var(--nightfall-gift-green)'
    still = 'calc(100% - 7%) 14px, 3% calc(100% - 10px), 97% calc(100% - 6px), 9% calc(100% - 8px), 91% calc(100% - 10px)'
    return f"""
/* Jua, the Nightfall app's display face (SIL Open Font License), for headings. */
@font-face {{ font-family: "Nightfall Jua"; src: url("data:font/woff2;base64,{jua}") format("woff2"); font-display: swap; }}
[data-chat-composer-stack] h1, {header} :is(h1, h2) {{ font-family: "Nightfall Jua", system-ui, sans-serif !important; font-weight: 400 !important; letter-spacing: 0 !important; }}

/* Santa flies left to right past the moon, reindeer leading; trees and gifts stand along the bottom. */
{host} {{
  --nightfall-sleigh: {svg_url(santa_svg())};
  --nightfall-moon: {svg_url(moon_svg())};
  --nightfall-tree: {svg_url(tree_svg())};
  --nightfall-gift-red: {svg_url(gift_svg(RED))};
  --nightfall-gift-green: {svg_url(gift_svg('#24755e'))};
}}
{target}::before {{
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none !important;
  background-image: {layers};
  background-repeat: no-repeat;
  background-size: 250px auto, 84px 84px, clamp(36px, 7vw, 56px) auto, clamp(30px, 6vw, 46px) auto, clamp(20px, 3.4vw, 28px) auto, clamp(18px, 3vw, 24px) auto;
  background-position: -320px 70px, {still};
  animation: t3-nightfall-sleigh var(--nightfall-sleigh-time, 34s) linear infinite;
  animation-play-state: var(--theme-motion-state, running);
}}
@keyframes t3-nightfall-sleigh {{
  0% {{ background-position: -320px 62px, {still}; }}
  40% {{ background-position: calc(100% + 320px) 26px, {still}; }}
  100% {{ background-position: calc(100% + 320px) 26px, {still}; }}
}}

/* Click in the chat and the snowmen hop. */
{target}::after {{ transition: translate .7s cubic-bezier(.32, .72, 0, 1); }}
{host}:active > [data-assistant-citation-viewport]::after {{ translate: 0 -10px; transition: translate .16s cubic-bezier(.23, 1, .32, 1); }}

/* Fairy lights along the chat header, like the app's title bar. */
{header} {{ position: relative !important; }}
{header}::after {{
  content: "" !important;
  position: absolute !important;
  left: 12px !important;
  right: 12px !important;
  bottom: -12px !important;
  height: 0 !important;
  z-index: 30 !important;
  pointer-events: none !important;
  border-style: solid !important;
  border-color: transparent !important;
  border-width: 30px 54px 0 54px !important;
  border-image-source: var(--nightfall-lights) !important;
  border-image-slice: 60 108 0 108 !important;
  border-image-width: 30px 54px 0 54px !important;
  border-image-repeat: round !important;
  filter: opacity(var(--nightfall-light-brightness, 1));
  animation: t3-nightfall-glow 3.6s ease-in-out infinite -1.8s;
  animation-play-state: var(--theme-motion-state, running);
}}
@media (prefers-reduced-motion: reduce) {{
  {target}::before {{ animation: none !important; background-position: -320px 26px, {still}; }}
  {header}::after {{ animation: none !important; }}
}}
"""


def main():
    assets = render_assets()
    composer = '[data-chat-composer-main-surface]:not([data-side-chat-pane] *)'
    css = f'''/* Nightfall: a light snow rim and warm fairy lights on the composer box. */
:root {{ --nightfall-bare: {assets['bare']['base']}; }}
:root.dark {{
  --nightfall-snowy: {assets['dark']['base']};
  --nightfall-ledge: var(--nightfall-snowy);
  --nightfall-lights: {assets['dark']['glow']};
}}
:root:not(.dark) {{
  --nightfall-snowy: {assets['light']['base']};
  --nightfall-ledge: var(--nightfall-snowy);
  --nightfall-lights: {assets['light']['glow']};
}}

{composer} {{
  position: relative !important;
}}
{composer}::before,
{composer}::after {{
  content: "" !important;
  display: block !important;
  position: absolute !important;
  top: -14px !important;
  left: 12px !important;
  right: 12px !important;
  bottom: auto !important;
  width: auto !important;
  height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  background: transparent !important;
  border-style: solid !important;
  border-color: transparent !important;
  border-width: 30px 54px 0 54px !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  pointer-events: none !important;
  border-image-slice: 60 108 0 108 !important;
  border-image-width: 30px 54px 0 54px !important;
  border-image-repeat: round !important;
}}
{composer}::before {{
  z-index: 25 !important;
  border-image-source: var(--nightfall-ledge) !important;
}}
{composer}::after {{
  z-index: 26 !important;
  border-image-source: var(--nightfall-lights) !important;
  filter: opacity(var(--nightfall-light-brightness, 1));
  animation: t3-nightfall-glow 3.6s ease-in-out infinite;
  animation-play-state: var(--theme-motion-state, running);
}}

/* Snow stays inside the conversation bounds and never intercepts input. */
[data-workspace-area="conversation"] {{
 position: relative;
 isolation: isolate;
 --nightfall-flake: rgba(235,244,250,.48);
}}
:root:not(.dark) [data-workspace-area="conversation"] {{ --nightfall-flake: rgba(255,255,255,.95); }}
:root:not(.dark) [data-workspace-area="conversation"]::before,
:root:not(.dark) [data-workspace-area="conversation"]::after {{ filter: drop-shadow(0 1px 1px rgba(115,143,163,.32)); }}
[data-workspace-area="conversation"]::before,
[data-workspace-area="conversation"]::after {{
 content: "";
 position: absolute;
 inset: 0;
 pointer-events: none !important;
 z-index: 0;
 background-image:
 radial-gradient(circle at 19px 37px, var(--nightfall-flake) 0 1px, transparent 1.7px),
 radial-gradient(circle at 173px 119px, var(--nightfall-flake) 0 1.5px, transparent 2.2px),
 radial-gradient(circle at 91px 241px, var(--nightfall-flake) 0 .8px, transparent 1.5px),
 radial-gradient(circle at 287px 337px, var(--nightfall-flake) 0 1.2px, transparent 2px);
 opacity: var(--nightfall-snow-intensity, 1);
 background-size: calc(347px / var(--nightfall-snow-density, 1)) 420px;
 animation: t3-nightfall-snow var(--nightfall-snow-duration, 22s) linear infinite;
 animation-play-state: var(--theme-motion-state, running);
}}
[data-workspace-area="conversation"]::after {{
 background-size: calc(503px / var(--nightfall-snow-density, 1)) 600px;
 opacity: calc(var(--nightfall-snow-intensity, 1) * .55);
 animation: t3-nightfall-snow-far calc(var(--nightfall-snow-duration, 22s) * 1.68) linear infinite;
 animation-delay: -19s;
 animation-play-state: var(--theme-motion-state, running);
}}
@keyframes t3-nightfall-snow {{ from {{ background-position: 0 -420px; }} to {{ background-position: 0 0; }} }}
@keyframes t3-nightfall-snow-far {{ from {{ background-position: 70px -600px; }} to {{ background-position: 70px 0; }} }}
@media (prefers-reduced-motion: reduce) {{
 [data-workspace-area="conversation"]::before,
 [data-workspace-area="conversation"]::after {{ animation: none !important; }}
}}

@keyframes t3-nightfall-glow {{
  0%, 100% {{ opacity: 1; }}
  50% {{ opacity: .66; }}
}}
@media (prefers-reduced-motion: reduce) {{
  {composer}::after {{ animation: none !important; opacity: 1 !important; }}
}}
'''
    css += snowman_css()
    css += art_css()
    dark, light = palette(True), palette(False)
    theme = {
        'version': 1,
        'id': 'nightfall-christmas',
        'name': 'Nightfall',
        'appearance': 'dark',
        'canvas': dark['canvas'],
        'accent': dark['accent'],
        'colors': dark,
        'variants': {'light': light},
        'css': css,
    }
    assert len(css) < 99_000, f'CSS too long: {len(css)}'
    encoded = json.dumps(theme, indent=2) + '\n'
    DOWNLOAD.write_text(encoded)
    if INSTALLED.parent.exists():
        INSTALLED.write_text(encoded)
    print(f'Wrote {DOWNLOAD} (css={len(css)} chars)')


if __name__ == '__main__':
    main()
