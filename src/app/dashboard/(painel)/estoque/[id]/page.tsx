import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DeleteProductButton } from '@/components/dashboard/estoque/delete-product-button'
import { DuplicateProductButton } from '@/components/dashboard/estoque/duplicate-product-button'
import { KitComponentsEditor } from '@/components/dashboard/estoque/kit-components-editor'
import { MovementsTable } from '@/components/dashboard/estoque/movements-table'
import { ProductForm } from '@/components/dashboard/estoque/product-form'
import { StockBadge } from '@/components/dashboard/estoque/products-table'
import { StockMovementDialog } from '@/components/dashboard/estoque/stock-movement-dialog'
import { SynkStockNotice } from '@/components/dashboard/estoque/synk-stock-notice'
import { FlashToast } from '@/components/dashboard/flash-toast'
import { dashBtn, PageHeader, pageShell } from '@/components/dashboard/page-header'
import { Layers } from 'lucide-react'
import Link from 'next/link'
import { getKitComposition, getProduct, isStockManagedExternally, listAllProducts, listProductGroups, listStockMovements } from '@/lib/api/admin'
import { getStoreSettings } from '@/lib/api/catalog'
import { ApiError } from '@/lib/api/http'

export const metadata: Metadata = { title: 'Produto · Estoque' }
export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ criado?: string; salvo?: string; copiado?: string }>

export default async function ProdutoPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, flags] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const [product, movements, settings, stockLocked, groups] = await Promise.all([
    getProduct(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) notFound()
      throw err
    }),
    listStockMovements(id),
    getStoreSettings(),
    isStockManagedExternally(),
    listProductGroups(),
  ])
  const listing = groups.find((g) => g.productIds.includes(id)) ?? null

  // Kit: itens (peças fixas e partes com escolha de cor)
  const kit =
    product.category === 'kit'
      ? await Promise.all([getKitComposition(id), listAllProducts()]).then(([composition, all]) => ({
          composition,
          products: all.filter((p) => p.category !== 'kit'),
          groups,
        }))
      : null

  // Kit com itens: não tem estoque próprio (vender baixa as peças)
  const composedKit = Boolean(kit && kit.composition.components.length > 0)
  const canMoveStock = !stockLocked && !composedKit

  const flash = flags.copiado
    ? 'Cópia criada! Ela está oculta e com estoque 0: ajuste o que muda, salve, ative na vitrine e dê entrada no estoque.'
    : flags.criado
    ? product.isActive
      ? 'Produto cadastrado e já disponível na vitrine.'
      : 'Produto cadastrado (oculto na vitrine).'
    : flags.salvo
      ? 'Alterações salvas — a vitrine já foi atualizada.'
      : null

  return (
    <main className={pageShell}>
      {flash && <FlashToast message={flash} />}

      <PageHeader
        title={product.name}
        description={`SKU ${product.sku}`}
        breadcrumb={[{ href: '/dashboard/estoque', label: 'Estoque' }]}
        actions={
          <>
            {!composedKit && (
              <span className="mr-2 text-[14px] text-musgo">
                Estoque: <strong className="text-[18px] font-semibold text-noite-900 tabular-nums">{product.stock}</strong>
                {product.reserved > 0 && <span className="ml-1 text-[13px]">({product.reserved} reservada{product.reserved > 1 ? 's' : ''})</span>}
                <StockBadge product={product} />
              </span>
            )}
            {canMoveStock && <StockMovementDialog productId={product.id} productName={product.name} stock={product.stock} variant="primary" />}
            <DuplicateProductButton productId={product.id} name={product.name} />
            <DeleteProductButton productId={product.id} name={product.name} />
          </>
        }
      />

      {stockLocked && <SynkStockNotice className="mb-6" />}

      {listing ? (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-folha/30 bg-folha/5 px-4 py-3 text-[14px] text-tinta sm:flex-row sm:items-center sm:justify-between">
          <p>
            <Layers className="mr-1.5 inline size-4 text-folha" aria-hidden />
            Esta cor faz parte do anúncio <strong className="font-semibold text-noite-900">“{listing.name}”</strong>. Nome, descrição, preço,
            selo e medidas valem para todas as cores: edite pelo anúncio.
          </p>
          <Link href={`/dashboard/estoque/modelos/${listing.id}`} className={`${dashBtn.primary} shrink-0`}>
            Editar anúncio
          </Link>
        </div>
      ) : (
        product.category !== 'kit' && (
          <p className="mb-6 text-[13px] text-musgo">
            Este produto tem outras cores?{' '}
            <Link href={`/dashboard/estoque/modelos/novo?produto=${product.id}`} className="font-medium text-noite-900 underline">
              Transformar em anúncio com cores
            </Link>
          </p>
        )
      )}

      {/* key: remonta o formulário com os dados novos depois de salvar/movimentar */}
      <ProductForm
        key={product.updatedAt}
        product={product}
        installments={settings.installments}
        stockLocked={stockLocked}
        composedKit={composedKit}
      />

      {kit && (
        <KitComponentsEditor
          key={kit.composition.components.map((c) => c.id).join()}
          kitId={product.id}
          composition={kit.composition}
          products={kit.products}
          groups={kit.groups}
        />
      )}

      <div className="mt-6 lg:max-w-[calc(100%-404px)]">
        <MovementsTable rows={movements.data} total={movements.meta.total} />
      </div>
    </main>
  )
}
