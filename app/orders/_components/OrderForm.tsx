'use client'

import { useEffect, useMemo, useState } from 'react'
import type { WallMenuItem } from '@/lib/supabase'

type Props = {
  menuItems: WallMenuItem[]
  /** いま注文が残っている卓。1タップで選べるようにする。 */
  activeTables: string[]
  onAddOrder: (tableNumber: string, itemName: string, quantity: number) => void
}

// あいうえお順(ひらがな・カタカナは同じ並び)。漢字で始まる名前は読みが分からないので後ろに回る。
const collator = new Intl.Collator('ja')

export default function OrderForm({ menuItems, activeTables, onAddOrder }: Props) {
  // メニュー名 → 数量。1つずつ+/−で選び、最後に卓番号を入れてまとめて追加する。
  const [counts, setCounts] = useState<Record<string, number>>({})
  // 登録済みのメニューに無い名前(その場で足したもの)。
  const [extras, setExtras] = useState<string[]>([])
  const [customItem, setCustomItem] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  // 直前に使った卓。続けて入れるとき1タップで選び直せるようにする。
  const [recentTables, setRecentTables] = useState<string[]>([])
  const [added, setAdded] = useState<string | null>(null)

  const names = useMemo(() => {
    const registered = menuItems.map((m) => m.name)
    const all = [...registered, ...extras.filter((e) => !registered.includes(e))]
    return all.sort((a, b) => collator.compare(a, b))
  }, [menuItems, extras])

  const picked = names.filter((n) => (counts[n] ?? 0) > 0)
  const totalQty = picked.reduce((sum, n) => sum + (counts[n] ?? 0), 0)
  const table = tableNumber.trim()
  const canSubmit = picked.length > 0 && table !== ''

  useEffect(() => {
    if (!added) return
    const t = setTimeout(() => setAdded(null), 4000)
    return () => clearTimeout(t)
  }, [added])

  const quickTables = [...new Set([...activeTables, ...recentTables])].slice(0, 8)

  const change = (name: string, delta: number) =>
    setCounts((prev) => {
      const next = Math.max(0, Math.min(99, (prev[name] ?? 0) + delta))
      return { ...prev, [name]: next }
    })

  function addCustom() {
    const name = customItem.trim()
    if (!name) return
    if (!menuItems.some((m) => m.name === name)) setExtras((prev) => (prev.includes(name) ? prev : [...prev, name]))
    change(name, 1)
    setCustomItem('')
  }

  function submit() {
    if (!canSubmit) return
    for (const name of picked) onAddOrder(table, name, counts[name])
    setRecentTables((prev) => [table, ...prev.filter((t) => t !== table)].slice(0, 6))
    setAdded(`卓${table} に ${picked.length}品(${totalQty}点)を追加しました`)
    setCounts({})
    setExtras([])
    setTableNumber('')
  }

  return (
    <div className="category" id="order-form">
      <div className="category-head">
        <div className="badge">注</div>
        <div>
          <div className="category-name">注文を追加</div>
          <div className="category-sub">① メニューの ＋ で選ぶ → ② 卓番号 → 追加</div>
        </div>
        {picked.length > 0 ? (
          <button type="button" className="of-reset" onClick={() => setCounts({})}>
            選び直す
          </button>
        ) : null}
      </div>
      <div className="items order-form">
        <div className="of-list">
          {names.length === 0 ? <div className="empty-hint">まだメニューが登録されていません。下から入力してください。</div> : null}
          {names.map((name) => {
            const qty = counts[name] ?? 0
            return (
              <div key={name} className={`of-item${qty > 0 ? ' on' : ''}`}>
                <button type="button" className="of-item-name" onClick={() => change(name, 1)}>
                  {name}
                </button>
                <div className="of-stepper">
                  <button type="button" className="of-step" aria-label={`${name}を1つ減らす`} disabled={qty === 0} onClick={() => change(name, -1)}>
                    −
                  </button>
                  <span className="of-count">{qty}</span>
                  <button type="button" className="of-step of-step-plus" aria-label={`${name}を1つ増やす`} onClick={() => change(name, 1)}>
                    ＋
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="of-custom">
          <input
            id="ofCustomInput"
            className="custom-item-input of-custom-input"
            type="text"
            placeholder="リストにない新しいメニュー名"
            value={customItem}
            onChange={(e) => setCustomItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addCustom()
            }}
          />
          <button type="button" className="of-custom-btn" disabled={!customItem.trim()} onClick={addCustom}>
            足す
          </button>
        </div>

        <div className="of-table-box">
          <label className="of-table-label" htmlFor="tableNumberInput">
            ② 卓番号
          </label>
          <input
            id="tableNumberInput"
            className="table-number-input of-table-input"
            type="text"
            placeholder="例) 5"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
          />
          {quickTables.length > 0 ? (
            <div className="of-tables" role="group" aria-label="よく使う卓">
              {quickTables.map((t) => (
                <button key={t} type="button" className={`of-table${table === t ? ' active' : ''}`} onClick={() => setTableNumber(t)}>
                  卓{t}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="of-submit">
          {added ? <div className="of-added">✓ {added}</div> : null}
          <button type="button" className="add-order-btn of-add-btn" disabled={!canSubmit} onClick={submit}>
            {picked.length === 0
              ? 'メニューを選んでください'
              : table === ''
                ? `${picked.length}品(${totalQty}点)を選択中 ・ 卓番号を入れてください`
                : `卓${table} に ${picked.length}品(${totalQty}点)を追加`}
          </button>
        </div>
      </div>
    </div>
  )
}
