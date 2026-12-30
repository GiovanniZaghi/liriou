import type { Metadata } from 'next'
import { ProductForm } from '@/components/dashboard/estoque/product-form'
import { PageHeader, pageShell } from '@/components/dashboard/page-header'
import { SynkStockNotice } from '@/components/dashboard/estoque/synk-stock-notice'
import { isStockManagedExternally } from '@/lib/api/admin'
import { getStoreSettings } from '@/lib/api/catalog'

export const metadata: Metadata = { title: 'Novo produto · Estoque' }

export default async function NovoProdutoPage() {
  const [settings, stockLocked] = await Promise.all([getStoreSettings(), isStockManagedExternally()])

  return (
    <main className={pageShell}>
      <PageHeader
        title="Novo produto"
        description="Cadastre o produto e veja ao lado como ele vai aparecer na vitrine."
        breadcrumb={[{ href: '/dashboard/estoque', label: 'Estoque' }]}
      />
      {stockLocked && <SynkStockNotice className="mb-6" />}
      <ProductForm installments={settings.installments} stockLocked={stockLocked} />
    </main>
  )
}
