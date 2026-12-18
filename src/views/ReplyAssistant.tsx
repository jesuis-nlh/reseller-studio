import { useState } from 'react'
import type { Item, Settings } from '../types'
import { draftReply } from '../ai'

export function ReplyAssistant({ items, settings }: { items: Item[]; settings: Settings }) {
  const [itemId, setItemId] = useState('')
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const active = items.filter((i) => i.status !== 'sold')

  async function go() {
    setBusy(true)
    setError(null)
    try {
      setReply(await draftReply(message, items.find((i) => i.id === itemId) ?? null, settings))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2>Trả lời khách</h2>
      <p className="muted small">
        Dán tin nhắn của khách, AI soạn câu trả lời theo giọng và chính sách của shop. Bạn đọc lại rồi tự gửi.
      </p>
      <label>Món hàng khách hỏi
        <select value={itemId} onChange={(e) => setItemId(e.target.value)}>
          <option value="">(không chọn)</option>
          {active.map((i) => (
            <option key={i.id} value={i.id}>{i.listing?.title || i.notes.slice(0, 40) || i.id.slice(0, 8)}</option>
          ))}
        </select>
      </label>
      <label>Tin nhắn của khách
        <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)}
          placeholder="Bonjour, est-ce que vous pouvez faire 15 € ? Et vous envoyez quand ?" />
      </label>
      <button className="primary wide" disabled={busy || !message.trim()} onClick={go}>
        {busy ? 'Đang soạn…' : '🤖 Soạn câu trả lời'}
      </button>
      {error && <div className="banner error">{error}</div>}
      {reply && (
        <>
          <label>Bản nháp (sửa được)
            <textarea rows={7} value={reply} onChange={(e) => setReply(e.target.value)} />
          </label>
          <button className="wide" onClick={async () => {
            await navigator.clipboard.writeText(reply)
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}>{copied ? '✓ Đã copy' : 'Copy để gửi'}</button>
        </>
      )}
    </section>
  )
}
