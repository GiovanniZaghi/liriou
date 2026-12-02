import type { Metadata } from 'next'
import Link from 'next/link'
import { ModerateButtons } from '@/components/dashboard/avaliacoes/moderate-buttons'
import { PageHeader, pageShell } from '@/components/dashboard/page-header'
import { Pagination } from '@/components/dashboard/pagination'
import { Stars } from '@/components/loja/stars'
import { listReviews, REVIEWS_PAGE_SIZE } from '@/lib/api/admin'
import type { ReviewStatus } from '@/lib/api/types'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Avaliações · Dashboard Líriou' }
export const dynamic = 'force-dynamic'

const TABS: { status: ReviewStatus; label: string }[] = [
  { status: 'pendente', label: 'Para aprovar' },
  { status: 'aprovada', label: 'No site' },
  { status: 'recusada', label: 'Recusadas' },
]

const BADGE: Record<ReviewStatus, { label: string; tone: string }> = {
  pendente: { label: 'Aguardando', tone: 'bg-[#fde9c8] text-[#8a5a00]' },
  aprovada: { label: 'No site', tone: 'bg-folha/12 text-folha' },
  recusada: { label: 'Recusada', tone: 'bg-linho text-musgo' },
}

type SearchParams = Promise<{ status?: string; page?: string }>

export default async function AvaliacoesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const status = TABS.find((t) => t.status === params.status)?.status ?? 'pendente'
  const page = Math.max(1, Number(params.page) || 1)
  const reviews = await listReviews({ status, page })

  return (
    <main className={pageShell}>
      <PageHeader
        title="Avaliações"
        description="Notas que as clientes deixam depois da entrega. Só as aprovadas aparecem no anúncio do produto."
      />

      <nav aria-label="Filtrar avaliações" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={`/dashboard/avaliacoes?status=${t.status}`}
            aria-current={t.status === status ? 'page' : undefined}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] px-4 text-[14px] font-medium',
              t.status === status ? 'border-noite-900 bg-noite-900 text-leite' : 'border-linho bg-white text-tinta hover:border-noite-900',
            )}
          >
            {t.label}
            <span className="tabular-nums opacity-70">{reviews.counts[t.status]}</span>
          </Link>
        ))}
      </nav>

      {reviews.data.length === 0 ? (
        <div className="rounded-[20px] border border-linho bg-white px-6 py-14 text-center text-[14px] text-musgo">
          {status === 'pendente' ? 'Nenhuma avaliação esperando aprovação.' : 'Nada por aqui ainda.'}
        </div>
      ) : (
        <ul className="space-y-3">
          {reviews.data.map((r) => (
            <li key={r.id} className="rounded-[20px] border border-linho bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={r.rating} />
                    <span className={cn('rounded-full px-2.5 py-0.5 text-[12px] font-semibold', BADGE[r.status].tone)}>
                      {BADGE[r.status].label}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] font-medium text-noite-900">{r.customerName}</p>
                  <p className="text-[12px] text-musgo">
                    <Link href={`/dashboard/pedidos/${r.orderId}`} className="hover:underline">
                      Pedido #{r.orderNumber}
                    </Link>{' '}
                    · {formatDateTime(new Date(r.createdAt))}
                  </p>
                </div>
                <ModerateButtons id={r.id} status={r.status} />
              </div>

              <p className={cn('mt-3 text-[14px] leading-relaxed', r.comment ? 'text-tinta' : 'text-musgo italic')}>
                {r.comment ? `“${r.comment}”` : 'Sem comentário (só a nota).'}
              </p>

              <ul className="mt-3 flex flex-wrap gap-2">
                {r.products.map((p) => (
                  <li key={p.name} className="flex items-center gap-2 rounded-full bg-leite py-1 pr-3 pl-1 text-[12px] text-musgo">
                    <img src={p.image} alt="" className="size-6 rounded-full object-cover" />
                    {p.name}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/dashboard/avaliacoes" query={{ status }} page={page} total={reviews.meta.total} pageSize={REVIEWS_PAGE_SIZE} />
    </main>
  )
}
