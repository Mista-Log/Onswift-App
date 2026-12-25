// Pieces of the public post page shared with the admin preview, so the preview is the real
// page rather than a look-alike. Used by pages/blog/BlogDetailPage and admin/BlogPostPreview.
import { Link } from 'react-router-dom'
import { estimateReadTime, formatDate } from '@/lib/blogFormat'

interface BlogArticleHeaderProps {
  title: string
  content: string
  category?: string
  publishedAt: string
  coverImageUrl?: string | null
}

/** Category, title, author/date/read-time row and the feature image. */
export function BlogArticleHeader({ title, content, category, publishedAt, coverImageUrl }: BlogArticleHeaderProps) {
  return (
    <>
      <div className="mb-8 max-w-[843px]">
        {category && (
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.72px] text-[#115fd6]">
            {category}
          </p>
        )}
        <h1 className="mb-6 text-[42px] font-bold leading-[1.15] text-[#172b4d] sm:text-[52px]">
          {title}
        </h1>

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#42526e]">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#172b4d] text-sm font-semibold text-white">
              O
            </div>
            <span>
              By <span className="font-semibold text-[#172b4d]">OnSwift Team</span>
            </span>
          </div>
          <span className="text-[#d6dadc]">|</span>
          <span>Published on {formatDate(publishedAt)}</span>
          <span className="text-[#d6dadc]">|</span>
          <span>{estimateReadTime(content)} min read</span>
        </div>
      </div>

      {/* Feature image */}
      {coverImageUrl && (
        <div className="mb-10 h-[360px] w-full overflow-hidden rounded-lg sm:h-[500px]">
          <img src={coverImageUrl} alt={title} className="h-full w-full object-cover" />
        </div>
      )}
    </>
  )
}

/** The sidebar's sign-up card. */
export function BlogSidebarCta() {
  return (
    <div className="rounded-md bg-primary p-6 text-center text-white">
      <h4 className="mb-3 text-[22px] font-semibold leading-snug">
        Get More Done Together With Us
      </h4>
      <p className="mb-6 text-[16px] leading-relaxed opacity-90">
        Manage your creative projects smarter with OnSwift.
      </p>
      <Link
        to="/login"
        className="inline-block rounded-[3px] bg-white px-6 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-white/90"
      >
        Get Started
      </Link>
    </div>
  )
}
