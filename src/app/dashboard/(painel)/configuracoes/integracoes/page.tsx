import type { Metadata } from 'next'
import Link from 'next/link'
import {
  GenerateKeyForm,
  ResendDeliveryButton,
  RevokeKeyButton,
  StockModeToggle,
} from '@/components/dashboard/integracoes/integration-controls'
import { PageHeader, pageShell } from '@/components/dashboard/page-header'
import { getIntegrationOverview } from '@/lib/api/admin'
import type { WebhookDelivery, WebhookDeliveryStatus } from '@/lib/api/types'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Integrações · Dashboard Líriou' }
export const dynamic = 'force-dynamic'

type SearchParams = Promise<{ envios?: string }>

const DELIVERY_STATUS: Record<WebhookDeliveryStatus, { label: string; tone: string }> = {
  pending: { label: 'Na fila', tone: 'bg-linho text-tinta' },
  delivered: { label: 'Entregue', tone: 'bg-folha/12 text-folha' },
  failed: { label: 'Falhou', tone: 'bg-rubor/10 text-rubor' },
}

const dt = (iso: string | null) => (iso ? formatDateTime(new Date(iso)) : '—')

export default async function IntegracoesPage({ searchParams }: { searchParams: SearchParams }) {
  const { envios } = await searchParams
  const filter = envios && envios in DELIVERY_STATUS ? (envios as WebhookDeliveryStatus) : undefined
  const data = await getIntegrationOverview(filter)
  const activeKeys = data.keys.filter((k) => !k.revokedAt)
  const revokedKeys = data.keys.filter((k) => k.revokedAt)

  return (
    <main className={pageShell}>
      <PageHeader
        title="Integrações"
        description="Conexão com o Synk (ERP): chaves de acesso à API, avisos enviados (webhooks) e quem manda no estoque."
      />

      {!data.encryptionConfigured && (
        <p className="mb-6 rounded-2xl border border-rubor/30 bg-rubor/5 px-4 py-3 text-[14px] text-tinta">
          <strong className="font-semibold text-rubor">Falta configurar a API:</strong> defina <code>INTEGRATION_ENCRYPTION_KEY</code> no
          servidor. Sem ela o Synk não consegue cadastrar o endereço dos webhooks.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card title="Chaves de API" description="O Synk usa a chave para ler produtos e pedidos e atualizar o estoque. Gere uma por sistema.">
          <GenerateKeyForm />
          {activeKeys.length > 0 && (
            <ul className="mt-4 divide-y divide-linho/70 border-t border-linho">
              {activeKeys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-noite-900">{k.name}</p>
                    <p className="text-[12px] text-musgo">
                      <span className="font-mono">{k.prefix}…</span> · criada em {dt(k.createdAt)} ·{' '}
                      {k.lastUsedAt ? `último uso ${dt(k.lastUsedAt)}` : 'ainda não usada'}
                    </p>
                  </div>
                  <RevokeKeyButton id={k.id} name={k.name} />
                </li>
              ))}
            </ul>
          )}
          {revokedKeys.length > 0 && (
            <details className="mt-3 text-[13px] text-musgo">
              <summary className="cursor-pointer">{revokedKeys.length} revogada(s)</summary>
              <ul className="mt-2 space-y-1">
                {revokedKeys.map((k) => (
                  <li key={k.id}>
                    {k.name} · <span className="font-mono">{k.prefix}…</span> · revogada em {dt(k.revokedAt)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Webhooks" description="Avisos que a loja manda ao Synk quando um pedido ou produto muda. O Synk cadastra o endereço.">
            {data.webhook ? (
              <p className="text-[14px]">
                Enviando para <span className="font-mono text-[13px] break-all">{data.webhook.url}</span>
                {data.webhook.updatedAt && <span className="text-musgo"> · desde {dt(data.webhook.updatedAt)}</span>}
              </p>
            ) : (
              <p className="text-[14px] text-musgo">Nenhum endereço cadastrado ainda. Nada é enviado até o Synk cadastrar o dele.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
              {(Object.keys(DELIVERY_STATUS) as WebhookDeliveryStatus[]).map((s) => (
                <span key={s} className={cn('rounded-full px-2.5 py-1 font-semibold', DELIVERY_STATUS[s].tone)}>
                  {DELIVERY_STATUS[s].label}: {data.counts[s]}
                </span>
              ))}
            </div>
          </Card>

          <Card title="Estoque" description="Com o Synk no comando, o painel só mostra o saldo. As vendas da loja continuam reservando e baixando.">
            <p className="mb-3 text-[14px]">
              {data.stockManagedExternally ? (
                <strong className="font-semibold text-noite-900">Estoque gerenciado pelo Synk.</strong>
              ) : (
                <>Estoque controlado pelo painel. O Synk passa a gerenciar quando ativar a integração.</>
              )}
            </p>
            <StockModeToggle external={data.stockManagedExternally} />
          </Card>
        </div>
      </div>

      <section className="mt-6 rounded-[20px] border border-linho bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-linho px-5 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-noite-900">Últimos envios</h2>
            <p className="text-[13px] text-musgo">Tentativas em 1 min, 5 min, 30 min, 2 h, 6 h e 24 h. Depois disso, fica como falhou.</p>
          </div>
          <nav className="flex gap-1 text-[13px]" aria-label="Filtrar envios">
            {[{ key: undefined, label: 'Todos' }, ...(Object.keys(DELIVERY_STATUS) as WebhookDeliveryStatus[]).map((s) => ({ key: s, label: DELIVERY_STATUS[s].label }))].map(
              (f) => (
                <Link
                  key={f.label}
                  href={f.key ? `?envios=${f.key}` : '?'}
                  className={cn('rounded-full px-3 py-1.5 font-medium', filter === f.key ? 'bg-noite-900 text-leite' : 'text-tinta hover:bg-linho')}
                >
                  {f.label}
                </Link>
              ),
            )}
          </nav>
        </header>
        {data.recent.length === 0 ? (
          <p className="px-5 py-8 text-center text-[14px] text-musgo">Nenhum envio.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="text-[12px] font-semibold tracking-[0.08em] text-musgo uppercase">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Evento</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Situação</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Tentativas</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Último retorno</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Criado</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((d) => (
                  <DeliveryRow key={d.id} d={d} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}

function DeliveryRow({ d }: { d: WebhookDelivery }) {
  const status = DELIVERY_STATUS[d.status]
  return (
    <tr className="border-t border-linho/70 align-top">
      <td className="px-5 py-3">
        <span className="font-mono text-[13px] text-noite-900">{d.event}</span>
        <span className="block font-mono text-[11px] text-musgo">{d.id}</span>
      </td>
      <td className="px-5 py-3">
        <span className={cn('rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap', status.tone)}>{status.label}</span>
        {d.status === 'pending' && d.nextAttemptAt && <span className="block text-[12px] text-musgo">próxima {dt(d.nextAttemptAt)}</span>}
      </td>
      <td className="px-5 py-3 tabular-nums">
        {d.attempts}/{d.maxAttempts}
      </td>
      <td className="max-w-[260px] px-5 py-3 text-[13px]">
        {d.lastStatusCode ? `HTTP ${d.lastStatusCode}` : d.lastAttemptAt ? 'sem resposta' : '—'}
        {d.lastError && <span className="block truncate text-musgo" title={d.lastError}>{d.lastError}</span>}
      </td>
      <td className="px-5 py-3 whitespace-nowrap text-musgo tabular-nums">{dt(d.createdAt)}</td>
      <td className="px-5 py-3 text-right">{d.status === 'failed' && <ResendDeliveryButton id={d.id} />}</td>
    </tr>
  )
}

function Card({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border border-linho bg-white p-5 text-[14px] text-tinta">
      <h2 className="text-[16px] font-semibold text-noite-900">{title}</h2>
      <p className="mt-0.5 mb-4 text-[13px] text-musgo">{description}</p>
      {children}
    </section>
  )
}
