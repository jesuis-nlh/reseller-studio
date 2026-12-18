import type { Item, Listing, Settings } from './types'

const PASSCODE_KEY = 'reseller-studio.passcode'

export const getPasscode = () => localStorage.getItem(PASSCODE_KEY) ?? ''
export const setPasscode = (v: string) => localStorage.setItem(PASSCODE_KEY, v)

async function call<T>(body: unknown): Promise<T> {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-app-passcode': getPasscode() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({ error: `Lỗi máy chủ (${res.status})` }))
  if (!res.ok) throw new Error(data.error ?? `Lỗi ${res.status}`)
  return data as T
}

/** Downscale to a small JPEG for the model: cheaper and fast on mobile data. */
async function toBase64Thumb(blob: Blob, max = 800): Promise<string> {
  const bmp = await createImageBitmap(blob)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/jpeg', 0.8).split(',')[1]
}

export async function generateListing(item: Item, photos: Blob[], settings: Settings): Promise<Listing> {
  const images = await Promise.all(photos.slice(0, 4).map((p) => toBase64Thumb(p)))
  const { listing } = await call<{ listing: Listing }>({
    task: 'listing',
    notes: item.notes,
    measurements: item.measurements,
    shopVoice: settings.voice,
    images,
  })
  return listing
}

export async function draftReply(buyerMessage: string, item: Item | null, settings: Settings): Promise<string> {
  const l = item?.listing
  const itemSummary = l
    ? `${l.title}\n${l.description}\nÉtat : ${l.condition}\nTaille : ${l.size}\nMesures : ${item?.measurements ?? ''}`
    : item?.notes || '(article non précisé)'
  const { reply } = await call<{ reply: string }>({
    task: 'reply',
    buyerMessage,
    itemSummary,
    askPrice: item?.askPrice ?? null,
    shopVoice: settings.voice,
    policies: settings.policies,
  })
  return reply
}
