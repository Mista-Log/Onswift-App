// Serves /sitemap.xml (see vercel.json rewrites): the public pages plus every published post,
// read from Supabase on request so new posts appear without a redeploy.
import { listPublishedPosts } from './_lib/data.js'
import { renderSitemap } from './_lib/blogSeo.js'

export default async function handler(req, res) {
  let posts = []
  try {
    posts = await listPublishedPosts('slug,published_at,updated_at,created_at')
  } catch (err) {
    // Still serve the static pages rather than an error.
    console.error('[sitemap] could not load posts', err)
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', posts.length ? 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' : 'no-store')
  res.status(200).send(renderSitemap(posts))
}
