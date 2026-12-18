import { useMemo, useState } from 'react'
import type { Item, ItemStatus } from '../types'
import { STATUS_LABEL, eur, profit } from '../format'
import { usePhotoUrl } from '../usePhotoUrl'

export function Inventory({ items, onOpen, onNew }: { items: Item[]; onOpen: (id: string) => void; onNew: () => void }) {
  const [filter, setFilter] = useState<ItemStatus | 'all'>('all')
  const shown = filter === 'all' ? items : items.filter((i) => i.status === filter)

  const stats = useMemo(() => {
    const sold = items.filter((i) => i.status === 'sold')
    const unsold = items.filter((i) => i.status !== 'sold')
    return {
      inStock: unsold.length,
      stockCost: unsold.reduce((s, i) => s + (i.costPrice ?? 0), 0),
      revenue: sold.reduce((s, i) => s + (i.soldPrice ?? 0), 0),
      profit: sold.reduce((s, i) => s + (profit(i) ?? 0), 0),
    }
  }, [items])

  return (
    <section>
      <div className="stats">
        <div><b>{stats.inStock}</b><span>món tồn</span></div>
        <div><b>{eur(stats.stockCost)}</b><span>vốn đang nằm</span></div>
        <div><b>{eur(stats.revenue)}</b><span>doanh thu</span></div>
        <div><b>{eur(stats.profit)}</b><span>lãi</span></div>
      </div>

      <div className="chips">
        {(['all', 'draft', 'ready', 'listed', 'sold'] as const).map((s) => (
          <button key={s} className={filter === s ? 'chip on' : 'chip'} onClick={() => setFilter(s)}>
            {s === 'all' ? 'Tất cả' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      <button className="primary wide" onClick={onNew}>+ Thêm món mới</button>

      {shown.length === 0 && <p className="muted">Chưa có món nào.</p>}
      <ul className="grid">
        {shown.map((i) => (
          <li key={i.id} onClick={() => onOpen(i.id)}>
            <Thumb id={i.photoIds[0]} />
            <div className="card-body">
              <div className="card-title">{i.listing?.title || i.notes.split('\n')[0] || 'Chưa có tiêu đề'}</div>
              <div className="muted small">
                {STATUS_LABEL[i.status]} · {eur(i.status === 'sold' ? i.soldPrice : i.askPrice)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Thumb({ id }: { id?: string }) {
  const url = usePhotoUrl(id)
  return url ? <img src={url} alt="" /> : <div className="noimg">📷</div>
}
