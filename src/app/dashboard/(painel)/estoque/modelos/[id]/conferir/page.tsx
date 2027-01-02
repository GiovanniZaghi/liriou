import { AlertTriangle, CheckCircle2, CircleAlert, Pencil } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ModelReviewActions } from '@/components/dashboard/estoque/model-review-actions'
import { VisibilityToggle } from '@/components/dashboard/estoque/visibility-toggle'
import { dashBtn, PageHeader, pageShell } from '@/components/dashboard/page-header'
import { listAllProducts, listProductGroups } from '@/lib/api/admin'
import { formatBRL } from '@/lib/format'
import { reviewModel, type IssueCode, type ModelReview } from '@/lib/model-review'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Conferir modelo · Estoque' }
export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>

/** Conferência antes de publicar: foto, preço, estoque e nome de cada cor do modelo. */
export default async function ConferirModeloPage({ params }: { params: Params }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const [groups, products] = await Promise.all([listProductGroups(), listAllProducts()])
  const group = groups.find((g) => g.id === id)
  if (!group) notFound()
  const review = reviewModel(group, products)

  return (
    <main className={pageShell}>
      <PageHeader
        title={`Conferir ${group.name}`}
        description={`${review.colors.length} cores · ${review.live} na vitrine · ${review.ready} prontas para publicar`}
        breadcrumb={[
          { href: '/dashboard/estoque', label: 'Estoque' },
          { href: '/dashboard/estoque/modelos', label: 'Anúncios com cores' },
        ]}
        actions={
          <ModelReviewActions groupId={group.id} toStandardize={review.toStandardize.length} toPublish={review.toPublish.length} />
        }
      />

      <Checklist review={review} />

      <ul className="mt-6 space-y-3">
        {review.colors.map(({ product: p, issues, ready, standardColor }) => (
          <li
            key={p.id}
            className={cn(
              'grid grid-cols-[64px_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[20px] border bg-white p-4 md:grid-cols-[72px_minmax(0,1.4fr)_110px_100px_150px_auto] md:items-center',
              ready ? 'border-linho' : 'border-rubor/30',
            )}
          >
            <img
              src={p.imageUrl}
              alt={`Foto de ${p.name}`}
              className="size-16 rounded-xl border border-linho object-cover md:size-[72px]"
            />
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-noite-900">
                <span className="size-4 shrink-0 rounded-full border border-black/10" style={{ background: p.colorHex ?? '#ddd' }} aria-hidden />
                <span className="truncate">{p.colorName ?? 'Sem cor'}</span>
                {standardColor && standardColor !== p.colorName && (
                  <span className="shrink-0 text-[12px] font-normal text-musgo">→ {standardColor}</span>
                )}
              </p>
              <p className="truncate text-[12px] text-musgo">
                {p.name} · <span className="font-mono">{p.sku}</span>
              </p>
              {issues.length > 0 ? (
                <ul className="mt-1.5 space-y-0.5">
                  {issues.map((i) => (
                    <li key={i.code} className={cn('flex items-start gap-1 text-[12px]', i.blocking ? 'text-rubor' : 'text-[#8a5a00]')}>
                      {i.blocking ? (
                        <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                      ) : (
                        <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
                      )}
                      <span>
                        <span className="sr-only">{i.blocking ? 'Impede publicar: ' : 'Aviso: '}</span>
                        {i.message}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 flex items-center gap-1 text-[12px] text-folha">
                  <CheckCircle2 className="size-3.5" aria-hidden /> Tudo conferido
                </p>
              )}
            </div>
            <Stat label="Preço" className="col-start-2 md:col-start-auto">
              {formatBRL(p.price)}
            </Stat>
            <Stat label="Estoque" className="col-start-2 md:col-start-auto">
              <span className={p.stock <= 0 ? 'text-rubor' : undefined}>{p.stock}</span>
            </Stat>
            <div className="col-start-2 md:col-start-auto">
              <VisibilityToggle productId={p.id} isActive={p.isActive} name={p.name} />
            </div>
            <Link href={`/dashboard/estoque/${p.id}`} className={`${dashBtn.ghost} col-start-2 justify-self-start border border-linho md:col-start-auto md:justify-self-end`}>
              <Pencil className="size-3.5" aria-hidden /> Editar cor
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

function Stat({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <p className={cn('flex items-baseline gap-2 text-[14px] tabular-nums md:block', className)}>
      <span className="text-[12px] text-musgo md:block">{label}</span>
      <span className="font-semibold text-noite-900">{children}</span>
    </p>
  )
}

const CHECKS: { label: string; codes: IssueCode[] }[] = [
  { label: 'Foto própria em cada cor', codes: ['foto-repetida'] },
  { label: 'Preço conferido', codes: ['preco-zero', 'preco-diferente'] },
  { label: 'Saldo de estoque', codes: ['sem-estoque'] },
  { label: 'Nomes de cor padronizados e sem repetição', codes: ['sem-cor', 'cor-repetida', 'nome-cor', 'nome-produto'] },
  { label: 'Amostra de cor bate com o nome', codes: ['sem-amostra', 'amostra-diferente'] },
]

/** Resumo no formato de checklist: cada item fica ok quando nenhuma cor tem aquele problema. */
function Checklist({ review }: { review: ModelReview }) {
  return (
    <section aria-label="Checklist do modelo" className="rounded-[20px] border border-linho bg-white p-5">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CHECKS.map((check) => {
          const pending = review.colors.filter((c) => c.issues.some((i) => check.codes.includes(i.code))).length
          return (
            <li key={check.label} className="flex items-center gap-2 text-[14px]">
              {pending === 0 ? (
                <CheckCircle2 className="size-4 shrink-0 text-folha" aria-hidden />
              ) : (
                <CircleAlert className="size-4 shrink-0 text-rubor" aria-hidden />
              )}
              <span className={pending ? 'text-tinta' : 'text-musgo'}>
                {check.label}
                {pending > 0 && (
                  <span className="text-rubor">
                    {' '}
                    · {pending} {pending === 1 ? 'cor' : 'cores'}
                  </span>
                )}
                <span className="sr-only">{pending === 0 ? ' (ok)' : ' (pendente)'}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 border-t border-linho pt-3 text-[12px] text-musgo">
        <CircleAlert className="mr-1 inline size-3.5 text-rubor" aria-hidden />
        impede publicar a cor ·
        <AlertTriangle className="mx-1 inline size-3.5 text-[#8a5a00]" aria-hidden />
        aviso para conferir. “Publicar cores prontas” liga só as cores sem pendência vermelha.
      </p>
    </section>
  )
}
