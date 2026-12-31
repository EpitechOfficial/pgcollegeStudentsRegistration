import { useEffect, useRef, useState } from 'react'
import { postProgrammeWorkflow, type ProgrammeWorkflowKind } from '../data/programmeWorkflow'

const stages: Record<string, string> = {
  submitted: 'Awaiting Department review',
  department: 'Awaiting Faculty review',
  faculty: 'Awaiting Deputy Provost review',
  deputy_provost: 'Deputy Provost review complete',
  records: 'Awaiting payment and Records Officer finalisation',
  approved: 'Approved',
  dept_rejected: 'Rejected by the Department',
  faculty_rejected: 'Rejected by the Faculty',
  dp_rejected: 'Rejected by the Deputy Provost',
}

export default function ProgrammeWorkflowStatus({ kind, stage, status, remarks, invoice, refresh }: {
  kind: ProgrammeWorkflowKind
  stage: string
  status: string
  remarks: string
  invoice: string
  refresh: () => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  async function pay() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const result = await postProgrammeWorkflow(`${kind}/invoice`, controller.signal)
      if (controller.signal.aborted) return
      const url = new URL(String(result.payment_url ?? ''))
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('The payment link is invalid.')
      window.location.assign(url.href)
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unable to open payment.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <section className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
    <p className="font-semibold text-navy">{status === 'rejected' && stage === 'approved' ? 'Rejected by the Records Officer' : status === 'approved' || status === 'reactivated' ? 'Approved' : stages[stage] || status || 'Awaiting review'}</p>
    {invoice && <p>Invoice No. {invoice}</p>}
    {remarks && <p>{remarks}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3">
      {stage === 'records' && status !== 'rejected' && <button type="button" disabled={busy} className="rounded-lg bg-navy px-3 py-2 font-semibold text-white" onClick={() => void pay()}>{busy ? 'Opening payment…' : kind === 'suspension' ? 'Pay Suspension Fee' : 'Pay Reactivation Fee'}</button>}
      <button type="button" disabled={busy} className="font-semibold text-navy underline" onClick={refresh}>Refresh status</button>
    </div>
  </section>
}
