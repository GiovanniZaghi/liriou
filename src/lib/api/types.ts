/** Contratos da API (liriou-nest). Valores monetários em reais. Datas em ISO 8601. */

export type ProductCategory = 'scrunchie' | 'touca' | 'kit' | 'acessorio'

export interface KitDetails {
  tag: string
  contents: string
  perks: string[]
  note: string
}

/** Peça ou cor como a vitrine mostra */
export interface CatalogSwatch {
  id: string
  name: string
  colorName: string | null
  colorHex: string | null
  image: string
  inStock: boolean
}

/** Parte do kit: peça fixa ou "a cliente escolhe a cor" de um modelo */
export type CatalogKitComponent =
  | { id: string; quantity: number; kind: 'fixed'; product: CatalogSwatch }
  | { id: string; quantity: number; kind: 'choice'; group: { slug: string; name: string }; options: CatalogSwatch[] }

/** Kit na vitrine: textos de apoio + o que vem dentro (vazio em kits sem itens cadastrados) */
export type CatalogKit = KitDetails & { components: CatalogKitComponent[] }

/** Cor escolhida para uma unidade de uma parte do kit */
export interface KitSelection {
  componentId: string
  productId: string
}

/** Peça dentro de um kit (sacola/pedido) */
export interface KitContentLine {
  productId?: string
  name: string
  colorName: string | null
  colorHex: string | null
  image?: string
  quantity: number
  /** true = cor escolhida pela cliente */
  chosen: boolean
}

export interface CatalogProduct {
  id: string
  slug: string
  name: string
  description: string
  category: ProductCategory
  price: number
  /** Preço "De" (riscado). null = sem promoção */
  compareAtPrice: number | null
  colorName: string | null
  colorHex: string | null
  badge: string | null
  image: string
  hoverImage: string
  gallery: string[]
  /** Modelo que junta as cores num card só (null = produto solto) */
  group: { slug: string; name: string } | null
  kit: CatalogKit | null
  inStock: boolean
  /** ISO; ausente em respostas de versões antigas da API */
  createdAt?: string
}

/** Opção de frete cotada na Frenet para um CEP */
export interface ShippingQuoteOption {
  serviceCode: string
  carrier: string
  service: string
  /** "Correios · SEDEX" */
  label: string
  /** Preço para a cliente (0 quando a sacola tem frete grátis) */
  price: number
  originalPrice: number
  /** Prazo em dias úteis */
  deliveryDays: number
}

export interface ShippingQuoteResult {
  cep: string
  freeShipping: boolean
  options: ShippingQuoteOption[]
}

export interface StoreSettings {
  freeShippingThreshold: number
  /** Parcelas sem juros no cartão */
  installments: number
  /** Desconto extra (%) no Pix à vista */
  pixDiscountPercent: number
}

export interface CartItem {
  /** Chave da linha (para alterar/remover). Item comum = id do produto */
  key: string
  productId: string
  slug: string
  name: string
  colorName: string | null
  image: string
  unitPrice: number
  quantity: number
  lineTotal: number
  /** false quando o estoque atual não cobre a quantidade */
  available: boolean
  /** Por que o item não pode seguir (ex.: cor do kit esgotou) */
  notice: string | null
  selections: KitSelection[]
  /** O que vem em 1 kit (null = item comum) */
  contents: KitContentLine[] | null
}

export interface Cart {
  id: string
  items: CartItem[]
  itemCount: number
  /** Embalagem de Natal */
  giftWrap: boolean
  coupon: {
    code: string
    /** Ex.: "10% OFF" ou "R$ 20,00 OFF" */
    label: string
    /** false = cupom na sacola, mas sem desconto agora (expirou, falta valor mínimo...) */
    applied: boolean
    notice: string | null
    minSubtotal: number
  } | null
  shippingOptionId: string | null
  /** Frete escolhido (cotado para `cep`) */
  shipping: (ShippingQuoteOption & { cep: string }) | null
  totals: {
    subtotal: number
    discount: number
    /** null = frete ainda não escolhido */
    shipping: number | null
    total: number
    freeShipping: boolean
    missingForFreeShipping: number
  }
  updatedAt: string
}

