import { ClipboardCheck, FileSpreadsheet, Plus, Sparkles } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ShopeeExportDialog } from '@/components/dashboard/estoque/shopee-export-dialog'
import { dashBtn, PageHeader, pageShell } from '@/components/dashboard/page-header'
import { listAllProducts, listProductGroups } from '@/lib/api/admin'
import { suggestModels } from '@/lib/model-suggestions'
import { reviewModel } from '@/lib/model-review'

export const metadata: Metadata = { title: 'Anúncios com cores · Estoque' }
export const dynamic = 'force-dynamic'

export default async function ModelosPage() {
  const [groups, products] = await Promise.all([listProductGroups(), listAllProducts()])
  const byId = new Map(products.map((p) => [p.id, p]))
  const grouped = new Set(groups.flatMap((g) => g.productIds))
  const suggestions = suggestModels(products, grouped)

  return (
    <main className={pageShell}>
      <PageHeader
        title="Anúncios com cores"
        description="Um anúncio por produto, com todas as cores: nome, descrição, preço e medidas são editados uma vez só. Cada cor tem foto, SKU e estoque próprios."
        breadcrumb={[{ href: '/dashboard/estoque', label: 'Estoque' }]}
        actions={
          <>
            <ShopeeExportDialog />
            <a href="/dashboard/estoque/exportar/mercado-livre" className={dashBtn.outline} download>
              <FileSpreadsheet className="size-4" aria-hidden /> Exportar p/ Mercado Livre
            </a>
            <Link href="/dashboard/estoque/modelos/novo" className={dashBtn.primary}>
              <Plus className="size-4" aria-hidden /> Novo anúncio com cores
            </Link>
          </>
        }
      />

      {suggestions.length > 0 && (
        <section aria-labelledby="sugestoes" className="mb-8 rounded-[20px] border border-folha/30 bg-folha/5 p-5">
          <h2 id="sugestoes" className="flex items-center gap-2 text-[15px] font-semibold text-noite-900">
            <Sparkles className="size-4 text-folha" aria-hidden /> Sugestões
          </h2>
          <p className="mt-1 text-[13px] text-musgo">Produtos soltos com o mesmo começo de nome. Confira as cores antes de salvar.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={s.name}>
                <Link
                  href={`/dashboard/estoque/modelos/novo?nome=${encodeURIComponent(s.name)}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] border-folha bg-white px-4 text-[14px] font-medium text-noite-900 hover:bg-folha hover:text-white"
                >
                  <span className="flex -space-x-1" aria-hidden>
                    {s.products.slice(0, 5).map((p) => (
                      <span key={p.id} className="size-3.5 rounded-full border border-white" style={{ background: p.colorHex ?? '#ddd' }} />
                    ))}
                  </span>
                  Criar “{s.name}” · {s.products.length} cores
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.length === 0 ? (
        <div className="rounded-[20px] border border-linho bg-white px-6 py-14 text-center text-[14px] text-musgo">
          Nenhum anúncio com cores ainda. Cada cor aparece como um anúncio separado na vitrine.
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => {
            const colors = g.productIds.flatMap((id) => byId.get(id) ?? [])
            const review = reviewModel(g, products)
            const pending = review.colors.filter((c) => c.issues.length > 0).length
            return (
              <li key={g.id} className="rounded-[20px] border border-linho bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="font-serif text-[24px] leading-tight text-noite-900">{g.name}</h2>
                    <p className="text-[13px] text-musgo">
                      {colors.length} {colors.length === 1 ? 'cor' : 'cores'} · {review.live} na vitrine
                      {pending > 0 ? (
                        <span className="text-rubor"> · {pending} para conferir</span>
                      ) : (
                        <span className="text-folha"> · tudo conferido</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:shrink-0 sm:justify-end">
                    <Link href={`/dashboard/estoque/modelos/${g.id}/conferir`} className={`${dashBtn.ghost} border border-noite-900 font-semibold text-noite-900`}>
                      <ClipboardCheck className="size-3.5" aria-hidden /> Conferir e publicar
                    </Link>
                    <Link href={`/dashboard/estoque/modelos/${g.id}`} className={`${dashBtn.ghost} border border-linho`}>
                      Editar anúncio
                    </Link>
                  </div>
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {colors.map((c) => (
                    <li
                      key={c.id}
                      title={`${c.colorName ?? c.name} · ${c.stock} em estoque`}
                      className="flex items-center gap-1.5 rounded-full bg-leite py-1 pr-2.5 pl-1 text-[12px] text-tinta"
                    >
                      <span
                        className="size-4 rounded-full border border-black/10"
                        style={{ background: c.colorHex ?? '#ddd', opacity: c.stock > 0 && c.isActive ? 1 : 0.35 }}
                        aria-hidden
                      />
                      {c.colorName ?? c.name}
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
