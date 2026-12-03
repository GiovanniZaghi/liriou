'use client'

import { Check, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { markOrderDeliveredAction, setOrderHiddenAction } from '@/app/actions/orders'
import type { OrderStatus } from '@/lib/api/types'
import { cn } from '@/lib/utils'

interface QueueButtonsProps {
  orderId: string
  orderNumber: number
  status: OrderStatus
  deliveredAt: string | null
  hiddenAt: string | null
  /** sm = linha da tabela; md = coluna do detalhe (botões largos, empilhados) */
  size?: 'sm' | 'md'
}

/**
 * Ações que tiram/devolvem o pedido da fila principal:
 * - Entregue (só pago): a cliente recebeu;
 * - Ocultar (qualquer pedido, ex.: teste);
 * - Desocultar (na aba Ocultos): volta para a fila ativa.
 */
export function QueueButtons({ orderId, orderNumber, status, deliveredAt, hiddenAt, size = 'sm' }: QueueButtonsProps) {
  const [pending, startTransition] = useTransition()
  const outOfQueue = Boolean(deliveredAt || hiddenAt)

  const run = (job: () => Promise<{ ok: boolean; error?: string }>, success: string, undo?: () => void) =>
    startTransition(async () => {
      const res = await job()
      if (!res.ok) toast.error(res.error ?? 'Não foi possível atualizar o pedido.')
      else toast.success(success, undo ? { action: { label: 'Desfazer', onClick: undo } } : undefined)
    })

  const unhide = () =>
    run(() => setOrderHiddenAction(orderId, false), `Pedido #${orderNumber} de volta na fila.`)

  const base = cn(
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-60',
    size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-11 w-full px-5 text-[14px]',
  )
  const neutral = 'border-linho bg-white text-noite-900 hover:border-noite-900'
  const icon = (Icon: typeof Check) =>
    pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Icon className="size-3.5" aria-hidden />

  if (outOfQueue) {
    return (
      <button type="button" onClick={unhide} disabled={pending} className={cn(base, neutral)}>
        {icon(Eye)} Desocultar
      </button>
    )
  }

  return (
    <div className={cn('flex gap-2', size === 'sm' ? 'justify-end' : 'flex-col')}>
      {status === 'pago' && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => markOrderDeliveredAction(orderId), `Pedido #${orderNumber} entregue. Foi para “Ocultos”.`, unhide)}
          className={cn(base, 'border-folha bg-folha/10 text-folha hover:bg-folha hover:text-white')}
        >
          {icon(Check)} {size === 'sm' ? 'Entregue' : 'Entregue / Recebido pela cliente'}
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setOrderHiddenAction(orderId, true), `Pedido #${orderNumber} oculto.`, unhide)}
        title="Tirar da fila (ex.: pedido de teste). Não conta nos indicadores."
        aria-label={size === 'sm' ? `Ocultar pedido #${orderNumber}` : undefined}
        className={cn(base, neutral, size === 'sm' && 'px-2.5')}
      >
        {icon(EyeOff)} {size === 'sm' ? <span className="sr-only">Ocultar</span> : 'Ocultar (pedido de teste)'}
      </button>
    </div>
  )
}

/** Selo do pedido ocultado à mão (o entregue já aparece na etapa) */
export function HiddenBadge({ hiddenAt }: { hiddenAt: string | null }) {
  if (!hiddenAt) return null
  return <span className="rounded-full bg-linho px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-musgo">Oculto</span>
}
