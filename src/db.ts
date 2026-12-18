import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { DEFAULT_SETTINGS, type Item, type Photo, type Settings } from './types'

interface StudioDB extends DBSchema {
  items: { key: string; value: Item; indexes: { byUpdated: number } }
  photos: { key: string; value: Photo; indexes: { byItem: string } }
  settings: { key: string; value: Settings }
}

let dbPromise: Promise<IDBPDatabase<StudioDB>> | null = null

function db() {
  dbPromise ??= openDB<StudioDB>('reseller-studio', 1, {
    upgrade(d) {
      const items = d.createObjectStore('items', { keyPath: 'id' })
      items.createIndex('byUpdated', 'updatedAt')
      const photos = d.createObjectStore('photos', { keyPath: 'id' })
      photos.createIndex('byItem', 'itemId')
      d.createObjectStore('settings')
    },
  })
  return dbPromise
}

export const newId = () => crypto.randomUUID()

export async function listItems(): Promise<Item[]> {
  const all = await (await db()).getAllFromIndex('items', 'byUpdated')
  return all.reverse()
}

export async function getItem(id: string) {
  return (await db()).get('items', id)
}

export async function saveItem(item: Item) {
  await (await db()).put('items', { ...item, updatedAt: Date.now() })
}

export async function deleteItem(id: string) {
  const d = await db()
  const tx = d.transaction(['items', 'photos'], 'readwrite')
  const photoKeys = await tx.objectStore('photos').index('byItem').getAllKeys(id)
  await Promise.all([
    tx.objectStore('items').delete(id),
    ...photoKeys.map((k) => tx.objectStore('photos').delete(k)),
  ])
  await tx.done
}

export async function getPhoto(id: string) {
  return (await db()).get('photos', id)
}

export async function savePhoto(photo: Photo) {
  await (await db()).put('photos', photo)
}

export async function deletePhoto(id: string) {
  await (await db()).delete('photos', id)
}

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await (await db()).get('settings', 'main')) ?? {}) }
}

export async function saveSettings(s: Settings) {
  await (await db()).put('settings', s, 'main')
}

export function emptyItem(): Item {
  const now = Date.now()
  return {
    id: newId(),
    createdAt: now,
    updatedAt: now,
    status: 'draft',
    notes: '',
    measurements: '',
    costPrice: null,
    askPrice: null,
    listedOn: [],
    soldOn: null,
    soldPrice: null,
    fees: null,
    listing: null,
    photoIds: [],
  }
}
