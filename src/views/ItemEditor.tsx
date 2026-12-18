import { useEffect, useState } from 'react'
import type { Item, Listing, Platform, Settings } from '../types'
import { deleteItem, getPhoto, newId, saveItem, savePhoto, deletePhoto } from '../db'
import { processPhoto } from '../imageProcessing'
import { generateListing } from '../ai'
import { PLATFORMS, PLATFORM_LABEL, STATUS_LABEL, eur, parseNum, profit } from '../format'
import { usePhotoUrl } from '../usePhotoUrl'

const SHOT_GUIDE = [
  'Mặt trước, toàn bộ sản phẩm',
  'Mặt sau',
  'Nhãn hãng + nhãn size/chất liệu',
  'Chi tiết (khóa, đường may, logo)',
  'Mọi vết lỗi, xước, ố (bắt buộc)',
]

const LISTING_FIELDS: [keyof Listing, string][] = [
  ['title', 'Tiêu đề'],
  ['description', 'Mô tả'],
  ['brand', 'Hãng'],
  ['size', 'Size'],
  ['condition', 'Tình trạng'],
  ['colors', 'Màu'],
  ['category', 'Danh mục'],
  ['hashtags', 'Hashtag'],
]

const EMPTY_LISTING: Listing = {
  title: '', description: '', category: '', brand: '', size: '', condition: '', colors: '', hashtags: '', suggestedPrice: null,
}

