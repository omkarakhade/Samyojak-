'use client'
import React, { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { mergeTranscript, nextLang, langShort } from '@/lib/voice'

// Mic for the chat box. Dictation only: the words appear in the box and the owner reviews them before Send.
export default function VoiceButton({
  getText,
  setText,
  disabled,
}: {
  getText: () => string
  setText: (t: string) => void
  disabled?: boolean
}) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [lang, setLang] = useState('en-IN')
  const [msg, setMsg] = useState('')
  const recRef = useRef<any>(null)
  const baseRef = useRef('')

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    setSupported(!!SR)
    try { const saved = localStorage.getItem('voice_lang'); if (saved) setLang(saved) } catch { /* fine */ }
    return () => { try { recRef.current?.abort() } catch { /* already stopped */ } }
  }, [])

  const stop = () => { try { recRef.current?.stop() } catch { /* already stopped */ } }

  const start = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return
    setMsg('')
    const rec = new SR()
    rec.lang = lang
    rec.interimResults = true
    rec.continuous = true
    baseRef.current = getText()
    rec.onresult = (e: any) => {
      let spoken = ''
      for (let i = 0; i < e.results.length; i++) spoken += e.results[i][0].transcript + ' '
      setText(mergeTranscript(baseRef.current, spoken))
    }
    rec.onerror = (e: any) => {
      const code = String(e?.error || '')
      if (code === 'not-allowed' || code === 'service-not-allowed') setMsg('Microphone permission is off. Allow it in the browser settings for this site.')
      else if (code === 'no-speech') setMsg('I did not hear anything. Try again.')
      else if (code !== 'aborted') setMsg('Voice did not work: ' + code)
      setListening(false)
    }
    rec.onend = () => setListening(false)
    recRef.current = rec
    try { rec.start(); setListening(true) } catch { setListening(false) }
  }

  if (!supported) return null
  return (
    <div className="flex items-stretch gap-1 flex-shrink-0 relative">
      <button
        type="button"
        onClick={listening ? stop : start}
        disabled={disabled}
        aria-label={listening ? 'Stop listening' : 'Speak your message'}
        title={listening ? 'Stop' : 'Speak instead of typing'}
        className="px-4 py-4 rounded-2xl font-bold text-sm disabled:opacity-40"
        style={listening
          ? { background: '#EF4444', color: 'white', border: '1.5px solid #EF4444' }
          : { background: '#EDE9FE', color: '#8B5CF6', border: '1.5px solid #C4B5FD' }}>
        {listening ? <Square size={18} /> : <Mic size={18} />}
      </button>
      <button
        type="button"
        onClick={() => { const n = nextLang(lang); setLang(n); try { localStorage.setItem('voice_lang', n) } catch { /* fine */ } }}
        disabled={listening}
        title="Language you speak in. Tap to change."
        className="px-2 rounded-xl text-xs font-bold disabled:opacity-40"
        style={{ background: '#F5F3FF', color: '#6D28D9', border: '1.5px solid #DDD6FE' }}>
        {langShort(lang)}
      </button>
      {msg && <div className="absolute bottom-full mb-2 left-0 w-64 text-xs bg-amber-50 border border-amber-300 text-amber-900 rounded-lg p-2 z-10">{msg}</div>}
    </div>
  )
}
