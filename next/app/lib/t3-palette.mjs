/*
 * T3 Code theme palette logic, ported to plain JavaScript for the theme gallery
 * preview so it fills in theme colors exactly like the real app.
 *
 * Ported from T3 Code (https://github.com/pingdotgg/t3code):
 *   - apps/web/src/themePalette.ts      (publishedThemeColors, createVividThemeColors,
 *                                        lenientThemeColorOverrides, color helpers,
 *                                        APP_THEME_VARIABLES, getDefaultThemeColors)
 *   - packages/shared/src/themePalettes.ts (THEME_COLOR_ROLES, T3_CHAT_THEME palettes)
 * The CSS color parsing/conversion mirrors culori 4.0.2 (MIT, Copyright (c) Dan Burzo),
 * which themePalette.ts uses via `culori/css` + `culori/fn`.
 *
 * MIT License
 *
 * Copyright (c) 2026 T3 Tools Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Output formats match the real app: defaults are the T3 Chat palette's literal
 * `oklch(...)` strings, generated and override colors are canonical
 * `oklch(L C h)` / `oklch(L C h / a)` strings (toCanonicalThemeColor).
 *
 * Known gap: CSS `color()` with a98-rgb, prophoto-rgb or rec2020 profiles is not
 * parsed (those overrides are dropped); srgb, srgb-linear, display-p3, xyz,
 * xyz-d65 and xyz-d50 are supported, as are hex, named colors, rgb(), hsl(),
 * hwb(), lab(), lch(), oklab() and oklch().
 */

/* ------------------------------------------------------------------------ */
/* Roles and defaults (packages/shared/src/themePalettes.ts)                */
/* ------------------------------------------------------------------------ */

export const THEME_COLOR_ROLES = Object.freeze([
  "canvas",
  "chrome",
  "toolbar",
  "toolbarForeground",
  "toolbarBorder",
  "toolbarControl",
  "toolbarControlForeground",
  "toolbarControlHover",
  "surface",
  "surfaceRaised",
  "surfaceOverlay",
  "text",
  "textMuted",
  "border",
  "input",
  "focus",
  "accent",
  "accentForeground",
  "secondary",
  "secondaryForeground",
  "muted",
  "mutedForeground",
  "placeholder",
  "secondaryLabel",
  "iconMuted",
  "error",
  "errorForeground",
  "errorSurface",
  "warning",
  "warningForeground",
  "warningSurface",
  "update",
  "updateForeground",
  "updateSurface",
  "accentSurface",
  "accentSurfaceForeground",
  "messageSurface",
  "messageForeground",
  "messageAction",
  "messageActionForeground",
  "messageActionHover",
  "codeBackground",
  "codeForeground",
  "searchMatchBackground",
  "searchMatchForeground",
  "searchMatchActiveBackground",
  "searchMatchActiveForeground",
  "sidebar",
  "sidebarForeground",
  "sidebarMutedForeground",
  "sidebarControlSurface",
  "sidebarRowHover",
  "sidebarRowActive",
  "sidebarRowSelected",
  "sidebarBorder",
  "terminalBackground",
  "terminalForeground",
  "terminalCursor",
  "terminalSelection",
  "terminalScrollbar",
  "terminalScrollbarHover",
]);

const THEME_COLOR_ROLE_SET = new Set(THEME_COLOR_ROLES);

// getDefaultThemeColors (themePalette.ts) returns the built-in T3 Chat theme:
// T3_CHAT_THEME.colors for light, T3_CHAT_THEME.variants.dark for dark.
// (Not the T3_CODE_*_THEME_COLORS palettes, and the web-painted overrides in
// STANDARD_WEB_PAINTED_COLORS only feed getStandardPaintedThemeColors for
// context-chip solves on the stock theme, so they do not touch these defaults.)
const T3_CHAT_LIGHT_COLORS = Object.freeze({
  canvas: "oklch(0.982446 0.010114 325.653)",
  chrome: "oklch(0.982446 0.010114 325.653)",
  toolbar: "oklch(0.982446 0.010114 325.653)",
  toolbarForeground: "oklch(0.325698 0.116116 325.037)",
  toolbarBorder: "oklch(0.856784 0.082879 328.911)",
  toolbarControl: "oklch(0.939552 0.024286 321.664)",
  toolbarControlForeground: "oklch(0.325698 0.116116 325.037)",
  toolbarControlHover: "oklch(0.884525 0.041658 337.177)",
  surface: "oklch(0.971835 0.012884 321.894)",
  surfaceRaised: "oklch(0.988235 0.005049 325.615)",
  surfaceOverlay: "oklch(1 0 0)",
  text: "oklch(0.325698 0.116116 325.037)",
  textMuted: "oklch(0.494754 0.190937 354.544)",
  border: "oklch(0.923531 0.021247 328.096)",
  input: "oklch(0.851713 0.055822 336.6)",
  focus: "oklch(0.591646 0.217985 0.584)",
  accent: "oklch(0.591646 0.217985 0.584)",
  accentForeground: "oklch(1 0 0)",
  secondary: "oklch(0.869588 0.06751 334.899)",
  secondaryForeground: "oklch(0.444777 0.134061 324.799)",
  muted: "oklch(0.802407 0.090963 345.892)",
  mutedForeground: "oklch(0.428932 0.163929 354.332)",
  placeholder: "oklch(0.549927 0.090215 323.149)",
  secondaryLabel: "oklch(0.494754 0.190937 354.544)",
  iconMuted: "oklch(0.494754 0.190937 354.544)",
  error: "oklch(0.627117 0.248974 7.734)",
  errorForeground: "oklch(0.458704 0.169677 3.815)",
  errorSurface: "oklch(0.942787 0.032076 344.963)",
  warning: "oklch(0.76859 0.164659 70.08)",
  warningForeground: "oklch(0.54612 0.143036 48.949)",
  warningSurface: "oklch(0.962901 0.015297 48.56)",
  update: "oklch(0.591646 0.217985 0.584)",
  updateForeground: "oklch(0.494754 0.190937 354.544)",
  updateSurface: "oklch(0.930264 0.036194 341.45)",
  accentSurface: "oklch(0.939552 0.024286 321.664)",
  accentSurfaceForeground: "oklch(0.396296 0.025134 285.196)",
  messageSurface: "oklch(0.926746 0.037898 332.6)",
  messageForeground: "oklch(0.354591 0.093575 307.568)",
  messageAction: "oklch(0.591646 0.217985 0.584)",
  messageActionForeground: "oklch(1 0 0)",
  messageActionHover: "oklch(0.539042 0.197866 0.305)",
  codeBackground: "oklch(0.953855 0.019695 315.668)",
  codeForeground: "oklch(0.445128 0.13005 307.026)",
  searchMatchBackground: "oklch(0.915 0.11 85)",
  searchMatchForeground: "oklch(0.216164 0.028283 77.423)",
  searchMatchActiveBackground: "oklch(0.774202 0.151946 74.331)",
  searchMatchActiveForeground: "oklch(0.216164 0.028283 77.423)",
  sidebar: "oklch(0.928886 0.031178 322.592)",
  sidebarForeground: "oklch(0.396296 0.025134 285.196)",
  sidebarMutedForeground: "oklch(0.494754 0.190937 354.544)",
  sidebarControlSurface: "oklch(0.978851 0.001321 106.424)",
  sidebarRowHover: "oklch(0.978851 0.001321 106.424)",
  sidebarRowActive: "oklch(0.978851 0.001321 106.424)",
  sidebarRowSelected: "oklch(0.978851 0.001321 106.424)",
  sidebarBorder: "oklch(0.938313 0.002552 48.717)",
  terminalBackground: "oklch(0.982446 0.010114 325.653)",
  terminalForeground: "oklch(0.325698 0.116116 325.037)",
  terminalCursor: "oklch(0.591646 0.217985 0.584)",
  terminalSelection: "oklch(0.869588 0.06751 334.899)",
  terminalScrollbar: "oklch(0.851713 0.055822 336.6)",
  terminalScrollbarHover: "oklch(0.802407 0.090963 345.892)",
});

