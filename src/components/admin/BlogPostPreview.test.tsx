import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BlogPostPreview } from './BlogPostPreview'

function renderPreview(overrides: Partial<React.ComponentProps<typeof BlogPostPreview>> = {}) {
  const onClose = vi.fn()
  render(
    <MemoryRouter>
      <BlogPostPreview
        title="How to Price Agency Retainers"
        slug="price-agency-retainers"
        content="<p>Retainers smooth out cash flow.</p><table><tbody><tr><td>Basic</td></tr></tbody></table>"
        coverImageUrl="https://cdn.example.com/cover.png"
        category="Pricing"
        publishedAt="2026-12-01T10:00:00Z"
        status="draft"
        onClose={onClose}
        {...overrides}
      />
    </MemoryRouter>
  )
  return { onClose }
}

describe('BlogPostPreview', () => {
  it('shows the post the way the public page does', () => {
    renderPreview()
    expect(screen.getByRole('heading', { level: 1, name: 'How to Price Agency Retainers' })).toBeInTheDocument()
    expect(screen.getByText('Pricing')).toBeInTheDocument()
    expect(screen.getByText('Retainers smooth out cash flow.')).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Basic' })).toBeInTheDocument()
    expect(screen.getByText('onswift.org/blog/price-agency-retainers')).toBeInTheDocument()
    expect(screen.getByText('Published on December 1, 2026')).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
  })

  it('Back to Blog returns to the editor instead of leaving the page', () => {
    const { onClose } = renderPreview()
    expect(screen.queryByRole('link', { name: /back to blog/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /back to blog/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('links inside the preview do not navigate', () => {
    renderPreview({ content: '<p><a href="https://example.com">a link</a></p>' })
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    screen.getByRole('link', { name: 'a link' }).dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
  })

  it('closes from the button and from Escape', () => {
    const { onClose } = renderPreview()
    fireEvent.click(screen.getByRole('button', { name: /close preview/i }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('has a friendly fallback for an empty draft', () => {
    renderPreview({ title: '  ', content: '<p></p>', slug: '' })
    expect(screen.getByRole('heading', { level: 1, name: 'Untitled post' })).toBeInTheDocument()
    expect(screen.getByText('Nothing written yet.')).toBeInTheDocument()
    expect(screen.getByText('onswift.org/blog/your-post')).toBeInTheDocument()
  })
})
