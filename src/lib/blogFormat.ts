// Read time and date formatting for blog posts (public page and admin preview).

export function estimateReadTime(content: string): number {
  const text = content.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  const wordCount = text.split(' ').filter(Boolean).length
  return Math.max(1, Math.ceil(wordCount / 200))
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
