import { scoreColor } from '../lib/colors.js'

export function Heatmap({ days = [] }) {
  const cols = []
  for (let i = 0; i < days.length; i += 7) cols.push(days.slice(i, i + 7))
  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1">
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {col.map((d) => {
              const bg = !d.active
                ? 'bg-black/[.06] dark:bg-white/[.06]'
                : d.avg_meal_score != null
                  ? ''
                  : 'bg-teal/30'
              const style =
                d.active && d.avg_meal_score != null
                  ? { background: scoreColor(d.avg_meal_score) }
                  : undefined
              return (
                <div
                  key={d.date}
                  title={`${d.date} — ${d.meals || 0} meals`}
                  className={`w-3.5 h-3.5 rounded-[3px] ${bg}`}
                  style={style}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
