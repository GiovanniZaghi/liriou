'use client'

import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api/http'
import type { ProductReviews as ProductReviewsData } from '@/lib/api/types'
import { Stars } from './stars'

/** Avaliações aprovadas pela loja, no anúncio do produto. Some sem avaliações (ou se a API falhar). */
export function ProductReviews({ slug }: { slug: string }) {
  const [data, setData] = useState<ProductReviewsData | null>(null)

  useEffect(() => {
    let alive = true
    apiFetch<ProductReviewsData>(`/catalog/products/${encodeURIComponent(slug)}/reviews`)
      .then((d) => alive && setData(d))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [slug])

  if (!data || data.count === 0) return null

  return (
    <section className="space-y-3 border-t border-borda pt-4" aria-label="Avaliações de clientes">
      <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-grafite uppercase">
        <Stars rating={data.average ?? 0} />
        <span>
          {data.average?.toFixed(1).replace('.', ',')}{' '}
          <span className="font-normal text-cinza normal-case">
            ({data.count} {data.count === 1 ? 'avaliação' : 'avaliações'})
          </span>
        </span>
      </p>
      <ul className="max-h-56 space-y-3 overflow-y-auto pr-1">
        {data.reviews
          .filter((r) => r.comment)
          .map((r) => (
            <li key={r.id} className="rounded-xl bg-algodao px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-grafite">{r.authorName}</span>
                <Stars rating={r.rating} />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-cinza">{r.comment}</p>
            </li>
          ))}
      </ul>
    </section>
  )
}
