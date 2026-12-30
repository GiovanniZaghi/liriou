import { Mail, MessageCircle, UserRound } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, unstable_rethrow } from 'next/navigation'
import { dashBtn, PageHeader, pageShell } from '@/components/dashboard/page-header'
import { CancelOrderDialog } from '@/components/dashboard/pedidos/cancel-order-dialog'
import { EditItemsDialog } from '@/components/dashboard/pedidos/edit-items-dialog'
import { KitContentsList } from '@/components/loja/kit-contents-list'
import { FulfillmentBadge, OrderStatusBadge } from '@/components/dashboard/pedidos/order-badges'
import { HiddenBadge, QueueButtons } from '@/components/dashboard/pedidos/queue-buttons'
import { ShipmentCard } from '@/components/dashboard/pedidos/shipment-card'
import { getOrder, getShipment, listOrderProductOptions } from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'
import { formatBirthday, formatBRL, formatDateTime, formatPhone } from '@/lib/format'
import { maskCpf } from '@/lib/masks'
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS } from '@/lib/orders'
import { cn } from '@/lib/utils'
import type { CancelSource } from '@/lib/api/types'

const CANCEL_SOURCE_LABEL: Record<CancelSource, string> = {
  painel: 'no painel',
  pagamento: 'pelo pagamento (recusado ou estornado)',
  vencimento: 'automaticamente: não foi pago no prazo',
}

export const metadata: Metadata = { title: 'Pedido · Dashboard Líriou' }
export const dynamic = 'force-dynamic'

type Params = Promise<{ id: string }>

