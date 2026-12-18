import { useCallback, useEffect, useState } from 'react'
import type { Item, Settings } from './types'
import { DEFAULT_SETTINGS } from './types'
import { emptyItem, getItem, getSettings, listItems, saveItem } from './db'
import { Inventory } from './views/Inventory'
import { ItemEditor } from './views/ItemEditor'
import { ReplyAssistant } from './views/ReplyAssistant'
import { SettingsView } from './views/SettingsView'

type Tab = 'stock' | 'reply' | 'settings'

export default function App() {
  const [tab, setTab] = useState<Tab>('stock')
  const [items, setItems] = useState<Item[]>([])
  const [editing, setEditing] = useState<Item | null>(null)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  const refresh = useCallback(() => listItems().then(setItems), [])
  useEffect(() => {
    refresh()
    getSettings().then(setSettings)
  }, [refresh])

  async function openItem(id: string) {
    const it = await getItem(id)
    if (it) setEditing(it)
  }

  async function newItem() {
    const it = emptyItem()
    await saveItem(it)
    setEditing(it)
  }

  return (
    <div className="app">
      <header>
        <h1>{settings.shopName || 'Reseller Studio'}</h1>
      </header>
      <main>
        {editing ? (
          <ItemEditor key={editing.id} initial={editing} settings={settings}
            onClose={() => { setEditing(null); refresh() }} />
        ) : tab === 'stock' ? (
          <Inventory items={items} onOpen={openItem} onNew={newItem} />
        ) : tab === 'reply' ? (
          <ReplyAssistant items={items} settings={settings} />
        ) : (
          <SettingsView settings={settings} onSaved={setSettings} />
        )}
      </main>
      {!editing && (
        <nav>
          <button className={tab === 'stock' ? 'on' : ''} onClick={() => setTab('stock')}>📦 Kho</button>
          <button className={tab === 'reply' ? 'on' : ''} onClick={() => setTab('reply')}>💬 Khách</button>
          <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>⚙️ Cài đặt</button>
        </nav>
      )}
    </div>
  )
}
