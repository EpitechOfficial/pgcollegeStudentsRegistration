import { authenticatedUser, isDemoSession } from './auth'

export async function hasIncompleteDoctoralAcademy(signal: AbortSignal): Promise<boolean> {
  const appno = authenticatedUser()?.numeration
  const endpoint = import.meta.env.VITE_DOCTORAL_ACADEMY_PROGRESS_URL ||
    (import.meta.env.DEV ? `${import.meta.env.BASE_URL}_academy/student-progress` : '')
  if (!appno || !endpoint || isDemoSession()) return false

  try {
    const url = new URL(endpoint, window.location.origin)
    url.searchParams.set('appno', appno)
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    })
    if (!response.ok) return false
    const progress = await response.json()
    return progress?.status === true && progress.is_done === false
  } catch {
    return false
  }
}