export interface Paginated<T> {
  data: T[]
  meta: { total: number; page: number; pageSize: number; totalPages: number }
}

export interface Lead {
  id: string
  name: string
  email: string
  /** Só dígitos, com DDD */
  whatsapp: string
  pain: string | null
  utm: Record<string, string> | null
  consentAt: string
  createdAt: string
}

export interface LeadFilters {
  q?: string
  /** valor de PAIN_OPTIONS, ou 'none' para "não respondeu" */
  pain?: string
  page?: number
}

export interface LeadStats {
  total: number
  today: number
  last7: number
  withPain: number
  daily: { day: string; count: number }[]
  byPain: { pain: string | null; count: number }[]
}

/** Produto completo, visão do estoque (dashboard). */
export interface AdminProduct {
  id: string
  slug: string
  sku: string
  name: string
  description: string
  category: ProductCategory
  price: number
  /** Preço "De" (riscado). null = sem promoção */
  compareAtPrice: number | null
  colorName: string | null
  colorHex: string | null
  badge: string | null
  imageUrl: string
  hoverImageUrl: string | null
  gallery: string[]
  kit: KitDetails | null
  /** Em mãos (físico) */
  stock: number
  /** Separado para pedidos aguardando pagamento */
  reserved: number
  /** Vendável = em mãos − reservado */
  available: number
  minStock: number
  isLowStock: boolean
  /** true = visível na vitrine */
  isActive: boolean
  sortOrder: number
  /** Medidas de envio (frete Frenet) */
  weightGrams: number
  lengthCm: number
  widthCm: number
  heightCm: number
  createdAt: string
  updatedAt: string
}

/** Corpo de criação/edição (POST/PATCH /admin/products) */
export interface ProductPayload {
  slug: string
  sku: string
  name: string
  description: string
  category: ProductCategory
  price: number
  /** Preço "De" (riscado). null = sem promoção */
  compareAtPrice: number | null
  colorName: string | null
  colorHex: string | null
  badge: string | null
  imageUrl: string
  hoverImageUrl: string | null
  gallery: string[]
  kit: KitDetails | null
  minStock: number
  isActive: boolean
  sortOrder: number
  weightGrams: number
  lengthCm: number
  widthCm: number
  heightCm: number
  initialStock?: number
}

export interface ProductFilters {
  q?: string
  category?: ProductCategory
  /** 'ativo' = na vitrine, 'oculto' = fora da vitrine */
  status?: 'ativo' | 'oculto'
  lowStock?: boolean
  page?: number
}

/** Lançamentos manuais do painel */
export type StockMovementType = 'entrada' | 'saida'
/** Todos os tipos do histórico (os demais vêm dos pedidos e do ERP) */
export type StockMovementKind = StockMovementType | 'reserva' | 'liberacao' | 'venda' | 'devolucao' | 'ajuste'

export interface StockMovement {
  id: string
  productId: string
  type: StockMovementKind
  quantity: number
  balanceAfter: number
  reason: string | null
  createdBy: string | null
  /** Pedido que gerou o movimento (reserva, venda, devolução) */
  orderId: string | null
  createdAt: string
}

export interface InventorySummary {
  totalProducts: number
  activeProducts: number
  lowStock: number
  outOfStock: number
  unitsInStock: number
  inventoryValue: number
}

export interface LoginResponse {
  accessToken: string
  expiresAt: string
  admin: { id: string; name: string; email: string }
}

// ─── Checkout ─────────────────────────────────────────────────────────────────

export interface CheckoutCustomer {
  name: string
  email: string
  cpf: string
  phone: string
  /** Aniversário (opcional), DD/MM/AAAA como a cliente digitou */
  birthDate?: string
}

export interface CheckoutAddress {
  cep: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
  recipient: string
}

export type OrderStatus = 'aguardando_pagamento' | 'pago' | 'cancelado'

export interface Order {
  id: string
  number: number
  status: OrderStatus
  customer: { name: string; email: string; cpf: string; phone: string }
  shippingAddress: Omit<CheckoutAddress, 'complement'> & { complement: string | null }
  shippingOption: { id: string; label: string }
  couponCode: string | null
  giftWrap: boolean
  items: {
    lineKey: string
    productId: string
    name: string
    kitContents: KitContentLine[] | null
    image: string
    unitPrice: number
    quantity: number
    lineTotal: number
  }[]
  itemCount: number
  totals: { subtotal: number; discount: number; shipping: number; total: number }
  createdAt: string
}

