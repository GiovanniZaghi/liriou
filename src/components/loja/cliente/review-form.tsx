'use client'

import { Loader2, Star } from 'lucide-react'
import { useActionState, useState } from 'react'
import { submitReviewAction, type ReviewState } from '@/app/actions/customer'
import { cn } from '@/lib/utils'
import { btnSmall } from '../styles'

const MAX = 400
const LABELS = ['', 'Não gostei', 'Poderia ser melhor', 'Gostei', 'Gostei muito', 'Amei!']

/** Avaliação do pedido entregue: estrelas + comentário curto (opcional). */
export function ReviewForm({ orderNumber }: { orderNumber: number }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReviewAction, {})
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const shown = hover || rating

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <fieldset>
        <legend className="text-sm font-medium text-grafite">Como foi sua experiência?</legend>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer p-1" onMouseEnter={() => setHover(n)}>
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={rating === n}
                  onChange={() => setRating(n)}
                  className="peer sr-only"
                  required
                />
                <Star
                  className={cn(
                    'size-8 transition-colors peer-focus-visible:rounded peer-focus-visible:outline-2 peer-focus-visible:outline-salvia',
                    n <= shown ? 'fill-[#e0a43a] text-[#e0a43a]' : 'fill-transparent text-borda',
                  )}
                  aria-hidden
                />
                <span className="sr-only">{n === 1 ? '1 estrela' : `${n} estrelas`}</span>
              </label>
            ))}
          </div>
          <span className="text-xs text-cinza" aria-live="polite">
            {LABELS[shown]}
          </span>
        </div>
        {state.fields?.rating && <p className="mt-1 text-[12px] text-rubor">{state.fields.rating}</p>}
      </fieldset>

      <div>
        <label htmlFor={`rev-${orderNumber}`} className="sr-only">
          Comentário (opcional)
        </label>
        <textarea
          id={`rev-${orderNumber}`}
          name="comment"
          rows={3}
          maxLength={MAX}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Conte o que achou (opcional)"
          className="w-full resize-none rounded-xl border border-borda bg-white px-4 py-3 text-base text-grafite placeholder:text-cinza/60 focus:border-salvia focus:outline-none sm:text-sm"
        />
        <p className="mt-0.5 text-right text-[11px] text-cinza">
          {comment.length}/{MAX}
        </p>
        {state.fields?.comment && <p className="text-[12px] text-rubor">{state.fields.comment}</p>}
      </div>

      {state.error && (
        <p role="alert" className="text-[12px] text-rubor">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending || rating === 0} className={cn(btnSmall, 'w-full gap-2 disabled:opacity-50 sm:w-auto')}>
        {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
        Enviar avaliação
      </button>
    </form>
  )
}
