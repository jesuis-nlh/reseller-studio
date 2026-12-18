export type ItemStatus = 'draft' | 'ready' | 'listed' | 'sold'

export type Platform = 'vinted' | 'leboncoin' | 'ebay' | 'other'

export interface Listing {
  title: string
  description: string
  category: string
  brand: string
  size: string
  condition: string
  colors: string
  hashtags: string
  suggestedPrice: number | null
}

export interface Item {
  id: string
  createdAt: number
  updatedAt: number
  status: ItemStatus
  /** Free notes typed by the seller: brand, defects, material... */
  notes: string
  /** Measurements, e.g. "aisselle-aisselle: 52 cm" one per line */
  measurements: string
  costPrice: number | null
  askPrice: number | null
  listedOn: Platform[]
  soldOn: Platform | null
  soldPrice: number | null
  /** Platform fees and shipping paid by the seller, in euros */
  fees: number | null
  listing: Listing | null
  /** Photo ids, in display order */
  photoIds: string[]
}

export interface Photo {
  id: string
  itemId: string
  original: Blob
  processed: Blob | null
}

export interface Settings {
  shopName: string
  /** How the shop talks to buyers: tone, tutoiement/vouvoiement, emojis... */
  voice: string
  /** Shipping, returns, bundle discounts, availability for hand delivery */
  policies: string
  background: 'white' | 'light-grey'
}

export const DEFAULT_SETTINGS: Settings = {
  shopName: '',
  voice: 'Poli, chaleureux, vouvoiement, phrases courtes, un emoji maximum.',
  policies:
    'Envoi sous 48 h. Remise de 10 % dès 2 articles. Remise en main propre possible sur rendez-vous.',
  background: 'white',
}
