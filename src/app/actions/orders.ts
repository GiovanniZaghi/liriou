'use server'

import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { cancelOrder, hideOrder, markOrderDelivered, replaceOrderItems, unhideOrder } from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'
import type { OrderItemsEdit } from '@/lib/api/types'

export type OrderActionResult = { ok: boolean; error?: string }

const UUID_RE = /^[0-9a-f-]{36}$/i

function failure(err: unknown, fallback: string) {
  unstable_rethrow(err)
  return { ok: false as const, error: err instanceof ApiError ? err.message : fallback }
}

function revalidateOrder(orderId: string) {
  revalidatePath('/dashboard/pedidos')
  revalidatePath(`/dashboard/pedidos/${orderId}`)
}

/** Check "Entregue / Recebido pela cliente": sai da fila principal (vai para Ocultos). */
export async function markOrderDeliveredAction(orderId: string): Promise<OrderActionResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, error: 'Pedido inválido.' }
  try {
    await markOrderDelivered(orderId)
  } catch (err) {
    return failure(err, 'Não foi possível marcar como entregue.')
  }
  revalidateOrder(orderId)
  return { ok: true }
}

/** Botão "Cancelar pedido": devolve o estoque; o motivo é opcional (até 300 caracteres). */
export async function cancelOrderAction(orderId: string, reason: string): Promise<OrderActionResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, error: 'Pedido inválido.' }
  const clean = reason.trim().slice(0, 300)
  try {
    await cancelOrder(orderId, clean || undefined)
  } catch (err) {
    return failure(err, 'Não foi possível cancelar o pedido.')
  }
  revalidateOrder(orderId)
  revalidatePath('/dashboard/estoque', 'layout')
  return { ok: true }
}

/** Ocultar (ex.: pedido de teste) ou desocultar (volta para a fila ativa). */
export async function setOrderHiddenAction(orderId: string, hidden: boolean): Promise<OrderActionResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, error: 'Pedido inválido.' }
  try {
    if (hidden) await hideOrder(orderId)
    else await unhideOrder(orderId)
  } catch (err) {
    return failure(err, 'Não foi possível atualizar o pedido.')
  }
  revalidateOrder(orderId)
  return { ok: true }
}

export type EditItemsResult = { ok: true; edit: OrderItemsEdit } | { ok: false; error: string }

/** Troca de cor/produto/quantidade. dryRun = só calcula a prévia do novo valor. */
export async function editOrderItemsAction(
  orderId: string,
  items: { lineKey?: string; productId: string; quantity: number }[],
  dryRun: boolean,
): Promise<EditItemsResult> {
  if (!UUID_RE.test(orderId)) return { ok: false, error: 'Pedido inválido.' }
  const clean = items
    .filter((i) => UUID_RE.test(i.productId) && Number.isInteger(i.quantity) && (!i.lineKey || /^[0-9a-f:-]{36,120}$/i.test(i.lineKey)))
    .map((i) => ({ productId: i.productId, quantity: i.quantity, ...(i.lineKey ? { lineKey: i.lineKey } : {}) }))
  if (clean.length === 0 || clean.length !== items.length) return { ok: false, error: 'Revise os itens do pedido.' }
  try {
    const edit = await replaceOrderItems(orderId, clean, dryRun)
    if (!dryRun) revalidateOrder(orderId)
    return { ok: true, edit }
  } catch (err) {
    return failure(err, 'Não foi possível alterar os itens.')
  }
}
