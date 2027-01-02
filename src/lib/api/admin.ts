import 'server-only'

import { redirect, unstable_rethrow } from 'next/navigation'
import { getSessionToken } from '@/lib/session'
import { ApiError, apiFetch, toQuery, type ApiInit } from './http'
import type {
  AdminCoupon,
  AdminProduct,
  AdminReview,
  CouponPayload,
  IntegrationApiKey,
  IntegrationOverview,
  InventorySummary,
  WebhookDelivery,
  WebhookDeliveryStatus,
  KitComponentInput,
  KitComposition,
  ListingPayload,
  ProductGroup,
  AdminOrderDetail,
  AdminOrderRow,
  CustomerDetail,
  CustomerFilters,
  CustomerRow,
  JourneyFunnel,
  OrderFilters,
  OrderItemsEdit,
  OrderProductOption,
  OrdersSummary,
  Lead,
  LeadFilters,
  LeadStats,
  Paginated,
  ProductFilters,
  ProductPayload,
  ReviewStatus,
  ShipmentInfo,
  StockMovement,
  StockMovementType,
} from './types'

export const LEADS_PAGE_SIZE = 50

/** Chamada autenticada do dashboard: token do cookie httpOnly; sessão inválida → volta ao login. */
async function adminFetch<T>(path: string, init: ApiInit = {}): Promise<T> {
  const token = await getSessionToken()
  if (!token) redirect('/dashboard/login')
  try {
    return await apiFetch<T>(path, { cache: 'no-store', ...init, token })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect('/dashboard/login?expirou=1')
    throw err
  }
}

export function listLeads({ q, pain, page = 1 }: LeadFilters) {
  return adminFetch<Paginated<Lead>>(`/admin/leads${toQuery({ q, pain, page, pageSize: LEADS_PAGE_SIZE })}`)
}

export function getLeadStats() {
  return adminFetch<LeadStats>('/admin/leads/stats')
}

// ─── Estoque ──────────────────────────────────────────────────────────────────

export const PRODUCTS_PAGE_SIZE = 25

export function listProducts({ q, category, status, lowStock, page = 1 }: ProductFilters) {
  const isActive = status === 'ativo' ? true : status === 'oculto' ? false : undefined
  return adminFetch<Paginated<AdminProduct>>(
    `/admin/products${toQuery({ q, category, isActive, lowStock: lowStock || undefined, page, pageSize: PRODUCTS_PAGE_SIZE })}`,
  )
}

export const getInventorySummary = () => adminFetch<InventorySummary>('/admin/products/summary')

export const getProduct = (id: string) => adminFetch<AdminProduct>(`/admin/products/${id}`)

export const listStockMovements = (id: string, page = 1) =>
  adminFetch<Paginated<StockMovement>>(`/admin/products/${id}/stock-movements${toQuery({ page, pageSize: 20 })}`)

export const createProduct = (body: ProductPayload) =>
  adminFetch<AdminProduct>('/admin/products', { method: 'POST', body })

export const updateProduct = (id: string, body: Partial<ProductPayload>) =>
  adminFetch<AdminProduct>(`/admin/products/${id}`, { method: 'PATCH', body })

/** Copia o anúncio: cria um produto novo igual (oculto, estoque 0) */
export const duplicateProduct = (id: string) =>
  adminFetch<AdminProduct>(`/admin/products/${id}/duplicate`, { method: 'POST' })

export const deleteProduct = (id: string) => adminFetch<void>(`/admin/products/${id}`, { method: 'DELETE' })

/** Estoque com o ERP (Synk): painel fica só leitura. Se a API não responder, não bloqueia a tela. */
export async function isStockManagedExternally(): Promise<boolean> {
  try {
    return (await adminFetch<{ stockManagedExternally: boolean }>('/admin/integration/settings')).stockManagedExternally
  } catch (err) {
    unstable_rethrow(err)
    console.error('[integração]', err)
    return false
  }
}

export const registerStockMovement = (id: string, body: { type: StockMovementType; quantity: number; reason?: string }) =>
  adminFetch<{ product: AdminProduct; movement: StockMovement }>(`/admin/products/${id}/stock-movements`, {
    method: 'POST',
    body,
  })

