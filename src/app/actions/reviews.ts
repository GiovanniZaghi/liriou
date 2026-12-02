'use server'

import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { moderateReview } from '@/lib/api/admin'
import { ApiError } from '@/lib/api/http'

export type ReviewActionResult = { ok: boolean; error?: string }

const UUID_RE = /^[0-9a-f-]{36}$/i

/** Aprovar (vai para o anúncio do produto) ou recusar (fica só no painel). */
export async function moderateReviewAction(id: string, status: 'aprovada' | 'recusada'): Promise<ReviewActionResult> {
  if (!UUID_RE.test(id) || (status !== 'aprovada' && status !== 'recusada')) return { ok: false, error: 'Avaliação inválida.' }
  try {
    await moderateReview(id, status)
  } catch (err) {
    unstable_rethrow(err)
    return { ok: false, error: err instanceof ApiError ? err.message : 'Não foi possível atualizar a avaliação.' }
  }
  revalidatePath('/dashboard/avaliacoes')
  return { ok: true }
}
