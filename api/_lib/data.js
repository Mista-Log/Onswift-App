// Data access for the blog functions: published posts from Supabase (REST, anon key; RLS only
// exposes published rows) and the built index.html the pages are rendered into.
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

const POST_FIELDS = 'title,slug,excerpt,content,cover_image_url,tags,published_at,updated_at,created_at'
const LIST_FIELDS = 'title,slug,excerpt,content,published_at,updated_at,created_at'

async function query(table, params) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Supabase env vars missing')
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${new URLSearchParams(params)}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  return res.json()
}

export async function getPublishedPost(slug) {
  const rows = await query('blog_posts', {
    select: POST_FIELDS,
    slug: `eq.${slug}`,
    status: 'eq.published',
    limit: '1',
  })
  return rows[0] || null
}

export async function listPublishedPosts(fields = LIST_FIELDS) {
  return query('blog_posts', {
    select: fields,
    status: 'eq.published',
    order: 'published_at.desc.nullslast',
    limit: '1000',
  })
}

let cachedTemplate = null

/**
 * The built SPA shell (dist/index.html, with the hashed JS/CSS asset tags). Bundled with the
 * function via vercel.json includeFiles; if that's missing, fetched from this deployment.
 */
export async function getTemplate(req) {
  if (cachedTemplate) return cachedTemplate
  try {
    cachedTemplate = await readFile(path.join(process.cwd(), 'dist', 'index.html'), 'utf8')
    return cachedTemplate
  } catch {
    const proto = req.headers['x-forwarded-proto'] || 'https'
    const res = await fetch(`${proto}://${req.headers.host}/index.html`)
    if (!res.ok) throw new Error(`index.html ${res.status}`)
    cachedTemplate = await res.text()
    return cachedTemplate
  }
}
