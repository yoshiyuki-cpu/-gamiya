import { RESET_HOUR } from './businessDay'
import { summarizeGuests } from './guestStats'
import type { GuestSatisfactionRecord, SatisfactionRank } from './supabase'

export const RANK_ORDER: SatisfactionRank[] = ['S', 'A', 'B', 'C', 'D', 'E']

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** 記録した時刻から、その営業日('YYYY-MM-DD')を出す。昼12時で日が替わる。 */
export function businessDayKeyOf(iso: string): string {
  const d = new Date(Date.parse(iso) - RESET_HOUR * 3600 * 1000)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export type HistoryDay = {
  date: string
  groups: number
  regular: number
  unrated: number
  ranks: Record<SatisfactionRank, number>
  rows: GuestSatisfactionRecord[]
}

function emptyRanks(): Record<SatisfactionRank, number> {
  return { S: 0, A: 0, B: 0, C: 0, D: 0, E: 0 }
}

/** 営業日ごとにまとめる。日は新しい順、日の中は予約時間の順(深夜は後ろ)。 */
export function groupByDay(rows: GuestSatisfactionRecord[]): HistoryDay[] {
  const map = new Map<string, HistoryDay>()
  for (const r of rows) {
    const date = businessDayKeyOf(r.created_at)
    const day = map.get(date) ?? { date, groups: 0, regular: 0, unrated: 0, ranks: emptyRanks(), rows: [] }
    day.groups += 1
    if (r.is_regular) day.regular += 1
    if (r.rank) day.ranks[r.rank] += 1
    else day.unrated += 1
    day.rows.push(r)
    map.set(date, day)
  }
  const sortKey = (t: string | null) => {
    if (!t) return 9999
    const m = /^(\d{1,2}):(\d{2})/.exec(t)
    if (!m) return 9999
    const h = Number(m[1])
    return (h < 12 ? h + 24 : h) * 60 + Number(m[2])
  }
  for (const day of map.values()) {
    day.rows.sort((a, b) => sortKey(a.reservation_time) - sortKey(b.reservation_time) || a.id - b.id)
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export type MonthTotals = {
  days: number
  groups: number
  regular: number
  unrated: number
  ranks: Record<SatisfactionRank, number>
  stats: ReturnType<typeof summarizeGuests>
}

export function totalsOf(days: HistoryDay[], rows: GuestSatisfactionRecord[]): MonthTotals {
  const ranks = emptyRanks()
  let groups = 0
  let regular = 0
  let unrated = 0
  for (const d of days) {
    groups += d.groups
    regular += d.regular
    unrated += d.unrated
    for (const k of RANK_ORDER) ranks[k] += d.ranks[k]
  }
  return { days: days.length, groups, regular, unrated, ranks, stats: summarizeGuests(rows) }
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

/** Excelで開ける形(先頭にBOM)。 */
export function buildHistoryCsv(days: HistoryDay[]): string {
  const header = ['営業日', '予約時間', 'ご予約名', '卓', '常連', '評価', '来客動機', 'お客様の声']
  const lines: string[][] = []
  for (const d of [...days].reverse()) {
    for (const r of d.rows) {
      lines.push([
        d.date,
        r.reservation_time ?? '',
        r.reservation_name ?? '',
        r.table_number ?? '',
        r.is_regular ? '常連' : '',
        r.rank ?? '',
        r.visit_reason ?? '',
        r.impression ?? '',
      ])
    }
  }
  return '﻿' + [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n')
}
