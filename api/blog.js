// Serves /blog and /blog/:slug (see vercel.json rewrites) with the article and its own <head>
// already in the HTML, for crawlers and AI tools. The React app boots on top as usual.
import { getPublishedPost, getTemplate, listPublishedPosts } from './_lib/data.js'
import { renderBlogIndexPage, renderNotFoundPage, renderPostPage } from './_lib/blogSeo.js'

// CDN keeps a page 5 minutes, then serves the cached copy while it refreshes in the background:
// a published edit shows up within minutes, with no redeploy.
const CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400'

export default async function handler(req, res) {
  const slug = typeof req.query.slug === 'string' ? req.query.slug.trim() : ''
  let template
  try {
    template = await getTemplate(req)
  } catch (err) {
    console.error('[blog] template unavailable', err)
    res.status(500).send('Temporarily unavailable')
    return
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  try {
    if (!slug) {
      const posts = await listPublishedPosts()
      res.setHeader('Cache-Control', CACHE)
      res.status(200).send(renderBlogIndexPage(template, posts))
      return
    }
    const post = await getPublishedPost(slug)
    if (!post) {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60')
      res.status(404).send(renderNotFoundPage(template))
      return
    }
    res.setHeader('Cache-Control', CACHE)
    res.status(200).send(renderPostPage(template, post))
  } catch (err) {
    // Supabase down or paused: fall back to the plain app shell so visitors still get the SPA.
    console.error('[blog] render failed', err)
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).send(template)
  }
}
