import { createClient } from '@supabase/supabase-js'

// Fall back to harmless placeholders so module evaluation never throws during
// Next.js's build-time page-data collection (which runs even for
// force-dynamic routes). The real values are still used whenever the env
// vars are actually set — this only guards against a missing/misconfigured
// env var crashing the whole build instead of failing loudly in the browser.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Category = {
  id: string
  badge: string
  name: string
  sub: string
  sort_order: number
}

export type Item = {
  id: number
  category_id: string
  text: string
  has_quantity: boolean
  // 手順メモ。チェックも数量も付かない、読むだけの行。
  // 「トイレ清掃」のように、作業そのものは別の1項目で数えていて、
  // 中身だけを手順として画面に残したいときに使う。
  is_note: boolean
  sort_order: number
  updated_at: string
  created_at: string
}

export type DailyRecord = {
  id: number
  item_id: number
  record_date: string
  checked: boolean
  quantity_value: string | null
  checked_time: string | null
  staff_name: string | null
  updated_at: string
}

// 1件 = 1回の勤務。work_date は営業日(昼12時区切り)なので、
// 深夜までの勤務も出勤した日の1件としてまとまる。
export type TimeEntry = {
  id: number
  staff_name: string
  work_date: string
  clock_in: string | null
  clock_out: string | null
  note: string | null
  // 退勤のときに入れた、ドリンクのおかわり杯数。SQL未実行の間は列ごと無い。
  drink_refills?: number | null
  // 出勤のときに身だしなみを確認してくれた相手。SQL未実行の間は列ごと無い。
  hygiene_partner?: string | null
  created_at: string
  updated_at: string
}

export type TimeBreak = {
  id: number
  entry_id: number
  break_start: string
  break_end: string | null
  created_at: string
}

// 時間は「17:00から15分刻みで何コマ目か」で持つ。
// start_slot 0 = 17:00、duration_slots 6 = 90分。
export type Reservation = {
  id: number
  reserve_date: string
  // 1組が複数の卓を使うことがある(座敷を繋ぐ大人数)。
  seats: string[]
  start_slot: number
  duration_slots: number
  name: string | null
  party_size: number | null
  child_size: number | null
  phone: string | null
  course: string | null
  note: string | null
  source: string | null
  status: 'booked' | 'seated' | 'done' | 'cancelled' | 'noshow'
  seated_at: string | null
  left_at: string | null
  is_walk_in: boolean
  // Slackの投稿から入れた予約は、元の投稿と紐付く(取消の返信で探すため)。
  slack_channel: string | null
  slack_ts: string | null
  created_at: string
  updated_at: string
}

export type StaffName = {
  id: number
  name: string
  // シフトの区分。タイムカードだけを使っていた頃の行にも既定値が入る。
  role: 'staff' | 'parttime'
  position: 'hall' | 'kitchen' | 'both'
  active: boolean
  // true の人は、出勤の前に「ポストの確認をしました」を押さないと出勤できない。
  checks_post: boolean
  created_at: string
}

// 行が存在する = その営業日にポスト(郵便受け)を確認した、という意味。
// 店長・赤木のどちらかが出勤時に1回押せば、その日はもう出ない(共有の確認)。
export type PostCheck = {
  id: number
  check_date: string
  staff_name: string | null
  created_at: string
}

// 1営業日につき1行。店長・赤木が退勤のときに入れる「今日断った組数」。
export type TurnawayCount = {
  id: number
  count_date: string
  groups: number
  staff_name: string | null
  created_at: string
  updated_at: string
}

export type ShiftRequirement = {
  weekday: number
  total_needed: number
  hall_needed: number
  kitchen_needed: number
  staff_needed: number
  updated_at: string
}

export type ShiftRequirementOverride = {
  work_date: string
  total_needed: number
  hall_needed: number
  kitchen_needed: number
  staff_needed: number
  note: string | null
  created_at: string
  updated_at: string
}

export type ShiftRequest = {
  id: number
  staff_name: string
  work_date: string
  kind: 'off' | 'want'
  note: string | null
  created_at: string
  updated_at: string
}

export type ShiftAssignment = {
  id: number
  staff_name: string
  work_date: string
  created_at: string
  updated_at: string
}

export type ShiftSubmission = {
  id: number
  staff_name: string
  period_key: string
  submitted_at: string
}

export type ShiftSettings = {
  id: number
  first_half_deadline_day: number
  second_half_deadline_day: number
  updated_at: string
}

