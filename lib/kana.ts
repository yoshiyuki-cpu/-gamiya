/** 名前の先頭の文字から、あいうえお順の「行」を出す。ひらがな・カタカナ・濁点・小さい字に対応。漢字などは 'その他'。 */
export type KanaRow = 'あ' | 'か' | 'さ' | 'た' | 'な' | 'は' | 'ま' | 'や' | 'ら' | 'わ' | 'その他'

export const KANA_ROWS: KanaRow[] = ['あ', 'か', 'さ', 'た', 'な', 'は', 'ま', 'や', 'ら', 'わ', 'その他']

const ROW_CHARS: Record<Exclude<KanaRow, 'その他'>, string> = {
  あ: 'あいうえおぁぃぅぇぉゔ',
  か: 'かきくけこゕゖ',
  さ: 'さしすせそ',
  た: 'たちつてとっ',
  な: 'なにぬねの',
  は: 'はひふへほ',
  ま: 'まみむめも',
  や: 'やゆよゃゅょ',
  ら: 'らりるれろ',
  わ: 'わをんゎ',
}

export function kanaRowOf(name: string): KanaRow {
  const first = name.trim().normalize('NFD')[0] ?? ''
  // カタカナ(30A1〜30F6)をひらがなに寄せる
  const code = first.charCodeAt(0)
  const hira = code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : first
  for (const row of Object.keys(ROW_CHARS) as Exclude<KanaRow, 'その他'>[]) {
    if (ROW_CHARS[row].includes(hira)) return row
  }
  return 'その他'
}

/** カタカナ・半端な文字をひらがなだけにそろえる(読みとして使える形にする)。使える文字が無ければ ''。 */
export function toHiraganaReading(raw: string): string {
  let out = ''
  for (const ch of raw.normalize('NFC')) {
    const code = ch.charCodeAt(0)
    if (code >= 0x30a1 && code <= 0x30f6) out += String.fromCharCode(code - 0x60)
    else if ((code >= 0x3041 && code <= 0x3096) || ch === 'ー') out += ch
  }
  return out
}

/** 並べるときの読み。読みがあればそれ、無ければ名前そのもの。 */
export function sortKeyOf(name: string, reading?: string | null): string {
  return reading && reading.trim() ? reading.trim() : name
}

/** 名前の先頭が、かな以外(漢字など)で、読みが無いと行が決まらないか。 */
export function needsReading(name: string): boolean {
  return kanaRowOf(name) === 'その他'
}