const T3_CHAT_DARK_COLORS = Object.freeze({
  canvas: "oklch(0.22813 0.020366 307.469)",
  chrome: "oklch(0.22813 0.020366 307.469)",
  toolbar: "oklch(0.22813 0.020366 307.469)",
  toolbarForeground: "oklch(0.980735 0.004092 301.426)",
  toolbarBorder: "oklch(0.266943 0.015262 302.425)",
  toolbarControl: "oklch(0.313674 0.030572 310.061)",
  toolbarControlForeground: "oklch(0.848252 0.038248 307.961)",
  toolbarControlHover: "oklch(0.364912 0.050794 308.491)",
  surface: "oklch(0.267101 0.02016 311.799)",
  surfaceRaised: "oklch(0.279864 0.021572 309.532)",
  surfaceOverlay: "oklch(0.154761 0.01316 338.901)",
  text: "oklch(0.980735 0.004092 301.426)",
  textMuted: "oklch(0.880303 0.03077 342.696)",
  border: "oklch(0.266943 0.015262 302.425)",
  input: "oklch(0.266817 0.02897 344.461)",
  focus: "oklch(0.591646 0.217985 0.584)",
  accent: "oklch(0.460685 0.185347 4.099)",
  accentForeground: "oklch(0.901233 0.057189 343.694)",
  secondary: "oklch(0.313674 0.030572 310.061)",
  secondaryForeground: "oklch(0.848252 0.038248 307.961)",
  muted: "oklch(0.360924 0.021469 316.83)",
  mutedForeground: "oklch(0.880303 0.03077 342.696)",
  placeholder: "oklch(0.657087 0.028226 307.985)",
  secondaryLabel: "oklch(0.880303 0.03077 342.696)",
  iconMuted: "oklch(0.848252 0.038248 307.961)",
  error: "oklch(0.458704 0.169677 3.815)",
  errorForeground: "oklch(0.901233 0.057189 343.694)",
  errorSurface: "oklch(0.259022 0.04799 340.062)",
  warning: "oklch(0.76859 0.164659 70.08)",
  warningForeground: "oklch(0.836861 0.164422 84.429)",
  warningSurface: "oklch(0.321706 0.036256 60.806)",
  update: "oklch(0.460685 0.185347 4.099)",
  updateForeground: "oklch(0.901233 0.057189 343.694)",
  updateSurface: "oklch(0.256077 0.063004 342.914)",
  accentSurface: "oklch(0.364912 0.050794 308.491)",
  accentSurfaceForeground: "oklch(0.964695 0.009139 341.803)",
  messageSurface: "oklch(0.273791 0.025541 309.079)",
  messageForeground: "oklch(0.949872 0.021269 306.838)",
  messageAction: "oklch(0.460685 0.185347 4.099)",
  messageActionForeground: "oklch(0.901233 0.057189 343.694)",
  messageActionHover: "oklch(0.458754 0.184639 3.857)",
  codeBackground: "oklch(0.22813 0.020366 307.469)",
  codeForeground: "oklch(0.848703 0.064239 306.645)",
  searchMatchBackground: "oklch(0.55 0.1 85)",
  searchMatchForeground: "oklch(0.970151 0 0)",
  searchMatchActiveBackground: "oklch(0.774202 0.151946 74.331)",
  searchMatchActiveForeground: "oklch(0.216164 0.028283 77.423)",
  sidebar: "oklch(0.185778 0.019368 322.159)",
  sidebarForeground: "oklch(0.967434 0.001326 286.375)",
  sidebarMutedForeground: "oklch(0.880303 0.03077 342.696)",
  sidebarControlSurface: "oklch(0.23366 0.026081 338.196)",
  sidebarRowHover: "oklch(0.23366 0.026081 338.196)",
  sidebarRowActive: "oklch(0.23366 0.026081 338.196)",
  sidebarRowSelected: "oklch(0.23366 0.026081 338.196)",
  sidebarBorder: "oklch(0.269132 0.030766 351.067)",
  terminalBackground: "oklch(0.22813 0.020366 307.469)",
  terminalForeground: "oklch(0.980735 0.004092 301.426)",
  terminalCursor: "oklch(0.591646 0.217985 0.584)",
  terminalSelection: "oklch(0.313674 0.030572 310.061)",
  terminalScrollbar: "oklch(0.266817 0.02897 344.461)",
  terminalScrollbarHover: "oklch(0.360924 0.021469 316.83)",
});

// APP_THEME_VARIABLES (themePalette.ts). Mostly --app-theme-<kebab-role>, but note
// terminalSelection -> --app-theme-terminal-selection-background.
export const THEME_COLOR_VARIABLES = Object.freeze({
  canvas: "--app-theme-canvas",
  chrome: "--app-theme-chrome",
  toolbar: "--app-theme-toolbar",
  toolbarForeground: "--app-theme-toolbar-foreground",
  toolbarBorder: "--app-theme-toolbar-border",
  toolbarControl: "--app-theme-toolbar-control",
  toolbarControlForeground: "--app-theme-toolbar-control-foreground",
  toolbarControlHover: "--app-theme-toolbar-control-hover",
  surface: "--app-theme-surface",
  surfaceRaised: "--app-theme-surface-raised",
  surfaceOverlay: "--app-theme-surface-overlay",
  text: "--app-theme-text",
  textMuted: "--app-theme-text-muted",
  border: "--app-theme-border",
  input: "--app-theme-input",
  focus: "--app-theme-focus",
  accent: "--app-theme-accent",
  accentForeground: "--app-theme-accent-foreground",
  secondary: "--app-theme-secondary",
  secondaryForeground: "--app-theme-secondary-foreground",
  muted: "--app-theme-muted",
  mutedForeground: "--app-theme-muted-foreground",
  placeholder: "--app-theme-placeholder",
  secondaryLabel: "--app-theme-secondary-label",
  iconMuted: "--app-theme-icon-muted",
  error: "--app-theme-error",
  errorForeground: "--app-theme-error-foreground",
  errorSurface: "--app-theme-error-surface",
  warning: "--app-theme-warning",
  warningForeground: "--app-theme-warning-foreground",
  warningSurface: "--app-theme-warning-surface",
  update: "--app-theme-update",
  updateForeground: "--app-theme-update-foreground",
  updateSurface: "--app-theme-update-surface",
  accentSurface: "--app-theme-accent-surface",
  accentSurfaceForeground: "--app-theme-accent-surface-foreground",
  messageSurface: "--app-theme-message-surface",
  messageForeground: "--app-theme-message-foreground",
  messageAction: "--app-theme-message-action",
  messageActionForeground: "--app-theme-message-action-foreground",
  messageActionHover: "--app-theme-message-action-hover",
  codeBackground: "--app-theme-code-background",
  codeForeground: "--app-theme-code-foreground",
  searchMatchBackground: "--app-theme-search-match-background",
  searchMatchForeground: "--app-theme-search-match-foreground",
  searchMatchActiveBackground: "--app-theme-search-match-active-background",
  searchMatchActiveForeground: "--app-theme-search-match-active-foreground",
  sidebar: "--app-theme-sidebar",
  sidebarForeground: "--app-theme-sidebar-foreground",
  sidebarMutedForeground: "--app-theme-sidebar-muted-foreground",
  sidebarControlSurface: "--app-theme-sidebar-control-surface",
  sidebarRowHover: "--app-theme-sidebar-row-hover",
  sidebarRowActive: "--app-theme-sidebar-row-active",
  sidebarRowSelected: "--app-theme-sidebar-row-selected",
  sidebarBorder: "--app-theme-sidebar-border",
  terminalBackground: "--app-theme-terminal-background",
  terminalForeground: "--app-theme-terminal-foreground",
  terminalCursor: "--app-theme-terminal-cursor",
  terminalSelection: "--app-theme-terminal-selection-background",
  terminalScrollbar: "--app-theme-terminal-scrollbar",
  terminalScrollbarHover: "--app-theme-terminal-scrollbar-hover",
});

