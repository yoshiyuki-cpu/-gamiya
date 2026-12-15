// 音声の文字起こし。Aqua Voice(Avalon API)のキーがあれば先にそちらを使い、
// 使えなかったとき(未設定・失敗・空の結果)は、これまでの Whisper に自動で切り替える。
// どちらも「OpenAI互換」の POST /audio/transcriptions で、住所・キー・モデル名だけが違う。
// OpenAIのSDKは接続エラーが出たため、素の fetch + FormData で呼ぶ(app/api/transcribe-meeting/route.ts の説明を参照)。

export type TranscribeResult = { text: string; engine: 'aqua' | 'whisper' }

type Engine = { name: 'aqua' | 'whisper'; url: string; key: string; model: string }

function engines(): Engine[] {
  const list: Engine[] = []
  const aquaKey = process.env.AQUA_API_KEY
  // VOICE_ENGINE=whisper にすると、Aquaのキーが入っていても使わない(すぐ元に戻せる)。
  if (aquaKey && process.env.VOICE_ENGINE !== 'whisper') {
    list.push({
      name: 'aqua',
      url: `${process.env.AQUA_API_BASE || 'https://api.aquavoice.com/v1'}/audio/transcriptions`,
      key: aquaKey,
      model: process.env.AQUA_MODEL || 'avalon-2',
    })
  }
  list.push({
    name: 'whisper',
    url: `${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/transcriptions`,
    key: process.env.OPENAI_API_KEY ?? '',
    model: 'whisper-1',
  })
  return list
}

async function callOnce(engine: Engine, audio: Blob, filename: string, withLanguage: boolean): Promise<string> {
  const form = new FormData()
  form.append('file', audio, filename)
  form.append('model', engine.model)
  if (withLanguage) form.append('language', 'ja')
  const res = await fetch(engine.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${engine.key}` },
    body: form,
    // Aquaが遅いときは30秒で見切って Whisper に任せる。Whisperは、これまで通り時間を区切らない。
    ...(engine.name === 'aqua' ? { signal: AbortSignal.timeout(30000) } : {}),
  })
  const json = (await res.json().catch(() => ({}))) as { text?: unknown; error?: { message?: string } | string }
  if (!res.ok) {
    const msg = typeof json.error === 'string' ? json.error : json.error?.message
    throw Object.assign(new Error(msg || `${engine.name} API error (${res.status})`), { status: res.status })
  }
  return String(json.text ?? '').trim()
}

/** 文字起こし。Aqua → Whisper の順に試す。両方だめなら例外。 */
export async function transcribeAudio(audio: Blob, filename: string): Promise<TranscribeResult> {
  let lastError: unknown = null
  for (const engine of engines()) {
    try {
      let text: string
      try {
        text = await callOnce(engine, audio, filename, true)
      } catch (err) {
        // 「language」を受け付けない相手のときは、付けずにもう一度だけ試す。
        const status = (err as { status?: number }).status
        if (engine.name === 'aqua' && (status === 400 || status === 422)) text = await callOnce(engine, audio, filename, false)
        else throw err
      }
      // Aquaが空を返したときは、Whisperに任せる。Whisperが空なら、空のまま返す。
      if (!text && engine.name === 'aqua') continue
      return { text, engine: engine.name }
    } catch (err) {
      lastError = err
      console.error(`transcribe via ${engine.name} failed`, err)
    }
  }
  throw lastError instanceof Error ? lastError : new Error('transcription failed')
}
