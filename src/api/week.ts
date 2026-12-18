export interface WeekBoundary {
  /** Weekday the week starts on: 0 = Sunday … 6 = Saturday. Default 1 = Monday. */
  weekday: number
  /** Hour (UTC) at which the boundary day begins. Default 0. */
  hour: number
}

export const defaultWeekBoundary: WeekBoundary = { weekday: 1, hour: 0 }

function boundaryDay(date: Date, boundary: WeekBoundary): Date {
  const shifted = new Date(date.getTime() - boundary.hour * 3_600_000)
  const diff = (shifted.getUTCDay() - boundary.weekday + 7) % 7
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - diff),
  )
}

/** ISO date (YYYY-MM-DD, UTC) of the week start that contains `date`. */
export function weekStartIso(date: Date, boundary: WeekBoundary = defaultWeekBoundary): string {
  return boundaryDay(date, boundary).toISOString().slice(0, 10)
}

/** ISO instant of the next week boundary after `date` (at or after `date`). */
export function nextWeekResetIso(date: Date, boundary: WeekBoundary = defaultWeekBoundary): string {
  const start = boundaryDay(date, boundary)
  start.setUTCHours(boundary.hour, 0, 0, 0)
  if (start.getTime() <= date.getTime()) {
    start.setUTCDate(start.getUTCDate() + 7)
  }
  return start.toISOString()
}
