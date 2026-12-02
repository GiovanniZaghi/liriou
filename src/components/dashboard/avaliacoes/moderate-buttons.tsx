'use client'

import { Check, EyeOff } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { moderateReviewAction } from '@/app/actions/reviews'
import type { ReviewStatus } from '@/lib/api/types'
import { dashBtn } from '../page-header'

/** Aprovar = aparece no anúncio do produto. Recusar = fica só aqui no painel. */
export function ModerateButtons({ id, status }: { id: string; status: ReviewStatus }) {
  const [pending, startTransition] = useTransition()

  const run = (next: 'aprovada' | 'recusada') =>
    startTransition(async () => {
      const r = await moderateReviewAction(id, next)
      if (r.ok) toast.success(next === 'aprovada' ? 'Avaliação publicada no anúncio.' : 'Avaliação fora do site.')
      else toast.error(r.error ?? 'Não foi possível atualizar.')
    })

  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'aprovada' && (
        <button type="button" disabled={pending} onClick={() => run('aprovada')} className={`${dashBtn.primary} h-9 px-4 text-[13px]`}>
          <Check className="size-3.5" aria-hidden /> Aprovar
        </button>
      )}
      {status !== 'recusada' && (
        <button type="button" disabled={pending} onClick={() => run('recusada')} className={`${dashBtn.ghost} border border-linho`}>
          <EyeOff className="size-3.5" aria-hidden /> {status === 'aprovada' ? 'Tirar do site' : 'Recusar'}
        </button>
      )}
    </div>
  )
}
