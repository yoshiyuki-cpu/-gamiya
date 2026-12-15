'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { WallMenuItem, WallOrder } from '@/lib/supabase'
import { needsReading } from '@/lib/kana'

const STAFF_STORAGE_KEY = 'gamiya:current-staff'

/** 注文してからこの時間がたった対応中の注文は、勝手に完了にする。 */
export const AUTO_COMPLETE_MINUTES = 60

export function useWallOrders() {
  const [loading, setLoading] = useState(true)
  const [menuItems, setMenuItems] = useState<WallMenuItem[]>([])
  const [orders, setOrders] = useState<WallOrder[]>([])
  const [staffList, setStaffList] = useState<string[]>([])
  const [currentStaff, setCurrentStaffState] = useState('')
  const [editMode, setEditMode] = useState(false)
  // 押し間違いを戻せるよう、直前に完了にした注文を覚えておく。
  // 漢字で始まるメニューの読み(自動で調べたもの)。DBに列が無くても、この画面の間は使える。
  const [aiReadings, setAiReadings] = useState<Record<string, string>>({})
  const askedRef = useRef<Set<string>>(new Set())
  const [lastCompleted, setLastCompleted] = useState<WallOrder[]>([])

  const currentStaffRef = useRef(currentStaff)
  useEffect(() => {
    currentStaffRef.current = currentStaff
  }, [currentStaff])

  const applyMenuItem = useCallback((row: WallMenuItem) => {
    setMenuItems((prev) => {
      const idx = prev.findIndex((m) => m.id === row.id)
      const next = idx === -1 ? [...prev, row] : prev.map((m) => (m.id === row.id ? row : m))
      return next.slice().sort((a, b) => a.sort_order - b.sort_order)
    })
  }, [])

  const applyOrder = useCallback((row: WallOrder) => {
    setOrders((prev) => {
      const idx = prev.findIndex((o) => o.id === row.id)
      const next = idx === -1 ? [...prev, row] : prev.map((o) => (o.id === row.id ? row : o))
      return next.slice().sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id))
    })
  }, [])

  // ---- initial load: menu items + pending orders + staff list (once) ----

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [{ data: menuData }, { data: orderData }, { data: staffData }] = await Promise.all([
        supabase.from('wall_menu_items').select('*').order('sort_order'),
        supabase.from('wall_orders').select('*').is('completed_at', null).order('created_at'),
        supabase.from('staff_names').select('*').order('name'),
      ])
      if (cancelled) return
      setMenuItems(menuData ?? [])
      setOrders(orderData ?? [])
      setStaffList((staffData ?? []).map((s) => s.name))
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // ---- current staff: device-local, persisted to localStorage (shared with checklist page) ----

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STAFF_STORAGE_KEY)
      // One-time hydration from a per-device external store on mount, not a
      // subscription — safe despite the generic set-state-in-effect lint rule.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setCurrentStaffState(saved)
    } catch {
      // ignore
    }
  }, [])

  const setCurrentStaff = useCallback((name: string) => {
    setCurrentStaffState(name)
    try {
      window.localStorage.setItem(STAFF_STORAGE_KEY, name)
    } catch {
      // ignore
    }
  }, [])

  const commitCurrentStaff = useCallback(async () => {
    const trimmed = currentStaffRef.current.trim()
    if (!trimmed) return
    setStaffList((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed].sort()))
    await supabase.from('staff_names').upsert({ name: trimmed }, { onConflict: 'name', ignoreDuplicates: true })
  }, [])

  // ---- realtime: menu items, orders, staff names ----

  useEffect(() => {
    const menuChannel = supabase
      .channel('wall-menu-items-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wall_menu_items' },
        (payload: RealtimePostgresChangesPayload<WallMenuItem>) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            applyMenuItem(payload.new as WallMenuItem)
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as Partial<WallMenuItem>).id
            if (oldId != null) setMenuItems((prev) => prev.filter((m) => m.id !== oldId))
          }
        },
      )
      .subscribe()

    const ordersChannel = supabase
      .channel('wall-orders-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wall_orders' },
        (payload: RealtimePostgresChangesPayload<WallOrder>) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as WallOrder
            if (row.completed_at) {
              setOrders((prev) => prev.filter((o) => o.id !== row.id))
            } else {
              applyOrder(row)
            }
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as Partial<WallOrder>).id
            if (oldId != null) setOrders((prev) => prev.filter((o) => o.id !== oldId))
          }
        },
      )
      .subscribe()

    const staffChannel = supabase
      .channel('wall-orders-staff-names-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'staff_names' },
        (payload: RealtimePostgresChangesPayload<{ name: string }>) => {
          const name = (payload.new as { name?: string }).name
          if (name) setStaffList((prev) => (prev.includes(name) ? prev : [...prev, name].sort()))
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(menuChannel)
      supabase.removeChannel(ordersChannel)
      supabase.removeChannel(staffChannel)
    }
  }, [applyMenuItem, applyOrder])

  // ---- menu items ----

  const addMenuItem = useCallback(
    async (name: string) => {
      const trimmed = name.trim()
      if (!trimmed || menuItems.some((m) => m.name === trimmed)) return
      const nextSortOrder = menuItems.length ? Math.max(...menuItems.map((m) => m.sort_order)) + 1 : 1
      const { data, error } = await supabase
        .from('wall_menu_items')
        .insert({ name: trimmed, sort_order: nextSortOrder })
        .select()
        .single()
      if (!error && data) applyMenuItem(data as WallMenuItem)
    },
    [menuItems, applyMenuItem],
  )

  // 読みがまだ無い、漢字などで始まるメニューの読みを調べて、DBにも残す。1つの名前につき1回だけ。
  useEffect(() => {
    if (loading) return
    const targets = menuItems.filter((m) => !(m.reading && m.reading.trim()) && needsReading(m.name) && !askedRef.current.has(m.name))
    if (targets.length === 0) return
    for (const m of targets) askedRef.current.add(m.name)
    void (async () => {
      try {
        const res = await fetch('/api/menu-readings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ names: targets.map((m) => m.name) }),
        })
        if (!res.ok) return
        const json = (await res.json()) as { readings?: Record<string, string> }
        const found = json.readings ?? {}
        setAiReadings((prev) => ({ ...prev, ...found }))
        for (const m of targets) {
          const reading = found[m.name]
          if (!reading) continue
          // 列がまだ無い(SQL未実行)ときは失敗するだけ。画面の中では、上で入れた読みを使う。
          supabase.from('wall_menu_items').update({ reading }).eq('id', m.id).then(() => {})
        }
      } catch {
        // 調べられなくても、並びが一部「読み仮名なし」になるだけ
      }
    })()
  }, [loading, menuItems])

  /** メニューの読みを手で直す。 */
  const setMenuReading = useCallback(async (id: number, name: string, reading: string) => {
    const hira = reading.trim()
    setAiReadings((prev) => {
      const next = { ...prev }
      if (hira) next[name] = hira
      else delete next[name]
      return next
    })
    setMenuItems((prev) => prev.map((m) => (m.id === id ? { ...m, reading: hira || null } : m)))
    await supabase.from('wall_menu_items').update({ reading: hira || null }).eq('id', id)
  }, [])

  const deleteMenuItem = useCallback(async (id: number, name: string) => {
    const ok = window.confirm(`「${name}」をメニュー一覧から削除します。よろしいですか?`)
    if (!ok) return
    setMenuItems((prev) => prev.filter((m) => m.id !== id))
    await supabase.from('wall_menu_items').delete().eq('id', id)
  }, [])

  // ---- orders ----

  const addOrder = useCallback(
    async (tableNumber: string, itemName: string, quantity: number) => {
      const trimmedTable = tableNumber.trim()
      const trimmedItem = itemName.trim()
      if (!trimmedTable || !trimmedItem || quantity < 1) return
      const staffName = currentStaffRef.current.trim() || null

      // A menu name typed on the fly (not yet in the registered list) joins it too.
      void addMenuItem(trimmedItem)

      const { data, error } = await supabase
        .from('wall_orders')
        .insert({ table_number: trimmedTable, item_name: trimmedItem, quantity, staff_name: staffName })
        .select()
        .single()
      if (!error && data) applyOrder(data as WallOrder)
    },
    [addMenuItem, applyOrder],
  )

  /** 1件または1卓ぶんを、まとめて完了にする。直前の分は undoComplete で戻せる。 */
  const completeOrders = useCallback(
    async (ids: number[]) => {
      const target = orders.filter((o) => ids.includes(o.id))
      if (target.length === 0) return
      setOrders((prev) => prev.filter((o) => !ids.includes(o.id)))
      setLastCompleted(target)
      await supabase
        .from('wall_orders')
        .update({ completed_at: new Date().toISOString() })
        .in('id', target.map((o) => o.id))
    },
    [orders],
  )

  // 注文から1時間たったものは、押されていなくても完了にする(画面に溜まり続けないように)。
  // 完了の時刻は「注文の1時間後」にして、日報などの集計がずれないようにする。
  // 画面を開いている端末が、開いたときと1分ごとに片づける。同じ更新を何度やっても害はない。
  const ordersRef = useRef(orders)
  useEffect(() => {
    ordersRef.current = orders
  }, [orders])
  useEffect(() => {
    if (loading) return
    const sweep = () => {
      const limit = AUTO_COMPLETE_MINUTES * 60 * 1000
      const stale = ordersRef.current.filter((o) => Date.now() - Date.parse(o.created_at) >= limit)
      if (stale.length === 0) return
      const ids = new Set(stale.map((o) => o.id))
      setOrders((prev) => prev.filter((o) => !ids.has(o.id)))
      for (const o of stale) {
        // クエリは then を呼ぶまで送られないので、void ではなく then で確実に送る。
        supabase
          .from('wall_orders')
          .update({ completed_at: new Date(Date.parse(o.created_at) + limit).toISOString() })
          .eq('id', o.id)
          .is('completed_at', null)
          .then(({ error }) => {
            if (error) console.error('auto-complete failed', error)
          })
      }
    }
    sweep()
    const t = setInterval(sweep, 60000)
    return () => clearInterval(t)
  }, [loading, orders.length])

  const completeOrder = useCallback((orderId: number) => completeOrders([orderId]), [completeOrders])

  const undoComplete = useCallback(async () => {
    const target = lastCompleted
    if (target.length === 0) return
    setLastCompleted([])
    for (const o of target) applyOrder({ ...o, completed_at: null })
    await supabase.from('wall_orders').update({ completed_at: null }).in('id', target.map((o) => o.id))
  }, [lastCompleted, applyOrder])

  const dismissUndo = useCallback(() => setLastCompleted([]), [])

  return {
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
  }
}