export default async function PedidoDetalhePage({ params }: { params: Params }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const [order, shipment, products] = await Promise.all([
    getOrder(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) notFound()
      throw err
    }),
    // Se a API de envios falhar, o resto da página continua
    getShipment(id).catch((err) => {
      unstable_rethrow(err)
      console.error('[envio]', err)
      return null
    }),
    // Só alimenta o seletor da edição de itens
    listOrderProductOptions().catch((err) => {
      unstable_rethrow(err)
      console.error('[produtos]', err)
      return []
    }),
  ])

  const c = order.customer
  const a = order.shippingAddress
  const customerHref = `/dashboard/clientes/${encodeURIComponent(c.email)}`

  return (
    <main className={pageShell}>
      <PageHeader
        title={`Pedido #${order.number}`}
        description={`Feito em ${formatDateTime(new Date(order.createdAt))} · ${order.itemCount} ${order.itemCount === 1 ? 'item' : 'itens'}`}
        breadcrumb={[{ href: '/dashboard/pedidos', label: 'Pedidos' }]}
        actions={
          <>
            <a href={`https://wa.me/55${c.phone}`} target="_blank" rel="noopener noreferrer" className={dashBtn.primary}>
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </a>
            <a href={`mailto:${c.email}?subject=${encodeURIComponent(`Seu pedido #${order.number} na Líriou`)}`} className={dashBtn.outline}>
              <Mail className="size-4" aria-hidden /> E-mail
            </a>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-[20px] border border-linho bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-linho px-5 py-4">
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-noite-900">Itens</h2>
                <OrderStatusBadge status={order.status} />
                <HiddenBadge hiddenAt={order.hiddenAt} />
              </div>
              {order.status !== 'cancelado' && (
                <EditItemsDialog
                  key={order.itemsEditedAt ?? 'original'}
                  orderId={order.id}
                  orderNumber={order.number}
                  items={order.items}
                  totals={order.totals}
                  couponCode={order.couponCode}
                  products={products}
                  paid={order.status === 'pago'}
                  hasShipment={Boolean(order.shipment)}
                />
              )}
            </header>
            {order.cancellation && (
              <div className="border-b border-linho bg-rubor/5 px-5 py-3 text-[13px] text-tinta">
                <p className="font-semibold text-rubor">
                  Cancelado em {formatDateTime(new Date(order.cancellation.at))}, {CANCEL_SOURCE_LABEL[order.cancellation.source] ?? order.cancellation.source}.
                </p>
                {order.cancellation.reason && <p className="mt-0.5">Motivo: {order.cancellation.reason}</p>}
              </div>
            )}
            {order.paidAt && (
              <p className="border-b border-linho px-5 py-2.5 text-[13px] text-musgo">
                Pagamento confirmado em {formatDateTime(new Date(order.paidAt))}.
              </p>
            )}
            {order.itemsEditedAt && (
              <p className="border-b border-linho bg-leite px-5 py-2.5 text-[13px] text-musgo">
                Itens alterados no painel em {formatDateTime(new Date(order.itemsEditedAt))}.
              </p>
            )}
            {order.giftWrap && (
              <p className="flex items-center gap-2 border-b border-linho bg-rubor/5 px-5 py-3 text-[14px] font-semibold text-rubor">
                🎁 Enviar com embalagem de Natal
              </p>
            )}
            <ul className="divide-y divide-linho/70">
              {order.items.map((i) => (
                <li key={i.lineKey} className="flex items-center gap-4 px-5 py-3">
                  <img src={i.image} alt="" className="size-14 shrink-0 rounded-xl border border-linho object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/dashboard/estoque/${i.productId}`} className="block truncate font-medium text-noite-900 hover:underline">
                      {i.name}
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-musgo">
                      {i.colorName && (
                        <span className="inline-flex items-center gap-1 font-medium text-tinta">
                          {i.colorHex && <span className="size-2.5 rounded-full border border-black/10" style={{ background: i.colorHex }} aria-hidden />}
                          {i.colorName} ·
                        </span>
                      )}
                      {i.sku} · {i.quantity} × {formatBRL(i.unitPrice)}
                    </span>
                    {i.kitContents && (
                      <div className="mt-1.5 rounded-lg bg-leite px-2.5 py-1.5 text-[12px] text-tinta">
                        <p className="mb-0.5 font-semibold text-noite-900">
                          Separar{i.quantity > 1 ? ` (por kit, ${i.quantity} kits)` : ''}:
                        </p>
                        <KitContentsList contents={i.kitContents} chosenLabel="escolha da cliente" />
                      </div>
                    )}
                  </div>
                  <span className="font-semibold tabular-nums">{formatBRL(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-linho px-5 py-4 text-[14px]">
              <Row label="Subtotal" value={formatBRL(order.totals.subtotal)} />
              {order.totals.discount > 0 && (
                <Row label={`Desconto${order.couponCode ? ` (${order.couponCode})` : ''}`} value={`- ${formatBRL(order.totals.discount)}`} />
              )}
              <Row label={`Envio · ${order.shippingLabel}`} value={order.totals.shipping === 0 ? 'Grátis' : formatBRL(order.totals.shipping)} />
              <div className="flex justify-between border-t border-linho pt-2 text-[16px] font-semibold text-noite-900">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatBRL(order.totals.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[20px] border border-linho bg-white">
            <header className="border-b border-linho px-5 py-4">
              <h2 className="text-[16px] font-semibold text-noite-900">Pagamentos</h2>
              <p className="text-[13px] text-musgo">Cada tentativa feita no Mercado Pago, da mais recente para a mais antiga.</p>
            </header>
            {order.payments.length === 0 ? (
              <p className="px-5 py-6 text-[14px] text-musgo">A cliente ainda não escolheu a forma de pagamento.</p>
            ) : (
              <ul className="divide-y divide-linho/70 text-[14px]">
                {order.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="font-medium text-noite-900">
                        {PAYMENT_METHOD_LABEL[p.method] ?? p.method}
                        {p.method === 'credit_card' && ` · ${p.installments}x`}
                      </p>
                      <p className="text-[12px] text-musgo">
                        {formatDateTime(new Date(p.createdAt))}
                        {p.statusDetail && ` · ${p.statusDetail}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={cn('text-[13px] font-semibold', PAYMENT_STATUS[p.status]?.tone)}>
                        {PAYMENT_STATUS[p.status]?.label ?? p.status}
                      </p>
                      <p className="tabular-nums">{formatBRL(p.amount)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-4">
          <Card title="Fila de pedidos">
            {order.status === 'pago' && (
              <div className="mb-3 flex items-center gap-2 text-[13px] text-musgo">
                Etapa que a cliente vê: <FulfillmentBadge stage={order.stage} />
              </div>
            )}
            <p className="mb-3 text-[13px] text-musgo">
              {order.hiddenAt
                ? `Oculto em ${formatDateTime(new Date(order.hiddenAt))}: fora da fila e dos números do painel.`
                : order.deliveredAt
                  ? `Entregue em ${formatDateTime(new Date(order.deliveredAt))}. O pedido está em “Ocultos”.`
                  : order.status === 'pago'
                    ? 'Quando a cliente receber, marque como entregue: o pedido sai da fila principal.'
                    : 'Pedido de teste? Oculte para limpar a fila. Dá para desocultar depois.'}
            </p>
            <QueueButtons
              orderId={order.id}
              orderNumber={order.number}
              status={order.status}
              deliveredAt={order.deliveredAt}
              hiddenAt={order.hiddenAt}
              size="md"
            />
            {order.status !== 'cancelado' && !order.deliveredAt && (
              <div className="mt-2">
                <CancelOrderDialog orderId={order.id} orderNumber={order.number} paid={order.status === 'pago'} />
              </div>
            )}
          </Card>
          <Card title="Cliente">
            <dl className="space-y-1.5">
              <Field label="Nome" value={c.name} />
              <Field label="E-mail" value={c.email} />
              <Field label="Telefone" value={formatPhone(c.phone)} />
              <Field label="CPF" value={maskCpf(c.cpf)} />
              {c.birthDate && <Field label="Aniversário" value={`🎂 ${formatBirthday(c.birthDate, true)}`} />}
            </dl>
            <Link href={customerHref} className={`${dashBtn.ghost} mt-3 -ml-3`}>
              <UserRound className="size-4" aria-hidden /> Ver todos os pedidos dela
            </Link>
          </Card>

          <Card title="Entrega">
            <div className="space-y-0.5">
              <p className="font-medium text-noite-900">{a.recipient}</p>
              <p>
                {a.street}, {a.number}
                {a.complement && ` · ${a.complement}`}
              </p>
              <p>
                {a.district} · {a.city}/{a.state}
              </p>
              <p>CEP {a.cep.replace(/(\d{5})(\d{3})/, '$1-$2')}</p>
            </div>
          </Card>

          {shipment && <ShipmentCard info={shipment} />}

          {order.erp && (order.erp.invoice || order.erp.shipment || order.erp.deliveredAt) && (
            <Card title="Nota fiscal e envio (Synk)">
              <dl className="space-y-1.5">
                {order.erp.invoice && (
                  <>
                    <Field
                      label="Nota fiscal"
                      value={[order.erp.invoice.number && `nº ${order.erp.invoice.number}`, order.erp.invoice.series && `série ${order.erp.invoice.series}`].filter(Boolean).join(' · ') || 'emitida'}
                    />
                    <Field label="Chave" value={order.erp.invoice.key} />
                  </>
                )}
                {order.erp.shipment?.carrier && <Field label="Transportadora" value={order.erp.shipment.carrier} />}
                {order.erp.shipment?.trackingCode && <Field label="Rastreio" value={order.erp.shipment.trackingCode} />}
                {order.erp.shipment?.shippedAt && <Field label="Enviado em" value={formatDateTime(new Date(order.erp.shipment.shippedAt))} />}
                {order.erp.deliveredAt && <Field label="Entregue em" value={formatDateTime(new Date(order.erp.deliveredAt))} />}
              </dl>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {order.erp.invoice?.pdfUrl && (
                  <a href={order.erp.invoice.pdfUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-noite-900 underline">
                    Abrir DANFE
                  </a>
                )}
                {order.erp.shipment?.trackingUrl && (
                  <a href={order.erp.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-noite-900 underline">
                    Acompanhar entrega
                  </a>
                )}
              </div>
            </Card>
          )}
        </aside>
      </div>
    </main>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border border-linho bg-white p-5 text-[14px] text-tinta">
      <h2 className="mb-3 text-[15px] font-semibold text-noite-900">{title}</h2>
      {children}
    </section>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-musgo">{label}</dt>
      <dd className="text-right font-medium break-all">{value}</dd>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-musgo">
      <dt>{label}</dt>
      <dd className="font-medium text-tinta tabular-nums">{value}</dd>
    </div>
  )
}
