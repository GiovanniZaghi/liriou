'use server'

import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import {
  createIntegrationKey,
  resendWebhookDelivery,
  revokeIntegrationKey,
  setStockManagedExternally,
} from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'

export type IntegrationActionResult = { ok: boolean; error?: string }
export type CreateKeyResult = { ok: true; secret: string; prefix: string } | { ok: false; error: string }

const UUID_RE = /^[0-9a-f-]{36}$/i
const PAGE = '/dashboard/configuracoes/integracoes'

function failure(err: unknown, fallback: string) {
  unstable_rethrow(err)
  return { ok: false as const, error: err instanceof ApiError ? err.message : fallback }
}

/** A chave volta uma única vez para mostrar na tela; não é guardada nem registrada em log. */
export async function createIntegrationKeyAction(name: string): Promise<CreateKeyResult> {
  const clean = name.trim()
  if (clean.length < 2 || clean.length > 80) return { ok: false, error: 'Dê um nome de 2 a 80 caracteres (ex.: Synk).' }
  try {
    const { secret, prefix } = await createIntegrationKey(clean)
    revalidatePath(PAGE)
    return { ok: true, secret, prefix }
  } catch (err) {
    return failure(err, 'Não foi possível gerar a chave.')
  }
}

export async function revokeIntegrationKeyAction(id: string): Promise<IntegrationActionResult> {
  if (!UUID_RE.test(id)) return { ok: false, error: 'Chave inválida.' }
  try {
    await revokeIntegrationKey(id)
  } catch (err) {
    return failure(err, 'Não foi possível revogar a chave.')
  }
  revalidatePath(PAGE)
  return { ok: true }
}

export async function resendDeliveryAction(id: string): Promise<IntegrationActionResult> {
  if (!UUID_RE.test(id)) return { ok: false, error: 'Envio inválido.' }
  try {
    await resendWebhookDelivery(id)
  } catch (err) {
    return failure(err, 'Não foi possível reenviar.')
  }
  revalidatePath(PAGE)
  return { ok: true }
}

export async function setStockManagedExternallyAction(value: boolean): Promise<IntegrationActionResult> {
  try {
    await setStockManagedExternally(value)
  } catch (err) {
    return failure(err, 'Não foi possível salvar.')
  }
  revalidatePath(PAGE)
  revalidatePath('/dashboard/estoque', 'layout')
  return { ok: true }
}
