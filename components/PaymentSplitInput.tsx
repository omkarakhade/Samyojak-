'use client'
import React from 'react'
import { PaymentPart } from '@/lib/paymentSplit'

// Split payment entry: part cash, part UPI/online, part card. Used by Invoices and the Counter.
export const SPLIT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'] as const

export function partsFromAmounts(amounts: Record<string, string>): PaymentPart[] {
  // 'Platform' is not typed by hand: the Counter fills it for Zomato / Swiggy orders (paid through the app).
  return [...SPLIT_METHODS, 'Platform']
    .map(m => ({ method: m as string, amount: Number(amounts[m]) || 0 }))
    .filter(p => p.amount > 0)
}

export default function PaymentSplitInput({
  total,
  amounts,
  onChange,
  symbol = '₹',
}: {
  total: number
  amounts: Record<string, string>
  onChange: (next: Record<string, string>) => void
  symbol?: string
}) {
  const got = SPLIT_METHODS.reduce((n, m) => n + (Number(amounts[m]) || 0), 0)
  const left = Math.round((total - got) * 100) / 100
  const fullIn = (m: string) => onChange({ [m]: String(total) })
  return (
    <div className="rounded-xl border border-gray-200 dark:border-white/20 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold uppercase tracking-wide dark:text-gray-300" style={{ fontFamily: 'Outfit' }}>
          Payment received now
        </span>
        <span className="text-xs text-gray-500">Leave empty if not paid yet</span>
      </div>
      {total > 0 && (
        <div className="flex gap-2 flex-wrap">
          {SPLIT_METHODS.map(m => (
            <button key={m} type="button" onClick={() => fullIn(m)}
              className="px-2 py-1 rounded-lg text-xs border border-gray-300 dark:border-white/20 hover:bg-gray-50 dark:hover:bg-white/10 dark:text-gray-200">
              All {m}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {SPLIT_METHODS.map(m => (
          <label key={m} className="block">
            <span className="block text-xs text-gray-500 mb-1">{m}</span>
            <input
              type="number" min="0" inputMode="decimal" placeholder="0"
              value={amounts[m] || ''}
              onChange={e => onChange({ ...amounts, [m]: e.target.value })}
              className="w-full border border-gray-300 dark:border-white/20 rounded-xl px-3 py-2 text-sm outline-none dark:bg-white/5 dark:text-white" />
          </label>
        ))}
      </div>
      {total > 0 && got > 0 && (
        <p className={'text-xs font-semibold ' + (left > 0 ? 'text-amber-600' : left < 0 ? 'text-blue-600' : 'text-emerald-600')}>
          {left > 0
            ? `${symbol}${left.toLocaleString()} still to pay: stays on the invoice as balance due`
            : left < 0
              ? `Give ${symbol}${Math.abs(left).toLocaleString()} back as change`
              : 'Paid in full'}
        </p>
      )}
    </div>
  )
}
