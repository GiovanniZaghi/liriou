import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GroupForm } from '@/components/dashboard/estoque/group-form'
import { PageHeader, pageShell } from '@/components/dashboard/page-header'
import { listAllProducts, listProductGroups } from '@/lib/api/admin'

export const metadata: Metadata = { title: 'Modelo · Estoque' }
export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ nome?: string }>

/** /modelos/novo (com ?nome= vindo de uma sugestão) ou /modelos/:id */
export default async function ModeloPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, { nome }] = await Promise.all([params, searchParams])
  const isNew = id === 'novo'
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const [groups, products] = await Promise.all([listProductGroups(), listAllProducts()])
  const group = isNew ? null : groups.find((g) => g.id === id)
  if (!isNew && !group) notFound()

  const suggestedName = isNew ? nome?.trim().slice(0, 80) ?? '' : ''
  // Sugestão: já marca os produtos soltos que começam com o nome sugerido
  const grouped = new Set(groups.flatMap((g) => g.productIds))
  const preselected = suggestedName
    ? products
        .filter((p) => p.category !== 'kit' && !grouped.has(p.id))
        .filter((p) => p.name.toLocaleLowerCase('pt-BR').startsWith(suggestedName.toLocaleLowerCase('pt-BR')))
        .map((p) => p.id)
    : []

  return (
    <main className={pageShell}>
      <PageHeader
        title={group ? group.name : 'Novo modelo'}
        description="Marque as cores que fazem parte deste modelo. Na vitrine elas viram um card só, com seletor de cor."
        breadcrumb={[
          { href: '/dashboard/estoque', label: 'Estoque' },
          { href: '/dashboard/estoque/modelos', label: 'Modelos e cores' },
        ]}
      />
      <GroupForm
        group={group ?? null}
        initialName={group?.name ?? suggestedName}
        initialIds={group?.productIds ?? preselected}
        products={products.filter((p) => p.category !== 'kit')}
        groups={groups}
      />
    </main>
  )
}
