import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'
import { toHiraganaReading } from '@/lib/kana'

// 漢字で始まるメニュー名の「読み(ひらがな)」を調べる。あいうえお順の行に入れるために使う。
export const dynamic = 'force-dynamic'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder-anthropic-key' })

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const names: string[] = Array.isArray(body?.names)
    ? body.names.filter((n: unknown): n is string => typeof n === 'string' && n.trim() !== '').slice(0, 60)
    : []
  if (names.length === 0) return NextResponse.json({ readings: {} })

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1500,
      messages: [
        {
          role: 'user',
          content:
            '焼肉店のメニュー名の「読み」を、ひらがなだけで答えてください。焼肉店での一般的な読み方にしてください' +
            '(例: 上カルビ→じょうかるび、塩タン→しおたん)。' +
            '次のJSONだけを返してください(説明は不要): {"readings": {"メニュー名": "よみ"}}\n\n' +
            JSON.stringify(names),
        },
      ],
    })
    const block = message.content[0]
    const text = block.type === 'text' ? block.text : ''
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { readings?: Record<string, unknown> }
    const readings: Record<string, string> = {}
    for (const name of names) {
      const raw = json.readings?.[name]
      const hira = typeof raw === 'string' ? toHiraganaReading(raw) : ''
      if (hira) readings[name] = hira
    }
    return NextResponse.json({ readings })
  } catch (err) {
    console.error('menu-readings error', err)
    return NextResponse.json({ error: '読みを調べられませんでした' }, { status: 500 })
  }
}
