'use client'

import { useEffect, useMemo, useState } from 'react'
import { groupByTable, urgencyOf } from '@/lib/orders'
import type { WallOrder } from '@/lib/supabase'

function timeLabel(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

type Props = {
  orders: WallOrder[]
  onComplete: (orderId: number) => void
  onCompleteTable: (orderIds: number[]) => void
}

/** 対応中の注文。卓ごとにまとめ、待たせている時間が長い卓を上に出す。 */
export default function OrderList({ orders, onComplete, onCompleteTable }: Props) {
  // 「○分」を伸ばしていく。分単位の表示なので30秒ごとで足りる。
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  const groups = useMemo(() => groupByTable(orders, now), [orders, now])

  return (
    <div className="category" id="order-list">
      <div className="category-head">
        <div className="badge">中</div>
        <div>
          <div className="category-name">対応中の注文</div>
          <div className="category-sub">
            {groups.length}卓 ・ {orders.length}件(待ち時間の長い卓が上 ・ 1時間で自動で完了)
          </div>
        </div>
        <a className="ol-jump" href="#order-form">
          注文を追加 ↓
        </a>
      </div>
      <div className="items">
        {orders.length === 0 ? (
          <div className="empty-hint">対応中の注文はありません</div>
        ) : (
          groups.map((g) => (
            <div key={g.table} className={`ol-group ol-${urgencyOf(g.minutes)}`}>
              <div className="ol-group-head">
                <span className="order-table-badge ol-table">卓{g.table}</span>
                <span className="ol-wait">{g.minutes}分</span>
                {g.orders.length > 1 ? (
                  <button type="button" className="ol-all-btn" onClick={() => onCompleteTable(g.orders.map((o) => o.id))}>
                    {g.orders.length}件まとめて完了
                  </button>
                ) : null}
              </div>
              {g.orders.map((o) => (
                <div key={o.id} className="ol-row">
                  <span className="ol-item">
                    {o.item_name} <strong>× {o.quantity}</strong>
                    <span className="ol-meta">
                      {timeLabel(o.created_at)}
                      {o.staff_name ? ` ・ ${o.staff_name}` : ''}
                    </span>
                  </span>
                  <button type="button" className="ol-done-btn" onClick={() => onComplete(o.id)}>
                    完了
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
