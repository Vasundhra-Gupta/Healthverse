export function Page({ children, className = '', width = 'md' }) {
  const max =
    width === 'lg' ? 'max-w-4xl' : width === 'sm' ? 'max-w-lg' : 'max-w-2xl'
  return (
    <div
      className={`${max} mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-24 md:pb-8 ${className}`}
    >
      <div className="space-y-4">{children}</div>
    </div>
  )
}
