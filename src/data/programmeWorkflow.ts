import { apiUrl } from './api'
import { restoreSession } from './auth'

export type ProgrammeWorkflowKind = 'suspension' | 'reactivation'

export const proofError = (file: File) =>
  file.size > 5 * 1024 * 1024 ? 'Choose a file no larger than 5 MB.' :
  file.type !== 'application/pdf' && !file.type.startsWith('image/') ? 'Choose a PDF or image.' : ''

export async function postProgrammeWorkflow(path: string, signal: AbortSignal, body?: FormData) {
  const token = restoreSession()
  if (!token) throw new Error('Please sign in again.')
  const response = await fetch(apiUrl(path), {
    method: 'POST', body, signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || result?.success !== true) {
    throw new Error(typeof result?.message === 'string' ? result.message : 'Unable to complete the request. Please try again.')
  }
  return result as Record<string, unknown>
}