const NAMED_COLORS = Object.fromEntries(
  "aliceblue:f0f8ff,antiquewhite:faebd7,aqua:00ffff,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,black:000000,blanchedalmond:ffebcd,blue:0000ff,blueviolet:8a2be2,brown:a52a2a,burlywood:deb887,cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc,crimson:dc143c,cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9,darkgreen:006400,darkgrey:a9a9a9,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f,darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f,darkslateblue:483d8b,darkslategray:2f4f4f,darkslategrey:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3,deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dimgrey:696969,dodgerblue:1e90ff,firebrick:b22222,floralwhite:fffaf0,forestgreen:228b22,fuchsia:ff00ff,gainsboro:dcdcdc,ghostwhite:f8f8ff,gold:ffd700,goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,grey:808080,honeydew:f0fff0,hotpink:ff69b4,indianred:cd5c5c,indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff,lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightgrey:d3d3d3,lightpink:ffb6c1,lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightslategrey:778899,lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff,maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,mediumpurple:9370db,mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc,mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500,orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,purple:800080,rebeccapurple:663399,red:ff0000,rosybrown:bc8f8f,royalblue:4169e1,saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d,silver:c0c0c0,skyblue:87ceeb,slateblue:6a5acd,slategray:708090,slategrey:708090,snow:fffafa,springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,tomato:ff6347,turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00,yellowgreen:9acd32"
    .split(",")
    .map((entry) => entry.split(":")),
);

/* ------------------------------------------------------------------------ */
/* CSS color parsing (mirrors culori 4.0.2 parse() with the culori/css modes) */
/* ------------------------------------------------------------------------ */

const Tok = {
  Function: "function",
  Ident: "ident",
  Number: "number",
  Percentage: "percentage",
  ParenClose: ")",
  None: "none",
  Hue: "hue",
  Alpha: "alpha",
};

// eslint-disable-next-line no-control-regex
const IdentStartCodePoint = /[^\x00-\x7F]|[a-zA-Z_]/;
// eslint-disable-next-line no-control-regex
const IdentCodePoint = /[^\x00-\x7F]|[-\w]/;
const HUE_UNITS = { deg: 1, rad: 180 / Math.PI, grad: 9 / 10, turn: 360 };

function tokenize(str = "") {
  const chars = str.trim();
  const tokens = [];
  let i = 0;

  const isNum = () => {
    const ch = chars[i];
    const ch1 = chars[i + 1];
    if (ch === "-" || ch === "+") {
      return /\d/.test(ch1) || (ch1 === "." && /\d/.test(chars[i + 2]));
    }
    if (ch === ".") return /\d/.test(ch1);
    return /\d/.test(ch);
  };
  const isIdent = () => {
    if (i >= chars.length) return false;
    const ch = chars[i];
    if (IdentStartCodePoint.test(ch)) return true;
    if (ch === "-") {
      if (chars.length - i < 2) return false;
      const ch1 = chars[i + 1];
      return ch1 === "-" || IdentStartCodePoint.test(ch1);
    }
    return false;
  };
  const digits = () => {
    let v = "";
    while (/\d/.test(chars[i])) v += chars[i++];
    return v;
  };
  const ident = () => {
    let v = "";
    while (i < chars.length && IdentCodePoint.test(chars[i])) v += chars[i++];
    return v;
  };
  const num = () => {
    let value = "";
    if (chars[i] === "-" || chars[i] === "+") value += chars[i++];
    value += digits();
    if (chars[i] === "." && /\d/.test(chars[i + 1])) value += chars[i++] + digits();
    if (chars[i] === "e" || chars[i] === "E") {
      if ((chars[i + 1] === "-" || chars[i + 1] === "+") && /\d/.test(chars[i + 2])) {
        value += chars[i++] + chars[i++] + digits();
      } else if (/\d/.test(chars[i + 1])) {
        value += chars[i++] + digits();
      }
    }
    if (isIdent()) {
      const id = ident();
      if (id === "deg" || id === "rad" || id === "turn" || id === "grad") {
        return { type: Tok.Hue, value: value * HUE_UNITS[id] };
      }
      return undefined;
    }
    if (chars[i] === "%") {
      i++;
      return { type: Tok.Percentage, value: +value };
    }
    return { type: Tok.Number, value: +value };
  };
  const identlike = () => {
    const v = ident();
    if (chars[i] === "(") {
      i++;
      return { type: Tok.Function, value: v };
    }
    if (v === "none") return { type: Tok.None, value: undefined };
    return { type: Tok.Ident, value: v };
  };

  while (i < chars.length) {
    const ch = chars[i++];
    if (ch === "\n" || ch === "\t" || ch === " ") {
      while (i < chars.length && (chars[i] === "\n" || chars[i] === "\t" || chars[i] === " ")) {
        i++;
      }
      continue;
    }
    if (ch === ",") return undefined;
    if (ch === ")") {
      tokens.push({ type: Tok.ParenClose });
      continue;
    }
    if (ch === "+") {
      i--;
      if (isNum()) {
        tokens.push(num());
        continue;
      }
      return undefined;
    }
    if (ch === "-") {
      i--;
      if (isNum()) {
        tokens.push(num());
        continue;
      }
      if (isIdent()) {
        tokens.push({ type: Tok.Ident, value: ident() });
        continue;
      }
      return undefined;
    }
    if (ch === ".") {
      i--;
      if (isNum()) {
        tokens.push(num());
        continue;
      }
      return undefined;
    }
    if (ch === "/") {
      while (i < chars.length && (chars[i] === "\n" || chars[i] === "\t" || chars[i] === " ")) {
        i++;
      }
      if (isNum()) {
        const alpha = num();
        if (alpha && alpha.type !== Tok.Hue) {
          tokens.push({ type: Tok.Alpha, value: alpha });
          continue;
        }
      }
      if (isIdent() && ident() === "none") {
        tokens.push({ type: Tok.Alpha, value: { type: Tok.None, value: undefined } });
        continue;
      }
      return undefined;
    }
    if (/\d/.test(ch)) {
      i--;
      tokens.push(num());
      continue;
    }
    if (IdentStartCodePoint.test(ch)) {
      i--;
      tokens.push(identlike());
      continue;
    }
    return undefined;
  }
  return tokens;
}

function consumeCoords(tokens, includeHue) {
  const coords = [];
  while (tokens._i < tokens.length) {
    const token = tokens[tokens._i++];
    if (!token) return undefined;
    if (
      token.type === Tok.None ||
      token.type === Tok.Number ||
      token.type === Tok.Alpha ||
      token.type === Tok.Percentage ||
      (includeHue && token.type === Tok.Hue)
    ) {
      coords.push(token);
      continue;
    }
    if (token.type === Tok.ParenClose) {
      if (tokens._i < tokens.length) return undefined;
      continue;
    }
    return undefined;
  }
  if (coords.length < 3 || coords.length > 4) return undefined;
  if (coords.length === 4) {
    if (coords[3].type !== Tok.Alpha) return undefined;
    coords[3] = coords[3].value;
  }
  if (coords.length === 3) coords.push({ type: Tok.None, value: undefined });
  return coords.every((c) => c.type !== Tok.Alpha) ? coords : undefined;
}

function parseModernSyntax(tokens, includeHue) {
  tokens._i = 0;
  const token = tokens[tokens._i++];
  if (!token || token.type !== Tok.Function) return undefined;
  const coords = consumeCoords(tokens, includeHue);
  if (!coords) return undefined;
  coords.unshift(token.value);
  return coords;
}

const COLOR_PROFILES = {
  srgb: { mode: "rgb", channels: ["r", "g", "b", "alpha"] },
  "srgb-linear": { mode: "lrgb", channels: ["r", "g", "b", "alpha"] },
  "display-p3": { mode: "p3", channels: ["r", "g", "b", "alpha"] },
  xyz: { mode: "xyz65", channels: ["x", "y", "z", "alpha"] },
  "xyz-d65": { mode: "xyz65", channels: ["x", "y", "z", "alpha"] },
  "xyz-d50": { mode: "xyz50", channels: ["x", "y", "z", "alpha"] },
};

function parseColorSyntax(tokens) {
  tokens._i = 0;
  let token = tokens[tokens._i++];
  if (!token || token.type !== Tok.Function || token.value !== "color") return undefined;
  token = tokens[tokens._i++];
  if (!token || token.type !== Tok.Ident) return undefined;
  const profile = COLOR_PROFILES[token.value];
  if (!profile) return undefined;
  const res = { mode: profile.mode };
  const coords = consumeCoords(tokens, false);
  if (!coords) return undefined;
  for (let ii = 0; ii < profile.channels.length; ii++) {
    const c = coords[ii];
    const ch = profile.channels[ii];
    if (c.type !== Tok.None) {
      res[ch] = c.type === Tok.Number ? c.value : c.value / 100;
      if (ch === "alpha") res[ch] = Math.max(0, Math.min(1, res[ch]));
    }
  }
  return res;
}

