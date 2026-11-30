export function Card({
  children,
  className = '',
  pad = 'md',
  as: As = 'div',
  ...rest
}) {
  const p =
    pad === 'sm' ? 'p-3' : pad === 'lg' ? 'p-6' : pad === 'none' ? '' : 'p-5'
  return (
    <As className={`card ${p} ${className}`} {...rest}>
      {children}
    </As>
  )
}

export function CardTitle({ icon: Icon, children, action }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      {Icon && <Icon className="w-4 h-4 text-teal shrink-0" />}
      <h2 className="font-bold text-navy dark:text-white text-sm uppercase tracking-wider">
        {children}
      </h2>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  )
}
