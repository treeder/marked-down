import { html, css, LitElement } from 'lit'

import { marked } from "https://cdn.jsdelivr.net/npm/marked@18/lib/marked.esm.js"
import { markedHighlight } from "https://cdn.jsdelivr.net/npm/marked-highlight@2/src/index.js"
import hljs from 'https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11/build/es/highlight.min.js'
import purify from 'https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.es.js'

const MERMAID_CDN_URL = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs'

let mermaidPromise = null
let mermaidRenderQueue = Promise.resolve()
let mermaidRenderCounter = 0
let mermaidInitializedTheme = null

export { marked, purify, hljs }

export function slugifyHeading(text = '') {
  return (
    String(text)
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/`+/g, '')
      .replace(/&[a-z0-9#]+;/gi, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  )
}

function escapeHtml(unsafe) {
  return String(unsafe)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function isDarkMode() {
  if (typeof document !== 'undefined') {
    const explicitTheme = document.documentElement?.getAttribute('data-theme')
    if (explicitTheme === 'dark') return true
    if (explicitTheme === 'light') return false
  }
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

async function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import(MERMAID_CDN_URL).then((mod) => mod.default ?? mod)
  }
  try {
    return await mermaidPromise
  } catch (err) {
    mermaidPromise = null
    throw err
  }
}

function renderMermaidSvg(source, theme) {
  const run = async () => {
    const mermaid = await loadMermaid()
    if (mermaidInitializedTheme !== theme) {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme,
        htmlLabels: false,
        flowchart: { htmlLabels: false },
        class: { htmlLabels: false },
      })
      mermaidInitializedTheme = theme
    }
    const id = `marked-down-mermaid-${++mermaidRenderCounter}`
    try {
      const { svg } = await mermaid.render(id, source)
      return purify.sanitize(svg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        ADD_TAGS: ['style'],
        FORBID_TAGS: ['script', 'foreignObject'],
      })
    } finally {
      if (typeof document !== 'undefined') {
        document.getElementById(`d${id}`)?.remove()
      }
    }
  }

  const result = mermaidRenderQueue.then(run, run)
  mermaidRenderQueue = result.catch(() => {})
  return result
}

export class MarkedDown extends LitElement {

  static {
    marked.use({ // https://marked.js.org/using_advanced
      gfm: true,
    })
    marked.use(markedHighlight({
      highlight: function (code, lang) {
        const normalizedLang = (lang || '').trim().split(/\s+/)[0].toLowerCase()
        if (normalizedLang === 'mermaid') {
          return escapeHtml(code)
        }
        const language = hljs.getLanguage(lang) ? lang : 'plaintext'
        return hljs.highlight(code, { language: language }).value
      },
      langPrefix: 'hljs language-',
    }))

  }

  static styles = [
    css`
      :host {
        display: block;
        line-height: var(--marked-down-line-height, 1.65);
        color: var(--marked-down-color, var(--md-sys-color-on-surface, inherit));
        word-break: break-word;
        overflow-wrap: anywhere;
      }

      #content > div > :first-child {
        margin-top: 0;
      }

      #content > div > :last-child {
        margin-bottom: 0;
      }

      h1,
      h2,
      h3,
      h4,
      h5,
      h6 {
        color: var(--marked-down-heading-color, var(--md-sys-color-on-surface, #0f172a));
        font-weight: 700;
        line-height: 1.35;
        letter-spacing: -0.01em;
        margin: 1.2em 0 0.45em 0;
      }

      h1 {
        font-size: 1.5em;
      }

      h2 {
        font-size: 1.3em;
      }

      h3 {
        font-size: 1.125em;
      }

      h4 {
        font-size: 1em;
      }

      h5,
      h6 {
        font-size: 0.925em;
      }

      p {
        margin: 0 0 0.875em 0;
      }

      p:last-child {
        margin-bottom: 0;
      }

      a {
        color: var(--marked-down-link-color, var(--md-sys-color-primary, #4361ee));
        text-decoration: underline;
        text-underline-offset: 2px;
      }

      a:hover {
        opacity: 0.85;
      }

      ul,
      ol {
        margin: 0 0 0.875em 0;
        padding-left: 22px;
      }

      ul ul,
      ul ol,
      ol ul,
      ol ol {
        margin-top: 0.375em;
        margin-bottom: 0;
      }

      li {
        margin-bottom: 0.375em;
        padding: 0;
      }

      li:last-child {
        margin-bottom: 0;
      }

      li > p {
        margin-bottom: 0.375em;
      }

      li > p:last-child {
        margin-bottom: 0;
      }

      blockquote {
        margin: 0.875em 0;
        padding: 8px 14px;
        border-left: 3px solid var(--md-sys-color-outline-variant, #cbd5e1);
        background-color: var(--marked-down-blockquote-background-color, #f8fafc);
        color: var(--md-sys-color-on-surface-variant, #475569);
        border-radius: 0 6px 6px 0;
      }

      blockquote > :first-child {
        margin-top: 0;
      }

      blockquote > :last-child {
        margin-bottom: 0;
      }

      hr {
        border: 0;
        border-top: 1px solid var(--md-sys-color-outline-variant, #e2e8f0);
        margin: 1.25em 0;
      }

      table {
        border-collapse: collapse;
        width: 100%;
        margin: 0.875em 0;
        font-size: 0.95em;
      }

      th,
      td {
        border: 1px solid var(--md-sys-color-outline-variant, #e2e8f0);
        padding: 8px 12px;
        text-align: left;
      }

      th {
        background-color: var(--md-sys-color-surface-container-low, #f8fafc);
        font-weight: 600;
      }

      img {
        max-width: 100%;
        height: auto;
        border: 1px solid var(--md-sys-color-outline-variant, #e2e8f0);
        border-radius: 8px;
        display: block;
        margin: 0.875em auto;
      }

      code,
      pre {
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
      }

      :not(pre) > code {
        background-color: var(--marked-down-inline-code-background-color, #f1f5f9);
        color: var(--marked-down-inline-code-color, #0f172a);
        padding: 2px 6px;
        border-radius: 6px;
        font-size: 0.875em;
      }

      /** pre is for triple tick blocks */
      pre {
        overflow-x: auto;
        padding: 14px 16px;
        margin: 0.875em 0;
        border: 1px solid var(--md-sys-color-outline-variant, rgba(128, 128, 128, 0.25));
        border-radius: 8px;
        color: #adbac7;
        background: #22272e;
        font-size: 0.875em;
        line-height: 1.55;
      }

      pre code {
        padding: 0;
        background: transparent;
        color: inherit;
        font-size: inherit;
        border-radius: 0;
      }

      .mermaid-diagram {
        margin: 0.875em 0;
        padding: 12px;
        border: 1px solid var(--marked-down-mermaid-border-color, var(--md-sys-color-outline-variant, #e2e8f0));
        border-radius: 8px;
        background-color: var(
          --marked-down-mermaid-background-color,
          var(--md-sys-color-surface-container-lowest, #ffffff)
        );
        overflow-x: auto;
        text-align: center;
      }

      .mermaid-diagram svg {
        max-width: 100%;
        height: auto;
        display: block;
        margin: 0 auto;
      }

      .mermaid-error {
        margin: -0.5em 0 0.875em 0;
        font-size: 0.8em;
        color: var(--marked-down-error-color, var(--md-sys-color-error, #b91c1c));
      }

      @media (prefers-color-scheme: dark) {
        h1,
        h2,
        h3,
        h4,
        h5,
        h6 {
          color: var(--marked-down-heading-color, var(--md-sys-color-on-surface, #f8fafc));
        }

        :not(pre) > code {
          background-color: var(--marked-down-inline-code-background-color, rgba(255, 255, 255, 0.12));
          color: var(--marked-down-inline-code-color, #e2e8f0);
        }

        blockquote {
          border-left-color: var(--md-sys-color-outline-variant, #475569);
          background-color: var(--marked-down-blockquote-background-color, rgba(255, 255, 255, 0.05));
          color: var(--md-sys-color-on-surface-variant, #94a3b8);
        }

        hr {
          border-top-color: var(--md-sys-color-outline-variant, rgba(255, 255, 255, 0.14));
        }

        th,
        td {
          border-color: var(--md-sys-color-outline-variant, rgba(255, 255, 255, 0.14));
        }

        th {
          background-color: var(--md-sys-color-surface-container-low, rgba(255, 255, 255, 0.05));
        }

        img {
          border-color: var(--md-sys-color-outline-variant, rgba(255, 255, 255, 0.14));
        }

        .mermaid-diagram {
          border-color: var(
            --marked-down-mermaid-border-color,
            var(--md-sys-color-outline-variant, rgba(255, 255, 255, 0.14))
          );
          background-color: var(
            --marked-down-mermaid-background-color,
            var(--md-sys-color-surface-container-low, rgba(255, 255, 255, 0.03))
          );
        }

        .mermaid-error {
          color: var(--marked-down-error-color, var(--md-sys-color-error, #fca5a5));
        }
      }

      /* This is the CSS directly from highlight.js
        list of themes here: https://highlightjs.org/examples
        see https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.7.0/build/styles/
      */
      /*!
      Theme: GitHub Dark Dimmed
      Description: Dark dimmed theme as seen on github.com
      Author: github.com
      Maintainer: @Hirse
      Updated: 2021-05-15

      Colors taken from GitHub's CSS
      */
      .hljs {
        color: #adbac7;
        background: #22272e;
      }
      .hljs-doctag,
      .hljs-keyword,
      .hljs-meta .hljs-keyword,
      .hljs-template-tag,
      .hljs-template-variable,
      .hljs-type,
      .hljs-variable.language_ {
        color: #f47067;
      }
      .hljs-title,
      .hljs-title.class_,
      .hljs-title.class_.inherited__,
      .hljs-title.function_ {
        color: #dcbdfb;
      }
      .hljs-attr,
      .hljs-attribute,
      .hljs-literal,
      .hljs-meta,
      .hljs-number,
      .hljs-operator,
      .hljs-selector-attr,
      .hljs-selector-class,
      .hljs-selector-id,
      .hljs-variable {
        color: #6cb6ff;
      }
      .hljs-meta .hljs-string,
      .hljs-regexp,
      .hljs-string {
        color: #96d0ff;
      }
      .hljs-built_in,
      .hljs-symbol {
        color: #f69d50;
      }
      .hljs-code,
      .hljs-comment,
      .hljs-formula {
        color: #768390;
      }
      .hljs-name,
      .hljs-quote,
      .hljs-selector-pseudo,
      .hljs-selector-tag {
        color: #8ddb8c;
      }
      .hljs-subst {
        color: #adbac7;
      }
      .hljs-section {
        color: #316dca;
        font-weight: 700;
      }
      .hljs-bullet {
        color: #eac55f;
      }
      .hljs-emphasis {
        color: #adbac7;
        font-style: italic;
      }
      .hljs-strong {
        color: #adbac7;
        font-weight: 700;
      }
      .hljs-addition {
        color: #b4f1b4;
        background-color: #1b4721;
      }
      .hljs-deletion {
        color: #ffd8d3;
        background-color: #78191b;
      }
    `,
  ]

  static properties = {
    content: { type: String },
    transform: { attribute: false },

    fetching: { type: Boolean },
    error: { type: Object },
  }

  constructor() {
    super()
    this.content = ''
    this.transform = null
    this.fetching = false
    this.error = null
    this._renderId = 0
    this._hasMermaid = false
    this._hasRenderedOnce = false
    this._headings = []
    this._initialLightText = ''
    this._colorSchemeQuery = null
    this._onColorSchemeChange = () => {
      if (this._hasMermaid) {
        this.renderMarkdown()
      }
    }
  }

  createRenderRoot() {
    if (this.hasAttribute('light-dom')) {
      return this
    }
    return super.createRenderRoot()
  }

  connectedCallback() {
    if (this.hasAttribute('light-dom') && !this.content && !this._initialLightText && !this.hasUpdated) {
      const raw = (this.textContent || '').trim()
      if (raw) {
        this._initialLightText = raw
        this.textContent = ''
      }
    }
    super.connectedCallback()
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this._colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
      this._colorSchemeQuery.addEventListener('change', this._onColorSchemeChange)
    }
    if (this._hasMermaid && this.hasUpdated) {
      this.renderMarkdown()
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    if (this._colorSchemeQuery) {
      this._colorSchemeQuery.removeEventListener('change', this._onColorSchemeChange)
      this._colorSchemeQuery = null
    }
  }

  render() {
    if (this.error) {
      return html`<div class="error">${this.error}</div>`
    }
    if (this.fetching) {
      return html`<md-circular-progress indeterminate></md-circular-progress>`
    }
    if (!this.shadowRoot) {
      return html`<div id="content"></div>`
    }
    return html`
      <div id="content"></div>
      <div id="content2">
        <slot @slotchange=${() => this.renderMarkdown()}></slot>
      </div>
    `
  }

  escapeHtml = (unsafe) => escapeHtml(unsafe)

  getHeadings() {
    return this._headings
  }

  firstUpdated() {
    super.firstUpdated()
    this.renderMarkdown()
  }

  updated(changedProperties) {
    super.updated(changedProperties)
    if (!this._hasRenderedOnce) {
      this._hasRenderedOnce = true
      return
    }
    if (changedProperties.has('content') || changedProperties.has('transform')) {
      this.renderMarkdown()
    }
  }

  renderMarkdown() {
    const contentEl = this.renderRoot.querySelector('#content')
    const content2El = this.renderRoot.querySelector('#content2')
    if (!contentEl) return

    const renderId = ++this._renderId

    let allText = ''
    if (this.content) {
      allText = this.content
    } else if (!this.shadowRoot) {
      allText = this._initialLightText
    } else {
      let body = this.shadowRoot.querySelector('slot')
      if (body) {
        const childNodes = body.assignedNodes({ flatten: true })
        allText = childNodes
          .map((node) => {
            if (node.innerHTML) {
              return node.innerHTML
            }
            return node.textContent ? node.textContent : ''
          })
          .join('')
      }
    }

    allText = allText.trim()
    let m = marked.parse(allText)
    m = purify.sanitize(m)
    let d = document.createElement('div')
    d.innerHTML = m

    // Assign stable, deduplicated slug IDs to all headings for deep links and outlines
    const usedIds = new Map()
    const headings = []
    for (const el of d.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(el.tagName.slice(1))
      const text = (el.textContent || '').trim()
      if (!el.id) {
        const base = slugifyHeading(text)
        const count = usedIds.get(base) || 0
        usedIds.set(base, count + 1)
        el.id = count === 0 ? base : `${base}-${count + 1}`
      }
      headings.push({ id: el.id, level, text, element: el })
    }
    this._headings = headings

    if (content2El) {
      content2El.style.display = 'none'
    }
    contentEl.innerHTML = ''
    contentEl.append(d)

    if (typeof this.transform === 'function') {
      this.transform(d, { headings, marked, purify, hljs })
    }

    this.dispatchEvent(
      new CustomEvent('rendered', {
        detail: { root: d, headings },
        bubbles: true,
        composed: true,
      }),
    )

    const mermaidCodes = Array.from(d.querySelectorAll('pre > code')).filter((codeEl) =>
      Array.from(codeEl.classList).some((cls) => cls.toLowerCase() === 'language-mermaid'),
    )
    this._hasMermaid = mermaidCodes.length > 0
    if (this._hasMermaid) {
      this.renderMermaidBlocks(mermaidCodes, renderId)
    }
  }

  async renderMermaidBlocks(codeElements, renderId) {
    const theme = isDarkMode() ? 'dark' : 'default'
    for (const codeEl of codeElements) {
      if (renderId !== this._renderId || !this.isConnected) return
      const preEl = codeEl.parentElement
      if (!preEl || !preEl.isConnected) continue
      const source = (codeEl.textContent || '').trim()
      if (!source) continue
      try {
        const safeSvg = await renderMermaidSvg(source, theme)
        if (renderId !== this._renderId || !this.isConnected || !preEl.isConnected) return
        const wrapper = document.createElement('div')
        wrapper.className = 'mermaid-diagram'
        wrapper.setAttribute('part', 'mermaid')
        wrapper.setAttribute('role', 'figure')
        wrapper.setAttribute('aria-label', 'Mermaid diagram')
        wrapper.innerHTML = safeSvg
        preEl.replaceWith(wrapper)
      } catch (err) {
        if (renderId !== this._renderId || !this.isConnected || !preEl.isConnected) return
        console.warn('marked-down: failed to render mermaid diagram', err)
        const errEl = document.createElement('div')
        errEl.className = 'mermaid-error'
        errEl.setAttribute('role', 'status')
        errEl.textContent = 'Could not render Mermaid diagram.'
        preEl.after(errEl)
      }
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('marked-down')) {
  customElements.define('marked-down', MarkedDown)
}
