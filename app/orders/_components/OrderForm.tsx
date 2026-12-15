'use client'

import { useEffect, useMemo, useState } from 'react'
import { KANA_ROWS, kanaRowOf, sortKeyOf } from '@/lib/kana'
import type { KanaRow } from '@/lib/kana'
import type { WallMenuItem } from '@/lib/supabase'

// 卓は1〜8をボタンで選ぶ。それ以外の卓は「他の卓」で入れる。
const TABLE_BUTTONS = ['1', '2', '3', '4', '5', '6', '7', '8']

type Props = {
  menuItems: WallMenuItem[]
  /** いま注文が残っている卓。1タップで選べるようにする。 */
  activeTables: string[]
  /** メニュー名 → ひらがなの読み(自動で調べたもの)。 */
  aiReadings: Record<string, string>
  onAddOrder: (tableNumber: string, itemName: string, quantity: number) => void
}

// あいうえお順(ひらがな・カタカナは同じ並び)。漢字で始まる名前は読みが分からないので後ろに回る。
const collator = new Intl.Collator('ja')

export default function OrderForm({ menuItems, activeTables, aiReadings, onAddOrder }: Props) {
  // メニュー名 → 数量。1つずつ+/−で選び、最後に卓番号を入れてまとめて追加する。
  const [counts, setCounts] = useState<Record<string, number>>({})
  // 登録済みのメニューに無い名前(その場で足したもの)。
  const [extras, setExtras] = useState<string[]>([])
  const [customItem, setCustomItem] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  const [otherOpen, setOtherOpen] = useState(false)
  const [added, setAdded] = useState<string | null>(null)

  // 名前 → 並べるときの読み。DBの読み → 自動で調べた読み → 名前そのもの。
  const readingOf = useMemo(() => {
    const map: Record<string, string> = {}
    for (const m of menuItems) map[m.name] = sortKeyOf(m.name, m.reading ?? aiReadings[m.name])
    return map
  }, [menuItems, aiReadings])
  const names = useMemo(() => {
    const registered = menuItems.map((m) => m.name)
    const all = [...registered, ...extras.filter((e) => !registered.includes(e))]
    return all.sort((a, b) => collator.compare(readingOf[a] ?? a, readingOf[b] ?? b))
  }, [menuItems, extras, readingOf])

  // あいうえお順の「行」ごとにまとめる。見出しと、すぐ飛べる行のボタンを出すため。
  const groups = useMemo(() => {
    const map = new Map<KanaRow, string[]>()
    for (const n of names) {
      const row = kanaRowOf(readingOf[n] ?? n)
      map.set(row, [...(map.get(row) ?? []), n])
    }
    return KANA_ROWS.filter((r) => map.has(r)).map((row) => ({ row, names: map.get(row) ?? [] }))
  }, [names, readingOf])

  const picked = names.filter((n) => (counts[n] ?? 0) > 0)
  const totalQty = picked.reduce((sum, n) => sum + (counts[n] ?? 0), 0)
  const table = tableNumber.trim()
  const canSubmit = picked.length > 0 && table !== ''

  useEffect(() => {
    if (!added) return
    const t = setTimeout(() => setAdded(null), 4000)
    return () => clearTimeout(t)
  }, [added])

  const isOtherTable = table !== '' && !TABLE_BUTTONS.includes(table)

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
    setAdded(`卓${table} に ${picked.length}品(${totalQty}点)を追加しました`)
    setCounts({})
    setExtras([])
    setTableNumber('')
    setOtherOpen(false)
  }

  return (
    <div className="category" id="order-form">
      <div className="category-head">
        <div className="badge">注</div>
        <div>
          <div className="category-name">注文を追加</div>
          <div className="category-sub">① メニューの ＋ で選ぶ(あいうえお順) → ② 卓を選ぶ → 追加</div>
        </div>
        {picked.length > 0 ? (
          <button type="button" className="of-reset" onClick={() => setCounts({})}>
            選び直す
          </button>
        ) : null}
      </div>
      <div className="items order-form">
        {groups.length > 1 ? (
          <div className="of-jump" role="group" aria-label="あいうえお順で探す">
            {groups.map(({ row }) => (
              <button
                key={row}
                type="button"
                className="of-jump-btn"
                onClick={() => document.getElementById(`of-row-${row}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                {row === 'その他' ? '他' : row}
              </button>
            ))}
          </div>
        ) : null}
        <div className="of-list">
          {names.length === 0 ? <div className="empty-hint">まだメニューが登録されていません。下から入力してください。</div> : null}
          {groups.map(({ row, names: rowNames }) => (
            <div key={row} className="of-group">
              <div className="of-group-head" id={`of-row-${row}`}>
                {row === 'その他' ? '読み仮名を調べ中(または未登録)' : `${row}行`}
              </div>
              {rowNames.map((name) => {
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
          ))}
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
          <div className="of-table-label">② 卓を選ぶ</div>
          <div className="of-table-grid" role="group" aria-label="卓">
            {TABLE_BUTTONS.map((t) => (
              <button
                key={t}
                type="button"
                className={`of-table-num${table === t ? ' active' : ''}`}
                onClick={() => {
                  setTableNumber(t)
                  setOtherOpen(false)
                }}
              >
                {t}
                {activeTables.includes(t) ? <span className="of-table-dot" aria-label="注文が残っている卓" /> : null}
              </button>
            ))}
          </div>
          <button type="button" className={`of-other-toggle${otherOpen || isOtherTable ? ' active' : ''}`} onClick={() => setOtherOpen((v) => !v)}>
            9以上・ほかの卓
          </button>
          {otherOpen || isOtherTable ? (
            <input
              id="tableNumberInput"
              className="table-number-input"
              type="text"
              inputMode="numeric"
              placeholder="卓番号を入れる(例: 12)"
              value={isOtherTable || otherOpen ? tableNumber : ''}
              onChange={(e) => setTableNumber(e.target.value)}
            />
          ) : null}
        </div>

        <div className="of-submit">
          {added ? <div className="of-added">✓ {added}</div> : null}
          <button type="button" className="add-order-btn of-add-btn" disabled={!canSubmit} onClick={submit}>
            {picked.length === 0
              ? 'メニューを選んでください'
              : table === ''
                ? `${picked.length}品(${totalQty}点)を選択中 ・ 卓を選んでください`
                : `卓${table} に ${picked.length}品(${totalQty}点)を追加`}
          </button>
        </div>
      </div>
    </div>
  )
}
