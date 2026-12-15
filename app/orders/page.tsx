'use client'

import { useEffect } from 'react'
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
    aiReadings,
    setMenuReading,
    addOrder,
    completeOrder,
    completeOrders,
    lastCompleted,
    undoComplete,
    dismissUndo,
  } = useWallOrders()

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
              {editMode ? 'メニューの追加・削除ができます' : '聞いた注文を入れる → iPadのセルフオーダーに打ち込む'}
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
        <MenuEditor menuItems={menuItems} aiReadings={aiReadings} onAdd={addMenuItem} onDelete={deleteMenuItem} onSetReading={setMenuReading} />
      ) : (
        <>
          {/* 打ち込み終わるまでは一番上。全部打ち込んだら、この欄ごと消える */}
          {orders.length > 0 ? (
            <OrderList orders={orders} onComplete={completeOrder} onCompleteTable={completeOrders} />
          ) : null}
          <VoiceOrderPanel menuItems={menuItems} onAddOrder={addOrder} />
          <OrderForm
            menuItems={menuItems}
            activeTables={[...new Set(orders.map((o) => o.table_number))]}
            aiReadings={aiReadings}
            onAddOrder={addOrder}
          />
        </>
      )}

      {lastCompleted.length > 0 ? (
        <div className="undo-bar" role="status">
          <span>
            {lastCompleted.length === 1
              ? `卓${lastCompleted[0].table_number} ${lastCompleted[0].item_name} を打ち込み済みにしました`
              : `卓${lastCompleted[0].table_number} の${lastCompleted.length}件を打ち込み済みにしました`}
          </span>
          <button type="button" className="undo-btn" onClick={() => void undoComplete()}>
            元に戻す
          </button>
        </div>
      ) : null}
    </div>
  )
}
