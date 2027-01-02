'use client'

import { useState } from 'react'
import type { CatalogProduct } from '@/lib/api/types'
import { kitHasChoices, preferredVariant, variantLabel, type ProductFamily } from '@/lib/families'
import { ProductCardView } from './product-card-view'
import { useStore } from './store-provider'

/**
 * Card da vitrine ligado à sacola e ao modal de produto.
 * Modelo com várias cores = um card com seletor: foto, preço e "Adicionar" seguem a cor escolhida.
 */
export function ProductCard({
  family,
  initial,
  index,
  titleByColor = false,
}: {
  family: ProductFamily
  /** Cor mostrada primeiro (padrão: a primeira disponível) */
  initial?: CatalogProduct
  index: number
  /** Título = nome da cor escolhida ("Xodozinho Azul") em vez do nome do anúncio (vitrine: um card por cor) */
  titleByColor?: boolean
}) {
  const { openDialog, addToCart, settings } = useStore()
  const [selectedId, setSelectedId] = useState((initial ?? preferredVariant(family.variants)).id)
  const product = family.variants.find((v) => v.id === selectedId) ?? family.variants[0]
  const needsChoice = kitHasChoices(product)

  return (
    <ProductCardView
      data-reveal
      style={{ '--i': index } as React.CSSProperties}
      product={product}
      title={titleByColor ? product.name : family.name}
      swatches={family.variants.map((v) => ({ id: v.id, label: variantLabel(v), colorHex: v.colorHex, inStock: v.inStock }))}
      selectedId={product.id}
      onSelect={setSelectedId}
      installments={settings.installments}
      addLabel={needsChoice ? 'Escolher cores' : 'Adicionar'}
      onOpen={() => openDialog({ type: 'product', productId: product.id })}
      // Kit com escolha de cores: abre o produto para escolher antes de ir para a sacola
      onAdd={() => (needsChoice ? openDialog({ type: 'product', productId: product.id }) : addToCart(product.id, { openCart: true }))}
    />
  )
}
