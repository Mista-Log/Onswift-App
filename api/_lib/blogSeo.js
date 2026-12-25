// Server-side HTML for the public blog, so crawlers and AI tools that don't run JavaScript get
// the real article (and its own <head>) instead of the homepage shell. Used by api/blog.js and
// api/sitemap.js. Files under api/_lib are not deployed as functions (leading underscore).
//
// These helpers are pure: they take the built index.html as a string plus post rows from
// Supabase, and return HTML. The React app still boots on top and replaces #root as usual.

export const SITE_URL = (process.env.SITE_URL || 'https://www.onswift.org').replace(/\/+$/, '')
const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`
const LOGO = `${SITE_URL}/onswift-purple-logo.png`

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** JSON for a <script type="application/ld+json"> block: `<` escaped so text can't close the tag. */
export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function stripTags(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The post's excerpt, or the start of its text cut at a word boundary (~155 chars). */
export function describePost(post) {
  const excerpt = (post.excerpt || '').trim()
  if (excerpt) return excerpt
  const text = stripTags(post.content)
  if (text.length <= 155) return text
  const cut = text.slice(0, 155)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 100)).trim()}…`
}

export function postUrl(slug) {
  return `${SITE_URL}/blog/${encodeURIComponent(slug)}`
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}

/**
 * Removes anything that could run script from admin-written post HTML before it goes into the
 * raw page. The React app sanitizes again with DOMPurify when it renders, as before.
 */
