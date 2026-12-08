'use client'

import { Copy, Loader2 } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { duplicateProductAction } from '@/app/actions/products'
import { cn } from '@/lib/utils'
import { dashBtn } from '../page-header'

/** Cria um anúncio novo igual a este e abre a edição dele. */
export function DuplicateProductButton({
  productId,
  name,
  compact = false,
}: {
  productId: string
  name: string
  /** Na tabela: só o ícone (o nome vai no aria-label e na dica) */
  compact?: boolean
}) {
  const [pending, startTransition] = useTransition()

  function duplicate() {
    startTransition(async () => {
      const result = await duplicateProductAction(productId)
      if (result && !result.ok) toast.error(result.error ?? 'Não foi possível copiar o anúncio.')
    })
  }

  return (
    <button
      type="button"
      onClick={duplicate}
      disabled={pending}
      aria-label={`Copiar anúncio: ${name}`}
      title={compact ? 'Copiar anúncio: cria um novo igual (oculto, sem estoque) e abre para editar' : 'Cria um anúncio novo igual a este (oculto e sem estoque) e abre para editar'}
      className={cn(compact ? `${dashBtn.ghost} px-2.5` : `${dashBtn.ghost} border border-linho`, 'disabled:opacity-60')}
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {!compact && (pending ? 'Copiando…' : 'Copiar anúncio')}
    </button>
  )
}
