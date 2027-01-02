'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import {
  deleteProductGroup,
  listAllProducts,
  listProductGroups,
  saveKitComposition,
  saveModelListing,
  updateProduct,
} from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'
import type { KitComponentInput, ListingPayload } from '@/lib/api/types'
import { reviewModel } from '@/lib/model-review'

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

/** Anúncio com cores: um salvamento para o anúncio inteiro (id = null cria um novo). */
export async function saveListingAction(id: string | null, payload: ListingPayload): Promise<StructureResult> {
  if (id && !UUID_RE.test(id)) return { ok: false, error: 'Anúncio inválido.' }
  if (payload.variants.some((v) => v.productId && !UUID_RE.test(v.productId))) return { ok: false, error: 'Dados inválidos.' }
  try {
    const group = await saveModelListing(id, payload)
    refreshCatalog()
    return { ok: true, id: group.id }
  } catch (err) {
    unstable_rethrow(err)
    if (err instanceof ApiError) {
      // Mensagem geral: a primeira do campo, com o número da cor quando for de uma cor ("variants.2.sku")
      const [key, msg] = Object.entries(err.fields ?? {})[0] ?? []
      const row = key?.match(/^variants\.(\d+)\./)
      return { ok: false, error: msg ? (row ? `Cor ${Number(row[1]) + 1}: ${msg}` : msg) : err.message, fields: err.fields }
    }
    return { ok: false, error: 'Não foi possível salvar o anúncio.' }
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

export type ReviewActionResult = { ok: true; changed: number } | { ok: false; error: string }

/** Refaz a conferência no servidor (com os dados de agora, não os da tela). */
async function loadReview(groupId: string) {
  const [groups, products] = await Promise.all([listProductGroups(), listAllProducts()])
  const group = groups.find((g) => g.id === groupId)
  return group ? reviewModel(group, products) : null
}

/** Padroniza o nome da cor ("lilas" → "Lilás") e o nome do anúncio ("<Modelo> <Cor>") de todas as cores do modelo. */
export async function standardizeModelAction(groupId: string): Promise<ReviewActionResult> {
  if (!UUID_RE.test(groupId)) return { ok: false, error: 'Modelo inválido.' }
  try {
    const review = await loadReview(groupId)
    if (!review) return { ok: false, error: 'Modelo não encontrado.' }
    for (const c of review.toStandardize) {
      await updateProduct(c.product.id, { colorName: c.standardColor, name: c.standardName ?? c.product.name })
    }
    if (review.toStandardize.length) refreshCatalog()
    return { ok: true, changed: review.toStandardize.length }
  } catch (err) {
    const f = failure(err, 'Não foi possível padronizar os nomes.')
    return { ok: false, error: f.ok ? '' : f.error }
  }
}

/** Liga na vitrine só as cores conferidas (foto própria, preço, estoque, cor sem repetição). */
export async function publishReadyColorsAction(groupId: string): Promise<ReviewActionResult> {
  if (!UUID_RE.test(groupId)) return { ok: false, error: 'Modelo inválido.' }
  try {
    const review = await loadReview(groupId)
    if (!review) return { ok: false, error: 'Modelo não encontrado.' }
    for (const c of review.toPublish) await updateProduct(c.product.id, { isActive: true })
    if (review.toPublish.length) refreshCatalog()
    return { ok: true, changed: review.toPublish.length }
  } catch (err) {
    const f = failure(err, 'Não foi possível publicar as cores.')
    return { ok: false, error: f.ok ? '' : f.error }
  }
}