/** Foto enviada pelo dashboard; `url` é o link público que vai no produto. */
export const uploadImage = (file: File) => {
  const body = new FormData()
  body.append('file', file)
  return adminFetch<{ id: string; url: string }>('/admin/images', { method: 'POST', body })
}

/** CSV bruto (repassado como download pelo route handler /dashboard/export). */
export async function exportLeadsCsv({ q, pain }: LeadFilters): Promise<Response> {
  const token = await getSessionToken()
  const base = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '')
  return fetch(`${base}/admin/leads/export${toQuery({ q, pain })}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
}

// ─── Clientes ─────────────────────────────────────────────────────────────────

export const CUSTOMERS_PAGE_SIZE = 30

export const getJourneyFunnel = () => adminFetch<JourneyFunnel>('/admin/customers/funnel')

export const listCustomers = ({ q, segment, page = 1 }: CustomerFilters) =>
  adminFetch<Paginated<CustomerRow>>(`/admin/customers${toQuery({ q, segment, page, pageSize: CUSTOMERS_PAGE_SIZE })}`)

export const getCustomer = (email: string) => adminFetch<CustomerDetail>(`/admin/customers/detail${toQuery({ email })}`)

// ─── Pedidos ──────────────────────────────────────────────────────────────────

export const ORDERS_PAGE_SIZE = 30

export const getOrdersSummary = () => adminFetch<OrdersSummary>('/admin/orders/summary')

export const listOrders = ({ q, status, toShip, hidden, page = 1 }: OrderFilters) =>
  adminFetch<Paginated<AdminOrderRow>>(
    `/admin/orders${toQuery({ q, status, toShip: toShip || undefined, hidden: hidden || undefined, page, pageSize: ORDERS_PAGE_SIZE })}`,
  )

export const getOrder = (id: string) => adminFetch<AdminOrderDetail>(`/admin/orders/${id}`)

/** Check "Entregue / Recebido pela cliente" (oculta da fila) */
export const markOrderDelivered = (id: string) => adminFetch<void>(`/admin/orders/${id}/delivered`, { method: 'POST' })

/** Ocultar da fila (ex.: pedido de teste), sem marcar como entregue */
/** Cancela e devolve o estoque reservado/baixado */
export const cancelOrder = (id: string, reason?: string) =>
  adminFetch<void>(`/admin/orders/${id}/cancel`, { method: 'POST', body: { reason } })

export const hideOrder = (id: string) => adminFetch<void>(`/admin/orders/${id}/hidden`, { method: 'POST' })

/** Desocultar: volta para a fila ativa (desfaz oculto e entregue) */
export const unhideOrder = (id: string) => adminFetch<void>(`/admin/orders/${id}/hidden`, { method: 'DELETE' })

/** Troca de itens com recálculo do valor. dryRun = só a prévia. */
export const replaceOrderItems = (id: string, items: { lineKey?: string; productId: string; quantity: number }[], dryRun: boolean) =>
  adminFetch<OrderItemsEdit>(`/admin/orders/${id}/items`, { method: 'PUT', body: { items, dryRun } })

/** Produtos para o seletor da edição (todo o estoque, ativos primeiro) */
export async function listOrderProductOptions(): Promise<OrderProductOption[]> {
  const res = await adminFetch<Paginated<AdminProduct>>(`/admin/products${toQuery({ page: 1, pageSize: 100 })}`)
  return res.data
    .map(({ id, name, sku, price, imageUrl, colorName, colorHex, stock, isActive }) => ({
      id, name, sku, price, imageUrl, colorName, colorHex, stock, isActive,
    }))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name, 'pt-BR'))
}

// ─── Envios (Frenet) ──────────────────────────────────────────────────────────

export const getShipment = (orderId: string) => adminFetch<ShipmentInfo>(`/admin/orders/${orderId}/shipment`)

export const createShipment = (orderId: string) =>
  adminFetch<ShipmentInfo>(`/admin/orders/${orderId}/shipment`, { method: 'POST' })

export const refreshShipmentLabel = (orderId: string) =>
  adminFetch<ShipmentInfo>(`/admin/orders/${orderId}/shipment/refresh`, { method: 'POST' })

// ─── Cupons ───────────────────────────────────────────────────────────────────

export const COUPONS_PAGE_SIZE = 30

export const listCoupons = ({ q, page = 1 }: { q?: string; page?: number }) =>
  adminFetch<Paginated<AdminCoupon>>(`/admin/coupons${toQuery({ q, page, pageSize: COUPONS_PAGE_SIZE })}`)

export const getCoupon = (id: string) => adminFetch<AdminCoupon>(`/admin/coupons/${id}`)

export const createCoupon = (body: CouponPayload) => adminFetch<AdminCoupon>('/admin/coupons', { method: 'POST', body })

export const updateCoupon = (id: string, body: Partial<CouponPayload>) =>
  adminFetch<AdminCoupon>(`/admin/coupons/${id}`, { method: 'PATCH', body })

export const deleteCoupon = (id: string) => adminFetch<void>(`/admin/coupons/${id}`, { method: 'DELETE' })

// ─── Avaliações ───────────────────────────────────────────────────────────────

export const REVIEWS_PAGE_SIZE = 30

export const listReviews = ({ status, page = 1 }: { status?: ReviewStatus; page?: number }) =>
  adminFetch<Paginated<AdminReview> & { counts: Record<ReviewStatus, number> }>(
    `/admin/reviews${toQuery({ status, page, pageSize: REVIEWS_PAGE_SIZE })}`,
  )

/** Aprovar (aparece no anúncio do produto) ou recusar (fica só no painel) */
export const moderateReview = (id: string, status: Exclude<ReviewStatus, 'pendente'>) =>
  adminFetch<void>(`/admin/reviews/${id}`, { method: 'PATCH', body: { status } })

// ─── Modelos (cores agrupadas) e itens dos kits ──────────────────────────────

/** Todo o estoque (até 100 produtos) para os seletores de modelo e kit */
export async function listAllProducts(): Promise<AdminProduct[]> {
  const res = await adminFetch<Paginated<AdminProduct>>(`/admin/products${toQuery({ page: 1, pageSize: 100 })}`)
  return res.data
}

export const listProductGroups = async () => (await adminFetch<{ data: ProductGroup[] }>('/admin/product-groups')).data

export const saveProductGroup = (id: string | null, body: { name: string; productIds: string[] }) =>
  adminFetch<ProductGroup>(id ? `/admin/product-groups/${id}` : '/admin/product-groups', { method: id ? 'PUT' : 'POST', body })

export const deleteProductGroup = (id: string) => adminFetch<void>(`/admin/product-groups/${id}`, { method: 'DELETE' })

export const getKitComposition = (kitId: string) => adminFetch<KitComposition>(`/admin/products/${kitId}/kit`)

export const saveKitComposition = (kitId: string, components: KitComponentInput[]) =>
  adminFetch<KitComposition>(`/admin/products/${kitId}/kit`, { method: 'PUT', body: { components } })

// ─── Integrações (Synk) ───────────────────────────────────────────────────────

export const getIntegrationOverview = (status?: WebhookDeliveryStatus) =>
  adminFetch<IntegrationOverview>(`/admin/integration${toQuery({ status })}`)

/** `secret` (a chave em texto) só vem nesta resposta */
export const createIntegrationKey = (name: string) =>
  adminFetch<IntegrationApiKey & { secret: string }>('/admin/integration/keys', { method: 'POST', body: { name } })

export const revokeIntegrationKey = (id: string) =>
  adminFetch<IntegrationApiKey>(`/admin/integration/keys/${id}`, { method: 'DELETE' })

export const resendWebhookDelivery = (id: string) =>
  adminFetch<WebhookDelivery>(`/admin/integration/deliveries/${id}/resend`, { method: 'POST' })

export const setStockManagedExternally = (stockManagedExternally: boolean) =>
  adminFetch<unknown>('/admin/integration/settings', { method: 'PUT', body: { stockManagedExternally } })

/** Salva o anúncio inteiro (id = null cria): dados do anúncio em todas as cores + cores novas/juntadas/ordem */
export const saveModelListing = (id: string | null, body: ListingPayload) =>
  adminFetch<ProductGroup>(id ? `/admin/product-groups/${id}/listing` : '/admin/product-groups/listing', {
    method: id ? 'PUT' : 'POST',
    body,
  })
