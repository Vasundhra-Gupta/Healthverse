import { scoreColor } from '../lib/colors.js'
import { parseLocalDate, shortDate } from '../lib/format.js'

/** GitHub-style grid: columns are weeks (Mon→Sun), colour = avg meal score. */
export function Heatmap({ days = [] }) {
  if (!days.length) return null
  // Pad the start so the first column begins on Monday
  const first = parseLocalDate(days[0].date)
  const lead = first ? (first.getDay() + 6) % 7 : 0
  const cells = [...Array(lead).fill(null), ...days]
  const cols = []
  for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7))
  return (
    <div className="overflow-x-auto scrollbar-none">
      <div className="flex gap-1 w-max">
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {col.map((d, ri) =>
              d ? (
                <div
                  key={d.date}
                  title={`${shortDate(d.date)} — ${d.meals || 0} meal${d.meals === 1 ? '' : 's'}${d.checkins ? `, ${d.checkins} check-in${d.checkins > 1 ? 's' : ''}` : ''}`}
                  className={`w-3.5 h-3.5 rounded-[4px] ${
                    !d.active
                      ? 'bg-black/[.06] dark:bg-white/[.07]'
                      : d.avg_meal_score == null
                        ? 'bg-teal/35'
                        : ''
                  }`}
                  style={
                    d.active && d.avg_meal_score != null
                      ? { background: scoreColor(d.avg_meal_score) }
                      : undefined
                  }
                />
              ) : (
                <div key={`pad-${ri}`} className="w-3.5 h-3.5" />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
