/** "2026-12-26" as "December 26, 2026". */
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-CA', { dateStyle: 'long' })
}
