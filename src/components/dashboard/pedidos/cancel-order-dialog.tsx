'use client'

import { Ban, Loader2, X } from 'lucide-react'
import { useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { cancelOrderAction } from '@/app/actions/orders'
import { cn } from '@/lib/utils'

const REASON_MAX = 300

interface CancelOrderDialogProps {
  orderId: string
  orderNumber: number
  paid: boolean
}

/** "Cancelar pedido" com motivo opcional. Devolve ao estoque o que estava reservado (ou já baixado, se pago). */
export function CancelOrderDialog({ orderId, orderNumber, paid }: CancelOrderDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [pending, startTransition] = useTransition()

  const confirm = () =>
    startTransition(async () => {
      const res = await cancelOrderAction(orderId, reason)
      if (!res.ok) {
        toast.error(res.error ?? 'Não foi possível cancelar o pedido.')
        return
      }
      toast.success(`Pedido #${orderNumber} cancelado. O estoque foi devolvido.`)
      setReason('')
      ref.current?.close()
    })

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rubor/40 bg-white px-5 text-[14px] font-semibold text-rubor transition-colors hover:border-rubor hover:bg-rubor/5"
      >
        <Ban className="size-3.5" aria-hidden /> Cancelar pedido
      </button>

      <dialog
        ref={ref}
        aria-labelledby={`cancel-${orderId}`}
        className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[24px] bg-leite p-0 text-tinta shadow-2xl backdrop:bg-noite-950/60"
      >
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={`cancel-${orderId}`} className="font-serif text-[26px] leading-tight text-noite-900">
              Cancelar pedido #{orderNumber}?
            </h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-9 place-items-center rounded-full hover:bg-linho">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <p className="mb-4 text-[14px] text-musgo">
            {paid
              ? 'As peças voltam para o estoque. O estorno do pagamento no Mercado Pago não é feito por aqui: faça pelo painel do Mercado Pago.'
              : 'As peças reservadas para este pedido voltam a ficar disponíveis na loja.'}
          </p>
          <label className="mb-1 block text-[13px] font-semibold text-noite-900" htmlFor={`cancel-reason-${orderId}`}>
            Motivo <span className="font-normal text-musgo">(opcional)</span>
          </label>
          <textarea
            id={`cancel-reason-${orderId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
            rows={3}
            placeholder="Ex.: cliente desistiu da compra"
            className="w-full resize-none rounded-2xl border border-linho bg-white px-4 py-3 text-[14px] outline-none focus:border-noite-900"
          />
          <p className="mt-1 text-right text-[12px] text-musgo tabular-nums">
            {reason.length}/{REASON_MAX}
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="h-11 cursor-pointer rounded-full border border-linho bg-white px-5 text-[14px] font-semibold text-noite-900 hover:border-noite-900"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={pending}
              className={cn(
                'inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-rubor px-5 text-[14px] font-semibold text-white hover:bg-rubor/90',
                'disabled:cursor-wait disabled:opacity-60',
              )}
            >
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Cancelar pedido
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
