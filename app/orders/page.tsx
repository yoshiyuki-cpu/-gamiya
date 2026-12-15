'use client'

import { useEffect, useState } from 'react'
import { useWallOrders } from '@/hooks/useWallOrders'
import MenuEditor from './_components/MenuEditor'
import OrderForm from './_components/OrderForm'
import OrderList from './_components/OrderList'
import VoiceOrderPanel from './_components/VoiceOrderPanel'

// Same reasoning as app/page.tsx: this page's content is entirely from a
// live Supabase read, nothing meaningful to statically prerender.
export const dynamic = 'force-dynamic'

export default function OrdersPage() {
  const {
    loading,
    menuItems,
    orders,
    staffList,
    currentStaff,
    setCurrentStaff,
    commitCurrentStaff,
    editMode,
    setEditMode,
    addMenuItem,
    deleteMenuItem,
    addOrder,
    completeOrder,
    completeOrders,
    lastCompleted,
    undoComplete,
    dismissUndo,
  } = useWallOrders()
  const [voiceOpen, setVoiceOpen] = useState(false)

  // 完了を押し間違えたときのために、数秒だけ「元に戻す」を出す。
  useEffect(() => {
    if (lastCompleted.length === 0) return
    const t = setTimeout(dismissUndo, 7000)
    return () => clearTimeout(t)
  }, [lastCompleted, dismissUndo])

  if (loading) {
    return (
      <div className="app">
        <div className="header">
          <div className="subtitle">読み込み中…</div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="header">
        <div className="top-row">
          <div>
            <div className="eyebrow">GAMIYA</div>
            <h1 className="title">壁紙メニュー注文</h1>
            <div className="subtitle">
              {editMode ? 'メニューの追加・削除ができます' : 'セルフオーダーにない口頭注文をその場でメモ'}
            </div>
          </div>
          <button
            className={`edit-toggle${editMode ? ' active' : ''}`}
            type="button"
            onClick={() => setEditMode((v) => !v)}
          >
            {editMode ? '完了' : 'メニュー編集'}
          </button>
        </div>

        {!editMode ? (
          <div className="staff-row">
            <label htmlFor="staffInput">担当者</label>
            <input
              type="text"
              id="staffInput"
              list="staffOptions"
              placeholder="名前を入力"
              autoComplete="off"
              value={currentStaff}
              onChange={(e) => setCurrentStaff(e.target.value)}
              onBlur={commitCurrentStaff}
            />
            <datalist id="staffOptions">
              {staffList.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        ) : null}
      </div>

      {editMode ? (
        <MenuEditor menuItems={menuItems} onAdd={addMenuItem} onDelete={deleteMenuItem} />
      ) : (
        <>
          <OrderList orders={orders} onComplete={completeOrder} onCompleteTable={completeOrders} />
          <OrderForm
            menuItems={menuItems}
            activeTables={[...new Set(orders.map((o) => o.table_number))]}
            onAddOrder={addOrder}
          />
          {voiceOpen ? (
            <VoiceOrderPanel menuItems={menuItems} onAddOrder={addOrder} />
          ) : (
            <button type="button" className="voice-open-btn" onClick={() => setVoiceOpen(true)}>
              🎤 声で注文を入れる
            </button>
          )}
        </>
      )}

      {lastCompleted.length > 0 ? (
        <div className="undo-bar" role="status">
          <span>
            {lastCompleted.length === 1
              ? `卓${lastCompleted[0].table_number} ${lastCompleted[0].item_name} を完了にしました`
              : `卓${lastCompleted[0].table_number} の${lastCompleted.length}件を完了にしました`}
          </span>
          <button type="button" className="undo-btn" onClick={() => void undoComplete()}>
            元に戻す
          </button>
        </div>
      ) : null}
    </div>
  )
}