export function sanitizePostHtml(html) {
  return String(html ?? '')
    .replace(/<(script|style|iframe|object|embed|noscript|template|textarea|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|link|meta|base|form|noscript|template|textarea|title)\b[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src|xlink:href|action|formaction)\s*=\s*("|')\s*(javascript|vbscript|data:text\/html)[^"']*\2/gi, ' $1="#"')
}

/**
 * Swaps the homepage <head> tags in the built index.html for this page's own, and puts the
 * page's content inside #root (in place of the loading skeleton and the landing copy).
 */
export function renderPage(template, { title, description, canonical, image, ogType, keywords, schema, robots, body }) {
  const set = (html, pattern, replacement) => html.replace(pattern, () => replacement)
  let html = template
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  const img = escapeHtml(image || DEFAULT_IMAGE)

  html = set(html, /<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`)
  html = set(html, /<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${d}" />`)
  html = set(html, /<meta\s+name="robots"[^>]*>/i, `<meta name="robots" content="${robots || 'index, follow, max-image-preview:large'}" />`)
  html = set(html, /<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapeHtml(canonical)}" />`)
  html = set(html, /<meta\s+name="keywords"[^>]*>/i, keywords ? `<meta name="keywords" content="${escapeHtml(keywords)}" />` : '')
  html = set(html, /<meta\s+property="og:type"[^>]*>/i, `<meta property="og:type" content="${ogType || 'website'}" />`)
  html = set(html, /<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${escapeHtml(canonical)}" />`)
  html = set(html, /<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${t}" />`)
  html = set(html, /<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${d}" />`)
  html = set(html, /<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${img}" />`)
  if (image) {
    // A post's own cover image has unknown dimensions: drop the homepage image's 1200×630.
    html = html.replace(/\s*<meta\s+property="og:image:(width|height)"[^>]*>/gi, '')
  }
  html = set(html, /<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${t}" />`)
  html = set(html, /<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${d}" />`)
  html = set(html, /<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${img}" />`)
  html = set(
    html,
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    schema.map(s => `<script type="application/ld+json">${jsonLd(s)}</script>`).join('\n    ')
  )

  // Hide the app's loading skeleton: this page has real content to show until React mounts.
  html = set(
    html,
    /<\/head>/i,
    `  <style>.boot{display:none!important}.ssr-blog{max-width:760px;margin:0 auto;padding:32px 16px;font-family:Inter,system-ui,sans-serif;color:#172b4d;line-height:1.7}.ssr-blog img{max-width:100%;height:auto}.ssr-blog table{border-collapse:collapse;display:block;overflow-x:auto}.ssr-blog th,.ssr-blog td{border:1px solid #d6dadc;padding:8px 12px;text-align:left;vertical-align:top}</style>\n  </head>`
  )
  // Drop the landing-page crawler copy (it's homepage text) and put this page's content in #root.
  html = set(html, /<main class="boot-seo">[\s\S]*?<\/main>/i, '')
  html = set(html, /<div id="root">/i, `<div id="root">\n      ${body}`)
  return html
}

export function renderPostPage(template, post) {
  const description = describePost(post)
  const canonical = postUrl(post.slug)
  const published = post.published_at || post.created_at
  const modified = post.updated_at || published
  const tags = Array.isArray(post.tags) ? post.tags.filter(Boolean) : []
  const image = post.cover_image_url || null

  const article = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title.slice(0, 110),
    description,
    image: [image || DEFAULT_IMAGE],
    datePublished: published,
    dateModified: modified,
    author: { '@type': 'Organization', name: 'OnSwift Team', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'OnSwift', url: SITE_URL, logo: { '@type': 'ImageObject', url: LOGO } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    url: canonical,
    ...(tags.length ? { keywords: tags.join(', '), articleSection: tags[0] } : {}),
    wordCount: stripTags(post.content).split(' ').filter(Boolean).length,
    inLanguage: 'en',
  }
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
    ],
  }

  const body = `<article class="ssr-blog">
        <p><a href="/blog">← Back to Blog</a></p>
        ${tags[0] ? `<p>${escapeHtml(tags[0])}</p>` : ''}
        <h1>${escapeHtml(post.title)}</h1>
        <p>By OnSwift Team · Published on <time datetime="${escapeHtml(published)}">${formatDate(published)}</time></p>
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(post.title)}" />` : ''}
        <div class="blog-content">${sanitizePostHtml(post.content)}</div>
      </article>`

  let html = renderPage(template, {
    title: `${post.title} | OnSwift Blog`,
    description,
    canonical,
    image,
    ogType: 'article',
    keywords: tags.join(', '),
    schema: [article, breadcrumbs],
    body,
  })
  const articleMeta = [
    `<meta property="article:published_time" content="${escapeHtml(published)}" />`,
    `<meta property="article:modified_time" content="${escapeHtml(modified)}" />`,
    ...tags.map(tag => `<meta property="article:tag" content="${escapeHtml(tag)}" />`),
  ].join('\n    ')
  html = html.replace(/(<meta property="og:type"[^>]*>)/i, match => `${match}\n    ${articleMeta}`)
  return html
}

export function renderBlogIndexPage(template, posts) {
  const canonical = `${SITE_URL}/blog`
  const description = 'Guides and ideas for agency founders: running projects, teams and clients with less chaos, from the OnSwift team.'
  const blog = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'OnSwift Blog',
    url: canonical,
    description,
    publisher: { '@type': 'Organization', name: 'OnSwift', url: SITE_URL, logo: { '@type': 'ImageObject', url: LOGO } },
    blogPost: posts.slice(0, 50).map(p => ({
      '@type': 'BlogPosting',
      headline: p.title.slice(0, 110),
      url: postUrl(p.slug),
      datePublished: p.published_at || p.created_at,
    })),
  }
  const items = posts
    .map(p => `<li>
          <h2><a href="/blog/${encodeURIComponent(p.slug)}">${escapeHtml(p.title)}</a></h2>
          <p>${escapeHtml(describePost(p))}</p>
        </li>`)
    .join('\n        ')
  const body = `<main class="ssr-blog">
        <h1>OnSwift Blog</h1>
        <p>${escapeHtml(description)}</p>
        <ul>
        ${items}
        </ul>
      </main>`
  return renderPage(template, {
    title: 'Blog | OnSwift',
    description,
    canonical,
    schema: [blog],
    body,
  })
}

export function renderNotFoundPage(template) {
  return renderPage(template, {
    title: 'Post not found | OnSwift Blog',
    description: 'This post could not be found.',
    canonical: `${SITE_URL}/blog`,
    robots: 'noindex, follow',
    schema: [],
    body: '<main class="ssr-blog"><h1>Post not found</h1><p><a href="/blog">See all posts</a></p></main>',
  })
}

// Pages outside the blog that belong in the sitemap. Keep in step with public routes.
const STATIC_PAGES = ['/', '/get-started', '/blog']

export function renderSitemap(posts) {
  const urls = STATIC_PAGES.map(path => `  <url><loc>${SITE_URL}${path}</loc></url>`)
  for (const p of posts) {
    const lastmod = p.updated_at || p.published_at || p.created_at
    urls.push(
      `  <url><loc>${escapeHtml(postUrl(p.slug))}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ''}</url>`
    )
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
