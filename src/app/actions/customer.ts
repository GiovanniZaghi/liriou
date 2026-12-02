'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { deleteCustomerToken, getCustomerToken, setCustomerToken } from '@/lib/api/customer'
import { ApiError, apiFetch } from '@/lib/api/http'
import type { CustomerLoginResponse } from '@/lib/api/types'

export type CustomerLoginState = { error?: string; fields?: Record<string, string>; cpf?: string; email?: string }

/** Login simples da área da cliente: CPF + e-mail usados na compra. */
export async function customerLoginAction(_prev: CustomerLoginState, fd: FormData): Promise<CustomerLoginState> {
  const cpf = String(fd.get('cpf') ?? '').trim()
  const email = String(fd.get('email') ?? '').trim()

  try {
    const { accessToken, expiresAt } = await apiFetch<CustomerLoginResponse>('/customer/auth/login', {
      method: 'POST',
      body: { cpf, email },
      cache: 'no-store',
    })
    await setCustomerToken(accessToken, new Date(expiresAt))
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 429) return { cpf, email, error: 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.' }
      if (err.status === 400) return { cpf, email, fields: err.fields, error: err.fields ? undefined : err.message }
      if (err.status === 401) return { cpf, email, error: err.message }
    }
    console.error('[cliente] falha no login', err)
    return { cpf, email, error: 'Não foi possível entrar agora. Tente de novo em instantes.' }
  }

  redirect('/meus-pedidos')
}

export async function customerLogoutAction() {
  await deleteCustomerToken()
  redirect('/meus-pedidos')
}

export type ReviewState = { ok?: boolean; error?: string; fields?: Record<string, string> }

/** Avaliação do pedido entregue (vai para aprovação da loja). */
export async function submitReviewAction(_prev: ReviewState, fd: FormData): Promise<ReviewState> {
  const token = await getCustomerToken()
  if (!token) return { error: 'Sua sessão expirou. Entre de novo para avaliar.' }

  const orderNumber = Number(fd.get('orderNumber'))
  const rating = Number(fd.get('rating'))
  const comment = String(fd.get('comment') ?? '').trim()
  if (!Number.isInteger(orderNumber) || orderNumber <= 0) return { error: 'Pedido inválido.' }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { fields: { rating: 'Escolha de 1 a 5 estrelas.' } }

  try {
    await apiFetch(`/customer/orders/${orderNumber}/review`, {
      method: 'POST',
      token,
      body: { rating, comment: comment || null },
      cache: 'no-store',
    })
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) return { error: 'Sua sessão expirou. Entre de novo para avaliar.' }
      return { error: err.fields ? undefined : err.message, fields: err.fields }
    }
    console.error('[cliente] falha ao avaliar', err)
    return { error: 'Não foi possível enviar agora. Tente de novo em instantes.' }
  }

  revalidatePath('/meus-pedidos')
  return { ok: true }
}
