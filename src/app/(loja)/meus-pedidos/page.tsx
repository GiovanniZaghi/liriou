import { LogOut } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { customerLogoutAction } from '@/app/actions/customer'
import { CustomerLoginForm } from '@/components/loja/cliente/customer-login-form'
import { OrderCard } from '@/components/loja/cliente/order-card'
import { getCustomerOrders } from '@/lib/api/customer'

export const metadata: Metadata = {
  title: 'Meus pedidos | Líriou',
  description: 'Acompanhe seus pedidos Líriou: pagamento, separação, envio e entrega.',
  alternates: { canonical: '/meus-pedidos' },
  // Página pessoal: não precisa aparecer no Google
  robots: { index: false, follow: true },
}

export const dynamic = 'force-dynamic'

export default async function MeusPedidosPage() {
  const data = await getCustomerOrders()

  if (!data) {
    return (
      <div className="mx-auto max-w-md px-4 pt-12 pb-24 sm:px-6">
        <header className="mb-6 text-center">
          <h1 className="font-serif text-4xl text-grafite">Meus pedidos</h1>
          <p className="mt-3 text-sm text-cinza">Acompanhe cada etapa, do pagamento à entrega.</p>
        </header>
        <CustomerLoginForm />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 pb-24 sm:px-6">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-grafite sm:text-4xl">
            {data.firstName ? `Olá, ${data.firstName}` : 'Meus pedidos'}
          </h1>
          <p className="mt-1 text-sm text-cinza">
            {data.orders.length === 1 ? '1 pedido' : `${data.orders.length} pedidos`}
          </p>
        </div>
        <form action={customerLogoutAction}>
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-cinza hover:bg-algodao hover:text-grafite"
          >
            <LogOut className="size-3.5" aria-hidden /> Sair
          </button>
        </form>
      </header>

      {data.orders.length === 0 ? (
        <div className="rounded-3xl border border-borda bg-white p-10 text-center text-sm text-cinza">
          <p>Ainda não há pedidos por aqui.</p>
          <Link href="/vitrine" className="mt-4 inline-block font-medium text-salvia hover:underline">
            Conhecer a coleção
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {data.orders.map((o) => (
            <OrderCard key={o.number} order={o} />
          ))}
        </div>
      )}
    </div>
  )
}