// ─── Envio (Frenet) ───────────────────────────────────────────────────────────

export interface TrackingEvent {
  /** dd/MM/yyyy HH:mm */
  at: string
  description: string
  location: string
  type: string
}

export interface ShipmentInfo {
  orderId: string
  orderNumber: number
  shipping: {
    label: string
    carrier: string | null
    service: string | null
    deliveryDays: number | null
    /** O que a cliente pagou */
    charged: number
    /** Custo cotado na transportadora */
    quoted: number | null
  }
  /** Token de parceiro Frenet configurado na API */
  labelsEnabled: boolean
  canCreate: boolean
  blockedReason: string | null
  shipment: {
    id: string
    providerId: string
    status: string
    trackingNumber: string | null
    trackingUrl: string | null
    labelUrl: string | null
    declarationUrl: string | null
    lastEvent: TrackingEvent | null
    createdAt: string
    updatedAt: string
  } | null
}

// ─── Pagamento (Mercado Pago) ─────────────────────────────────────────────────

export type PaymentMethod = 'pix' | 'credit_card' | 'boleto'
export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'refunded'

export interface Payment {
  id: string
  orderId: string
  orderStatus: OrderStatus
  method: PaymentMethod
  status: PaymentStatus
  /** Motivo do gateway (ex.: rejected_by_issuer, waiting_transfer) */
  statusDetail: string
  amount: number
  installments: number
  pix: { qrCode: string; qrCodeBase64: string | null; ticketUrl: string | null } | null
  boleto: { ticketUrl: string; digitableLine: string | null } | null
  expiresAt: string | null
  createdAt: string
}

export interface StartPaymentInput {
  method: PaymentMethod
  card?: { token: string; brand: string; installments: number }
}

// ─── Acompanhamento de clientes (dashboard) ───────────────────────────────────

/** Até onde a cliente chegou: sacola → identificação → entrega/revisão → pedido */
export type CheckoutStage = 'cart' | 'identified' | 'delivery' | 'ordered'

// ─── Clientes (dashboard): uma por e-mail ─────────────────────────────────────

export type CustomerSegment = 'buyers' | 'not_bought' | 'birthday_month'

export interface CustomerRow {
  email: string
  name: string
  phone: string
  /** AAAA-MM-DD, quando a cliente informou */
  birthDate: string | null
  city: string | null
  state: string | null
  /** Pedidos não cancelados */
  ordersCount: number
  paidOrdersCount: number
  /** Soma dos pedidos pagos */
  totalSpent: number
  lastOrderAt: string | null
  /** Sacolas com itens que não viraram pedido */
  openCartsCount: number
  openCartsValue: number
  firstSeenAt: string
  lastActivityAt: string
}

export interface CustomerDetail extends CustomerRow {
  cpf: string | null
  address: Order['shippingAddress'] | null
  orders: { id: string; number: number; status: OrderStatus; itemCount: number; total: number; shipmentStatus: string | null; createdAt: string }[]
  openCarts: {
    cartId: string
    stage: CheckoutStage
    itemCount: number
    value: number
    items: { name: string; quantity: number; image: string }[]
    lastActivityAt: string
  }[]
}

export interface CustomerFilters {
  q?: string
  segment?: CustomerSegment
  page?: number
}

// ─── Pedidos (dashboard) ──────────────────────────────────────────────────────

export interface AdminOrderRow {
  id: string
  number: number
  status: OrderStatus
  customer: { name: string; email: string; phone: string }
  city: string
  state: string
  itemCount: number
  total: number
  /** Embalagem de Natal */
  giftWrap: boolean
  /** Tentativa de pagamento mais recente */
  payment: { method: PaymentMethod; status: PaymentStatus; installments: number } | null
  shipment: { status: string; trackingNumber: string | null } | null
  /** Etapa que a cliente vê */
  stage: FulfillmentStage
  /** Entregue / recebido pela cliente (sai da fila) */
  deliveredAt: string | null
  /** Ocultado à mão (ex.: teste): sai da fila e dos indicadores */
  hiddenAt: string | null
  paidAt: string | null
  cancellation: { at: string; source: CancelSource; reason: string | null } | null
  /** Nota fiscal / envio informados pelo ERP (Synk) */
  erp: ErpFulfillment | null
  createdAt: string
}

