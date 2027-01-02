'use client'

import { ArrowDown, ArrowUp, ChevronDown, Link2, Loader2, Plus, Trash2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { deleteGroupAction, saveListingAction } from '@/app/actions/catalog-structure'
import type { AdminProduct, ListingPayload, ProductCategory, ProductGroup } from '@/lib/api/types'
import { formatBRL } from '@/lib/format'
import { CATEGORY_OPTIONS, discountPercent, formatPriceInput, parsePrice } from '@/lib/products'
import { cn } from '@/lib/utils'
import { dashBtn, dashControl } from '../page-header'
import { GalleryField, ImageField } from './image-fields'

interface ListingFormProps {
  group: ProductGroup | null
  /** Cores do anúncio, na ordem do seletor (no novo: as pré-selecionadas por sugestão) */
  colors: AdminProduct[]
  /** Outros produtos que podem ser juntados (sem kits) */
  candidates: AdminProduct[]
  groups: ProductGroup[]
  initialName: string
  /** Estoque com o Synk: cor nova nasce com 0 */
  stockLocked: boolean
}

interface Row {
  key: string
  productId?: string
  colorName: string
  colorHex: string
  sku: string
  imageUrl: string
  hoverImageUrl: string
  gallery: string[]
  isActive: boolean
  initialStock: string
  /** Só para mostrar (cor existente) */
  stock?: number
  reserved?: number
  open: boolean
}

const SELLABLE = CATEGORY_OPTIONS.filter((o) => o.value !== 'kit')
const norm = (s: string) => s.trim().toLocaleLowerCase('pt-BR')
const newKey = () => Math.random().toString(36).slice(2)

/** Nome da cor a partir do produto: o campo Cor, ou o que sobra do nome depois do modelo ("Xodozinho Azul" → "Azul") */
function colorOf(p: AdminProduct, model: string) {
  const color = p.colorName?.trim()
  if (color) {
    // Mesma cor escrita no fim do nome ("Xodozinho Azul" / cor "azul"): usa a grafia do nome
    const tail = p.name.trim().slice(-color.length)
    return norm(tail) === norm(color) ? tail : color
  }
  const rest = model && norm(p.name).startsWith(norm(model)) ? p.name.slice(model.trim().length).trim() : ''
  return rest || p.name
}

const rowFrom = (p: AdminProduct, model: string): Row => ({
  key: p.id,
  productId: p.id,
  colorName: colorOf(p, model),
  colorHex: p.colorHex ?? '#CCCCCC',
  sku: p.sku,
  imageUrl: p.imageUrl,
  hoverImageUrl: p.hoverImageUrl ?? '',
  gallery: p.gallery,
  isActive: p.isActive,
  initialStock: '0',
  stock: p.stock,
  reserved: p.reserved,
  open: false,
})

/** Sugestão de SKU para a cor nova: prefixo das outras cores + 2 letras da cor (XO-AZ → XO-LI) */
function suggestSku(rows: Row[], color: string) {
  const prefix = rows.find((r) => r.sku.includes('-'))?.sku.split('-').slice(0, -1).join('-')
  const code = color
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .map((w, i, all) => (all.length > 1 ? w.slice(0, 1) : w.slice(0, 2)))
    .join('')
    .toUpperCase()
  return prefix && code ? `${prefix}-${code}` : ''
}

/**
 * Anúncio com cores: o que é do anúncio (nome, descrição, preço, selo, medidas) é editado uma vez e vale para todas;
 * cada cor tem foto, SKU, vitrine e estoque próprios.
 */
export function ListingForm({ group, colors, candidates, groups, initialName, stockLocked }: ListingFormProps) {
  const router = useRouter()
  const first = colors[0]
  const [v, setV] = useState({
    name: initialName,
    category: (first && first.category !== 'kit' ? first.category : 'scrunchie') as ProductCategory,
    description: first?.description ?? '',
    price: first ? formatPriceInput(first.price) : '',
    compareAtPrice: first?.compareAtPrice ? formatPriceInput(first.compareAtPrice) : '',
    badge: first?.badge ?? '',
    minStock: String(first?.minStock ?? 0),
    weightGrams: String(first?.weightGrams ?? 100),
    lengthCm: String(first?.lengthCm ?? 16),
    widthCm: String(first?.widthCm ?? 11),
    heightCm: String(first?.heightCm ?? 4),
  })
  const [rows, setRows] = useState<Row[]>(() => colors.map((p) => rowFrom(p, initialName)))
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const [pending, startTransition] = useTransition()

  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((p) => ({ ...p, [key]: value }))
  const patch = (key: string, change: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)))
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const next = [...rs]
      ;[next[i], next[i + d]] = [next[i + d], next[i]]
      return next
    })

  // Preços diferentes entre as cores (ex.: mudados no Synk): salvar iguala todos
  const prices = new Set(colors.map((p) => p.price))
  const priceNum = parsePrice(v.price) || 0
  const compareNum = parsePrice(v.compareAtPrice) || null
  const off = discountPercent(priceNum, compareNum)
  const compareError = compareNum && compareNum <= priceNum ? 'O preço "De" precisa ser maior que o "Por"' : undefined

  const otherGroup = useMemo(() => {
    const map = new Map<string, string>()
    for (const g of groups) if (g.id !== group?.id) for (const id of g.productIds) map.set(id, g.name)
    return map
  }, [groups, group])
  const inRows = new Set(rows.map((r) => r.productId).filter(Boolean))
  const removed = colors.filter((p) => !inRows.has(p.id))
  const q = norm(query)
  const pickable = candidates
    .filter((p) => !inRows.has(p.id))
    .filter((p) => !q || norm(`${p.name} ${p.colorName ?? ''} ${p.sku}`).includes(q))
    .sort((a, b) => Number(otherGroup.has(a.id)) - Number(otherGroup.has(b.id)))

  const addNew = () => {
    setRows((rs) => [
      ...rs,
      { key: newKey(), colorName: '', colorHex: '#CCCCCC', sku: '', imageUrl: '', hoverImageUrl: '', gallery: [], isActive: true, initialStock: '0', open: true },
    ])
  }
  const adopt = (p: AdminProduct) => {
    setRows((rs) => [...rs, { ...rowFrom(p, v.name), open: true }])
    setPicking(false)
    setQuery('')
  }

  const err = (i: number, field: string) => fields[`variants.${i}.${field}`]
  const rowHasError = (i: number) => Object.keys(fields).some((k) => k.startsWith(`variants.${i}.`))

  const save = () =>
    startTransition(async () => {
      setError(null)
      setFields({})
      const payload: ListingPayload = {
        name: v.name.trim(),
        category: v.category,
        description: v.description,
        price: priceNum,
        compareAtPrice: compareNum,
        badge: v.badge.trim() || null,
        minStock: Number.parseInt(v.minStock, 10) || 0,
        weightGrams: Number.parseInt(v.weightGrams, 10) || 100,
        lengthCm: Number.parseInt(v.lengthCm, 10) || 16,
        widthCm: Number.parseInt(v.widthCm, 10) || 11,
        heightCm: Number.parseInt(v.heightCm, 10) || 4,
        variants: rows.map((r) => ({
          ...(r.productId ? { productId: r.productId } : {}),
          colorName: r.colorName.trim(),
          colorHex: /^#[0-9a-f]{6}$/i.test(r.colorHex) ? r.colorHex : null,
          sku: r.sku.trim().toUpperCase(),
          imageUrl: r.imageUrl,
          hoverImageUrl: r.hoverImageUrl || null,
          gallery: r.gallery,
          isActive: r.isActive,
          ...(!r.productId && !stockLocked && Number(r.initialStock) > 0 ? { initialStock: Math.trunc(Number(r.initialStock)) } : {}),
        })),
      }
      const res = await saveListingAction(group?.id ?? null, payload)
      if (!res.ok) {
        setError(res.error)
        setFields(res.fields ?? {})
        // Abre as cores com erro
        setRows((rs) => rs.map((r, i) => (Object.keys(res.fields ?? {}).some((k) => k.startsWith(`variants.${i}.`)) ? { ...r, open: true } : r)))
        toast.error(res.error)
        return
      }
      toast.success(`Anúncio “${payload.name}” salvo com ${rows.length} ${rows.length === 1 ? 'cor' : 'cores'}. A vitrine já foi atualizada.`)
      if (!group && res.id) router.push(`/dashboard/estoque/modelos/${res.id}`)
      else router.refresh()
    })

  const remove = () => {
    if (!group || !confirm(`Desfazer o anúncio “${group.name}”? As cores continuam cadastradas e voltam a aparecer separadas na vitrine.`)) return
    startTransition(async () => {
      const res = await deleteGroupAction(group.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success('Anúncio desfeito. As cores voltaram a ser anúncios separados.')
      router.push('/dashboard/estoque/modelos')
    })
  }

  const live = rows.filter((r) => r.isActive).length

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        {error && (
          <p role="alert" className="rounded-2xl bg-rubor/10 px-4 py-3 text-[14px] text-rubor">
            {error}
          </p>
        )}

        <Card title="Anúncio" hint="Vale para todas as cores. O nome de cada cor na loja vira “nome do anúncio + cor”.">
          <Field label="Nome do anúncio" error={fields.name}>
            <input value={v.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Xodozinho" className={input} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoria" error={fields.category}>
              <select value={v.category} onChange={(e) => set('category', e.target.value as ProductCategory)} className={input}>
                {SELLABLE.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Selo" hint="Etiqueta no canto da foto (opcional)" error={fields.badge}>
              <input value={v.badge} onChange={(e) => set('badge', e.target.value)} maxLength={40} placeholder="Best Seller" className={input} />
            </Field>
          </div>
          <Field label="Descrição" error={fields.description}>
            <textarea value={v.description} onChange={(e) => set('description', e.target.value)} rows={5} maxLength={5000} className={cn(input, 'h-auto py-3')} />
          </Field>
        </Card>

        <Card title="Preço e envio" hint="Mesmo preço e mesmas medidas para todas as cores.">
          {prices.size > 1 && (
            <p className="rounded-xl bg-[#fde9c8] px-3 py-2 text-[13px] text-[#6b4600]">
              Hoje as cores têm preços diferentes ({[...prices].map((p) => formatBRL(p)).join(', ')}). Ao salvar, todas ficam com o preço abaixo.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Preço “De” (R$)" hint={off ? `Aparece riscado · ${off}% de desconto` : 'Opcional. Vazio = sem promoção.'} error={compareError ?? fields.compareAtPrice}>
              <input value={v.compareAtPrice} inputMode="decimal" placeholder="69,90" onChange={(e) => set('compareAtPrice', e.target.value.replace(/[^\d.,]/g, ''))} className={input} />
            </Field>
            <Field label="Preço “Por” (R$)" hint="Valor cobrado da cliente" error={fields.price}>
              <input value={v.price} inputMode="decimal" placeholder="49,90" onChange={(e) => set('price', e.target.value.replace(/[^\d.,]/g, ''))} className={input} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <Field label="Peso (g)" error={fields.weightGrams}>
              <input type="number" min={1} value={v.weightGrams} onChange={(e) => set('weightGrams', e.target.value)} className={input} />
            </Field>
            <Field label="Compr. (cm)" error={fields.lengthCm}>
              <input type="number" min={1} value={v.lengthCm} onChange={(e) => set('lengthCm', e.target.value)} className={input} />
            </Field>
            <Field label="Largura (cm)" error={fields.widthCm}>
              <input type="number" min={1} value={v.widthCm} onChange={(e) => set('widthCm', e.target.value)} className={input} />
            </Field>
            <Field label="Altura (cm)" error={fields.heightCm}>
              <input type="number" min={1} value={v.heightCm} onChange={(e) => set('heightCm', e.target.value)} className={input} />
            </Field>
            <Field label="Estoque mín." hint="Alerta por cor" error={fields.minStock}>
              <input type="number" min={0} value={v.minStock} onChange={(e) => set('minStock', e.target.value)} className={input} />
            </Field>
          </div>
        </Card>

        <section className="rounded-[20px] border border-linho bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-linho px-5 py-4">
            <div>
              <h2 className="text-[16px] font-semibold text-noite-900">
                Cores <span className="font-normal text-musgo">· {rows.length}</span>
              </h2>
              <p className="text-[13px] text-musgo">A ordem aqui é a ordem do seletor na loja. Cada cor tem foto, SKU e estoque próprios.</p>
            </div>
            {fields.variants && <p className="w-full text-[13px] text-rubor">{fields.variants}</p>}
          </header>

          <ol className="divide-y divide-linho/70">
            {rows.map((r, i) => (
              <li key={r.key} className={cn(rowHasError(i) && 'bg-rubor/5')}>
                <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <button
                    type="button"
                    onClick={() => patch(r.key, { open: !r.open })}
                    aria-expanded={r.open}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left sm:gap-3"
                  >
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt="" className="size-10 shrink-0 rounded-lg border border-linho object-cover sm:size-12" />
                    ) : (
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-linho/60 text-[10px] text-musgo sm:size-12">sem foto</span>
                    )}
                    <span className="hidden size-5 shrink-0 rounded-full border border-black/10 sm:block" style={{ background: r.colorHex }} aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-noite-900">{r.colorName.trim() || 'Nova cor'}</span>
                      <span className="block truncate text-[12px] text-musgo">
                        {r.sku || 'sem SKU'}
                        {r.productId ? ` · ${r.stock} em estoque${r.reserved ? ` (${r.reserved} reservada${r.reserved > 1 ? 's' : ''})` : ''}` : ' · nova'}
                        {!r.isActive && ' · fora da vitrine'}
                        {r.productId && otherGroup.has(r.productId) && ` · sai de “${otherGroup.get(r.productId)}”`}
                      </span>
                    </span>
                    <ChevronDown className={cn('ml-auto size-4 shrink-0 text-musgo transition-transform', r.open && 'rotate-180')} aria-hidden />
                  </button>
                  <div className="flex shrink-0 items-center">
                    <IconBtn label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="size-4" aria-hidden />
                    </IconBtn>
                    <IconBtn label="Descer" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="size-4" aria-hidden />
                    </IconBtn>
                    <IconBtn label={r.productId ? 'Tirar do anúncio' : 'Descartar cor nova'} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                      <X className="size-4" aria-hidden />
                    </IconBtn>
                  </div>
                </div>

                {r.open && (
                  <div className="space-y-4 border-t border-linho/70 bg-leite/40 px-4 py-4 sm:px-5">
                    <div className="grid gap-4 sm:grid-cols-[1fr_150px_1fr]">
                      <Field label="Cor" hint={v.name.trim() && r.colorName.trim() ? `Na loja: ${v.name.trim()} ${r.colorName.trim()}` : undefined} error={err(i, 'colorName') ?? err(i, 'name')}>
                        <input
                          value={r.colorName}
                          maxLength={80}
                          placeholder="Azul"
                          onChange={(e) => {
                            const colorName = e.target.value
                            // Cor nova: SKU acompanha a cor até ser editado à mão
                            const auto = !r.productId && (!r.sku || r.sku === suggestSku(rows, r.colorName))
                            patch(r.key, { colorName, ...(auto ? { sku: suggestSku(rows.filter((x) => x.key !== r.key), colorName) } : {}) })
                          }}
                          className={input}
                        />
                      </Field>
                      <Field label="Amostra" error={err(i, 'colorHex')}>
                        <span className="flex h-11 items-center gap-2 rounded-xl border-[1.5px] border-linho bg-white px-2">
                          <input type="color" value={r.colorHex} onChange={(e) => patch(r.key, { colorHex: e.target.value.toUpperCase() })} aria-label="Escolher cor" className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
                          <input value={r.colorHex} maxLength={7} onChange={(e) => patch(r.key, { colorHex: e.target.value })} aria-label="Código da cor" className="w-full min-w-0 font-mono text-[13px] outline-none" />
                        </span>
                      </Field>
                      <Field label="SKU" error={err(i, 'sku')}>
                        <input value={r.sku} maxLength={60} placeholder="XO-AZ" onChange={(e) => patch(r.key, { sku: e.target.value.toUpperCase() })} className={input} />
                      </Field>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-[14px]">
                        <input type="checkbox" checked={r.isActive} onChange={(e) => patch(r.key, { isActive: e.target.checked })} className="size-4 accent-noite-900" />
                        Mostrar esta cor na vitrine
                      </label>
                      {!r.productId && !stockLocked && (
                        <label className="inline-flex items-center gap-2 text-[14px]">
                          Estoque inicial
                          <input type="number" min={0} value={r.initialStock} onChange={(e) => patch(r.key, { initialStock: e.target.value })} className={cn(input, 'h-9 w-24')} />
                        </label>
                      )}
                      {!r.productId && stockLocked && <span className="text-[13px] text-musgo">Estoque gerenciado pelo Synk: a cor nasce com 0 e o saldo vem de lá pelo SKU.</span>}
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <ImageField label="Foto da cor" name={`v${i}-img`} value={r.imageUrl} onChange={(url) => patch(r.key, { imageUrl: url })} error={err(i, 'imageUrl')} required />
                      <ImageField label="Foto ao passar o mouse" name={`v${i}-hover`} value={r.hoverImageUrl} onChange={(url) => patch(r.key, { hoverImageUrl: url })} error={err(i, 'hoverImageUrl')} hint="Opcional, ex.: foto de uso real." />
                    </div>
                    <GalleryField label="Mais fotos desta cor" name={`v${i}-gallery`} value={r.gallery} onChange={(urls) => patch(r.key, { gallery: urls })} error={err(i, 'gallery')} hint="Aparecem no detalhe do produto." />
                  </div>
                )}
              </li>
            ))}
            {rows.length === 0 && <li className="px-5 py-8 text-center text-[14px] text-musgo">Nenhuma cor ainda. Adicione a primeira.</li>}
          </ol>

          <div className="flex flex-wrap gap-2 border-t border-linho px-4 py-4 sm:px-5">
            <button type="button" onClick={addNew} className={dashBtn.outline}>
              <Plus className="size-4" aria-hidden /> Nova cor
            </button>
            <button type="button" onClick={() => setPicking((p) => !p)} aria-expanded={picking} className={`${dashBtn.ghost} h-11 border border-linho px-4`}>
              <Link2 className="size-4" aria-hidden /> Juntar anúncio que já existe
            </button>
          </div>
          {picking && (
            <div className="border-t border-linho px-4 pb-4 sm:px-5">
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome, cor ou SKU"
                className={cn(dashControl, 'my-3 w-full')}
              />
              <ul className="max-h-[320px] divide-y divide-linho/70 overflow-y-auto rounded-2xl border border-linho">
                {pickable.slice(0, 60).map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => adopt(p)} className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-leite/70">
                      <img src={p.imageUrl} alt="" className="size-10 shrink-0 rounded-lg border border-linho object-cover" />
                      <span className="size-4 shrink-0 rounded-full border border-black/10" style={{ background: p.colorHex ?? '#ddd' }} aria-hidden />
                      <span className="min-w-0 flex-1 text-[14px]">
                        <span className="block truncate font-medium text-noite-900">{p.name}</span>
                        <span className="block truncate text-[12px] text-musgo">
                          {p.sku} · {p.stock} em estoque{!p.isActive && ' · oculto'}
                        </span>
                      </span>
                      {otherGroup.has(p.id) && (
                        <span className="shrink-0 rounded-full bg-linho px-2 py-0.5 text-[11px] font-semibold text-musgo">em “{otherGroup.get(p.id)}”</span>
                      )}
                    </button>
                  </li>
                ))}
                {pickable.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-musgo">Nenhum produto encontrado.</li>}
              </ul>
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-3 rounded-[20px] border border-linho bg-white p-5 text-[13px] text-musgo lg:sticky lg:top-6">
        <p className="text-[14px] text-tinta">
          <strong className="font-semibold text-noite-900">{rows.length}</strong> {rows.length === 1 ? 'cor' : 'cores'} ·{' '}
          <strong className="font-semibold text-noite-900">{live}</strong> na vitrine
        </p>
        <p>Na loja vira um card só, com seletor de cor. Preço, descrição e medidas salvos aqui valem para todas as cores.</p>
        {removed.length > 0 && (
          <p className="rounded-xl bg-[#fde9c8] p-3 text-[#6b4600]">
            {removed.map((p) => p.colorName ?? p.name).join(', ')} {removed.length === 1 ? 'sai' : 'saem'} deste anúncio e {removed.length === 1 ? 'volta' : 'voltam'} a ser anúncio separado (não é excluído).
          </p>
        )}
        <button type="button" onClick={save} disabled={pending || rows.length === 0} className={`${dashBtn.primary} w-full`}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Salvar anúncio
        </button>
        {group && (
          <button type="button" onClick={remove} disabled={pending} className={`${dashBtn.danger} w-full`}>
            <Trash2 className="size-4" aria-hidden /> Desfazer anúncio
          </button>
        )}
      </aside>
    </div>
  )
}

const input = 'h-11 w-full rounded-xl border-[1.5px] border-linho bg-white px-3 text-[14px] text-tinta outline-none focus:border-noite-900'

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-[20px] border border-linho bg-white p-5">
      <div>
        <h2 className="text-[16px] font-semibold text-noite-900">{title}</h2>
        {hint && <p className="text-[13px] text-musgo">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[13px] font-medium text-tinta">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-[12px] text-rubor">{error}</span> : hint && <span className="mt-1 block text-[12px] text-musgo">{hint}</span>}
    </label>
  )
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-8 cursor-pointer place-items-center rounded-full sm:size-9 text-musgo hover:bg-linho hover:text-noite-900 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}
