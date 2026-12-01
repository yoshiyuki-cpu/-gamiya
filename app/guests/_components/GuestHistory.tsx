'use client'

import { useState } from 'react'
import { useGuestHistory } from '@/hooks/useGuestHistory'
import { buildHistoryCsv, RANK_ORDER } from '@/lib/guestHistory'
import type { HistoryDay } from '@/lib/guestHistory'
import { percent } from '@/lib/guestStats'
import { currentMonthKey, monthLabel, shiftMonth } from '@/lib/months'

const WEEKDAY = ['日', '月', '火', '水', '木', '金', '土']

function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return `${m}/${d}(${WEEKDAY[new Date(y, m - 1, d).getDay()]})`
}

function DayRow({ day, open, onToggle }: { day: HistoryDay; open: boolean; onToggle: () => void }) {
  const ranks = RANK_ORDER.filter((r) => day.ranks[r] > 0)
  return (
    <div className="visit-row">
      <div className="visit-row-head" role="button" tabIndex={0} onClick={onToggle}>
        <span className="tc-date">{dayLabel(day.date)}</span>
        <span className="visit-name">{day.groups}組</span>
        {day.regular > 0 ? <span className="regular-chip">常連{day.regular}</span> : null}
        <span className="gh-ranks">{ranks.map((r) => `${r}${day.ranks[r]}`).join(' ')}</span>
        <span className={`category-chevron${open ? '' : ' collapsed'}`} aria-hidden="true">
          ▼
        </span>
      </div>
      {open ? (
        <div className="gh-day-body">
          {day.rows.map((r) => (
            <div key={r.id} className="gh-guest">
              <div className="gh-guest-head">
                {r.rank ? <span className={`rank-badge rank-badge-${r.rank}`}>{r.rank}</span> : <span className="unrated-chip">未評価</span>}
                <span className="visit-name">{r.reservation_name ?? '(名前なし)'}</span>
                {r.is_regular ? <span className="regular-chip">常連</span> : null}
                {r.reservation_time ? <span className="visit-time">{r.reservation_time}</span> : null}
                {r.table_number ? <span className="history-table">卓{r.table_number}</span> : null}
              </div>
              {r.visit_reason ? <div className="history-text">来客動機: {r.visit_reason}</div> : null}
              {r.impression ? <div className="history-text">お客様の声: {r.impression}</div> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** これまでの記録を、月ごとに見る画面。読むだけ(直すのは「本日」の画面)。 */
export default function GuestHistory() {
  const [monthKey, setMonthKey] = useState(currentMonthKey)
  const [openDate, setOpenDate] = useState<string | null>(null)
  const { loading, error, days, totals } = useGuestHistory(monthKey)

  const downloadCsv = () => {
    const blob = new Blob([buildHistoryCsv(days)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `guests-${monthKey}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  const regularShare = percent(totals.regular, totals.groups)

  return (
    <>
      <div className="category">
        <div className="category-head">
          <div className="badge">月</div>
          <div>
            <div className="category-name">これまでの記録</div>
            <div className="category-sub">月ごとの組数・評価・常連さん</div>
          </div>
        </div>
        <div className="satisfaction-body">
          <div className="tc-month-nav">
            <button type="button" className="tc-month-btn" onClick={() => setMonthKey((m) => shiftMonth(m, -1))}>
              ◀
            </button>
            <span className="tc-month-label">{monthLabel(monthKey)}</span>
            <button type="button" className="tc-month-btn" onClick={() => setMonthKey((m) => shiftMonth(m, 1))}>
              ▶
            </button>
          </div>

          {error ? <div className="recorder-error">{error}</div> : null}

          {loading ? (
            <div className="empty-hint">読み込み中…</div>
          ) : totals.groups === 0 ? (
            <div className="empty-hint">この月の記録はありません。</div>
          ) : (
            <>
              <div className="gs-total">
                <span>営業した日</span>
                <strong>{totals.days}日</strong>
                <span>来店</span>
                <strong>{totals.groups}組</strong>
                <span>
                  うち常連さん <strong>{totals.regular}組</strong>
                  {regularShare != null ? <span className="gs-pct"> ({regularShare}%)</span> : null}
                </span>
              </div>
              <div className="gh-rank-row">
                {RANK_ORDER.map((r) => (
                  <div key={r} className="gh-rank-cell">
                    <span className={`rank-badge rank-badge-${r}`}>{r}</span>
                    <strong>{totals.ranks[r]}</strong>
                  </div>
                ))}
                <div className="gh-rank-cell">
                  <span className="unrated-chip">未</span>
                  <strong>{totals.unrated}</strong>
                </div>
              </div>
              <div className="gs-bands">
                {totals.stats.bands.map(({ band, tally }) => (
                  <div key={band.id} className="gs-band gs-band-key">
                    <div className="gs-band-head">
                      <span className="gs-band-label">{band.label}</span>
                      <span className="gs-band-groups">
                        <strong>{tally.groups}</strong>組
                        <span className="gs-pct"> 全体の{percent(tally.groups, totals.groups) ?? 0}%</span>
                      </span>
                    </div>
                    <div className="gs-band-foot">
                      <span>
                        常連さん <strong>{tally.regular}組</strong>
                      </span>
                      <span>
                        それ以外 <strong>{tally.groups - tally.regular}組</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="next-guest-btn satisfaction-submit" onClick={downloadCsv}>
                Excel用に書き出す(CSV)
              </button>
            </>
          )}
        </div>
      </div>

      {!loading && days.length > 0 ? (
        <div className="category">
          <div className="category-head">
            <div className="badge">日</div>
            <div>
              <div className="category-name">日ごとの記録</div>
              <div className="category-sub">タップすると、その日の組ごとの内容が見られます</div>
            </div>
          </div>
          <div className="items">
            {days.map((d) => (
              <DayRow key={d.date} day={d} open={openDate === d.date} onToggle={() => setOpenDate(openDate === d.date ? null : d.date)} />
            ))}
          </div>
        </div>
      ) : null}
    </>
  )
}