/** pagamento = recusado/estornado no gateway; vencimento = não pago no prazo; painel = cancelado à mão */
export type CancelSource = 'pagamento' | 'vencimento' | 'painel'

export interface ErpFulfillment {
  invoice: { key: string; number?: string | null; series?: string | null; pdfUrl?: string | null; issuedAt?: string | null } | null
  shipment: { carrier?: string | null; trackingCode?: string | null; trackingUrl?: string | null; shippedAt?: string | null } | null
  deliveredAt: string | null
}

export interface AdminOrderDetail extends AdminOrderRow {
  customer: AdminOrderRow['customer'] & { cpf: string; birthDate: string | null }
  shippingAddress: Order['shippingAddress']
  shippingLabel: string
  couponCode: string | null
  items: {
    lineKey: string
    kitContents: KitContentLine[] | null
    productId: string
    name: string
    sku: string
    image: string
    unitPrice: number
    quantity: number
    lineTotal: number
    /** Cor do produto no estoque (o nome nem sempre traz a cor) */
    colorName: string | null
    colorHex: string | null
  }[]
  totals: { subtotal: number; discount: number; shipping: number; total: number }
  payments: { id: string; method: PaymentMethod; status: PaymentStatus; statusDetail: string; amount: number; installments: number; createdAt: string }[]
  /** Última troca de itens feita no dashboard */
  itemsEditedAt: string | null
  updatedAt: string
}

/** Resultado (ou prévia) da troca de itens de um pedido */
export interface OrderItemsEdit {
  saved: boolean
  items: Omit<AdminOrderDetail['items'][number], 'colorName' | 'colorHex'>[]
  totals: AdminOrderDetail['totals']
  previousTotal: number
  /** Positivo = cobrar da cliente; negativo = devolver */
  difference: number
}

/** Produto que pode entrar num pedido (seletor da edição) */
export interface OrderProductOption {
  id: string
  name: string
  sku: string
  price: number
  imageUrl: string
  colorName: string | null
  colorHex: string | null
  stock: number
  isActive: boolean
}

export interface OrdersSummary {
  total: number
  awaitingPayment: number
  paid: number
  cancelled: number
  /** Pagos sem etiqueta de envio */
  toShip: number
  paidValue: number
  awaitingValue: number
  today: number
  /** Na aba Ocultos (entregues + ocultados à mão) */
  hidden: number
}

export interface OrderFilters {
  q?: string
  status?: OrderStatus
  toShip?: boolean
  /** Aba Ocultos (entregues + ocultados à mão) */
  hidden?: boolean
  page?: number
}

export interface JourneyFunnel {
  cart: number
  identified: number
  delivery: number
  ordered: number
  orderedValue: number
  openValue: number
}

// ─── Cupons (dashboard) ───────────────────────────────────────────────────────

export type DiscountType = 'percent' | 'fixed'
export type CouponStatus = 'active' | 'inactive' | 'scheduled' | 'expired' | 'exhausted'

export interface AdminCoupon {
  id: string
  code: string
  description: string | null
  type: DiscountType
  /** percent: % · fixed: reais */
  value: number
  minSubtotal: number
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  usedCount: number
  isActive: boolean
  status: CouponStatus
  createdAt: string
  updatedAt: string
}

export interface CouponPayload {
  code: string
  description: string | null
  type: DiscountType
  value: number
  minSubtotal: number
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  isActive: boolean
}

// ─── Área da cliente ──────────────────────────────────────────────────────────

/** Recebido → Pago → Separando → Enviado → Entregue (ou Cancelado) */
export type FulfillmentStage = 'recebido' | 'pago' | 'separando' | 'enviado' | 'entregue' | 'cancelado'

export type ReviewStatus = 'pendente' | 'aprovada' | 'recusada'

