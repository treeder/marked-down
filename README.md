# Marked Down - a simple to use markdown web component

An ESM ready, drop in anywhere web component. This uses [marked](https://marked.js.org/) behind the scenes.

## Demo

[View demo](https://treeder.github.io/marked-down/)

## Quickstart

### Install with npm

```sh
npm install treeder/marked-down
```

### To use from CDN

#### Add Lit to importmap

This uses [Lit](https://lit.dev), so first [add Lit to your importmap](https://thingster.app/things/qT_iAr9PuPK2FVNJCxANY). 

#### Import marked-down

Then import marked-down on the pages where you will use it:

```html
<script type="module">
import 'https://cdn.jsdelivr.net/gh/treeder/marked-down@2/marked-down.js'
</script>
```

### Usage

The easiest way is to use the web component.

```html
<script type="module">
import 'https://cdn.jsdelivr.net/gh/treeder/marked-down@2/marked-down.js'
</script>

<marked-down>
## Marked Down is Cool!

Isn't it though? Why is it cool?

* It's easy
* It's fast
* It's simple
* It uses ESM modules
</marked-down>
```

View code for the demo [here](/demo/index.html).

#### Adding marked-down to importmap

You can also add marked-down to your importmap and use it like this:

```html
<script type="importmap">
  {
    "imports": {
      LIT IMPORTS HERE (see above)
      "marked-down": "https://cdn.jsdelivr.net/gh/treeder/marked-down@2/marked-down.js"
    }
  }
</script>
```

Then import on pages like this:

```html
<script type="module">
import 'marked-down'
</script>
```

The rest is the same.

### Mermaid Diagrams

Fenced `mermaid` code blocks are automatically rendered as SVG diagrams (Mermaid is lazy-loaded only when a diagram is present and follows `<html data-theme="dark|light">` or `prefers-color-scheme`):

````html
<marked-down>
```mermaid
flowchart LR
  A[Author] --> B[Diagram]
```
</marked-down>
````

Style rendered diagram containers across the Shadow DOM boundary using `marked-down::part(mermaid)` or the `--marked-down-mermaid-background-color`, `--marked-down-mermaid-border-color`, and `--marked-down-error-color` CSS custom properties.

For XSS hardening against untrusted Markdown, Mermaid runs with `securityLevel: 'strict'` and `htmlLabels: false`, and rendered SVGs are sanitized with DOMPurify with `<foreignObject>` stripped. Diagram types that rely on `<foreignObject>` for node labels (such as `mindmap` or `timeline`) may therefore render without labels.

### Heading IDs, Light DOM, & Post-Render Hooks

- **Formatting & Link Attributes**:
  - `breaks`: Render single line breaks as `<br>` (helpful for notes, descriptions, and comments).
  - `inline`: Parse with `parseInline` and render inline `<span>` elements without wrapping `<p>` blocks.
  - `compact`: Use tighter spacing and smaller headings for cards, comments, and compact lists.
  - `clamp`: Clamp block output to `var(--marked-down-clamp-lines, 4)` lines with overflow hidden.
  - `external-links`: Open `http://` and `https://` links in a new tab with `target="_blank" rel="noopener noreferrer"`.
  - `no-links`: Unwrap `<a>` elements into their text/children (useful inside clickable cards or outer `<a>` wrappers).
  - GFM task lists (`- [x]` / `- [ ]`) render as styled non-input checkbox indicators that survive sanitization cleanly.
- **Heading IDs & Outline**: Every rendered `<h1>`–`<h6>` automatically receives a deduplicated slug `id` (respecting any explicit IDs). Call `el.getHeadings()` to retrieve a copy of `[{ id, level, text, element }]`.
- **`light-dom` Attribute**: Add `light-dom` (`<marked-down light-dom .content=${md}>`) before connecting the element to render into light DOM instead of Shadow DOM so a host component's own stylesheets and event delegation apply directly. Note that Lit's built-in `static styles` (including Highlight.js `.hljs-*` colors and `.mermaid-diagram` styles) are only applied in Shadow DOM mode, so provide your own styles when using `light-dom`.
- **`transform` Property & `rendered` Event**: Set `.transform = (rootEl, { headings, marked, purify, hljs }) => { ... }` to enhance the sanitized DOM (for example, adding Copy buttons or live component previews around code blocks) or listen for the `rendered` custom event (`e.detail.root`, `e.detail.headings`). Mermaid code blocks are extracted before `transform` runs so code-block decorators do not wrap them; `rendered` fires synchronously after Markdown rendering and `transform`, before async Mermaid SVGs finish rendering.
- **Theme Override**: Setting `data-theme="dark"` or `data-theme="light"` on `<html>` overrides `prefers-color-scheme` for both Shadow DOM styles and Mermaid diagrams (reactively via `MutationObserver`).
- **Named Exports**: `marked-down.js` also exports `{ MarkedDown, marked, purify, hljs, slugifyHeading }`. `<marked-down>` uses an isolated internal `Marked` instance, while `purify` and `hljs` are shared singletons.
