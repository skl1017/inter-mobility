// Date and time of an ISO date, in French: « 31/12/2026 11:48 ».
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}
