/** Escapes one CSV cell (RFC 4180): quotes cells containing comma, quote or line break. */
export function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Builds a CSV document: rows joined by CRLF, trailing CRLF, empty input -> ''. */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  if (rows.length === 0) return ''
  return `${rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`
}

/** Safe dated CSV file name, e.g. `stats-report-2026-12-19.csv`. */
export function csvFileName(prefix: string, date: Date = new Date()): string {
  const safe = prefix
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
  const day = date.toISOString().slice(0, 10)
  return `${safe || 'export'}-${day}.csv`
}

/** Triggers a browser download of UTF-8 CSV (with BOM for spreadsheet apps). */
export function downloadCsv(filename: string, csv: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false
  if (typeof URL.createObjectURL !== 'function') return false
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return true
}
