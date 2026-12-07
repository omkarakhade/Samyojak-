'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

function Row({ label, ok, note }: { label: string; ok: boolean; note?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-white/10 text-sm">
      <span className="text-gray-300">{label}</span>
      <span className={ok ? 'text-emerald-400' : 'text-red-400'}>{ok ? '✅ OK' : '❌ Problem'}{note ? ` · ${note}` : ''}</span>
    </div>
  )
}

export default function HealthPage() {
  const [res, setRes] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const run = async () => {
    setLoading(true); setError(''); setRes(null)
    try {
      const { data: sess } = await supabase.auth.getSession()
      const r = await fetch('/api/admin/health', { headers: { Authorization: `Bearer ${sess.session?.access_token || ''}` } })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Check failed')
      setRes(d)
    } catch (e: any) {
      setError(e?.message || 'Check failed')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-1">Health check</h1>
        <p className="text-sm text-gray-400 mb-5">Supabase database, settings and the daily cleanup job. Admin only.</p>
        <button onClick={run} disabled={loading}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white font-bold text-sm disabled:opacity-50">
          {loading ? 'Checking…' : 'Run health check'}
        </button>
        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
        {res && (
          <div className="mt-6 space-y-6">
            <p className={`text-lg font-bold ${res.allOk ? 'text-emerald-400' : 'text-red-400'}`}>
              {res.allOk ? '✅ Everything is working' : '❌ Something needs attention'}
            </p>
            <section>
              <h2 className="text-white font-bold mb-2">Database</h2>
              <Row label="Read" ok={!!res.read?.ok} note={res.read?.ok ? `${res.read.records} records, ${res.read.ms} ms (limit ${res.read.cap} per trial account, ${res.read.paidCap} once paid)` : res.read?.error} />
              <Row label="Write, read back, delete" ok={!!res.write?.ok} note={res.write?.error} />
              <Row label="Accounts table" ok={!!res.accounts?.ok} note={res.accounts?.error} />
            </section>
            {res.accounts?.ok && (
              <section>
                <h2 className="text-white font-bold mb-2">Accounts</h2>
                <div className="text-sm text-gray-300 space-y-1">
                  {Object.entries(res.accounts.byStatus || {}).map(([k, v]) => <div key={k}>{k}: {String(v)}</div>)}
                  <div>Never paid: {res.accounts.neverPaid} · Paid at least once: {res.accounts.paidEver}</div>
                  <div>Data due for deletion at the next daily run: {res.accounts.dueForCleanup}</div>
                </div>
              </section>
            )}
            <section>
              <h2 className="text-white font-bold mb-2">Settings (present or missing)</h2>
              {Object.entries(res.settings || {}).map(([k, v]) => <Row key={k} label={k} ok={!!v} />)}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