export type WallMenuItem = {
  id: number
  name: string
  sort_order: number
  // ひらがなの読み。あいうえお順の並びに使う。SQL未実行の間は列ごと無い。
  reading?: string | null
  created_at: string
}

export type WallOrder = {
  id: number
  table_number: string
  item_name: string
  quantity: number
  staff_name: string | null
  created_at: string
  completed_at: string | null
}

// 行が存在する = その営業日にXへ投稿した、という意味。未投稿の日は行が無い。
export type XPost = {
  id: number
  post_date: string
  posted_at: string
  staff_name: string | null
  memo: string | null
  created_at: string
}

// 行が存在する = その営業日の朝に「前日分の報告業務」を済ませた、という意味。
// president_note は社長への報告内容。「特になし」なら null。
export type ReportCheck = {
  id: number
  check_date: string
  staff_name: string | null
  president_note: string | null
  created_at: string
  updated_at: string
}

export type DailyReport = {
  id: number
  report_date: string
  summary: string
  stats: Record<string, number> | null
  created_at: string
}

export type Recipe = {
  id: number
  category: string
  name: string
  prep_time: string | null
  ingredients: string | null
  steps: string | null
  notes: string | null
  photo_url: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export type GuestCheckItem = {
  id: number
  text: string
  sort_order: number
  created_at: string
  updated_at: string
}

export type GuestCheckSession = {
  id: number
  table_number: string
  item_id: number
  checked_at: string
}

export type SatisfactionRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'E'

// 1組(1グループ)のお客様の記録。予約名・予約時間で先に登録しておき、
// 帰り際に rank(S〜E)とお客様の声を書き足す台帳として使う。
export type GuestSatisfactionRecord = {
  id: number
  rank: SatisfactionRank | null
  // 予約表から取り込んだ組は、元の予約とここで紐付く。
  reservation_id: number | null
  table_number: string | null
  reservation_name: string | null
  reservation_time: string | null
  visit_reason: string | null
  impression: string | null
  // 常連さん。SQL未実行の間は列ごと無い。
  is_regular?: boolean
  created_at: string
  updated_at: string
}

// ---- 在庫と発注 ----
// 在庫の数そのものは daily_records.quantity_value(開店前チェックの数量入力)にある。

export type Supplier = {
  id: number
  name: string
  email: string | null
  note: string | null
  active: boolean
  created_at: string
  updated_at: string
}

/** 開店前チェックの数量入力の項目に付ける、発注の決めごと。 */
export type StockRule = {
  id: number
  item_id: number
  supplier_id: number | null
  threshold: number
  order_qty: number
  unit: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export type StockOrder = {
  id: number
  item_id: number
  supplier_id: number | null
  qty: number
  unit: string | null
  staff_name: string | null
  note: string | null
  ordered_at: string
}

// ---- 原価 ----
// 材料は「買う量と値段」で持ち、単価(円/g)は画面で計算する。

export type Ingredient = {
  id: number
  name: string
  // 肉 / 野菜 / 海鮮 / 調味料 / その他
  category: string
  unit: string
  pack_qty: number
  pack_price: number
  // 歩留まり(%)。掃除して使える割合。100 なら全部使える
  yield_rate: number
  note: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export type MenuItem = {
  id: number
  name: string
  category: string
  price: number | null
  target_rate: number | null
  note: string | null
  active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

/** 1皿に使う材料と量。 */
export type MenuIngredient = {
  id: number
  menu_item_id: number
  ingredient_id: number
  qty: number
  created_at: string
  updated_at: string
}

export type ReflectionKind = 'good' | 'bad'

/** スタッフが書いた「良かった事」「悪かった事」1つ。 */
export type Reflection = {
  id: number
  note_date: string
  kind: ReflectionKind
  body: string
  staff_name: string | null
  resolved_at: string | null
  resolved_by: string | null
  resolve_note: string | null
  hidden: boolean
  created_at: string
  updated_at: string
}

export type MeetingStatus = 'recorded' | 'transcribing' | 'transcribed' | 'summarizing' | 'done' | 'error'

export type Meeting = {
  id: number
  meeting_date: string
  category: string
  title: string | null
  memo: string | null
  audio_url: string | null
  transcript: string | null
  summary_overview: string | null
  summary_decisions: string | null
  summary_action_items: string | null
  status: MeetingStatus
  error_message: string | null
  created_at: string
  updated_at: string
}
