'use client'

import { useState } from 'react'

export function CheckBox({
  label = 'Verify inputs in system submission.',
  submitLabel = 'Register document',
}: {
  label?: string
  submitLabel?: string
}) {
  const [checked, setChecked] = useState(false)

  return (
    <div
      style={{
        gridColumn: '1 / -1',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '12px',
      }}
    >
      {/* Alert-style checkbox banner using your CSS tokens */}
      <label
        className="noprint"
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: '12px',
          width: '100%',
          padding: '12px 14px',
          borderRadius: 'var(--radius)',
          color: '#fa0c00',
          fontWeight: 600,
          fontSize: '14px',
          lineHeight: 1.4,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          style={{
            width: '16px',
            height: '16px',
            flexShrink: 0,
            margin: 0,
            accentColor: 'var(--navy)',
            cursor: 'pointer',
          }}
        />
        <span>{label}</span>
      </label>

      {/* Uses your existing .primary and button:disabled rules */}
      <button type="submit" className="primary" disabled={!checked}>
        {submitLabel}
      </button>
    </div>
  )
}
