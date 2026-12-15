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
