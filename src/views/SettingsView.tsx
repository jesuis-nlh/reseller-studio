import { useState } from 'react'
import type { Settings } from '../types'
import { saveSettings } from '../db'
import { getPasscode, setPasscode } from '../ai'

export function SettingsView({ settings, onSaved }: { settings: Settings; onSaved: (s: Settings) => void }) {
  const [s, setS] = useState(settings)
  const [code, setCode] = useState(getPasscode())
  const [saved, setSaved] = useState(false)

  async function save() {
    await saveSettings(s)
    setPasscode(code)
    onSaved(s)
    setSaved(true)
    setTimeout(() => setSaved(false), 1200)
  }

  return (
    <section>
      <h2>Cài đặt shop</h2>
      <label>Tên shop
        <input value={s.shopName} onChange={(e) => setS({ ...s, shopName: e.target.value })} />
      </label>
      <label>Giọng văn với khách (AI sẽ làm theo)
        <textarea rows={3} value={s.voice} onChange={(e) => setS({ ...s, voice: e.target.value })} />
      </label>
      <label>Chính sách (giao hàng, giảm giá, gặp trực tiếp…)
        <textarea rows={4} value={s.policies} onChange={(e) => setS({ ...s, policies: e.target.value })} />
      </label>
      <label>Màu nền ảnh
        <select value={s.background} onChange={(e) => setS({ ...s, background: e.target.value as Settings['background'] })}>
          <option value="white">Trắng</option>
          <option value="light-grey">Xám nhạt</option>
        </select>
      </label>
      <label>Mã truy cập AI (giống APP_PASSCODE trên Vercel)
        <input type="password" value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <button className="primary wide" onClick={save}>{saved ? '✓ Đã lưu' : 'Lưu'}</button>
      <p className="muted small">
        Dữ liệu (ảnh, kho) chỉ lưu trên điện thoại này. Xóa dữ liệu trình duyệt sẽ mất kho.
      </p>
    </section>
  )
}