const clampAlpha = (alpha) =>
  Math.min(1, Math.max(0, alpha.type === Tok.Number ? alpha.value : alpha.value / 100));

function parseRgbModern(_color, parsed) {
  if (!parsed || (parsed[0] !== "rgb" && parsed[0] !== "rgba")) return undefined;
  const res = { mode: "rgb" };
  const [, r, g, b, alpha] = parsed;
  if (r.type === Tok.Hue || g.type === Tok.Hue || b.type === Tok.Hue) return undefined;
  if (r.type !== Tok.None) res.r = r.type === Tok.Number ? r.value / 255 : r.value / 100;
  if (g.type !== Tok.None) res.g = g.type === Tok.Number ? g.value / 255 : g.value / 100;
  if (b.type !== Tok.None) res.b = b.type === Tok.Number ? b.value / 255 : b.value / 100;
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseHexNumber(color, len) {
  if (typeof color !== "number") return undefined;
  if (len === 3) {
    return {
      mode: "rgb",
      r: (((color >> 8) & 0xf) | ((color >> 4) & 0xf0)) / 255,
      g: (((color >> 4) & 0xf) | (color & 0xf0)) / 255,
      b: ((color & 0xf) | ((color << 4) & 0xf0)) / 255,
    };
  }
  if (len === 4) {
    return {
      mode: "rgb",
      r: (((color >> 12) & 0xf) | ((color >> 8) & 0xf0)) / 255,
      g: (((color >> 8) & 0xf) | ((color >> 4) & 0xf0)) / 255,
      b: (((color >> 4) & 0xf) | (color & 0xf0)) / 255,
      alpha: ((color & 0xf) | ((color << 4) & 0xf0)) / 255,
    };
  }
  if (len === 6) {
    return {
      mode: "rgb",
      r: ((color >> 16) & 0xff) / 255,
      g: ((color >> 8) & 0xff) / 255,
      b: (color & 0xff) / 255,
    };
  }
  if (len === 8) {
    return {
      mode: "rgb",
      r: ((color >> 24) & 0xff) / 255,
      g: ((color >> 16) & 0xff) / 255,
      b: ((color >> 8) & 0xff) / 255,
      alpha: (color & 0xff) / 255,
    };
  }
  return undefined;
}

const HEX_RE = /^#?([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})$/i;
function parseHex(color) {
  const match = color.match(HEX_RE);
  return match ? parseHexNumber(parseInt(match[1], 16), match[1].length) : undefined;
}

const RX_NUM = "([+-]?\\d*\\.?\\d+(?:[eE][+-]?\\d+)?)";
const RX_PER = `${RX_NUM}%`;
const RX_NUM_PER = `(?:${RX_NUM}%|${RX_NUM})`;
const RX_HUE = `(?:${RX_NUM}(deg|grad|rad|turn)|${RX_NUM})`;
const RX_COMMA = "\\s*,\\s*";
const RGB_NUM_OLD = new RegExp(
  `^rgba?\\(\\s*${RX_NUM}${RX_COMMA}${RX_NUM}${RX_COMMA}${RX_NUM}\\s*(?:,\\s*${RX_NUM_PER}\\s*)?\\)$`,
);
const RGB_PER_OLD = new RegExp(
  `^rgba?\\(\\s*${RX_PER}${RX_COMMA}${RX_PER}${RX_COMMA}${RX_PER}\\s*(?:,\\s*${RX_NUM_PER}\\s*)?\\)$`,
);
const HSL_OLD = new RegExp(
  `^hsla?\\(\\s*${RX_HUE}${RX_COMMA}${RX_PER}${RX_COMMA}${RX_PER}\\s*(?:,\\s*${RX_NUM_PER}\\s*)?\\)$`,
);

function parseRgbLegacy(color) {
  const res = { mode: "rgb" };
  let match;
  if ((match = color.match(RGB_NUM_OLD))) {
    if (match[1] !== undefined) res.r = match[1] / 255;
    if (match[2] !== undefined) res.g = match[2] / 255;
    if (match[3] !== undefined) res.b = match[3] / 255;
  } else if ((match = color.match(RGB_PER_OLD))) {
    if (match[1] !== undefined) res.r = match[1] / 100;
    if (match[2] !== undefined) res.g = match[2] / 100;
    if (match[3] !== undefined) res.b = match[3] / 100;
  } else {
    return undefined;
  }
  if (match[4] !== undefined) res.alpha = Math.max(0, Math.min(1, match[4] / 100));
  else if (match[5] !== undefined) res.alpha = Math.max(0, Math.min(1, +match[5]));
  return res;
}

function parseNamed(color) {
  const hex = NAMED_COLORS[color.toLowerCase()];
  return hex === undefined ? undefined : parseHexNumber(parseInt(hex, 16), 6);
}

function parseTransparent(color) {
  return color === "transparent" ? { mode: "rgb", r: 0, g: 0, b: 0, alpha: 0 } : undefined;
}

function hueToDeg(val, unit) {
  switch (unit) {
    case "deg":
      return +val;
    case "rad":
      return (val / Math.PI) * 180;
    case "grad":
      return (val / 10) * 9;
    case "turn":
      return val * 360;
    default:
      return undefined;
  }
}

function parseHslModern(_color, parsed) {
  if (!parsed || (parsed[0] !== "hsl" && parsed[0] !== "hsla")) return undefined;
  const res = { mode: "hsl" };
  const [, h, s, l, alpha] = parsed;
  if (h.type !== Tok.None) {
    if (h.type === Tok.Percentage) return undefined;
    res.h = h.value;
  }
  if (s.type !== Tok.None) {
    if (s.type === Tok.Hue) return undefined;
    res.s = s.value / 100;
  }
  if (l.type !== Tok.None) {
    if (l.type === Tok.Hue) return undefined;
    res.l = l.value / 100;
  }
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseHslLegacy(color) {
  const match = color.match(HSL_OLD);
  if (!match) return undefined;
  const res = { mode: "hsl" };
  if (match[3] !== undefined) res.h = +match[3];
  else if (match[1] !== undefined && match[2] !== undefined) res.h = hueToDeg(match[1], match[2]);
  if (match[4] !== undefined) res.s = Math.min(Math.max(0, match[4] / 100), 1);
  if (match[5] !== undefined) res.l = Math.min(Math.max(0, match[5] / 100), 1);
  if (match[6] !== undefined) res.alpha = Math.max(0, Math.min(1, match[6] / 100));
  else if (match[7] !== undefined) res.alpha = Math.max(0, Math.min(1, +match[7]));
  return res;
}

function parseHwb(_color, parsed) {
  if (!parsed || parsed[0] !== "hwb") return undefined;
  const res = { mode: "hwb" };
  const [, h, w, b, alpha] = parsed;
  if (h.type !== Tok.None) {
    if (h.type === Tok.Percentage) return undefined;
    res.h = h.value;
  }
  if (w.type !== Tok.None) {
    if (w.type === Tok.Hue) return undefined;
    res.w = w.value / 100;
  }
  if (b.type !== Tok.None) {
    if (b.type === Tok.Hue) return undefined;
    res.b = b.value / 100;
  }
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseLab(_color, parsed) {
  if (!parsed || parsed[0] !== "lab") return undefined;
  const res = { mode: "lab" };
  const [, l, a, b, alpha] = parsed;
  if (l.type === Tok.Hue || a.type === Tok.Hue || b.type === Tok.Hue) return undefined;
  if (l.type !== Tok.None) res.l = Math.min(Math.max(0, l.value), 100);
  if (a.type !== Tok.None) res.a = a.type === Tok.Number ? a.value : (a.value * 125) / 100;
  if (b.type !== Tok.None) res.b = b.type === Tok.Number ? b.value : (b.value * 125) / 100;
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseLch(_color, parsed) {
  if (!parsed || parsed[0] !== "lch") return undefined;
  const res = { mode: "lch" };
  const [, l, c, h, alpha] = parsed;
  if (l.type !== Tok.None) {
    if (l.type === Tok.Hue) return undefined;
    res.l = Math.min(Math.max(0, l.value), 100);
  }
  if (c.type !== Tok.None) {
    res.c = Math.max(0, c.type === Tok.Number ? c.value : (c.value * 150) / 100);
  }
  if (h.type !== Tok.None) {
    if (h.type === Tok.Percentage) return undefined;
    res.h = h.value;
  }
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseOklab(_color, parsed) {
  if (!parsed || parsed[0] !== "oklab") return undefined;
  const res = { mode: "oklab" };
  const [, l, a, b, alpha] = parsed;
  if (l.type === Tok.Hue || a.type === Tok.Hue || b.type === Tok.Hue) return undefined;
  if (l.type !== Tok.None) {
    res.l = Math.min(Math.max(0, l.type === Tok.Number ? l.value : l.value / 100), 1);
  }
  if (a.type !== Tok.None) res.a = a.type === Tok.Number ? a.value : (a.value * 0.4) / 100;
  if (b.type !== Tok.None) res.b = b.type === Tok.Number ? b.value : (b.value * 0.4) / 100;
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

function parseOklch(_color, parsed) {
  if (!parsed || parsed[0] !== "oklch") return undefined;
  const res = { mode: "oklch" };
  const [, l, c, h, alpha] = parsed;
  if (l.type !== Tok.None) {
    if (l.type === Tok.Hue) return undefined;
    res.l = Math.min(Math.max(0, l.type === Tok.Number ? l.value : l.value / 100), 1);
  }
  if (c.type !== Tok.None) {
    res.c = Math.max(0, c.type === Tok.Number ? c.value : (c.value * 0.4) / 100);
  }
  if (h.type !== Tok.None) {
    if (h.type === Tok.Percentage) return undefined;
    res.h = h.value;
  }
  if (alpha.type !== Tok.None) res.alpha = clampAlpha(alpha);
  return res;
}

// Registration order of culori/css (hsl, hwb, lab, lch, oklab, oklch, rgb).
const PARSERS = [
  parseHslModern,
  parseHslLegacy,
  parseHwb,
  parseLab,
  parseLch,
  parseOklab,
  parseOklch,
  parseRgbModern,
  parseHex,
  parseRgbLegacy,
  parseNamed,
  parseTransparent,
];

function cssParse(color) {
  if (typeof color !== "string") return undefined;
  const tokens = tokenize(color);
  const parsed = tokens ? parseModernSyntax(tokens, true) : undefined;
  for (const parser of PARSERS) {
    const result = parser(color, parsed);
    if (result !== undefined) return result;
  }
  return tokens ? parseColorSyntax(tokens) : undefined;
}

/* culori conversions, all routed through sRGB except oklab -> oklch. */

const normalizeHue = (hue) => ((hue = hue % 360) < 0 ? hue + 360 : hue);

const rgbToLinearChannel = (c = 0) => {
  const abs = Math.abs(c);
  if (abs <= 0.04045) return c / 12.92;
  return (Math.sign(c) || 1) * Math.pow((abs + 0.055) / 1.055, 2.4);
};
const linearToRgbChannel = (c = 0) => {
  const abs = Math.abs(c);
  if (abs > 0.0031308) return (Math.sign(c) || 1) * (1.055 * Math.pow(abs, 1 / 2.4) - 0.055);
  return c * 12.92;
};
const lrgbToRgb = ({ r, g, b, alpha }) => ({
  mode: "rgb",
  r: linearToRgbChannel(r),
  g: linearToRgbChannel(g),
  b: linearToRgbChannel(b),
  ...(alpha !== undefined ? { alpha } : {}),
});

function hsvToRgb({ h, s, v, alpha }) {
  h = normalizeHue(h !== undefined ? h : 0);
  if (s === undefined) s = 0;
  if (v === undefined) v = 0;
  const f = Math.abs(((h / 60) % 2) - 1);
  let res;
  switch (Math.floor(h / 60)) {
    case 0:
      res = { r: v, g: v * (1 - s * f), b: v * (1 - s) };
      break;
    case 1:
      res = { r: v * (1 - s * f), g: v, b: v * (1 - s) };
      break;
    case 2:
      res = { r: v * (1 - s), g: v, b: v * (1 - s * f) };
      break;
    case 3:
      res = { r: v * (1 - s), g: v * (1 - s * f), b: v };
      break;
    case 4:
      res = { r: v * (1 - s * f), g: v * (1 - s), b: v };
      break;
    case 5:
      res = { r: v, g: v * (1 - s), b: v * (1 - s * f) };
      break;
    default:
      res = { r: v * (1 - s), g: v * (1 - s), b: v * (1 - s) };
  }
  res.mode = "rgb";
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function hslToRgb({ h, s, l, alpha }) {
  h = normalizeHue(h !== undefined ? h : 0);
  if (s === undefined) s = 0;
  if (l === undefined) l = 0;
  const m1 = l + s * (l < 0.5 ? l : 1 - l);
  const m2 = m1 - (m1 - l) * 2 * Math.abs(((h / 60) % 2) - 1);
  let res;
  switch (Math.floor(h / 60)) {
    case 0:
      res = { r: m1, g: m2, b: 2 * l - m1 };
      break;
    case 1:
      res = { r: m2, g: m1, b: 2 * l - m1 };
      break;
    case 2:
      res = { r: 2 * l - m1, g: m1, b: m2 };
      break;
    case 3:
      res = { r: 2 * l - m1, g: m2, b: m1 };
      break;
    case 4:
      res = { r: m2, g: 2 * l - m1, b: m1 };
      break;
    case 5:
      res = { r: m1, g: 2 * l - m1, b: m2 };
      break;
    default:
      res = { r: 2 * l - m1, g: 2 * l - m1, b: 2 * l - m1 };
  }
  res.mode = "rgb";
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function hwbToRgb({ h, w, b, alpha }) {
  if (w === undefined) w = 0;
  if (b === undefined) b = 0;
  if (w + b > 1) {
    const s = w + b;
    w /= s;
    b /= s;
  }
  return hsvToRgb({ h, s: b === 1 ? 1 : 1 - w / (1 - b), v: 1 - b, alpha });
}

const D50 = { X: 0.3457 / 0.3585, Y: 1, Z: (1 - 0.3457 - 0.3585) / 0.3585 };
const LAB_K = Math.pow(29, 3) / Math.pow(3, 3);
const LAB_E = Math.pow(6, 3) / Math.pow(29, 3);

function xyz50ToRgb({ x = 0, y = 0, z = 0, alpha }) {
  const res = lrgbToRgb({
    r: x * 3.1341359569958707 - y * 1.6173863321612538 - 0.4906619460083532 * z,
    g: x * -0.978795502912089 + y * 1.916254567259524 + 0.03344273116131949 * z,
    b: x * 0.07195537988411677 - y * 0.2289768264158322 + 1.405386058324125 * z,
  });
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function xyz65ToRgb({ x = 0, y = 0, z = 0, alpha }) {
  const res = lrgbToRgb({
    r: x * 3.2409699419045226 - y * 1.5373831775700939 - 0.4986107602930034 * z,
    g: x * -0.9692436362808796 + y * 1.8759675015077204 + 0.0415550574071756 * z,
    b: x * 0.0556300796969936 - y * 0.2039769588889765 + 1.0569715142428784 * z,
  });
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function p3ToXyz65(color) {
  const r = rgbToLinearChannel(color.r);
  const g = rgbToLinearChannel(color.g);
  const b = rgbToLinearChannel(color.b);
  const res = {
    x: 0.486570948648216 * r + 0.265667693169093 * g + 0.1982172852343625 * b,
    y: 0.2289745640697487 * r + 0.6917385218365062 * g + 0.079286914093745 * b,
    z: 0.0 * r + 0.0451133818589026 * g + 1.043944368900976 * b,
  };
  if (color.alpha !== undefined) res.alpha = color.alpha;
  return res;
}

function labToRgb({ l = 0, a = 0, b = 0, alpha }) {
  const fn = (v) => (Math.pow(v, 3) > LAB_E ? Math.pow(v, 3) : (116 * v - 16) / LAB_K);
  const fy = (l + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  return xyz50ToRgb({ x: fn(fx) * D50.X, y: fn(fy) * D50.Y, z: fn(fz) * D50.Z, alpha });
}

function lchToLab({ l, c, h, alpha }) {
  if (h === undefined) h = 0;
  const res = {
    l,
    a: c ? c * Math.cos((h / 180) * Math.PI) : 0,
    b: c ? c * Math.sin((h / 180) * Math.PI) : 0,
  };
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function labToLch({ l, a, b, alpha }) {
  if (a === undefined) a = 0;
  if (b === undefined) b = 0;
  const c = Math.sqrt(a * a + b * b);
  const res = { l, c };
  if (c) res.h = normalizeHue((Math.atan2(b, a) * 180) / Math.PI);
  if (alpha !== undefined) res.alpha = alpha;
  return res;
}

function rgbToOklab(rgb) {
  const r = rgbToLinearChannel(rgb.r);
  const g = rgbToLinearChannel(rgb.g);
  const b = rgbToLinearChannel(rgb.b);
  const L = Math.cbrt(0.412221469470763 * r + 0.5363325372617348 * g + 0.0514459932675022 * b);
  const M = Math.cbrt(0.2119034958178252 * r + 0.6806995506452344 * g + 0.1073969535369406 * b);
  const S = Math.cbrt(0.0883024591900564 * r + 0.2817188391361215 * g + 0.6299787016738222 * b);
  const res = {
    l: 0.210454268309314 * L + 0.7936177747023054 * M - 0.0040720430116193 * S,
    a: 1.9779985324311684 * L - 2.4285922420485799 * M + 0.450593709617411 * S,
    b: 0.0259040424655478 * L + 0.7827717124575296 * M - 0.8086757549230774 * S,
  };
  if (rgb.alpha !== undefined) res.alpha = rgb.alpha;
  if (rgb.r === rgb.b && rgb.b === rgb.g) res.a = res.b = 0;
  return res;
}

function toRgb(color) {
  switch (color.mode) {
    case "rgb":
      return color;
    case "hsl":
      return hslToRgb(color);
    case "hwb":
      return hwbToRgb(color);
    case "lab":
      return labToRgb(color);
    case "lch":
      return labToRgb(lchToLab(color));
    case "lrgb":
      return lrgbToRgb(color);
    case "p3":
      return xyz65ToRgb(p3ToXyz65(color));
    case "xyz65":
      return xyz65ToRgb(color);
    case "xyz50":
      return xyz50ToRgb(color);
    default:
      return undefined;
  }
}

// culori converter("oklch")
function convertToOklch(color) {
  if (color.mode === "oklch") return color;
  if (color.mode === "oklab") return labToLch(color);
  const rgb = toRgb(color);
  return rgb ? labToLch(rgbToOklab(rgb)) : { l: NaN };
}

/* ------------------------------------------------------------------------ */
/* Theme color helpers (apps/web/src/themePalette.ts)                        */
/* ------------------------------------------------------------------------ */

const THEME_LIGHT_FOREGROUND = { r: 255, g: 250, b: 255 };
const THEME_DARK_FOREGROUND = { r: 36, g: 21, b: 35 };
const THEME_WHITE_FOREGROUND = { r: 255, g: 255, b: 255 };
const THEME_BLACK_FOREGROUND = { r: 0, g: 0, b: 0 };

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isThemeAppearance(value) {
  return value === "light" || value === "dark";
}

function parseThemeColor(value) {
  if (typeof value !== "string") return null;
  const input = value.trim();
  const parsed = cssParse(input);
  if (!parsed) return null;
  const color = convertToOklch(parsed);
  const lightness = color.l ?? 0;
  const chroma = color.c ?? 0;
  const hue = color.h ?? 0;
  // Missing CSS components are zero; Culori omits none alpha, so distinguish it from absent alpha.
  const alpha = /\/\s*none\s*\)$/i.test(input) ? 0 : (color.alpha ?? 1);
  if (![lightness, chroma, hue, alpha].every(Number.isFinite)) return null;
  return {
    color: {
      L: Math.min(1, Math.max(0, lightness)),
      C: Math.max(0, chroma),
      h: hue,
    },
    alpha: Math.min(1, Math.max(0, alpha)),
  };
}

function formatThemeColorNumber(value, precision) {
  const rounded = Math.abs(value) < 10 ** -precision / 2 ? 0 : value;
  return rounded.toFixed(precision).replace(/(?:\.0+|(?:(\.[0-9]*?)0+))$/, "$1");
}

function formatOklchThemeColor(color, alpha = 1) {
  const normalizedHue = color.C < 0.0000005 ? 0 : ((color.h % 360) + 360) % 360;
  const body = `${formatThemeColorNumber(color.L, 6)} ${formatThemeColorNumber(color.C, 6)} ${formatThemeColorNumber(normalizedHue, 3)}`;
  return alpha < 1 ? `oklch(${body} / ${formatThemeColorNumber(alpha, 4)})` : `oklch(${body})`;
}

/** Canonical `oklch(...)` form of any CSS color the app accepts, or null. */
export function toCanonicalThemeColor(value) {
  const parsed = parseThemeColor(value);
  return parsed ? formatOklchThemeColor(parsed.color, parsed.alpha) : null;
}

/** `#rrggbb` / `#rrggbbaa` for any CSS color the app accepts, or null. */
export function themeColorToHex(value) {
  const color = parseThemeColor(value);
  if (!color) return null;
  const opaque = themeRgbToHexColor(themeOklchToRgb(color.color));
  if (color.alpha >= 1) return opaque;
  const alpha = Math.round(color.alpha * 255)
    .toString(16)
    .padStart(2, "0");
  return `${opaque}${alpha}`;
}

function parseThemeRgbColor(value, fallback) {
  const parsed = parseThemeColor(value);
  return parsed ? themeOklchToRgb(parsed.color) : fallback;
}

function themeRgbToHexColor(color) {
  return `#${[color.r, color.g, color.b]
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function themeRgbToThemeColor(color) {
  return formatOklchThemeColor(themeRgbToOklch(color));
}

function mixThemeRgbColors(base, overlay, amount) {
  return {
    r: base.r + (overlay.r - base.r) * amount,
    g: base.g + (overlay.g - base.g) * amount,
    b: base.b + (overlay.b - base.b) * amount,
  };
}

function themeRelativeLuminance(color) {
  const linearize = (channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linearize(color.r) + 0.7152 * linearize(color.g) + 0.0722 * linearize(color.b);
}

function srgbChannelToLinear(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearChannelToSrgb(channel, round = true) {
  const c = channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055;
  const srgb = Math.min(1, Math.max(0, c)) * 255;
  return round ? Math.round(srgb) : srgb;
}

function themeRgbToOklch(color) {
  const r = srgbChannelToLinear(color.r);
  const g = srgbChannelToLinear(color.g);
  const b = srgbChannelToLinear(color.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(a, bb), h: (Math.atan2(bb, a) * 180) / Math.PI };
}

function oklchToRgbUnclamped({ L, C, h }) {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const bb = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

function mapThemeOklchToSrgbGamut(color) {
  const isInGamut = (C) => {
    const linear = oklchToRgbUnclamped({ ...color, C });
    return [linear.r, linear.g, linear.b].every(
      (channel) => channel >= -0.0001 && channel <= 1.0001,
    );
  };
  if (isInGamut(color.C)) return color;

  let low = 0;
  let high = color.C;
  const chromaResolution = 0.000001;
  const steps = Math.max(
    1,
    Math.ceil(Math.log2(Math.max(color.C, chromaResolution)) - Math.log2(chromaResolution)),
  );
  for (let step = 0; step < steps; step += 1) {
    const mid = (low + high) / 2;
    if (isInGamut(mid)) low = mid;
    else high = mid;
  }
  return { ...color, C: low };
}

function themeOklchToRgb(color, round = true) {
  const linear = oklchToRgbUnclamped(mapThemeOklchToSrgbGamut(color));
  return {
    r: linearChannelToSrgb(linear.r, round),
    g: linearChannelToSrgb(linear.g, round),
    b: linearChannelToSrgb(linear.b, round),
  };
}

function themeOklchToThemeColor(color) {
  return formatOklchThemeColor(mapThemeOklchToSrgbGamut(color));
}

function themeContrastRatio(first, second) {
  const firstLuminance = themeRelativeLuminance(first);
  const secondLuminance = themeRelativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function solveOklchLightness(base, against, minContrast, direction) {
  const contrastOf = (color) =>
    Math.min(...against.map((surface) => themeContrastRatio(themeOklchToRgb(color), surface)));
  let low = direction === "lighter" ? base.L : 0;
  let high = direction === "lighter" ? 1 : base.L;
  let candidate = { ...base };
  if (contrastOf(candidate) >= minContrast) return candidate;
  for (let step = 0; step < 18; step += 1) {
    const mid = (low + high) / 2;
    candidate = { ...base, L: mid };
    if (contrastOf(candidate) >= minContrast) {
      if (direction === "lighter") high = mid;
      else low = mid;
    } else {
      if (direction === "lighter") low = mid;
      else high = mid;
    }
  }
  return { ...base, L: direction === "lighter" ? high : low };
}

function readableThemeForeground(background) {
  const lightContrast = themeContrastRatio(background, THEME_LIGHT_FOREGROUND);
  const darkContrast = themeContrastRatio(background, THEME_DARK_FOREGROUND);
  if (Math.max(lightContrast, darkContrast) >= 4.5) {
    return lightContrast >= darkContrast ? THEME_LIGHT_FOREGROUND : THEME_DARK_FOREGROUND;
  }
  return themeContrastRatio(background, THEME_WHITE_FOREGROUND) >=
    themeContrastRatio(background, THEME_BLACK_FOREGROUND)
    ? THEME_WHITE_FOREGROUND
    : THEME_BLACK_FOREGROUND;
}

function readableThemeText(background, foreground, amount, minimumRatio) {
  const softened = mixThemeRgbColors(foreground, background, amount);
  if (themeContrastRatio(softened, background) >= minimumRatio) return softened;

  let readable = foreground;
  let lowerAmount = 0;
  let upperAmount = amount;
  for (let index = 0; index < 12; index += 1) {
    const candidateAmount = (lowerAmount + upperAmount) / 2;
    const candidate = mixThemeRgbColors(foreground, background, candidateAmount);
    if (themeContrastRatio(candidate, background) >= minimumRatio) {
      readable = candidate;
      lowerAmount = candidateAmount;
    } else {
      upperAmount = candidateAmount;
    }
  }
  return readable;
}

const STANDARD_LIGHT_MUTED_CONTRAST = 4.705;
const STANDARD_DARK_MUTED_CONTRAST = 5.082;

function standardMutedThemeText(background, foreground) {
  const target =
    themeRelativeLuminance(background) < 0.179
      ? STANDARD_DARK_MUTED_CONTRAST
      : STANDARD_LIGHT_MUTED_CONTRAST;
  return readableThemeText(background, foreground, 1, target);
}

const STANDARD_STATUS_COLORS = {
  light: {
    error: "#fb2c36",
    errorForeground: "#c10007",
    warning: "#fe9a00",
    warningForeground: "#bb4d00",
  },
  dark: {
    error: "#fb414a",
    errorForeground: "#ff6467",
    warning: "#fe9a00",
    warningForeground: "#ffb900",
  },
};

function standardStatusColors(canvas) {
  const appearance = themeRelativeLuminance(canvas) < 0.179 ? "dark" : "light";
  const standard = STANDARD_STATUS_COLORS[appearance];
  const surfaceMix = appearance === "dark" ? 0.16 : 0.08;
  const surfaceOf = (value) =>
    mixThemeRgbColors(canvas, parseThemeRgbColor(value, canvas), surfaceMix);
  const readableOn = (foreground, surface) =>
    themeOklchToThemeColor(
      solveOklchLightness(
        themeRgbToOklch(parseThemeRgbColor(foreground, canvas)),
        [surface],
        4.6,
        appearance === "dark" ? "lighter" : "darker",
      ),
    );
  const errorSurface = surfaceOf(standard.error);
  const warningSurface = surfaceOf(standard.warning);
  return {
    error: toCanonicalThemeColor(standard.error),
    errorForeground: readableOn(standard.errorForeground, errorSurface),
    errorSurface: themeRgbToThemeColor(errorSurface),
    warning: toCanonicalThemeColor(standard.warning),
    warningForeground: readableOn(standard.warningForeground, warningSurface),
    warningSurface: themeRgbToThemeColor(warningSurface),
  };
}

/* ------------------------------------------------------------------------ */
/* Palette generation and resolution                                         */
/* ------------------------------------------------------------------------ */

/** Full role -> color map of the stock palette for 'dark' | 'light' (getDefaultThemeColors). */
export function defaultThemeColors(appearance) {
  return { ...(appearance === "dark" ? T3_CHAT_DARK_COLORS : T3_CHAT_LIGHT_COLORS) };
}

/** The guided generator: a whole palette from a canvas and an accent seed. */
export function createVividThemeColors(appearance, backgroundValue, accentValue) {
  const defaults = defaultThemeColors(appearance);
  const canvasRgb = parseThemeRgbColor(
    backgroundValue,
    appearance === "dark" ? { r: 24, g: 15, b: 27 } : { r: 250, g: 245, b: 250 },
  );
  const accentRgb = parseThemeRgbColor(accentValue, { r: 168, g: 67, b: 112 });
  const canvas = themeRgbToOklch(canvasRgb);
  const accent = themeRgbToOklch(accentRgb);
  // At luminance 0.179, black and white text have equal contrast.
  const dark = themeRelativeLuminance(canvasRgb) < 0.179;
  const hue = accent.C < 0.02 ? canvas.h : accent.h;
  const tintC = Math.min(0.045, Math.max(0.008, accent.C * 0.22));
  const step = dark ? 1 : -1;

  const surfaceAt = (deltaL, chroma = tintC) => ({
    L: Math.min(0.98, Math.max(0.05, canvas.L + step * deltaL)),
    C: chroma,
    h: hue,
  });
  const themeColor = (color) => themeOklchToThemeColor(color);

  const textBase = {
    L: dark ? 0.95 : 0.2,
    C: Math.min(0.035, accent.C * 0.25),
    h: hue,
  };
  const text = solveOklchLightness(textBase, [canvasRgb], 7, dark ? "lighter" : "darker");
  const textRgb = themeOklchToRgb(text);
  const textMutedRgb = standardMutedThemeText(canvasRgb, textRgb);

  const action = {
    L: Math.min(0.85, Math.max(0.35, accent.L + (dark ? 0.06 : -0.02))),
    C: Math.max(accent.C * 0.9, 0.06),
    h: (hue + 50) % 360,
  };
  const actionRgb = themeOklchToRgb(action);
  const actionForeground = readableThemeForeground(actionRgb);
  const accentForeground = readableThemeForeground(accentRgb);

  const sidebar = surfaceAt(0.045, tintC * 1.4);
  const sidebarRgb = themeOklchToRgb(sidebar);
  const surface = surfaceAt(0.015);
  const surfaceRaised = surfaceAt(0.05);
  const surfaceRaisedRgb = themeOklchToRgb(surfaceRaised);
  const surfaceOverlay = surfaceAt(0.075);
  const border = surfaceAt(dark ? 0.16 : 0.12, Math.min(0.07, accent.C * 0.35));
  const input = surfaceAt(dark ? 0.21 : 0.16, Math.min(0.08, accent.C * 0.4));
  const secondary = surfaceAt(dark ? 0.1 : 0.06, Math.min(0.09, accent.C * 0.5));
  const secondaryRgb = themeOklchToRgb(secondary);
  const muted = surfaceAt(dark ? 0.06 : 0.04, Math.min(0.06, accent.C * 0.35));
  const mutedRgb = themeOklchToRgb(muted);
  const accentSurface = surfaceAt(dark ? 0.13 : 0.08, Math.min(0.11, accent.C * 0.55));
  const accentSurfaceRgb = themeOklchToRgb(accentSurface);
  const messageSurface = surfaceAt(dark ? 0.16 : 0.1, Math.min(0.13, accent.C * 0.6));
  const messageSurfaceRgb = themeOklchToRgb(messageSurface);
  const codeBackground = surfaceAt(0.035, tintC * 0.8);
  const updateSurface = surfaceAt(dark ? 0.14 : 0.09, Math.min(0.12, accent.C * 0.55));

  const foregroundOn = (surfaceRgb) =>
    themeOklchToThemeColor(
      solveOklchLightness(textBase, [surfaceRgb], 4.6, dark ? "lighter" : "darker"),
    );
  const mutedForeground = themeRgbToThemeColor(readableThemeText(mutedRgb, textRgb, 1, 4.6));
  const placeholder = themeRgbToThemeColor(readableThemeText(surfaceRaisedRgb, textRgb, 1, 4.6));

  const searchMatch = themeOklchToRgb(surfaceAt(0.22, Math.min(0.12, accent.C)));
  const searchMatchActive = themeOklchToRgb(surfaceAt(0.4, Math.min(0.18, accent.C)));

  const actionHover = { ...action, L: action.L + (dark ? 0.06 : -0.06) };

  return {
    ...defaults,
    ...standardStatusColors(canvasRgb),
    canvas: themeRgbToThemeColor(canvasRgb),
    chrome: themeRgbToThemeColor(canvasRgb),
    toolbar: themeRgbToThemeColor(canvasRgb),
    toolbarForeground: themeRgbToThemeColor(textRgb),
    toolbarBorder: themeColor(surfaceAt(dark ? 0.14 : 0.1, Math.min(0.08, accent.C * 0.4))),
    toolbarControl: themeColor(surfaceAt(dark ? 0.09 : 0.05, tintC * 1.3)),
    toolbarControlForeground: themeRgbToThemeColor(textRgb),
    toolbarControlHover: themeColor(surfaceAt(dark ? 0.14 : 0.09, tintC * 1.6)),
    surface: themeColor(surface),
    surfaceRaised: themeColor(surfaceRaised),
    surfaceOverlay: themeColor(surfaceOverlay),
    text: themeRgbToThemeColor(textRgb),
    textMuted: themeRgbToThemeColor(textMutedRgb),
    border: themeColor(border),
    input: themeColor(input),
    focus: themeRgbToThemeColor(accentRgb),
    accent: themeRgbToThemeColor(accentRgb),
    accentForeground: themeRgbToThemeColor(accentForeground),
    secondary: themeColor(secondary),
    secondaryForeground: foregroundOn(secondaryRgb),
    muted: themeColor(muted),
    mutedForeground,
    placeholder,
    secondaryLabel: themeRgbToThemeColor(textMutedRgb),
    iconMuted: themeRgbToThemeColor(textMutedRgb),
    update: themeRgbToThemeColor(accentRgb),
    updateForeground: foregroundOn(themeOklchToRgb(updateSurface)),
    updateSurface: themeColor(updateSurface),
    accentSurface: themeColor(accentSurface),
    accentSurfaceForeground: foregroundOn(accentSurfaceRgb),
    messageSurface: themeColor(messageSurface),
    messageForeground: foregroundOn(messageSurfaceRgb),
    messageAction: themeRgbToThemeColor(actionRgb),
    messageActionForeground: themeRgbToThemeColor(actionForeground),
    messageActionHover: themeColor(actionHover),
    codeBackground: themeColor(codeBackground),
    codeForeground: themeRgbToThemeColor(textRgb),
    searchMatchBackground: themeRgbToThemeColor(searchMatch),
    searchMatchForeground: themeRgbToThemeColor(readableThemeForeground(searchMatch)),
    searchMatchActiveBackground: themeRgbToThemeColor(searchMatchActive),
    searchMatchActiveForeground: themeRgbToThemeColor(readableThemeForeground(searchMatchActive)),
    sidebar: themeColor(sidebar),
    sidebarForeground: foregroundOn(sidebarRgb),
    sidebarMutedForeground: themeRgbToThemeColor(standardMutedThemeText(sidebarRgb, textRgb)),
    sidebarControlSurface: themeColor(surfaceAt(dark ? 0.1 : 0.07, tintC * 1.5)),
    sidebarRowHover: themeColor(surfaceAt(dark ? 0.08 : 0.06, Math.min(0.08, accent.C * 0.45))),
    sidebarRowActive: themeColor(surfaceAt(dark ? 0.12 : 0.09, Math.min(0.1, accent.C * 0.55))),
    sidebarRowSelected: themeColor(surfaceAt(dark ? 0.14 : 0.1, Math.min(0.11, accent.C * 0.6))),
    sidebarBorder: themeColor(surfaceAt(dark ? 0.17 : 0.12, Math.min(0.08, accent.C * 0.4))),
    terminalBackground: themeRgbToThemeColor(canvasRgb),
    terminalForeground: themeRgbToThemeColor(textRgb),
    terminalCursor: themeRgbToThemeColor(accentRgb),
    terminalSelection: themeColor(surfaceAt(dark ? 0.18 : 0.12, Math.min(0.12, accent.C * 0.55))),
    terminalScrollbar: themeColor(surfaceAt(dark ? 0.22 : 0.16, tintC)),
    terminalScrollbarHover: themeColor(surfaceAt(dark ? 0.3 : 0.22, tintC)),
  };
}

/** Keeps only known roles whose value is a valid CSS color, canonicalized to oklch(). */
function lenientThemeColorOverrides(value) {
  const overrides = {};
  if (!isRecord(value)) return overrides;
  for (const [role, color] of Object.entries(value)) {
    const normalized = toCanonicalThemeColor(color);
    if (THEME_COLOR_ROLE_SET.has(role) && normalized) {
      overrides[role] = normalized;
    }
  }
  return overrides;
}

function publishedThemeColors(theme, appearance, colors) {
  // A variant builds on that appearance's stock defaults: the generator follows
  // the seed canvas's luminance, so dark seeds would give a light variant
  // unreadable colors.
  const base =
    appearance === theme.appearance && theme.canvas != null && theme.accent != null
      ? createVividThemeColors(appearance, theme.canvas, theme.accent)
      : defaultThemeColors(appearance);
  return { ...base, ...lenientThemeColorOverrides(colors ?? {}) };
}

/**
 * The full role -> color map the real app paints for `theme` in `appearance`.
 *
 * How `colors` and `variants` combine (themePalette.ts, environmentThemeDefinition
 * ~L274-306 + publishedThemeColors ~L259-272, then applyThemePalette ~L1743-1770
 * via getThemeColorsForMode ~L1255-1261):
 *   - Theme's own appearance: base is createVividThemeColors(appearance, canvas,
 *     accent) when both seeds are set, else defaults; then `theme.colors` is laid
 *     over it. `variants[theme.appearance]` is ignored entirely (the loop skips
 *     it: `if (variantAppearance === theme.appearance) continue;`), and the two
 *     are never merged.
 *   - Other appearance with `variants[other]` present: base is always that
 *     appearance's stock defaults (never the vivid generator, never theme.colors),
 *     then `variants[other]` is laid over it.
 *   - Other appearance with no variant: the theme has no colors for that mode,
 *     so the app paints the theme's own-appearance colors (`getThemeColorsForMode
 *     (palette, mode) ?? palette.colors`; resolveThemeAppearance also falls back to
 *     theme.appearance). This function returns those same colors.
 * Overrides are lenient: unknown roles and unparseable colors are dropped, valid
 * ones are canonicalized to oklch().
 * A null/undefined theme (or one without a valid appearance) gives the defaults.
 */
export function resolveThemeColors(theme, appearance) {
  if (!isRecord(theme) || !isThemeAppearance(theme.appearance)) {
    return defaultThemeColors(isThemeAppearance(appearance) ? appearance : "light");
  }
  const mode = isThemeAppearance(appearance) ? appearance : theme.appearance;
  if (mode === theme.appearance) {
    return publishedThemeColors(theme, theme.appearance, theme.colors);
  }
  const variants = isRecord(theme.variants) ? theme.variants : {};
  if (Object.prototype.hasOwnProperty.call(variants, mode)) {
    return publishedThemeColors(theme, mode, variants[mode]);
  }
  return publishedThemeColors(theme, theme.appearance, theme.colors);
}

/** `--app-theme-<role>: value;` declarations for every role present in `colors`. */
export function themeCssVariables(colors) {
  if (!isRecord(colors)) return "";
  return THEME_COLOR_ROLES.filter((role) => typeof colors[role] === "string")
    .map((role) => `${THEME_COLOR_VARIABLES[role]}: ${colors[role]};`)
    .join("\n");
}
