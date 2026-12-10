'use client'

import { Loader2, Rocket, Wand2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { publishReadyColorsAction, standardizeModelAction } from '@/app/actions/catalog-structure'
import { dashBtn } from '../page-header'

/** Botões da conferência: padronizar nomes e publicar as cores prontas (refazem a conferência no servidor). */
export function ModelReviewActions({
  groupId,
  toStandardize,
  toPublish,
}: {
  groupId: string
  toStandardize: number
  toPublish: number
}) {
  const router = useRouter()
  const [standardizing, startStandardize] = useTransition()
  const [publishing, startPublish] = useTransition()
  const busy = standardizing || publishing

  const standardize = () =>
    startStandardize(async () => {
      const res = await standardizeModelAction(groupId)
      if (!res.ok) return void toast.error(res.error)
      toast.success(res.changed ? `${res.changed} ${res.changed === 1 ? 'cor padronizada' : 'cores padronizadas'}.` : 'Os nomes já estavam no padrão.')
      router.refresh()
    })

  const publish = () => {
    if (!confirm(`Publicar ${toPublish} ${toPublish === 1 ? 'cor conferida' : 'cores conferidas'} na vitrine?`)) return
    startPublish(async () => {
      const res = await publishReadyColorsAction(groupId)
      if (!res.ok) return void toast.error(res.error)
      toast.success(res.changed ? `${res.changed} ${res.changed === 1 ? 'cor publicada' : 'cores publicadas'} na vitrine.` : 'Nada novo para publicar.')
      router.refresh()
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={standardize}
        disabled={busy || toStandardize === 0}
        title="Nome da cor com maiúscula e acento certos, e nome do anúncio = Modelo + Cor"
        className={`${dashBtn.outline} disabled:cursor-not-allowed disabled:opacity-40`}
      >
        {standardizing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}
        Padronizar nomes{toStandardize > 0 && ` (${toStandardize})`}
      </button>
      <button
        type="button"
        onClick={publish}
        disabled={busy || toPublish === 0}
        title="Liga na vitrine as cores sem pendência (foto própria, preço, estoque, cor sem repetição)"
        className={`${dashBtn.primary} disabled:cursor-not-allowed disabled:opacity-40`}
      >
        {publishing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Rocket className="size-4" aria-hidden />}
        Publicar cores prontas{toPublish > 0 && ` (${toPublish})`}
      </button>
    </>
  )
}
