import { Truck } from "lucide-react";
import Link from "next/link";
import type { AdminOrderRow } from "@/lib/api/types";
import { formatBRL, formatDateTime } from "@/lib/format";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  shipmentStatusLabel,
} from "@/lib/orders";
import { cn } from "@/lib/utils";
import { FulfillmentBadge } from "./order-badges";
import { HiddenBadge, QueueButtons } from "./queue-buttons";

export function OrdersTable({
  rows,
  emptyMessage = "Nenhum pedido encontrado.",
}: {
  rows: AdminOrderRow[];
  emptyMessage?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-[20px] border border-linho bg-white px-6 py-14 text-center text-[14px] text-musgo">
        {emptyMessage}
      </div>
    );
  }

  return (
    <>
      {/* Celular: cartões (a tabela larga escondia etapa, total e ações) */}
      <ul className="space-y-3 md:hidden">
        {rows.map((o) => (
          <li
            key={o.id}
            className="rounded-[20px] border border-linho bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <Link href={`/dashboard/pedidos/${o.id}`} className="min-w-0">
                <span className="block font-semibold text-noite-900 underline-offset-2 hover:underline">
                  #{o.number}
                </span>
                <span className="block text-[12px] text-musgo tabular-nums">
                  {formatDateTime(new Date(o.createdAt))}
                </span>
              </Link>
              <span className="text-right">
                <span className="block font-semibold whitespace-nowrap tabular-nums">
                  {formatBRL(o.total)}
                </span>
                <span className="block text-[12px] text-musgo">
                  {o.itemCount} {o.itemCount === 1 ? "item" : "itens"}
                </span>
              </span>
            </div>
            <Link
              href={`/dashboard/clientes/${encodeURIComponent(o.customer.email)}`}
              className="mt-2 block min-w-0"
            >
              <span className="block truncate text-[14px] font-medium text-noite-900">
                {o.customer.name}
                {o.giftWrap && (
                  <span className="ml-2 text-[12px] text-rubor">🎁 Natal</span>
                )}
              </span>
              <span className="block truncate text-[12px] text-musgo">
                {o.customer.email}
                {o.city && ` · ${o.city}/${o.state}`}
              </span>
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px]">
              <FulfillmentBadge stage={o.stage} />
              <HiddenBadge hiddenAt={o.hiddenAt} />
              <span
                className={cn(
                  "font-medium",
                  o.payment
                    ? PAYMENT_STATUS[o.payment.status]?.tone
                    : "text-musgo",
                )}
              >
                {o.payment
                  ? `${PAYMENT_METHOD_LABEL[o.payment.method] ?? o.payment.method} · ${PAYMENT_STATUS[o.payment.status]?.label ?? o.payment.status}`
                  : "Pagamento não iniciado"}
              </span>
            </div>
            <div className="mt-3 border-t border-linho/70 pt-3">
              <QueueButtons
                orderId={o.id}
                orderNumber={o.number}
                status={o.status}
                deliveredAt={o.deliveredAt}
                hiddenAt={o.hiddenAt}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="relative hidden overflow-x-auto rounded-[20px] border border-linho bg-white md:block">
        <table className="w-full min-w-[1080px] text-left text-[14px]">
          <thead className="border-b border-linho text-[12px] font-semibold tracking-[0.08em] text-musgo uppercase">
            <tr>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Pedido
              </th>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Cliente
              </th>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Etapa
              </th>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Pagamento
              </th>
              <th scope="col" className="px-5 py-3.5 font-semibold">
                Envio
              </th>
              <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                Itens
              </th>
              <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                Total
              </th>
              <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr
                key={o.id}
                className="border-b border-linho/70 last:border-0 hover:bg-leite/60"
              >
                <td className="px-5 py-3">
                  <Link href={`/dashboard/pedidos/${o.id}`} className="block">
                    <span className="block font-semibold text-noite-900 hover:underline">
                      #{o.number}
                    </span>
                    <span className="block text-[12px] whitespace-nowrap text-musgo tabular-nums">
                      {formatDateTime(new Date(o.createdAt))}
                    </span>
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <Link
                    href={`/dashboard/clientes/${encodeURIComponent(o.customer.email)}`}
                    className="block"
                  >
                    <span className="block font-medium text-noite-900 hover:underline">
                      {o.customer.name}
                      {o.giftWrap && (
                        <span
                          title="Embalagem de Natal"
                          className="ml-2 rounded-full bg-rubor/10 px-2 py-0.5 text-[11px] font-semibold text-rubor"
                        >
                          🎁 Natal
                        </span>
                      )}
                    </span>
                    <span className="block text-[12px] text-musgo">
                      {o.customer.email}
                      {o.city && ` · ${o.city}/${o.state}`}
                    </span>
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <FulfillmentBadge stage={o.stage} />
                    <HiddenBadge hiddenAt={o.hiddenAt} />
                  </span>
                </td>
                <td className="px-5 py-3 text-[13px]">
                  {o.payment ? (
                    <>
                      <span className="block text-noite-900">
                        {PAYMENT_METHOD_LABEL[o.payment.method] ??
                          o.payment.method}
                        {o.payment.method === "credit_card" &&
                          o.payment.installments > 1 &&
                          ` ${o.payment.installments}x`}
                      </span>
                      <span
                        className={cn(
                          "block text-[12px] font-medium",
                          PAYMENT_STATUS[o.payment.status]?.tone,
                        )}
                      >
                        {PAYMENT_STATUS[o.payment.status]?.label ??
                          o.payment.status}
                      </span>
                    </>
                  ) : (
                    <span className="text-musgo">Não iniciado</span>
                  )}
                </td>
                <td className="px-5 py-3 text-[13px]">
                  {o.shipment ? (
                    <>
                      <span className="block text-noite-900">
                        {shipmentStatusLabel(o.shipment.status)}
                      </span>
                      {o.shipment.trackingNumber && (
                        <span className="block font-mono text-[12px] text-musgo">
                          {o.shipment.trackingNumber}
                        </span>
                      )}
                    </>
                  ) : o.status === "pago" && !o.deliveredAt && !o.hiddenAt ? (
                    <span className="inline-flex items-center gap-1 font-medium text-rubor">
                      <Truck className="size-3.5" aria-hidden /> A enviar
                    </span>
                  ) : (
                    <span className="text-musgo">—</span>
                  )}
                </td>
                <td className="px-5 py-3 text-right tabular-nums">
                  {o.itemCount}
                </td>
                <td className="px-5 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                  {formatBRL(o.total)}
                </td>
                <td className="px-5 py-3 text-right">
                  <QueueButtons
                    orderId={o.id}
                    orderNumber={o.number}
                    status={o.status}
                    deliveredAt={o.deliveredAt}
                    hiddenAt={o.hiddenAt}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