export interface CustomerOrder {
  number: number
  status: OrderStatus
  stage: FulfillmentStage
  total: number
  items: {
    name: string
    quantity: number
    image: string
    colorName: string | null
    colorHex: string | null
    kitContents: KitContentLine[] | null
  }[]
  shipping: { label: string; pickup: boolean; deliveryDays: number | null }
  tracking: {
    number: string | null
    url: string | null
    lastEvent: { at: string; description: string; location: string } | null
    /** Transportadora informada pelo ERP */
    carrier?: string | null
  } | null
  /** Nota fiscal (vem do ERP) */
  invoice: { number: string | null; series: string | null; key: string; pdfUrl: string | null } | null
  giftWrap: boolean
  address: {
    cep: string
    street: string
    number: string
    complement: string | null
    district: string
    city: string
    state: string
    recipient: string
  }
  /** Avaliação enviada (só depois de Entregue) */
  review: { rating: number; comment: string | null; status: ReviewStatus; createdAt: string } | null
  deliveredAt: string | null
  createdAt: string
}

export interface CustomerOrdersResponse {
  firstName: string | null
  orders: CustomerOrder[]
}

export interface CustomerLoginResponse {
  accessToken: string
  expiresAt: string
  firstName: string
}

// ─── Avaliações ───────────────────────────────────────────────────────────────

export interface AdminReview {
  id: string
  orderId: string
  orderNumber: number
  customerName: string
  rating: number
  comment: string | null
  status: ReviewStatus
  products: { name: string; image: string }[]
  moderatedAt: string | null
  createdAt: string
}

export interface ProductReviews {
  average: number | null
  count: number
  reviews: { id: string; authorName: string; rating: number; comment: string | null; createdAt: string }[]
}

// ─── Modelos e kits (dashboard) ──────────────────────────────────────────────

/** Modelo: junta cores (produtos) num card só na vitrine */
export interface ProductGroup {
  id: string
  slug: string
  name: string
  /** Cores, na ordem do seletor */
  productIds: string[]
  updatedAt: string
}

/** Parte do kit no cadastro: productId (peça fixa) ou groupId (a cliente escolhe a cor) */
export interface KitComponentInput {
  id?: string
  quantity: number
  productId: string | null
  groupId: string | null
}

export interface KitComposition {
  kitId: string
  components: (KitComponentInput & { id: string })[]
}

// ─── Integrações (Synk) ───────────────────────────────────────────────────────

export interface IntegrationApiKey {
  id: string
  name: string
  /** Começo da chave (lir_live_xxxx) para reconhecer qual é */
  prefix: string
  permissions: string[]
  lastUsedAt: string | null
  revokedAt: string | null
  createdAt: string
}

export type WebhookDeliveryStatus = 'pending' | 'delivered' | 'failed'

export interface WebhookDelivery {
  id: string
  event: string
  subjectId: string | null
  status: WebhookDeliveryStatus
  attempts: number
  maxAttempts: number
  nextAttemptAt: string | null
  lastAttemptAt: string | null
  lastStatusCode: number | null
  lastError: string | null
  deliveredAt: string | null
  createdAt: string
}

export interface IntegrationOverview {
  stockManagedExternally: boolean
  /** INTEGRATION_ENCRYPTION_KEY definida no servidor (sem ela não dá para cadastrar webhook) */
  encryptionConfigured: boolean
  webhook: { url: string; updatedAt: string | null } | null
  counts: Record<WebhookDeliveryStatus, number>
  recent: WebhookDelivery[]
  keys: IntegrationApiKey[]
}

// ─── Anúncio com cores (modelo editado de uma vez) ────────────────────────────

export interface ListingVariantInput {
  /** Cor que já existe; sem id = cor nova */
  productId?: string
  colorName: string
  colorHex: string | null
  sku: string
  imageUrl: string
  hoverImageUrl: string | null
  gallery: string[]
  isActive: boolean
  /** Só em cor nova, com o estoque no painel */
  initialStock?: number
}

/** Dados do anúncio (valem para todas as cores) + as cores na ordem do seletor */
export interface ListingPayload {
  name: string
  description: string
  category: ProductCategory
  price: number
  compareAtPrice: number | null
  badge: string | null
  minStock: number
  weightGrams: number
  lengthCm: number
  widthCm: number
  heightCm: number
  variants: ListingVariantInput[]
}
