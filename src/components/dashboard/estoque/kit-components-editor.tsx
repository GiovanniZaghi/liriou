'use client'

import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { saveKitAction } from '@/app/actions/catalog-structure'
import type { AdminProduct, KitComposition, ProductGroup } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { dashBtn } from '../page-header'

type Mode = 'fixed' | 'choice'

interface Row {
  key: number
  /** Mantido ao editar: escolhas já feitas nas sacolas continuam valendo */
  id?: string
  mode: Mode
  productId: string
  groupId: string
  quantity: number
}

const control =
  'h-11 w-full min-w-0 rounded-xl border-[1.5px] border-linho bg-white px-3 text-[14px] outline-none focus:border-noite-900'

/**
 * Monta o kit:
 * - "Peça fixa": um produto que sempre vem (ex.: 1 Touca Sálvia);
 * - "Cliente escolhe a cor": N peças de um modelo; na compra, a cliente escolhe a cor de cada uma.
 */
export function KitComponentsEditor({
  kitId,
  composition,
  products,
  groups,
}: {
  kitId: string
  composition: KitComposition
  products: AdminProduct[]
  groups: ProductGroup[]
}) {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>(() =>
    composition.components.map((c, i) => ({
      key: i,
      id: c.id,
      mode: c.groupId ? 'choice' : 'fixed',
      productId: c.productId ?? '',
      groupId: c.groupId ?? '',
      quantity: c.quantity,
    })),
  )
  const [nextKey, setNextKey] = useState(composition.components.length)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const units = rows.reduce((n, r) => n + r.quantity, 0)
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const add = (mode: Mode) => {
    setRows((rs) => [...rs, { key: nextKey, mode, productId: '', groupId: groups[0]?.id ?? '', quantity: 1 }])
    setNextKey((k) => k + 1)
  }

  const save = () =>
    startTransition(async () => {
      setError(null)
      const res = await saveKitAction(
        kitId,
        rows.map((r) => ({
          id: r.id,
          quantity: r.quantity,
          productId: r.mode === 'fixed' ? r.productId || null : null,
          groupId: r.mode === 'choice' ? r.groupId || null : null,
        })),
      )
      if (!res.ok) {
        setError(res.error)
        return void toast.error(res.error)
      }
      toast.success('Itens do kit salvos. A vitrine já mostra o que vem no kit.')
      router.refresh()
    })

  return (
    <section aria-labelledby="kit-itens" className="mt-6 rounded-[20px] border border-linho bg-white p-5 lg:max-w-[calc(100%-404px)]">
      <h2 id="kit-itens" className="text-[16px] font-semibold text-noite-900">
        Itens do kit
      </h2>
      <p className="mt-1 text-[13px] text-musgo">
        O que vem dentro, com foto e cor, no anúncio e na sacola. Use “cliente escolhe a cor” para combos como “3 Rotineiras à sua escolha”.
        O preço é o do kit.
      </p>

      {rows.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-leite px-4 py-5 text-center text-[13px] text-musgo">
          Nenhum item ainda. Enquanto isso, a vitrine mostra o texto do campo “Conteúdo”.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r, idx) => (
            <li key={r.key} className="rounded-2xl border border-linho p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-semibold text-musgo">Item {idx + 1}</span>
                <div role="radiogroup" aria-label={`Tipo do item ${idx + 1}`} className="flex gap-1 rounded-full bg-leite p-1">
                  {(
                    [
                      ['fixed', 'Peça fixa'],
                      ['choice', 'Cliente escolhe a cor'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={r.mode === mode}
                      onClick={() => update(r.key, { mode })}
                      disabled={mode === 'choice' && groups.length === 0}
                      title={mode === 'choice' && groups.length === 0 ? 'Crie um modelo primeiro (Estoque › Anúncios com cores)' : undefined}
                      className={cn(
                        'h-8 cursor-pointer rounded-full px-3 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-40',
                        r.mode === mode ? 'bg-noite-900 text-leite' : 'text-tinta hover:bg-linho',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-rubor hover:bg-rubor/10"
                >
                  <Trash2 className="size-3.5" aria-hidden /> Remover
                </button>
              </div>

              <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px]">
                {r.mode === 'fixed' ? (
                  <label>
                    <span className="sr-only">Produto do item {idx + 1}</span>
                    <select value={r.productId} onChange={(e) => update(r.key, { productId: e.target.value })} className={control}>
                      <option value="">Escolha o produto…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.colorName && !p.name.includes(p.colorName) ? ` · ${p.colorName}` : ''} ({p.stock} em estoque)
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    <span className="sr-only">Modelo do item {idx + 1}</span>
                    <select value={r.groupId} onChange={(e) => update(r.key, { groupId: e.target.value })} className={control}>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.productIds.length} cores)
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex items-center gap-2">
                  <span className="text-[12px] text-musgo">Qtd.</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10}
                    value={r.quantity}
                    onChange={(e) => update(r.key, { quantity: Math.min(10, Math.max(1, Math.trunc(Number(e.target.value) || 1))) })}
                    className={cn(control, 'text-center tabular-nums')}
                  />
                </label>
              </div>
              {r.mode === 'choice' && (
                <p className="mt-1.5 text-[12px] text-musgo">
                  Na compra a cliente escolhe {r.quantity === 1 ? 'a cor' : `as ${r.quantity} cores`} (pode repetir).
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => add('fixed')} className={`${dashBtn.ghost} border border-linho`}>
          <Plus className="size-4" aria-hidden /> Peça fixa
        </button>
        <button
          type="button"
          onClick={() => add('choice')}
          disabled={groups.length === 0}
          className={`${dashBtn.ghost} border border-linho disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <Plus className="size-4" aria-hidden /> Cliente escolhe a cor
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-linho pt-4">
        <p className="text-[13px] text-musgo">
          {units} {units === 1 ? 'peça' : 'peças'} por kit{units > 20 && <span className="text-rubor"> · máximo 20</span>}
        </p>
        <div className="flex items-center gap-3">
          {error && <p className="text-[13px] font-medium text-rubor">{error}</p>}
          <button type="button" onClick={save} disabled={pending} className={dashBtn.primary}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Salvar itens do kit
          </button>
        </div>
      </div>
    </section>
  )
}
