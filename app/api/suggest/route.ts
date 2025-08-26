import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'edge'

export async function POST(req: NextRequest) {
  try {
    const { occasion = 'casual', preference = 'natural' } = await req.json()
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ tip: '', error: 'Missing OPENAI_API_KEY' }, { status: 200 })
    }

    const prompt = `You are an upbeat personal stylist. Give ONE punchy line (max 25 words) suggesting a lip shade and simple outfit for a ${occasion} look. Preference: ${preference}.`

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: 'You are a concise, friendly stylist.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      })
    })

    if (!resp.ok) {
      const t = await resp.text()
      return NextResponse.json({ tip: '', error: t.slice(0,200) }, { status: 500 })
    }

    const data = await resp.json()
    const tip = data?.choices?.[0]?.message?.content?.trim() || ''
    return NextResponse.json({ tip })
  } catch (e:any) {
    return NextResponse.json({ tip: '', error: e.message || 'Unknown error' }, { status: 500 })
  }
}