export function ItemEditor({ initial, settings, onClose }: { initial: Item; settings: Settings; onClose: () => void }) {
  const [item, setItem] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removeBg, setRemoveBg] = useState(true)
  const [photoVersion, setPhotoVersion] = useState(0)
  const [copied, setCopied] = useState<string | null>(null)

  // Autosave every change.
  useEffect(() => {
    const t = setTimeout(() => saveItem(item), 300)
    return () => clearTimeout(t)
  }, [item])

  const patch = (p: Partial<Item>) => setItem((i) => ({ ...i, ...p }))
  const patchListing = (p: Partial<Listing>) =>
    setItem((i) => ({ ...i, listing: { ...(i.listing ?? EMPTY_LISTING), ...p } }))

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    const ids: string[] = []
    for (const f of Array.from(files)) {
      const id = newId()
      await savePhoto({ id, itemId: item.id, original: f, processed: null })
      ids.push(id)
    }
    patch({ photoIds: [...item.photoIds, ...ids] })
  }

  async function removePhoto(id: string) {
    await deletePhoto(id)
    patch({ photoIds: item.photoIds.filter((p) => p !== id) })
  }

  function movePhoto(id: string, dir: -1 | 1) {
    const ids = [...item.photoIds]
    const i = ids.indexOf(id)
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    patch({ photoIds: ids })
  }

  const processAll = () =>
    run('Đang xử lý ảnh…', async () => {
      for (const [n, id] of item.photoIds.entries()) {
        const p = await getPhoto(id)
        if (!p) continue
        const processed = await processPhoto(p.original, {
          removeBackground: removeBg,
          background: settings.background,
          onProgress: (l) => setBusy(`Ảnh ${n + 1}/${item.photoIds.length}: ${l}`),
        })
        await savePhoto({ ...p, processed })
        setPhotoVersion((v) => v + 1)
      }
    })

  const resetPhotos = () =>
    run('Đang khôi phục ảnh gốc…', async () => {
      for (const id of item.photoIds) {
        const p = await getPhoto(id)
        if (p) await savePhoto({ ...p, processed: null })
      }
      setPhotoVersion((v) => v + 1)
    })

  const writeListing = () =>
    run('AI đang soạn tin…', async () => {
      const blobs = (await Promise.all(item.photoIds.map(getPhoto)))
        .filter((p) => !!p)
        .map((p) => p!.processed ?? p!.original)
      const listing = await generateListing(item, blobs, settings)
      setItem((i) => ({
        ...i,
        listing,
        askPrice: i.askPrice ?? listing.suggestedPrice,
        status: i.status === 'draft' ? 'ready' : i.status,
      }))
    })

  async function copy(label: string, text: string) {
    await navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(null), 1200)
  }

  const sharePhotos = () =>
    run('Đang chuẩn bị ảnh…', async () => {
      const files = (await Promise.all(item.photoIds.map(getPhoto)))
        .filter((p) => !!p)
        .map((p, i) => new File([p!.processed ?? p!.original], `photo-${i + 1}.jpg`, { type: 'image/jpeg' }))
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files })
      } else {
        for (const f of files) {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(f)
          a.download = f.name
          a.click()
          URL.revokeObjectURL(a.href)
        }
      }
    })

  function toggleListed(p: Platform) {
    const listedOn = item.listedOn.includes(p) ? item.listedOn.filter((x) => x !== p) : [...item.listedOn, p]
    patch({ listedOn, status: item.status === 'sold' ? 'sold' : listedOn.length ? 'listed' : 'ready' })
  }

  async function remove() {
    if (!confirm('Xóa món này và toàn bộ ảnh? Không khôi phục được.')) return
    await deleteItem(item.id)
    onClose()
  }

  const l = item.listing
  const otherListings = item.soldOn ? item.listedOn.filter((p) => p !== item.soldOn) : []

  return (
    <section>
      <div className="row between">
        <button onClick={onClose}>← Kho</button>
        <span className="badge">{STATUS_LABEL[item.status]}</span>
      </div>

      {busy && <div className="banner">{busy}</div>}
      {error && <div className="banner error">{error}</div>}

      <h2>1. Ảnh</h2>
      <details className="muted small">
        <summary>Gợi ý các góc chụp</summary>
        <ol>{SHOT_GUIDE.map((s) => <li key={s}>{s}</li>)}</ol>
        Chụp gần cửa sổ, ánh sáng tự nhiên, nền trơn. Ảnh đầu tiên phải là ảnh thật của món hàng.
      </details>
      <label className="file">
        📷 Chụp / chọn ảnh
        <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => addPhotos(e.target.files)} />
      </label>
      <div className="photos">
        {item.photoIds.map((id, i) => (
          <PhotoTile key={id} id={id} version={photoVersion} index={i}
            onLeft={() => movePhoto(id, -1)} onRight={() => movePhoto(id, 1)} onDelete={() => removePhoto(id)} />
        ))}
      </div>
      {item.photoIds.length > 0 && (
        <>
          <label className="check">
            <input type="checkbox" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
            Tách nền (bỏ chọn với ảnh đang mặc trên người hoặc đồ nhiều chi tiết)
          </label>
          <div className="row">
            <button className="primary" disabled={!!busy} onClick={processAll}>✨ Làm đẹp ảnh</button>
            <button disabled={!!busy} onClick={resetPhotos}>Về ảnh gốc</button>
          </div>
        </>
      )}

      <h2>2. Thông tin</h2>
      <label>Ghi chú (hãng, size, chất liệu, lỗi…)
        <textarea rows={3} value={item.notes} onChange={(e) => patch({ notes: e.target.value })}
          placeholder="VD: Levi's 501, W30 L32, denim, hơi bạc màu ở gối" />
      </label>
      <label>Số đo (mỗi dòng một số đo)
        <textarea rows={3} value={item.measurements} onChange={(e) => patch({ measurements: e.target.value })}
          placeholder={'Taille: 40 cm\nLongueur: 102 cm'} />
      </label>
      <label>Giá nhập (€)
        <input inputMode="decimal" value={item.costPrice ?? ''} onChange={(e) => patch({ costPrice: parseNum(e.target.value) })} />
      </label>

      <h2>3. Tin đăng</h2>
      <button className="primary wide" disabled={!!busy || (!item.photoIds.length && !item.notes)} onClick={writeListing}>
        🤖 {l ? 'AI soạn lại' : 'AI soạn tin'}
      </button>
      {l && (
        <div className="listing">
          {LISTING_FIELDS.map(([k, label]) => (
            <label key={k}>
              <span className="row between">
                {label}
                <button className="small" onClick={() => copy(label, String(l[k] ?? ''))}>
                  {copied === label ? '✓ Đã copy' : 'Copy'}
                </button>
              </span>
              {k === 'description' ? (
                <textarea rows={7} value={String(l[k] ?? '')} onChange={(e) => patchListing({ [k]: e.target.value })} />
              ) : (
                <input value={String(l[k] ?? '')} onChange={(e) => patchListing({ [k]: e.target.value })} />
              )}
            </label>
          ))}
          <label>
            <span className="row between">
              Giá bán (€) {l.suggestedPrice != null && <span className="muted small">AI gợi ý {eur(l.suggestedPrice)}</span>}
              <button className="small" onClick={() => copy('price', String(item.askPrice ?? ''))}>
                {copied === 'price' ? '✓ Đã copy' : 'Copy'}
              </button>
            </span>
            <input inputMode="decimal" value={item.askPrice ?? ''} onChange={(e) => patch({ askPrice: parseNum(e.target.value) })} />
          </label>
          <p className="muted small">Giá AI gợi ý chỉ là ước lượng. Hãy so với các tin tương tự đang bán trước khi đăng.</p>
        </div>
      )}

      <h2>4. Đăng tay</h2>
      <p className="muted small">
        Lưu ảnh vào máy, mở app Vinted hoặc Leboncoin, rồi copy từng trường ở trên. App không tự đăng vì các sàn này cấm công cụ tự động.
      </p>
      <button disabled={!item.photoIds.length || !!busy} onClick={sharePhotos}>💾 Lưu / chia sẻ ảnh</button>
      <div className="chips">
        {PLATFORMS.map((p) => (
          <button key={p} className={item.listedOn.includes(p) ? 'chip on' : 'chip'} onClick={() => toggleListed(p)}>
            {item.listedOn.includes(p) ? '✓ ' : ''}Đã đăng {PLATFORM_LABEL[p]}
          </button>
        ))}
      </div>

      <h2>5. Đã bán</h2>
      <div className="row wrap">
        <select value={item.soldOn ?? ''} onChange={(e) => {
          const soldOn = (e.target.value || null) as Platform | null
          patch({ soldOn, status: soldOn ? 'sold' : item.listedOn.length ? 'listed' : 'ready' })
        }}>
          <option value="">Chưa bán</option>
          {PLATFORMS.map((p) => <option key={p} value={p}>Bán trên {PLATFORM_LABEL[p]}</option>)}
        </select>
        {item.soldOn && (
          <>
            <label className="inline">Giá bán
              <input inputMode="decimal" value={item.soldPrice ?? ''} onChange={(e) => patch({ soldPrice: parseNum(e.target.value) })} />
            </label>
            <label className="inline">Phí + ship (€)
              <input inputMode="decimal" value={item.fees ?? ''} onChange={(e) => patch({ fees: parseNum(e.target.value) })} />
            </label>
          </>
        )}
      </div>
      {item.soldOn && <p>Lãi: <b>{eur(profit(item))}</b></p>}
      {otherListings.length > 0 && (
        <div className="banner">
          ⚠️ Nhớ gỡ tin trên: {otherListings.map((p) => PLATFORM_LABEL[p]).join(', ')} để không bán trùng.
        </div>
      )}

      <button className="danger wide" onClick={remove}>Xóa món này</button>
    </section>
  )
}

function PhotoTile(props: { id: string; version: number; index: number; onLeft: () => void; onRight: () => void; onDelete: () => void }) {
  const url = usePhotoUrl(props.id, props.version)
  return (
    <div className="photo">
      {url && <img src={url} alt={`Ảnh ${props.index + 1}`} />}
      <div className="photo-actions">
        <button onClick={props.onLeft}>◀</button>
        <button onClick={props.onDelete}>✕</button>
        <button onClick={props.onRight}>▶</button>
      </div>
    </div>
  )
}
