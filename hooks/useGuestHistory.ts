'use client'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { GuestSatisfactionRecord } from '@/lib/supabase'
import { businessDayRange } from '@/lib/checklist'
import { groupByDay, totalsOf } from '@/lib/guestHistory'
import { monthRange } from '@/lib/months'

/** 1か月ぶんのお客様評価の記録(営業日=昼12時区切り)。 */
export function useGuestHistory(monthKey: string) {
  const [loaded, setLoaded] = useState<string | null>(null)
  const [rows, setRows] = useState<GuestSatisfactionRecord[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { start, end } = monthRange(monthKey)
      const { data, error: err } = await supabase
        .from('guest_satisfaction_records')
        .select('*')
        .gte('created_at', businessDayRange(start).start)
        .lt('created_at', businessDayRange(end).end)
        .order('created_at', { ascending: true })
        .limit(5000)
      if (cancelled) return
      setError(err ? '記録を読み込めませんでした。電波を確かめて、開き直してください。' : null)
      setRows(err ? [] : ((data ?? []) as GuestSatisfactionRecord[]))
      setLoaded(monthKey)
    })()
    return () => {
      cancelled = true
    }
  }, [monthKey])

  const days = useMemo(() => groupByDay(rows), [rows])
  const totals = useMemo(() => totalsOf(days, rows), [days, rows])
  return { loading: loaded !== monthKey, error, days, totals }
}
