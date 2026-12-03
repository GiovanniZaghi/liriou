'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { deleteProductGroup, saveKitComposition, saveProductGroup } from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'
import type { KitComponentInput } from '@/lib/api/types'

export type StructureResult = { ok: true; id?: string } | { ok: false; error: string; fields?: Record<string, string> }

const UUID_RE = /^[0-9a-f-]{36}$/i

/** Vitrine (cards por modelo, kits) e telas do estoque mostram a mudança na hora. */
function refreshCatalog() {
  updateTag('catalog')
  revalidatePath('/dashboard/estoque', 'layout')
}

function failure(err: unknown, fallback: string): StructureResult {
  unstable_rethrow(err)
  if (err instanceof ApiError) return { ok: false, error: Object.values(err.fields ?? {})[0] ?? err.message, fields: err.fields }
  return { ok: false, error: fallback }
}

/** Cria (id = null) ou edita um modelo: nome + cores (produtos). */
export async function saveGroupAction(id: string | null, name: string, productIds: string[]): Promise<StructureResult> {
  if ((id && !UUID_RE.test(id)) || productIds.some((p) => !UUID_RE.test(p))) return { ok: false, error: 'Dados inválidos.' }
  if (!name.trim()) return { ok: false, error: 'Dê um nome ao modelo.', fields: { name: 'Dê um nome ao modelo' } }
  if (productIds.length === 0) return { ok: false, error: 'Marque pelo menos uma cor.' }
  try {
    const group = await saveProductGroup(id, { name: name.trim(), productIds })
    refreshCatalog()
    return { ok: true, id: group.id }
  } catch (err) {
    return failure(err, 'Não foi possível salvar o modelo.')
  }
}

/** Apaga o modelo: as cores voltam a aparecer como produtos separados na vitrine. */
export async function deleteGroupAction(id: string): Promise<StructureResult> {
  if (!UUID_RE.test(id)) return { ok: false, error: 'Modelo inválido.' }
  try {
    await deleteProductGroup(id)
    refreshCatalog()
    return { ok: true }
  } catch (err) {
    return failure(err, 'Não foi possível apagar o modelo.')
  }
}

/** Itens do kit: peças fixas e partes em que a cliente escolhe a cor. */
export async function saveKitAction(kitId: string, components: KitComponentInput[]): Promise<StructureResult> {
  if (!UUID_RE.test(kitId)) return { ok: false, error: 'Kit inválido.' }
  const clean = components.map((c) => ({
    ...(c.id && UUID_RE.test(c.id) ? { id: c.id } : {}),
    quantity: Math.trunc(Number(c.quantity)),
    productId: c.productId && UUID_RE.test(c.productId) ? c.productId : null,
    groupId: c.groupId && UUID_RE.test(c.groupId) ? c.groupId : null,
  }))
  if (clean.some((c) => !c.productId && !c.groupId)) return { ok: false, error: 'Escolha o produto ou o modelo de cada item.' }
  try {
    await saveKitComposition(kitId, clean)
    refreshCatalog()
    return { ok: true }
  } catch (err) {
    return failure(err, 'Não foi possível salvar os itens do kit.')
  }
}
