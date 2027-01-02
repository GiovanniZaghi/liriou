import { ClipboardCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ListingForm } from '@/components/dashboard/estoque/listing-form'
import { SynkStockNotice } from '@/components/dashboard/estoque/synk-stock-notice'
import { dashBtn, PageHeader, pageShell } from '@/components/dashboard/page-header'
import { isStockManagedExternally, listAllProducts, listProductGroups } from '@/lib/api/admin'

export const metadata: Metadata = { title: 'Anúncio com cores · Estoque' }
export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ nome?: string; produto?: string }>

/**
 * /modelos/:id edita o anúncio; /modelos/novo cria (com ?nome= vindo de uma sugestão, ou ?produto= para
 * transformar um anúncio solto no primeiro do modelo).
 */
export default async function ModeloPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, { nome, produto }] = await Promise.all([params, searchParams])
  const isNew = id === 'novo'
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const [groups, products, stockLocked] = await Promise.all([listProductGroups(), listAllProducts(), isStockManagedExternally()])
  const group = isNew ? null : groups.find((g) => g.id === id)
  if (!isNew && !group) notFound()

  const byId = new Map(products.map((p) => [p.id, p]))
  const sellable = products.filter((p) => p.category !== 'kit')
  const grouped = new Set(groups.flatMap((g) => g.productIds))

  let colors = group ? group.productIds.flatMap((pid) => byId.get(pid) ?? []) : []
  let initialName = group?.name ?? ''
  if (isNew) {
    const base = produto && byId.get(produto)
    if (base && base.category !== 'kit') {
      colors = [base]
      initialName = base.colorName && base.name.toLowerCase().endsWith(base.colorName.toLowerCase())
        ? base.name.slice(0, -base.colorName.length).trim()
        : base.name
    } else if (nome?.trim()) {
      // Sugestão: já traz os anúncios soltos que começam com o nome sugerido
      initialName = nome.trim().slice(0, 80)
      const lower = initialName.toLocaleLowerCase('pt-BR')
      colors = sellable.filter((p) => !grouped.has(p.id) && p.name.toLocaleLowerCase('pt-BR').startsWith(lower))
    }
  }

  return (
    <main className={pageShell}>
      <PageHeader
        title={group ? group.name : 'Novo anúncio com cores'}
        description="Um anúncio, várias cores: edite nome, descrição, preço e medidas uma vez só. Cada cor tem foto, SKU e estoque próprios."
        breadcrumb={[
          { href: '/dashboard/estoque', label: 'Estoque' },
          { href: '/dashboard/estoque/modelos', label: 'Anúncios com cores' },
        ]}
        actions={
          group && (
            <Link href={`/dashboard/estoque/modelos/${group.id}/conferir`} className={dashBtn.outline}>
              <ClipboardCheck className="size-4" aria-hidden /> Conferir e publicar
            </Link>
          )
        }
      />
      {stockLocked && <SynkStockNotice className="mb-6" />}
      <ListingForm
        key={group ? `${group.id}:${group.updatedAt}` : 'novo'}
        group={group ?? null}
        colors={colors}
        candidates={sellable}
        groups={groups}
        initialName={initialName}
        stockLocked={stockLocked}
      />
    </main>
  )
}
