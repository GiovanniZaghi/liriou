import 'server-only'

import { cookies } from 'next/headers'
import { ApiError, apiFetch } from './http'
import type { CustomerOrdersResponse } from './types'

/*
 * Sessão da área da cliente: cookie httpOnly com o token emitido pela API
 * (login com CPF + e-mail da compra). Separado do cookie do dashboard.
 */

const CUSTOMER_COOKIE = 'liriou_cliente'

export async function setCustomerToken(token: string, expiresAt: Date) {
  const store = await cookies()
  store.set(CUSTOMER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

export async function getCustomerToken() {
  return (await cookies()).get(CUSTOMER_COOKIE)?.value
}

export async function deleteCustomerToken() {
  ;(await cookies()).delete(CUSTOMER_COOKIE)
}

/** Pedidos da cliente logada. null = sem sessão ou sessão vencida (mostra o login). */
export async function getCustomerOrders(): Promise<CustomerOrdersResponse | null> {
  const token = await getCustomerToken()
  if (!token) return null
  try {
    return await apiFetch<CustomerOrdersResponse>('/customer/orders', { token, cache: 'no-store' })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null
    throw err
  }
}
