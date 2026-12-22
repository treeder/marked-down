import { html, css, LitElement } from 'lit'

import { Marked, marked } from "https://cdn.jsdelivr.net/npm/marked@18/lib/marked.esm.js"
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
      .replace(/`+/g, '')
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

const markedInstance = new Marked(
  {
    // https://marked.js.org/using_advanced
    gfm: true,
  },
  markedHighlight({
    highlight: function (code, lang) {
      const normalizedLang = (lang || '').trim().split(/\s+/)[0].toLowerCase()
      if (normalizedLang === 'mermaid') {
        return escapeHtml(code)
      }
      const language = hljs.getLanguage(lang) ? lang : 'plaintext'
      return hljs.highlight(code, { language: language }).value
    },
    langPrefix: 'hljs language-',
  }),
)

markedInstance.use({
  renderer: {
    checkbox({ checked }) {
      return `<span class="md-task-box${checked ? ' md-task-checked' : ''}" role="checkbox" aria-checked="${checked ? 'true' : 'false'}" aria-disabled="true" aria-label="Task">${checked ? '✓' : ''}</span> `
    },
  },
})

function getExplicitTheme() {
  if (typeof document === 'undefined') return null
  const explicitTheme = document.documentElement?.getAttribute('data-theme')
  if (explicitTheme === 'dark' || explicitTheme === 'light') {
    return explicitTheme
  }
  return null
}

function isDarkMode() {
  const explicitTheme = getExplicitTheme()
  if (explicitTheme === 'dark') return true
  if (explicitTheme === 'light') return false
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

  static styles = [
    css`
      :host {
        display: block;
        white-space: normal;
        line-height: var(--marked-down-line-height, 1.65);
        color: var(--marked-down-color, var(--md-sys-color-on-surface, inherit));
        word-break: break-word;
        overflow-wrap: anywhere;
        --_md-heading-margin: 1.2em 0 0.45em 0;
        --_md-heading-font-size: initial;
        --_md-p-margin: 0 0 0.875em 0;
        --_md-list-margin: 0 0 0.875em 0;
        --_md-list-padding-left: 22px;
        --_md-nested-list-margin-top: 0.375em;
        --_md-li-margin-bottom: 0.375em;
        --_md-table-margin: 0.875em 0;
        --_md-img-margin: 0.875em auto;
      }

      :host([inline]) {
        display: inline;
        line-height: inherit;
      }

      :host([inline]) [data-marked-down-content] {
        display: inline;
      }

      :host([compact]) {
        line-height: var(--marked-down-line-height, 1.45);
        --_md-heading-margin: 0.45em 0 0.25em 0;
        --_md-heading-font-size: 1em;
        --_md-p-margin: 0 0 0.35em 0;
        --_md-list-margin: 0.2em 0 0.35em 0;
        --_md-list-padding-left: 18px;
        --_md-nested-list-margin-top: 0.2em;
        --_md-li-margin-bottom: 0.15em;
        --_md-table-margin: 0.45em 0;
        --_md-img-margin: 0.35em 0;
      }

      :host([clamp]) [data-marked-down-content] > div {
        display: -webkit-box;
        -webkit-line-clamp: var(--marked-down-clamp-lines, 4);
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      [data-marked-down-content] {
        --_md-heading-color: #0f172a;
        --_md-inline-code-bg: #f1f5f9;
        --_md-inline-code-color: #0f172a;
        --_md-blockquote-border: #cbd5e1;
        --_md-blockquote-bg: #f8fafc;
        --_md-blockquote-color: #475569;
        --_md-border-color: #e2e8f0;
        --_md-th-bg: #f8fafc;
        --_md-mermaid-bg: var(--md-sys-color-surface-container-lowest, #ffffff);
        --_md-error-color: #b91c1c;
      }

      [data-marked-down-content] > div > :first-child {
        margin-top: 0;
      }

      [data-marked-down-content] > div > :last-child {
        margin-bottom: 0;
      }

      h1,
      h2,
      h3,
      h4,
      h5,
      h6 {
        color: var(--marked-down-heading-color, var(--md-sys-color-on-surface, var(--_md-heading-color)));
        font-weight: 700;
        line-height: 1.35;
        letter-spacing: -0.01em;
        margin: var(--_md-heading-margin);
      }

      h1 {
        font-size: var(--_md-heading-font-size, 1.5em);
      }

      h2 {
        font-size: var(--_md-heading-font-size, 1.3em);
      }

      h3 {
        font-size: var(--_md-heading-font-size, 1.125em);
      }

      h4 {
        font-size: var(--_md-heading-font-size, 1em);
      }

      h5,
      h6 {
        font-size: var(--_md-heading-font-size, 0.925em);
      }

      p {
        margin: var(--_md-p-margin);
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

      a:focus-visible {
        outline: 2px solid var(--marked-down-link-color, var(--md-sys-color-primary, #4361ee));
        outline-offset: 2px;
        border-radius: 3px;
      }

      ul,
      ol {
        margin: var(--_md-list-margin);
        padding-left: var(--_md-list-padding-left);
      }

      ul ul,
      ul ol,
      ol ul,
      ol ol {
        margin-top: var(--_md-nested-list-margin-top);
        margin-bottom: 0;
      }

      li {
        margin-bottom: var(--_md-li-margin-bottom);
        padding: 0;
      }

      li:has(> .md-task-box),
      li:has(> p:first-child > .md-task-box) {
        list-style: none;
        margin-left: -1.1em;
      }

      .md-task-box {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 14px;
        height: 14px;
        margin-right: 3px;
        border-radius: 3px;
        border: 1.5px solid var(--md-sys-color-outline, #8492a6);
        font-size: 10px;
        font-weight: 700;
        line-height: 1;
        vertical-align: -1px;
        color: transparent;
        user-select: none;
      }

      .md-task-checked {
        background-color: var(--marked-down-link-color, var(--md-sys-color-primary, #4361ee));
        border-color: var(--marked-down-link-color, var(--md-sys-color-primary, #4361ee));
        color: var(--md-sys-color-on-primary, #ffffff);
      }

      li:last-child {
        margin-bottom: 0;
      }

      li > p {
        margin-bottom: var(--_md-li-margin-bottom);
      }

      li > p:last-child {
        margin-bottom: 0;
      }

      blockquote {
        margin: 0.875em 0;
        padding: 8px 14px;
        border-left: 3px solid var(--md-sys-color-outline-variant, var(--_md-blockquote-border));
        background-color: var(--marked-down-blockquote-background-color, var(--_md-blockquote-bg));
        color: var(--md-sys-color-on-surface-variant, var(--_md-blockquote-color));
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
        border-top: 1px solid var(--md-sys-color-outline-variant, var(--_md-border-color));
        margin: 1.25em 0;
      }

      table {
        border-collapse: collapse;
        width: 100%;
        margin: var(--_md-table-margin);
        font-size: 0.95em;
      }

      :host([compact]) table {
        display: block;
        overflow-x: auto;
      }

      th,
      td {
        border: 1px solid var(--md-sys-color-outline-variant, var(--_md-border-color));
        padding: 8px 12px;
        text-align: left;
      }

      th {
        background-color: var(--md-sys-color-surface-container-low, var(--_md-th-bg));
        font-weight: 600;
      }

      img {
        max-width: 100%;
        height: auto;
        border: 1px solid var(--md-sys-color-outline-variant, var(--_md-border-color));
        border-radius: 8px;
        display: block;
        margin: var(--_md-img-margin);
      }

      :host([compact]) img {
        max-height: 140px;
      }

      code,
      pre {
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
      }

      :not(pre) > code {
        background-color: var(--marked-down-inline-code-background-color, var(--_md-inline-code-bg));
        color: var(--marked-down-inline-code-color, var(--_md-inline-code-color));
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
        border: 1px solid var(--marked-down-mermaid-border-color, var(--md-sys-color-outline-variant, var(--_md-border-color)));
        border-radius: 8px;
        background-color: var(--marked-down-mermaid-background-color, var(--_md-mermaid-bg));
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
        color: var(--marked-down-error-color, var(--md-sys-color-error, var(--_md-error-color)));
      }

      @media (prefers-color-scheme: dark) {
        [data-marked-down-content]:not([data-theme='light']) {
          --_md-heading-color: #f8fafc;
          --_md-inline-code-bg: rgba(255, 255, 255, 0.12);
          --_md-inline-code-color: #e2e8f0;
          --_md-blockquote-border: #475569;
          --_md-blockquote-bg: rgba(255, 255, 255, 0.05);
          --_md-blockquote-color: #94a3b8;
          --_md-border-color: rgba(255, 255, 255, 0.14);
          --_md-th-bg: rgba(255, 255, 255, 0.05);
          --_md-mermaid-bg: var(--md-sys-color-surface-container-low, rgba(255, 255, 255, 0.03));
          --_md-error-color: #fca5a5;
        }
      }

      [data-marked-down-content][data-theme='dark'] {
        --_md-heading-color: #f8fafc;
        --_md-inline-code-bg: rgba(255, 255, 255, 0.12);
        --_md-inline-code-color: #e2e8f0;
        --_md-blockquote-border: #475569;
        --_md-blockquote-bg: rgba(255, 255, 255, 0.05);
        --_md-blockquote-color: #94a3b8;
        --_md-border-color: rgba(255, 255, 255, 0.14);
        --_md-th-bg: rgba(255, 255, 255, 0.05);
        --_md-mermaid-bg: var(--md-sys-color-surface-container-low, rgba(255, 255, 255, 0.03));
        --_md-error-color: #fca5a5;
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
    breaks: { type: Boolean, reflect: true },
    inline: { type: Boolean, reflect: true },
    compact: { type: Boolean, reflect: true },
    clamp: { type: Boolean, reflect: true },
    externalLinks: { type: Boolean, attribute: 'external-links', reflect: true },
    noLinks: { type: Boolean, attribute: 'no-links', reflect: true },

    fetching: { type: Boolean },
    error: { type: Object },
  }

  constructor() {
    super()
    this.content = ''
    this.transform = null
    this.breaks = false
    this.inline = false
    this.compact = false
    this.clamp = false
    this.externalLinks = false
    this.noLinks = false
    this.fetching = false
    this.error = null
    this._renderId = 0
    this._hasMermaid = false
    this._hasRenderedOnce = false
    this._hasExplicitContent = false
    this._headings = []
    this._initialLightText = ''
    this._colorSchemeQuery = null
    this._themeObserver = null
    this._lastDarkMode = null
    this._onThemeChange = () => {
      this._syncThemeAttribute()
      const dark = isDarkMode()
      if (dark === this._lastDarkMode) return
      this._lastDarkMode = dark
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
    super.connectedCallback()
    this._lastDarkMode = isDarkMode()
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this._colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
      this._colorSchemeQuery.addEventListener('change', this._onThemeChange)
    }
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
      this._themeObserver = new MutationObserver(this._onThemeChange)
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      })
    }
    if (this.hasUpdated) {
      this._syncThemeAttribute()
      if (this._hasMermaid) {
        this.renderMarkdown()
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    if (this._colorSchemeQuery) {
      this._colorSchemeQuery.removeEventListener('change', this._onThemeChange)
      this._colorSchemeQuery = null
    }
    if (this._themeObserver) {
      this._themeObserver.disconnect()
      this._themeObserver = null
    }
  }

  update(changedProperties) {
    if ((changedProperties.has('content') && this.content) || this.hasAttribute('content')) {
      this._hasExplicitContent = true
    }
    if (!this.hasUpdated && !this.shadowRoot) {
      if (!this.content && !this._hasExplicitContent && !this._initialLightText) {
        const raw = (this.textContent || '').trim()
        if (raw) {
          this._initialLightText = raw
        }
      }
      if (this.childNodes.length > 0) {
        this.textContent = ''
      }
    }
    super.update(changedProperties)
  }

  render() {
    if (this.error) {
      return html`<div class="error">${this.error}</div>`
    }
    if (this.fetching) {
      return html`<md-circular-progress indeterminate></md-circular-progress>`
    }
    if (!this.shadowRoot) {
      return this.inline
        ? html`<span data-marked-down-content></span>`
        : html`<div data-marked-down-content></div>`
    }
    return this.inline
      ? html`
          <span data-marked-down-content></span>
          <span data-marked-down-slot>
            <slot @slotchange=${() => this.renderMarkdown()}></slot>
          </span>
        `
      : html`
          <div data-marked-down-content></div>
          <div data-marked-down-slot>
            <slot @slotchange=${() => this.renderMarkdown()}></slot>
          </div>
        `
  }

  escapeHtml = (unsafe) => escapeHtml(unsafe)

  getHeadings() {
    return [...this._headings]
  }

  _getContentEl() {
    if (!this.renderRoot) return null
    return Array.from(this.renderRoot.children).find((el) => el.hasAttribute('data-marked-down-content')) || null
  }

  _getSlotContainerEl() {
    if (!this.renderRoot) return null
    return Array.from(this.renderRoot.children).find((el) => el.hasAttribute('data-marked-down-slot')) || null
  }

  _syncThemeAttribute() {
    if (!this.shadowRoot) return
    const contentEl = this._getContentEl()
    if (!contentEl) return
    const explicitTheme = getExplicitTheme()
    if (explicitTheme) {
      contentEl.setAttribute('data-theme', explicitTheme)
    } else {
      contentEl.removeAttribute('data-theme')
    }
  }

  firstUpdated() {
    super.firstUpdated()
    this._syncThemeAttribute()
    this.renderMarkdown()
  }

  updated(changedProperties) {
    super.updated(changedProperties)
    if (!this._hasRenderedOnce) {
      this._hasRenderedOnce = true
      return
    }
    if (
      changedProperties.has('content') ||
      changedProperties.has('transform') ||
      changedProperties.has('breaks') ||
      changedProperties.has('inline') ||
      changedProperties.has('externalLinks') ||
      changedProperties.has('noLinks') ||
      changedProperties.has('fetching') ||
      changedProperties.has('error')
    ) {
      this._syncThemeAttribute()
      this.renderMarkdown()
    }
  }

  renderMarkdown() {
    const contentEl = this._getContentEl()
    const content2El = this._getSlotContainerEl()
    const renderId = ++this._renderId
    if (!contentEl) {
      this._headings = []
      this._hasMermaid = false
      return
    }

    let allText = ''
    if (this.content || this._hasExplicitContent) {
      allText = this.content || ''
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
    const parseOptions = { breaks: Boolean(this.breaks) }
    let m = this.inline ? markedInstance.parseInline(allText, parseOptions) : markedInstance.parse(allText, parseOptions)
    m = purify.sanitize(m)
    let d = document.createElement(this.inline ? 'span' : 'div')
    d.innerHTML = m

    if (this.noLinks) {
      for (const anchor of Array.from(d.querySelectorAll('a'))) {
        anchor.replaceWith(...anchor.childNodes)
      }
    } else if (this.externalLinks) {
      for (const anchor of d.querySelectorAll('a[href]')) {
        const href = (anchor.getAttribute('href') || '').trim()
        if (/^https?:\/\//i.test(href)) {
          anchor.setAttribute('target', '_blank')
          anchor.setAttribute('rel', 'noopener noreferrer')
        }
      }
    }

    // Assign stable, deduplicated slug IDs to all headings for deep links and outlines
    const usedIds = new Set()
    for (const elWithId of d.querySelectorAll('[id]')) {
      if (elWithId.id) {
        usedIds.add(elWithId.id)
      }
    }
    const headings = []
    for (const el of d.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(el.tagName.slice(1))
      const text = (el.textContent || '').trim()
      if (!el.id) {
        const base = slugifyHeading(text)
        let candidate = base
        let suffix = 2
        while (usedIds.has(candidate)) {
          candidate = `${base}-${suffix++}`
        }
        el.id = candidate
        usedIds.add(candidate)
      }
      headings.push({ id: el.id, level, text, element: el })
    }
    this._headings = headings

    // Extract Mermaid code blocks before transform hooks so code-block decorators do not wrap or break them
    const mermaidEntries = []
    for (const codeEl of d.querySelectorAll('pre > code')) {
      const isMermaid = Array.from(codeEl.classList).some((cls) => cls.toLowerCase() === 'language-mermaid')
      if (!isMermaid) continue
      const preEl = codeEl.parentElement
      const source = (codeEl.textContent || '').trim()
      if (!preEl || !source) continue
      const placeholder = document.createElement('div')
      placeholder.setAttribute('data-mermaid-pending', '')
      placeholder.hidden = true
      preEl.replaceWith(placeholder)
      mermaidEntries.push({ placeholder, preEl, source })
    }

    if (content2El) {
      content2El.style.display = 'none'
    }
    contentEl.innerHTML = ''
    contentEl.append(d)

    if (typeof this.transform === 'function') {
      try {
        this.transform(d, { headings: [...headings], marked, purify, hljs })
      } catch (err) {
        console.error('marked-down: transform failed', err)
      }
    }

    this.dispatchEvent(
      new CustomEvent('rendered', {
        detail: { root: d, headings: [...headings] },
        bubbles: true,
        composed: true,
      }),
    )

    this._lastDarkMode = isDarkMode()
    this._hasMermaid = mermaidEntries.length > 0
    if (this._hasMermaid) {
      this.renderMermaidBlocks(mermaidEntries, renderId)
    }
  }

  async renderMermaidBlocks(entries, renderId) {
    const theme = isDarkMode() ? 'dark' : 'default'
    for (const { placeholder, preEl, source } of entries) {
      if (renderId !== this._renderId || !this.isConnected) return
      if (!placeholder.isConnected) continue
      try {
        const safeSvg = await renderMermaidSvg(source, theme)
        if (renderId !== this._renderId || !this.isConnected) return
        if (!placeholder.isConnected) continue
        placeholder.hidden = false
        placeholder.removeAttribute('data-mermaid-pending')
        placeholder.classList.add('mermaid-diagram')
        placeholder.setAttribute('part', 'mermaid')
        placeholder.setAttribute('role', 'figure')
        placeholder.setAttribute('aria-label', 'Mermaid diagram')
        placeholder.innerHTML = safeSvg
      } catch (err) {
        if (renderId !== this._renderId || !this.isConnected) return
        if (!placeholder.isConnected) continue
        console.warn('marked-down: failed to render mermaid diagram', err)
        const errEl = document.createElement('div')
        errEl.className = 'mermaid-error'
        errEl.setAttribute('role', 'status')
        errEl.textContent = 'Could not render Mermaid diagram.'
        placeholder.replaceWith(preEl, errEl)
      }
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('marked-down')) {
  customElements.define('marked-down', MarkedDown)
}
