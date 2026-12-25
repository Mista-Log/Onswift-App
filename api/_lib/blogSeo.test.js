import { describe, expect, it } from 'vitest'
import {
  describePost,
  renderBlogIndexPage,
  renderNotFoundPage,
  renderPostPage,
  renderSitemap,
  sanitizePostHtml,
} from './blogSeo.js'

// A cut-down copy of the built index.html with the tags the renderer swaps.
const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <title>OnSwift - AI-Powered Agency Operations</title>
    <meta name="description" content="Homepage description" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://www.onswift.org" />
    <meta name="keywords" content="agency operations" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://www.onswift.org" />
    <meta property="og:title" content="Homepage OG title" />
    <meta property="og:description" content="Homepage OG description" />
    <meta property="og:image" content="https://www.onswift.org/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:title" content="Homepage twitter title" />
    <meta name="twitter:description" content="Homepage twitter description" />
    <meta name="twitter:image" content="https://www.onswift.org/og-image.png" />
    <script type="application/ld+json">{"@type":"SoftwareApplication"}</script>
    <script type="module" crossorigin src="/assets/index-abc123.js"></script>
  </head>
  <body>
    <div id="root">
      <div class="boot"></div>
      <main class="boot-seo"><h1>Run Your Agency Without the Chaos.</h1></main>
    </div>
  </body>
</html>`

const POST = {
  title: 'How to Price Agency Retainers',
  slug: 'price-agency-retainers',
  excerpt: 'A practical guide to retainer pricing.',
  content:
    '<p>Retainers smooth out agency cash flow when they are priced on outcomes.</p>' +
    '<table><tbody><tr><th>Plan</th><th>Price</th></tr><tr><td>Basic</td><td>$15</td></tr></tbody></table>',
  cover_image_url: 'https://cdn.example.com/cover.png',
  tags: ['Operations', 'Pricing'],
  published_at: '2026-12-01T10:00:00+00:00',
  updated_at: '2026-12-02T09:30:00+00:00',
  created_at: '2026-11-30T08:00:00+00:00',
}

function jsonLdBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]))
}

describe('renderPostPage', () => {
  const html = renderPostPage(TEMPLATE, POST)

  it('puts the full article text in the raw HTML', () => {
    expect(html).toContain('Retainers smooth out agency cash flow when they are priced on outcomes.')
    expect(html).toContain('<h1>How to Price Agency Retainers</h1>')
    expect(html).toContain('<td>Basic</td>')
  })

  it('replaces the homepage head with the post’s own tags', () => {
    expect(html).toContain('<title>How to Price Agency Retainers | OnSwift Blog</title>')
    expect(html).toContain('<meta name="description" content="A practical guide to retainer pricing." />')
    expect(html).toContain('<link rel="canonical" href="https://www.onswift.org/blog/price-agency-retainers" />')
    expect(html).toContain('<meta property="og:type" content="article" />')
    expect(html).toContain('<meta property="og:url" content="https://www.onswift.org/blog/price-agency-retainers" />')
    expect(html).toContain('<meta property="og:image" content="https://cdn.example.com/cover.png" />')
    expect(html).toContain('<meta name="twitter:title" content="How to Price Agency Retainers | OnSwift Blog" />')
    expect(html).toContain('<meta property="article:tag" content="Pricing" />')
    expect(html).not.toContain('Homepage')
    expect(html).not.toContain('og:image:width')
    expect(html).not.toContain('Run Your Agency Without the Chaos.')
    expect(html.match(/rel="canonical"/g)).toHaveLength(1)
  })

  it('keeps the app script so the React app still boots', () => {
    expect(html).toContain('<script type="module" crossorigin src="/assets/index-abc123.js"></script>')
  })

  it('adds Article (BlogPosting) and breadcrumb schema', () => {
    const blocks = jsonLdBlocks(html)
    const article = blocks.find(b => b['@type'] === 'BlogPosting')
    expect(article).toMatchObject({
      headline: 'How to Price Agency Retainers',
      datePublished: POST.published_at,
      dateModified: POST.updated_at,
      image: ['https://cdn.example.com/cover.png'],
      mainEntityOfPage: { '@id': 'https://www.onswift.org/blog/price-agency-retainers' },
      publisher: { name: 'OnSwift' },
    })
    expect(blocks.some(b => b['@type'] === 'BreadcrumbList')).toBe(true)
    expect(blocks.some(b => b['@type'] === 'SoftwareApplication')).toBe(false)
  })

  it('escapes titles so they cannot break out of tags or the JSON-LD script', () => {
    const evil = renderPostPage(TEMPLATE, { ...POST, title: '</script><script>alert(1)</script> "quoted"' })
    expect(evil).not.toContain('<script>alert(1)</script>')
    expect(evil).toContain('&quot;quoted&quot;')
    expect(() => jsonLdBlocks(evil)).not.toThrow()
  })

  it('treats $ patterns in content literally', () => {
    const out = renderPostPage(TEMPLATE, { ...POST, content: "<p>Costs $1 and $& and $' today</p>" })
    expect(out).toContain("<p>Costs $1 and $& and $' today</p>")
  })
})

describe('sanitizePostHtml', () => {
  it('strips scripts, event handlers and javascript: links', () => {
    const out = sanitizePostHtml(
      '<p onclick="steal()">Hi</p><script>bad()</script><a href="javascript:bad()">x</a><iframe src="x"></iframe><img src=x onerror=bad()>'
    )
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|iframe/i)
    expect(out).toContain('<p>Hi</p>')
  })
})

describe('describePost', () => {
  it('falls back to the start of the article text without an excerpt', () => {
    const text = 'word '.repeat(80)
    const d = describePost({ excerpt: null, content: `<p>${text}</p>` })
    expect(d.length).toBeLessThanOrEqual(156)
    expect(d.endsWith('…')).toBe(true)
    expect(d).not.toContain('<')
  })
})

describe('renderBlogIndexPage', () => {
  it('lists every post with a crawlable link', () => {
    const html = renderBlogIndexPage(TEMPLATE, [POST, { ...POST, slug: 'second', title: 'Second post' }])
    expect(html).toContain('<a href="/blog/price-agency-retainers">How to Price Agency Retainers</a>')
    expect(html).toContain('<a href="/blog/second">Second post</a>')
    expect(html).toContain('<link rel="canonical" href="https://www.onswift.org/blog" />')
    expect(jsonLdBlocks(html)[0]['@type']).toBe('Blog')
  })
})

describe('renderNotFoundPage', () => {
  it('is noindex', () => {
    expect(renderNotFoundPage(TEMPLATE)).toContain('<meta name="robots" content="noindex, follow" />')
  })
})

describe('renderSitemap', () => {
  it('lists the static pages and every published post with lastmod', () => {
    const xml = renderSitemap([POST])
    expect(xml).toContain('<loc>https://www.onswift.org/</loc>')
    expect(xml).toContain('<loc>https://www.onswift.org/blog</loc>')
    expect(xml).toContain(
      '<url><loc>https://www.onswift.org/blog/price-agency-retainers</loc><lastmod>2026-12-02T09:30:00.000Z</lastmod></url>'
    )
  })
})
