import { useId } from 'react'
import { motion } from 'framer-motion'

/** Label + input with optional leading icon / trailing unit. */
export function TextField({
  label,
  icon,
  unit,
  hint,
  error,
  className = '',
  inputClassName = '',
  onChange,
  ...input
}) {
  const id = useId()
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <div
        className={`input input-group ${error ? '!border-danger/60' : ''}`}
      >
        {icon}
        <input
          id={id}
          {...input}
          onChange={(e) => onChange?.(e.target.value)}
          className={inputClassName}
        />
        {unit && (
          <span className="text-xs font-semibold text-navy/45 dark:text-slate-400 shrink-0">
            {unit}
          </span>
        )}
      </div>
      {(error || hint) && (
        <p
          className={`text-[11px] mt-1 ${error ? 'text-danger' : 'text-navy/50 dark:text-slate-500'}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}

export function NumField({ min, max, step = 'any', ...props }) {
  return (
    <TextField
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      {...props}
    />
  )
}

export function SelectField({ label, value, onChange, options, className = '' }) {
  const id = useId()
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className="input appearance-none bg-[length:16px] bg-no-repeat bg-[right_0.85rem_center]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394A3B8' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        }}
      >
        <option value="">—</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Accessible on/off switch. */
export function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition disabled:opacity-40 ${
        checked ? 'bg-teal' : 'bg-black/[.14] dark:bg-white/[.16]'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow"
        style={{ left: checked ? 'calc(100% - 1.375rem)' : '0.125rem' }}
      />
    </button>
  )
}

/** Row of selectable pills. */
export function PillGroup({ options, value, onChange, disabled, allowClear = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            data-active={active}
            onClick={() => onChange(active && allowClear ? '' : o.value)}
            className="pill"
          >
            {o.emoji && <span>{o.emoji}</span>}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
