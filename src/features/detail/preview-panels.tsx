/** The change before it goes in: the pull request's preview deployment and its screenshots. */
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { WorkPreview } from '@/domain/model'
import { isSafeUrl } from '@/domain/url'

export function PreviewImages({ preview, compact }: { preview: WorkPreview; compact?: boolean }) {
  const shots = preview.screenshots.filter((s) => isSafeUrl(s.url, 'image'))
  if (!shots.length) return null
  return (
    <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-3 sm:grid-cols-2'}>
      {shots.map((s) => (
        <figure key={s.id} className="min-w-0">
          <img
            src={s.url}
            alt={s.alt}
            loading="lazy"
            className="h-auto w-full rounded-xl bg-surface ring-1 ring-line"
          />
          {s.caption && !compact ? (
            <figcaption className="mt-1 text-xs text-ink-500">{s.caption}</figcaption>
          ) : null}
        </figure>
      ))}
    </div>
  )
}

export function PreviewLink({ url, label }: { url: string; label: string }) {
  // Defence in depth: the contract already refuses a URL that is not http(s) or on this site.
  if (!isSafeUrl(url, 'link')) return null
  return (
    <Button asChild variant="secondary" size="lg" block>
      <a href={url} target="_blank" rel="noreferrer">
        <ExternalLink aria-hidden />
        {label}
      </a>
    </Button>
  )
}
