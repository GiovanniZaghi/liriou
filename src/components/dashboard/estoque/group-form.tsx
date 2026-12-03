'use client'

import { Loader2, Search, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { deleteGroupAction, saveGroupAction } from '@/app/actions/catalog-structure'
import type { AdminProduct, ProductGroup } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { dashBtn, dashControl } from '../page-header'

interface GroupFormProps {
  group: ProductGroup | null
  initialName: string
  initialIds: string[]
  /** Produtos que podem entrar em modelo (sem kits) */
  products: AdminProduct[]
  groups: ProductGroup[]
}

/** Nome do modelo + quais cores (produtos) fazem parte dele. Um produto só fica em um modelo. */
export function GroupForm({ group, initialName, initialIds, products, groups }: GroupFormProps) {
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [selected, setSelected] = useState<Set<string>>(new Set(initialIds))
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Em qual outro modelo cada produto está (marcar aqui tira de lá)
  const otherGroup = useMemo(() => {
    const map = new Map<string, string>()
    for (const g of groups) if (g.id !== group?.id) for (const id of g.productIds) map.set(id, g.name)
    return map
  }, [groups, group])

  const q = query.trim().toLocaleLowerCase('pt-BR')
  const visible = products
    .filter((p) => !q || `${p.name} ${p.colorName ?? ''} ${p.sku}`.toLocaleLowerCase('pt-BR').includes(q))
    // Marcados primeiro, depois soltos, depois os que estão em outro modelo
    .sort((a, b) => rank(a) - rank(b))
  function rank(p: AdminProduct) {
    return selected.has(p.id) ? 0 : otherGroup.has(p.id) ? 2 : 1
  }

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const save = () =>
    startTransition(async () => {
      setError(null)
      // Ordem das cores = ordem da vitrine (a do estoque)
      const ids = products.filter((p) => selected.has(p.id)).map((p) => p.id)
      const res = await saveGroupAction(group?.id ?? null, name, ids)
      if (!res.ok) {
        setError(res.error)
        toast.error(res.error)
        return
      }
      toast.success(`Modelo “${name.trim()}” salvo. A vitrine já mostra as cores juntas.`)
      router.push('/dashboard/estoque/modelos')
    })

  const remove = () => {
    if (!group || !confirm(`Apagar o modelo “${group.name}”? As cores voltam a aparecer separadas na vitrine.`)) return
    startTransition(async () => {
      const res = await deleteGroupAction(group.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success('Modelo apagado.')
      router.push('/dashboard/estoque/modelos')
    })
  }

  const moving = [...selected].filter((id) => otherGroup.has(id))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 rounded-[20px] border border-linho bg-white p-5">
        <label className="block">
          <span className="mb-1 block text-[13px] font-medium text-tinta">Nome do modelo (aparece no card da vitrine)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Rotineira"
            className={cn(dashControl, 'w-full rounded-xl')}
          />
        </label>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-noite-900">
            Cores <span className="font-normal text-musgo">· {selected.size} marcadas</span>
          </h2>
          <label className="relative w-full sm:w-[260px]">
            <span className="sr-only">Buscar produto</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-musgo" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome, cor ou SKU"
              className={cn(dashControl, 'w-full pl-10')}
            />
          </label>
        </div>

        <ul className="mt-3 divide-y divide-linho/70 rounded-2xl border border-linho">
          {visible.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-leite/70">
                <input
                  type="checkbox"
                  checked={selected.has(p.id)}
                  onChange={() => toggle(p.id)}
                  className="size-4 shrink-0 accent-noite-900"
                />
                <img src={p.imageUrl} alt="" className="size-10 shrink-0 rounded-lg border border-linho object-cover" />
                <span className="size-5 shrink-0 rounded-full border border-black/10" style={{ background: p.colorHex ?? '#ddd' }} aria-hidden />
                <span className="min-w-0 flex-1 text-[14px]">
                  <span className="block truncate font-medium text-noite-900">{p.name}</span>
                  <span className="block truncate text-[12px] text-musgo">
                    {p.colorName ? `Cor: ${p.colorName}` : 'Sem cor cadastrada'} · {p.stock} em estoque
                    {!p.isActive && ' · oculto'}
                  </span>
                </span>
                {otherGroup.has(p.id) && (
                  <span className="shrink-0 rounded-full bg-linho px-2 py-0.5 text-[11px] font-semibold text-musgo">
                    em “{otherGroup.get(p.id)}”
                  </span>
                )}
              </label>
            </li>
          ))}
          {visible.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-musgo">Nenhum produto encontrado.</li>}
        </ul>
      </section>

      <aside className="space-y-3 rounded-[20px] border border-linho bg-white p-5 text-[13px] text-musgo lg:sticky lg:top-6">
        <p>
          O nome de cada cor no seletor vem do campo <strong className="text-tinta">Cor</strong> do produto. Confira se está certo antes de salvar.
        </p>
        {moving.length > 0 && (
          <p className="rounded-xl bg-[#fde9c8] p-3 text-[#6b4600]">
            {moving.length} {moving.length === 1 ? 'cor sai' : 'cores saem'} de outro modelo e {moving.length === 1 ? 'entra' : 'entram'} neste.
          </p>
        )}
        {error && <p className="font-medium text-rubor">{error}</p>}
        <button type="button" onClick={save} disabled={pending} className={`${dashBtn.primary} w-full`}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Salvar modelo
        </button>
        {group && (
          <button type="button" onClick={remove} disabled={pending} className={`${dashBtn.danger} w-full`}>
            <Trash2 className="size-4" aria-hidden /> Apagar modelo
          </button>
        )}
      </aside>
    </div>
  )
}
