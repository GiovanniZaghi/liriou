import { Check, ExternalLink, FileText, Gift, MapPin, Truck } from 'lucide-react'
import type { CustomerOrder, FulfillmentStage } from '@/lib/api/types'
import { formatBRL, formatDateTime } from '@/lib/format'
import { maskCep } from '@/lib/masks'
import { cn } from '@/lib/utils'
import { Stars } from '../stars'
import { ReviewForm } from './review-form'
import { KitContentsList } from '../kit-contents-list'

/** Pedido da cliente: andamento, itens/cores, endereço e (após a entrega) avaliação. */
export function OrderCard({ order: o }: { order: CustomerOrder }) {
  const itemCount = o.items.reduce((s, i) => s + i.quantity, 0)
  const a = o.address

  return (
    <article className="overflow-hidden rounded-3xl border border-borda bg-white shadow-sm">
      <header className="flex items-start justify-between gap-3 border-b border-borda px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-serif text-xl text-grafite">Pedido #{o.number}</h2>
          <p className="text-[12px] text-cinza">
            {formatDateTime(new Date(o.createdAt))} · {itemCount} {itemCount === 1 ? 'item' : 'itens'}
          </p>
        </div>
        <p className="font-serif text-xl whitespace-nowrap text-grafite">{formatBRL(o.total)}</p>
      </header>

      <div className="grid gap-6 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <section aria-label="Andamento do pedido">
          {o.stage === 'cancelado' ? (
            <p className="rounded-xl bg-linho/60 px-4 py-3 text-sm text-cinza">
              Este pedido foi cancelado (pagamento não concluído ou estornado). Se precisar de ajuda, fale com a gente.
            </p>
          ) : (
            <Timeline order={o} />
          )}
        </section>

        <div className="space-y-5">
          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-cinza uppercase">Itens</h3>
            <ul className="space-y-2">
              {o.items.map((i, idx) => (
                <li key={`${i.name}-${idx}`} className="flex items-center gap-3">
                  <img src={i.image} alt="" className="size-12 shrink-0 rounded-xl border border-borda object-cover" />
                  <div className="min-w-0 text-sm">
                    <p className="text-grafite">
                      {i.name} <span className="text-cinza">×{i.quantity}</span>
                    </p>
                    {i.kitContents && <KitContentsList contents={i.kitContents} className="mt-0.5 text-[12px] text-cinza" />}
                    {i.colorName && !i.kitContents && (
                      <p className="flex items-center gap-1.5 text-[12px] text-cinza">
                        {i.colorHex && (
                          <span className="size-3 rounded-full border border-grafite/20" style={{ backgroundColor: i.colorHex }} aria-hidden />
                        )}
                        {i.colorName}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {o.giftWrap && (
              <p className="mt-2 flex items-center gap-2 text-[12px] text-rubor">
                <Gift className="size-3.5 shrink-0" aria-hidden /> Com embalagem de Natal
              </p>
            )}
          </section>

          <section className="text-[13px] text-cinza">
            <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-cinza uppercase">
              {o.shipping.pickup ? 'Retirada' : 'Entrega'}
            </h3>
            <p className="flex items-start gap-2">
              <Truck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {o.shipping.label}
                {o.shipping.pickup && ' · combinamos a retirada pelo WhatsApp'}
              </span>
            </p>
            {!o.shipping.pickup && (
              <address className="mt-1.5 flex items-start gap-2 not-italic">
                <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>
                  {a.recipient}
                  <br />
                  {a.street}, {a.number}
                  {a.complement && ` · ${a.complement}`}
                  <br />
                  {a.district} · {a.city}/{a.state} · CEP {maskCep(a.cep)}
                </span>
              </address>
            )}
            {o.invoice && (
              <p className="mt-1.5 flex items-start gap-2">
                <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>
                  Nota fiscal{o.invoice.number && ` nº ${o.invoice.number}`}
                  {o.invoice.pdfUrl && (
                    <>
                      {' · '}
                      <a href={o.invoice.pdfUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-salvia hover:underline">
                        baixar
                      </a>
                    </>
                  )}
                </span>
              </p>
            )}
          </section>
        </div>
      </div>

      {o.stage === 'entregue' && (
        <footer className="border-t border-borda bg-algodao/50 px-5 py-5 sm:px-6">
          {o.review ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-grafite">Obrigada pela sua avaliação!</p>
              <Stars rating={o.review.rating} />
              {o.review.comment && <p className="text-[13px] text-cinza italic">“{o.review.comment}”</p>}
            </div>
          ) : (
            <ReviewForm orderNumber={o.number} />
          )}
        </footer>
      )}
    </article>
  )
}

type Step = Exclude<FulfillmentStage, 'cancelado'>

/**
 * Recebido / Aguardando pagamento → Pagamento aprovado → Separando com carinho
 * → Enviado (com rastreio) → Entregue. Na retirada não há "Enviado".
 */
function Timeline({ order: o }: { order: CustomerOrder }) {
  const pickup = o.shipping.pickup
  const steps: Step[] = pickup
    ? ['recebido', 'pago', 'separando', 'entregue']
    : ['recebido', 'pago', 'separando', 'enviado', 'entregue']
  const current = steps.indexOf(o.stage as Step)

  const title = (s: Step) =>
    ({
      recebido: current === 0 ? 'Recebido · aguardando pagamento' : 'Pedido recebido',
      pago: 'Pagamento aprovado',
      separando: 'Separando com carinho',
      enviado: 'Enviado',
      entregue: pickup ? 'Retirado' : 'Entregue',
    })[s]

  const detail = (s: Step) => {
    if (s === 'recebido') return formatDateTime(new Date(o.createdAt))
    if (s === 'entregue' && o.deliveredAt) return formatDateTime(new Date(o.deliveredAt))
    if (s === 'enviado' && o.tracking && current >= steps.indexOf('enviado')) return <Tracking tracking={o.tracking} />
    return null
  }

  return (
    <ol className="space-y-0">
      {steps.map((s, i) => {
        const done = i <= current
        const isCurrent = i === current
        const last = i === steps.length - 1
        const extra = done ? detail(s) : null
        return (
          <li key={s} className="relative flex gap-3 pb-5 last:pb-0" aria-current={isCurrent ? 'step' : undefined}>
            {!last && (
              <span
                aria-hidden
                className={cn('absolute top-7 bottom-0 left-3.5 w-0.5 -translate-x-1/2', i < current ? 'bg-salvia' : 'bg-borda')}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold',
                done ? 'border-salvia bg-salvia text-white' : 'border-borda bg-white text-cinza',
                isCurrent && 'ring-4 ring-salvia/20',
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <div className="min-w-0 pt-1">
              <p className={cn('text-sm leading-tight', done ? 'font-semibold text-grafite' : 'text-cinza')}>
                {title(s)}
                <span className="sr-only">{done ? ' (concluído)' : ' (pendente)'}</span>
              </p>
              {extra && <div className="mt-0.5 text-[12px] text-cinza">{extra}</div>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Tracking({ tracking }: { tracking: NonNullable<CustomerOrder['tracking']> }) {
  return (
    <div className="space-y-0.5">
      {tracking.carrier && <p>{tracking.carrier}</p>}
      {tracking.number && (
        <p>
          Rastreio: <span className="font-mono text-grafite select-all">{tracking.number}</span>
        </p>
      )}
      {tracking.lastEvent && (
        <p>
          {tracking.lastEvent.description}
          {tracking.lastEvent.location && ` · ${tracking.lastEvent.location}`} ({tracking.lastEvent.at})
        </p>
      )}
      {tracking.url && (
        <a
          href={tracking.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 py-1 font-medium text-salvia hover:underline"
        >
          Acompanhar entrega <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </div>
  )
}
