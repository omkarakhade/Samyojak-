// Speaking to the chat: the browser turns speech into text (free, no audio is sent to Samyojak), the text lands in the
// message box and the owner presses Send. Pure helpers only; the microphone code is in components/VoiceButton.tsx.

export const VOICE_LANGS = [
  { code: 'en-IN', short: 'EN', label: 'English (India)' },
  { code: 'hi-IN', short: 'हिं', label: 'Hindi' },
  { code: 'mr-IN', short: 'मरा', label: 'Marathi' },
  { code: 'en-US', short: 'US', label: 'English (US)' },
  { code: 'en-GB', short: 'UK', label: 'English (UK)' },
] as const

/** Text already typed + what was just spoken, with one space between and no stray whitespace. */
export function mergeTranscript(typed: string, spoken: string): string {
  const a = typed.replace(/\s+$/, '')
  const b = spoken.replace(/\s+/g, ' ').trim()
  if (!b) return typed
  return a ? `${a} ${b}` : b
}

export function nextLang(code: string): string {
  const i = VOICE_LANGS.findIndex(l => l.code === code)
  return VOICE_LANGS[(i + 1) % VOICE_LANGS.length].code
}

export function langShort(code: string): string {
  return VOICE_LANGS.find(l => l.code === code)?.short || 'EN'
}
