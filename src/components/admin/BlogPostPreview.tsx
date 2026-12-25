// Full-screen preview of a post as readers will see it on /blog/:slug, framed like a browser
// window. Built from the same pieces as the public page (BlogArticle + HtmlRenderer), so what
// you see here is what gets published. Links inside are inert so you can't navigate away.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Eye, X } from 'lucide-react'
import { HtmlRenderer } from '@/components/blog/HtmlRenderer'
import { BlogArticleHeader, BlogSidebarCta } from '@/components/blog/BlogArticle'

interface BlogPostPreviewProps {
  title: string
  slug: string
  content: string
  coverImageUrl?: string | null
  category?: string
  publishedAt?: string | null
  status: 'draft' | 'published'
  onClose: () => void
}

export function BlogPostPreview({
  title,
  slug,
  content,
  coverImageUrl,
  category,
  publishedAt,
  status,
  onClose,
}: BlogPostPreviewProps) {
  // Escape closes; the page behind doesn't scroll while the preview is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#eef0f3]" role="dialog" aria-modal="true" aria-label="Post preview">
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#e1e1e2] bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Eye className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight text-[#1a1a1a]">Preview</p>
            <p className="truncate text-xs leading-tight text-[rgba(26,26,26,0.55)]">
              How readers will see this post
            </p>
          </div>
          <span
            className={`ml-1 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {status === 'published' ? 'Published' : 'Draft'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-[#e1e1e2] bg-white px-3 text-sm font-semibold text-[#1a1a1a] transition-colors hover:bg-[#f4f4f5]"
        >
          <X className="h-4 w-4" />
          <span className="hidden sm:inline">Close preview</span>
        </button>
      </div>

      {/* Browser-framed page */}
      <div className="flex-1 overflow-auto p-3 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1280px] overflow-hidden rounded-xl border border-[#d9dce1] bg-white shadow-[0_12px_40px_-12px_rgba(23,43,77,0.25)]">
          {/* Window chrome */}
          <div className="flex h-10 items-center gap-3 border-b border-[#e6e8eb] bg-[#f7f8fa] px-4">
            <div className="flex shrink-0 gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            </div>
            <div className="mx-auto w-full max-w-md truncate rounded-md bg-white px-3 py-1 text-center text-xs text-[rgba(26,26,26,0.55)] ring-1 ring-[#e6e8eb]">
              onswift.org/blog/{slug || 'your-post'}
            </div>
            <div className="w-[42px] shrink-0" aria-hidden="true" />
          </div>

          {/* The page, as on /blog/:slug */}
          <div
            onClickCapture={e => {
              if ((e.target as HTMLElement).closest('a')) e.preventDefault()
            }}
          >
            <div className="border-b border-[#d6dadc] bg-white px-4 py-4 sm:px-8">
              <div className="mx-auto max-w-7xl">
                {/* Looks like the live page's link, but takes you back to editing this post. */}
                <button
                  type="button"
                  onClick={onClose}
                  title="Back to editing"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#42526e] transition-colors hover:text-[#172b4d]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Blog
                </button>
              </div>
            </div>

            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8 lg:px-12">
              <BlogArticleHeader
                title={title.trim() || 'Untitled post'}
                content={content}
                category={category}
                publishedAt={publishedAt || new Date().toISOString()}
                coverImageUrl={coverImageUrl}
              />

              <div className="flex flex-col gap-12 lg:flex-row">
                <div className="min-w-0 flex-1">
                  {content.trim() && content.trim() !== '<p></p>' ? (
                    <HtmlRenderer content={content} />
                  ) : (
                    <p className="text-[#42526e]">Nothing written yet.</p>
                  )}
                </div>
                <aside className="w-full shrink-0 lg:w-[317px]">
                  <BlogSidebarCta />
                </aside>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
