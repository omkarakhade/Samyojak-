'use client'

import { useEffect, useRef } from 'react'
import './hero-demo.css'

// Looping product preview for the homepage: type a request, approve it, watch the numbers change,
// then the cursor opens Reports. Pure CSS timeline (see hero-demo.css). All figures are sample data.

export default function HeroDemo() {
  const win = useRef<HTMLDivElement>(null)
  const confirm = useRef<HTMLSpanElement>(null)
  const tab = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const place = () => {
      const w = win.current, c = confirm.current, t = tab.current
      if (!w || !c || !t) return
      const wr = w.getBoundingClientRect()
      const cr = c.getBoundingClientRect()
      const tr = t.getBoundingClientRect()
      w.style.setProperty('--cx1', `${cr.left - wr.left + cr.width * 0.45}px`)
      w.style.setProperty('--cy1', `${cr.top - wr.top + cr.height * 0.35}px`)
      w.style.setProperty('--cx2', `${tr.left - wr.left + tr.width * 0.45}px`)
      w.style.setProperty('--cy2', `${tr.top - wr.top + tr.height * 0.35}px`)
    }
    place()
    const id = setTimeout(place, 400)
    window.addEventListener('resize', place)
    return () => { clearTimeout(id); window.removeEventListener('resize', place) }
  }, [])

  return (
    <div className="hd">
      <div className="hd-win" ref={win} aria-label="Animated example: asking Samyojak to create an invoice, approving it, then opening Reports">
        <div className="hd-tabs">
          <span className="hd-tab hd-t1">Ask</span>
          <span className="hd-tab hd-t2" ref={tab}>Reports</span>
        </div>
        <div className="hd-stage">
          <div className="hd-view hd-vc">
            <div className="hd-kr">
              <div className="hd-k">Billed this month<b><span className="hd-n1">₹6,42,000</span><span className="hd-n2">₹7,60,000</span></b><div className="hd-flash" /></div>
              <div className="hd-k">Still to collect<b>₹2,84,500</b></div>
              <div className="hd-k">Cash in hand<b>₹1,96,300</b></div>
            </div>
            <div className="hd-me">Invoice Sharma 2 laptops at 50k</div>
            <div className="hd-card">
              <div className="hd-h"><span className="hd-h1">Waiting for your OK · nothing saved yet</span><span className="hd-h2">Saved · INV-0052 created</span></div>
              <div className="hd-r"><span>Invoice for <b>Sharma Traders</b></span><span>2 × ₹50,000</span></div>
              <div className="hd-r"><span>GST 18%</span><span>₹18,000</span></div>
              <div className="hd-r"><b>Total</b><b>₹1,18,000</b></div>
              <div className="hd-r" style={{ color: '#7A7466' }}><span>Stock: Laptop 9 → 7</span><span /></div>
              <div className="hd-btns">
                <span className="hd-confirm" ref={confirm}>Confirm</span>
                <span className="hd-ghost">Change</span>
                <span className="hd-ghost">Cancel</span>
                <span className="hd-undo">↶ Undo</span>
              </div>
            </div>
            <div className="hd-chip"><b>Noticed:</b> Sharma has paid late 3 times. Ask for a 50% advance?</div>
            <div className="hd-type"><span className="ph">Type, speak or snap a bill…</span><span className="t">Invoice Sharma 2 laptops at 50k</span></div>
          </div>
          <div className="hd-view hd-vd">
            <div className="lab">This month · sample data</div>
            <div className="hd-dt">Reports</div>
            <div className="hd-bars">
              <i style={{ height: '38%' }} /><i style={{ height: '52%' }} /><i style={{ height: '44%' }} />
              <i style={{ height: '66%' }} /><i style={{ height: '58%' }} /><i className="a" style={{ height: '92%' }} />
            </div>
            <div className="hd-leg"><div>Billed<b>₹7,60,000</b></div><div>Collected<b>₹4,75,500</b></div><div>Margin<b>31%</b></div></div>
          </div>
        </div>
        <svg className="hd-cur" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 2l7.5 18 2.6-7.4L20.6 10z" fill="#14120F" stroke="#FCFAF4" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 items-center">
        <div className="hd-sheet">
          <div className="sh"><span>▦ your-customers.xlsx</span><span>your file</span></div>
          <div className="sr c"><span>Party Name</span><span>Bill Amt</span><span>Qty Left</span></div>
          <div className="sr"><span>Sharma Trd.</span><span>1,18,000</span><span>7</span></div>
          <div className="sr"><span>Rao Traders</span><span>24,000</span><span>40</span></div>
        </div>
        <div className="hd-map"><em>Adapted:</em> Party Name → Customer<br />Bill Amt → Invoice · Qty Left → Stock<br /><span style={{ color: '#B9B4A6' }}>Your names stay as they are.</span></div>
      </div>
    </div>
  )
}
