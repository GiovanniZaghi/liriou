import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Nota em estrelas (só leitura). */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`${rating} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn('size-3.5', n <= Math.round(rating) ? 'fill-[#e0a43a] text-[#e0a43a]' : 'fill-transparent text-borda')}
          aria-hidden
        />
      ))}
    </span>
  )
}
