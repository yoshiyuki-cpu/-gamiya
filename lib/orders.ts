import type { WallOrder } from './supabase'

/** 注文してから何分たったか。 */
export function waitMinutes(createdAt: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(createdAt)) / 60000))
}

/** 待たせている度合い。10分で黄、20分で赤。 */
export type Urgency = 'ok' | 'warn' | 'late'
export function urgencyOf(minutes: number): Urgency {
  return minutes >= 20 ? 'late' : minutes >= 10 ? 'warn' : 'ok'
}

export type TableGroup = { table: string; orders: WallOrder[]; oldest: string; minutes: number }

/** 卓ごとにまとめる。いちばん長く待たせている卓を先頭にする。 */
export function groupByTable(orders: WallOrder[], now: number): TableGroup[] {
  const map = new Map<string, WallOrder[]>()
  for (const o of orders) {
    const list = map.get(o.table_number)
    if (list) list.push(o)
    else map.set(o.table_number, [o])
  }
  return [...map.entries()]
    .map(([table, list]) => {
      const sorted = list.slice().sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id))
      return { table, orders: sorted, oldest: sorted[0].created_at, minutes: waitMinutes(sorted[0].created_at, now) }
    })
    .sort((a, b) => (a.oldest < b.oldest ? -1 : a.oldest > b.oldest ? 1 : 0))
}
