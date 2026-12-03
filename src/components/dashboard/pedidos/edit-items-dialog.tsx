'use client'

import { AlertTriangle, Loader2, Minus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { editOrderItemsAction } from '@/app/actions/orders'
import type { AdminOrderDetail, OrderItemsEdit, OrderProductOption } from '@/lib/api/types'
import { formatBRL } from '@/lib/format'
import { cn } from '@/lib/utils'
import { KitContentsList } from '../../loja/kit-contents-list'
import { dashBtn } from '../page-header'

const MAX_QTY = 99

interface EditItemsDialogProps {
  orderId: string
  orderNumber: number
  items: AdminOrderDetail['items']
  totals: AdminOrderDetail['totals']
  couponCode: string | null
  products: OrderProductOption[]
  /** Pagamento já aprovado: diferença precisa ser cobrada/devolvida por fora */
  paid: boolean
  /** Etiqueta já gerada: conferir pacote/etiqueta */
  hasShipment: boolean
}

interface Line {
  key: number
  productId: string
  quantity: number
  /** Linha que já estava no pedido (mantém preço e cores do kit enquanto o produto não mudar) */
  lineKey?: string
  originalProductId?: string
  /** Kit com cores escolhidas pela cliente: dá para mudar a quantidade ou remover, não trocar o produto */
  locked: boolean
  kitContents?: AdminOrderDetail['items'][number]['kitContents']
}

const toLines = (items: AdminOrderDetail['items']): Line[] =>
  items.map((i, idx) => ({
    key: idx,
    productId: i.productId,
    quantity: i.quantity,
    lineKey: i.lineKey,
    originalProductId: i.productId,
    locked: Boolean(i.kitContents?.some((c) => c.chosen)),
    kitContents: i.kitContents,
  }))

/** O que vai para a API: a linha antiga é reconhecida pela lineKey (só se o produto não foi trocado) */
const toPayload = (lines: Line[]) =>
  lines.map((l) => ({
    productId: l.productId,
    quantity: l.quantity,
    ...(l.lineKey && l.productId === l.originalProductId ? { lineKey: l.lineKey } : {}),
  }))

const sameLines = (a: Line[], b: Line[]) =>
  a.length === b.length && a.every((l, i) => l.productId === b[i].productId && l.quantity === b[i].quantity)

/** Trocar cor/produto ou quantidade a pedido da cliente, com prévia do novo valor calculada pela API. */
export function EditItemsDialog({ orderId, orderNumber, items, totals, couponCode, products, paid, hasShipment }: EditItemsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const original = useMemo(() => toLines(items), [items])
  const [lines, setLines] = useState<Line[]>(original)
  const [preview, setPreview] = useState<OrderItemsEdit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [calculating, setCalculating] = useState(false)
  const [saving, startSaving] = useTransition()
  const nextKey = useRef(original.length)
  const seq = useRef(0)

  // Itens que já estavam no pedido entram no seletor mesmo se o produto saiu do estoque
  const options = useMemo(() => {
    const map = new Map<string, { id: string; label: string; image: string; price: number; colorHex: string | null }>()
    for (const i of items) {
      const color = i.colorName && !i.name.includes(i.colorName) ? ` · ${i.colorName}` : ''
      map.set(i.productId, {
        id: i.productId,
        label: `${i.name}${color} — ${formatBRL(i.unitPrice)} (no pedido)`,
        image: i.image,
        price: i.unitPrice,
        colorHex: i.colorHex,
      })
    }
    for (const p of products) {
      if (map.has(p.id)) continue
      const notes = [!p.isActive && 'fora da vitrine', p.stock <= 0 ? 'sem estoque' : `${p.stock} em estoque`].filter(Boolean).join(' · ')
      map.set(p.id, {
        id: p.id,
        label: `${p.name}${p.colorName && !p.name.includes(p.colorName) ? ` · ${p.colorName}` : ''} — ${formatBRL(p.price)} (${notes})`,
        image: p.imageUrl,
        price: p.price,
        colorHex: p.colorHex,
      })
    }
    return map
  }, [items, products])

  const changed = !sameLines(lines, original)

  // Prévia do valor: pergunta à API (mesma regra de cupom/frete do salvamento)
  useEffect(() => {
    if (!changed) {
      setPreview(null)
      setError(null)
      return
    }
    const id = ++seq.current
    setCalculating(true)
    const t = setTimeout(async () => {
      const res = await editOrderItemsAction(orderId, toPayload(lines), true)
      if (id !== seq.current) return
      setCalculating(false)
      if (res.ok) {
        setPreview(res.edit)
        setError(null)
      } else {
        setPreview(null)
        setError(res.error)
      }
    }, 350)
    return () => clearTimeout(t)
  }, [lines, changed, orderId])

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const remove = (key: number) => setLines((ls) => ls.filter((l) => l.key !== key))
  const add = () => {
    const used = new Set(lines.map((l) => l.productId))
    const first = products.find((p) => !used.has(p.id) && p.isActive) ?? products.find((p) => !used.has(p.id))
    if (!first) return toast.error('Todos os produtos já estão no pedido.')
    setLines((ls) => [...ls, { key: nextKey.current++, productId: first.id, quantity: 1, locked: false }])
  }

  const open = () => {
    setLines(original)
    ref.current?.showModal()
  }
  const close = () => ref.current?.close()

  const save = () =>
    startSaving(async () => {
      const res = await editOrderItemsAction(orderId, toPayload(lines), false)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(`Pedido #${orderNumber} atualizado. ${differenceText(res.edit.difference)}`)
      close()
    })

  const diff = preview?.difference ?? 0

  return (
    <>
      <button type="button" onClick={open} className={dashBtn.ghost}>
        <Pencil className="size-3.5" aria-hidden /> Editar itens
      </button>

      <dialog
        ref={ref}
        aria-labelledby={`editar-${orderId}`}
        onClose={() => setLines(original)}
        className="m-auto max-h-[92dvh] w-[min(640px,calc(100vw-24px))] overflow-y-auto rounded-[24px] bg-leite p-0 text-tinta shadow-2xl backdrop:bg-noite-950/60"
      >
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 id={`editar-${orderId}`} className="font-serif text-[26px] leading-tight text-noite-900">
                Editar itens · #{orderNumber}
              </h2>
              <p className="mt-1 text-[13px] text-musgo">Troque a cor/produto ou a quantidade como a cliente pediu.</p>
            </div>
            <button type="button" onClick={close} aria-label="Fechar" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-linho">
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <ul className="space-y-3">
            {lines.map((l, idx) => {
              const opt = options.get(l.productId)
              const usedElsewhere = new Set(lines.filter((x) => x.key !== l.key && !x.locked).map((x) => x.productId))
              return (
                <li key={l.key} className="rounded-2xl border border-linho bg-white p-3">
                  <div className="flex items-start gap-3">
                    {opt && <img src={opt.image} alt="" className="size-14 shrink-0 rounded-xl border border-linho object-cover" />}
                    <div className="min-w-0 flex-1">
                      <label className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-musgo" htmlFor={`item-${orderId}-${l.key}`}>
                        {opt?.colorHex && <span className="size-3 rounded-full border border-black/10" style={{ background: opt.colorHex }} aria-hidden />}
                        Item {idx + 1}
                      </label>
                      {l.locked ? (
                        <div id={`item-${orderId}-${l.key}`} className="text-[14px]">
                          <p className="font-medium text-noite-900">{opt?.label.split(' — ')[0]}</p>
                          {l.kitContents && (
                            <KitContentsList contents={l.kitContents} chosenLabel="escolha da cliente" className="mt-1 text-[12px] text-musgo" />
                          )}
                          <p className="mt-1 text-[11px] text-musgo">Cores escolhidas pela cliente: mude a quantidade ou remova.</p>
                        </div>
                      ) : (
                        <select
                          id={`item-${orderId}-${l.key}`}
                          value={l.productId}
                          onChange={(e) => update(l.key, { productId: e.target.value })}
                          className="h-11 w-full min-w-0 cursor-pointer truncate rounded-xl border-[1.5px] border-linho bg-white px-3 text-[14px] outline-none focus:border-noite-900"
                        >
                          {[...options.values()].map((o) => (
                            <option key={o.id} value={o.id} disabled={usedElsewhere.has(o.id)}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1" role="group" aria-label={`Quantidade do item ${idx + 1}`}>
                      <button
                        type="button"
                        aria-label="Diminuir"
                        disabled={l.quantity <= 1}
                        onClick={() => update(l.key, { quantity: l.quantity - 1 })}
                        className="grid size-9 cursor-pointer place-items-center rounded-full border border-linho hover:border-noite-900 disabled:cursor-default disabled:opacity-40"
                      >
                        <Minus className="size-3.5" aria-hidden />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_QTY}
                        value={l.quantity}
                        aria-label="Quantidade"
                        onChange={(e) => update(l.key, { quantity: Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(e.target.value) || 1))) })}
                        className="h-9 w-14 rounded-xl border-[1.5px] border-linho bg-white text-center text-[14px] tabular-nums outline-none focus:border-noite-900"
                      />
                      <button
                        type="button"
                        aria-label="Aumentar"
                        disabled={l.quantity >= MAX_QTY}
                        onClick={() => update(l.key, { quantity: l.quantity + 1 })}
                        className="grid size-9 cursor-pointer place-items-center rounded-full border border-linho hover:border-noite-900 disabled:cursor-default disabled:opacity-40"
                      >
                        <Plus className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(l.key)}
                      disabled={lines.length === 1}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-rubor hover:bg-rubor/10 disabled:cursor-default disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" aria-hidden /> Remover
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          <button type="button" onClick={add} className={`${dashBtn.ghost} mt-2 -ml-1`}>
            <Plus className="size-4" aria-hidden /> Adicionar produto
          </button>

          <section aria-live="polite" className="mt-4 rounded-2xl border border-linho bg-white p-4 text-[14px]">
            <dl className="space-y-1.5">
              <Row label="Subtotal" before={totals.subtotal} after={preview?.totals.subtotal} />
              {(totals.discount > 0 || (preview?.totals.discount ?? 0) > 0) && (
                <Row label={`Desconto${couponCode ? ` (${couponCode})` : ''}`} before={-totals.discount} after={preview ? -preview.totals.discount : undefined} />
              )}
              <Row label="Frete (não muda)" before={totals.shipping} />
              <div className="flex items-baseline justify-between gap-3 border-t border-linho pt-2 font-semibold text-noite-900">
                <dt>Total</dt>
                <dd className="text-right tabular-nums">
                  {preview && preview.totals.total !== totals.total ? (
                    <>
                      <s className="mr-2 font-normal text-musgo">{formatBRL(totals.total)}</s>
                      {formatBRL(preview.totals.total)}
                    </>
                  ) : (
                    formatBRL(totals.total)
                  )}
                </dd>
              </div>
            </dl>
            {calculating && (
              <p className="mt-2 flex items-center gap-1.5 text-[13px] text-musgo">
                <Loader2 className="size-3.5 animate-spin" aria-hidden /> Calculando o novo valor…
              </p>
            )}
            {!calculating && error && <p className="mt-2 text-[13px] font-medium text-rubor">{error}</p>}
            {!calculating && preview && (
              <p className={cn('mt-2 text-[13px] font-semibold', diff > 0 ? 'text-rubor' : diff < 0 ? 'text-folha' : 'text-musgo')}>
                {differenceText(diff)}
              </p>
            )}
          </section>

          {changed && (paid || hasShipment) && (
            <div className="mt-3 flex gap-2 rounded-2xl bg-[#fde9c8] p-3 text-[13px] text-[#6b4600]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="space-y-1">
                {paid && <p>O pagamento já foi feito: o Mercado Pago não muda. Cobre ou devolva a diferença com a cliente.</p>}
                {hasShipment && <p>A etiqueta de envio já foi gerada: confira se o pacote continua o mesmo.</p>}
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={close} className={`${dashBtn.outline} w-full sm:w-auto`}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!changed || calculating || Boolean(error) || saving}
              className={`${dashBtn.primary} w-full disabled:cursor-not-allowed sm:w-auto`}
            >
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden />} Salvar alteração
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}

function differenceText(diff: number) {
  if (diff > 0) return `A cliente paga ${formatBRL(diff)} a mais.`
  if (diff < 0) return `Devolver ${formatBRL(-diff)} para a cliente.`
  return 'O valor do pedido não muda.'
}

function Row({ label, before, after }: { label: string; before: number; after?: number }) {
  const fmt = (v: number) => (v < 0 ? `- ${formatBRL(-v)}` : formatBRL(v))
  return (
    <div className="flex justify-between gap-3 text-musgo">
      <dt>{label}</dt>
      <dd className="text-right font-medium text-tinta tabular-nums">
        {after !== undefined && after !== before ? (
          <>
            <s className="mr-2 font-normal text-musgo">{fmt(before)}</s>
            {fmt(after)}
          </>
        ) : (
          fmt(before)
        )}
      </dd>
    </div>
  )
}
