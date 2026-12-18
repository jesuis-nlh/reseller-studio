import type { Item, ItemStatus, Platform } from './types'

export const STATUS_LABEL: Record<ItemStatus, string> = {
  draft: 'Nháp',
  ready: 'Sẵn sàng đăng',
  listed: 'Đang bán',
  sold: 'Đã bán',
}

export const PLATFORM_LABEL: Record<Platform, string> = {
  vinted: 'Vinted',
  leboncoin: 'Leboncoin',
  ebay: 'eBay',
  other: 'Khác',
}

export const PLATFORMS: Platform[] = ['vinted', 'leboncoin', 'ebay', 'other']

export const eur = (n: number | null | undefined) =>
  n == null ? '–' : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

export function profit(item: Item): number | null {
  if (item.soldPrice == null) return null
  return item.soldPrice - (item.costPrice ?? 0) - (item.fees ?? 0)
}

export const parseNum = (s: string): number | null => {
  const v = parseFloat(s.replace(',', '.'))
  return Number.isFinite(v) ? v : null
}
