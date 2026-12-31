import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  CircleCheck,
  CircleCheckBig,
  LockKeyhole,
  LoaderCircle,
  Printer,
  Save,
  Search,
  TriangleAlert,
} from 'lucide-react'
import PortalHeader from '../components/PortalHeader'
import WelcomeBanner from '../components/WelcomeBanner'
import PortalFooter from '../components/PortalFooter'
import SupportChat from '../components/SupportChat'
import { useLogout } from '../components/useLogout'
import { courseSelectionKey, isCourseRestricted, loadCourseRegistration, saveCourseRegistration, selectionRuleError, type CourseRegistration } from '../data/courseRegistration'
import { isDemoSession } from '../data/auth'
import CourseFormsDialog from '../components/CourseFormsDialog'
import FlashToast from '../components/FlashToast'
import { useFlashToast } from '../components/useFlashToast'
import {
  COLLEGE,
  currentSession,
  currentStudent,
} from '../data/portal'
import type { CourseOption, CourseType } from '../types'

type TypeFilter = 'All' | CourseType

const TYPE_FILTERS: TypeFilter[] = ['All', 'Core', 'Elective', 'Required']
const secondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-navy/20 bg-navy/5 px-4 py-2.5 text-xs font-semibold text-navy hover:bg-navy/10 disabled:opacity-50'

const ordinalRules = new Intl.PluralRules('en', { type: 'ordinal' })
function formatOrdinal(value: number): string {
  const suffixes: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' }
  return `${value}${suffixes[ordinalRules.select(value)] ?? 'th'}`
}


export default function RegisterCoursesPage() {
  const student = currentStudent()
  const [session, setSession] = useState(currentSession)
  const demo = isDemoSession()


  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All')
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set<string>(),
  )
  const [confirmed, setConfirmed] = useState(false)
  const [selectionSaved, setSelectionSaved] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [catalogue, setCatalogue] = useState<CourseOption[]>([])
  const [rules, setRules] = useState<Pick<CourseRegistration, 'minimumUnits' | 'maximumUnits' | 'rulesLabel' | 'projectRestriction' | 'dataConflict'>>({ minimumUnits: 0 })
  const [locked, setLocked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [action, setAction] = useState<'draft' | 'confirm' | null>(null)
  const [printOpen, setPrintOpen] = useState(false)
  const busy = useRef(false)
  const controllerRef = useRef<AbortController | null>(null)
  const { toast, showToast, dismissToast } = useFlashToast()
  useEffect(() => {
    const controller = new AbortController()
    void loadCourseRegistration(controller.signal).then((record) => {
      if (!controller.signal.aborted) { setSession(record.session); setCatalogue(record.courses); setSelected(new Set(record.selectedCodes)); setConfirmed(record.confirmed); setSelectionSaved(true); setLocked(record.locked); setRules(record) }
    }).catch((error) => { if (!controller.signal.aborted) { setLoadError(true); showToast('error', error instanceof Error ? error.message : 'Unable to load course registration. Please try again.') } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); controllerRef.current?.abort() }
  }, [attempt, showToast])
  const visibleCourses = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return catalogue.filter((course) => {
      const matchesType = typeFilter === 'All' || course.type === typeFilter
      const matchesQuery =
        needle.length === 0 ||
        course.code.toLowerCase().includes(needle) ||
        course.title.toLowerCase().includes(needle)
      return matchesType && matchesQuery
    })
  }, [query, typeFilter, catalogue])

  const selectedCourses = useMemo(
    () => catalogue.filter((course) => selected.has(courseSelectionKey(course))),
    [selected, catalogue],
  )
  const totalUnits = selectedCourses.reduce((sum, course) => sum + course.units, 0)

  const draftViolation = selectionRuleError(selectedCourses, rules, false)
  const confirmViolation = selectionRuleError(selectedCourses, rules, true)

  /** Toggling invalidates a previous confirmation — the selection changed. */
  const toggleCourse = useCallback((code: string) => {
    if (locked || rules.dataConflict || loading || loadError || busy.current) return
    const course = catalogue.find((entry) => courseSelectionKey(entry) === code)
    if (!course) return
    if (!selected.has(code)) {
      const violation = selectionRuleError([...selectedCourses, course], rules, false)
      if (violation) { showToast('warning', violation); return }
    }
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(code)) {
        next.delete(code)
      } else {
        next.add(code)
      }
      return next
    })
    setConfirmed(false)
    setSelectionSaved(false)
  }, [catalogue, selected, selectedCourses, rules, showToast, locked, loading, loadError])

  async function save(confirm: boolean) {
    if (busy.current || locked || rules.dataConflict || loading || loadError) return
    const violation = confirm ? confirmViolation : draftViolation
    if (violation) { showToast('error', violation); return }
    busy.current = true; setAction(confirm ? 'confirm' : 'draft')
    const controller = new AbortController(); controllerRef.current = controller
    try {
      await saveCourseRegistration(selectedCourses, confirm, controller.signal)
      if (!controller.signal.aborted) { setSelectionSaved(true); setConfirmed(confirm); if (confirm) setLocked(true); showToast('success', demo ? confirm ? 'Course registration confirmed and locked.' : 'Selection saved on this device.' : confirm ? 'Course registration confirmed and locked.' : 'Course selection saved.') }
    } catch (error) { if (!controller.signal.aborted) { showToast('error', error instanceof Error ? error.message : 'Unable to save course registration.'); setLoading(true); setAttempt((value) => value + 1) } }
    finally { busy.current = false; if (!controller.signal.aborted) setAction(null) }
  }
  function requestConfirmation() {
    if (confirmViolation) { showToast('error', confirmViolation); return }
    if (!selectionSaved) { showToast('error', 'Save your course selection before confirming.'); return }
    setConfirmOpen(true)
  }
  function handlePrint() {
    if (!locked) { showToast('warning', 'Confirm and lock your course registration before printing the course form.'); return }
    setPrintOpen(true)
  }
  const { logout: handleLogout, loggingOut } = useLogout()

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7F9]">
      {/* Top Header - No Sidebar */}
        <PortalHeader onLogout={() => void handleLogout()} loggingOut={loggingOut} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Back to the dashboard */}
        <Link
          to="/dashboard"
          className={`${secondary} mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#495057] transition-colors hover:text-[#0A2B4F]`}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to dashboard
        </Link>

        <div className="mb-6">
          <WelcomeBanner greeting={false} />
        </div>

        {/* Page header — title/subtitle left, status chip right */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#212529] sm:text-3xl">
              Course registration
            </h1>
            <p className="mt-1 text-sm text-[#495057]">
              Review the course catalogue and confirm your selection.
            </p>
          </div>

          {locked ? <div role="status" className="flex w-full max-w-sm items-start gap-3 self-start rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm sm:w-auto"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><LockKeyhole className="h-5 w-5" aria-hidden="true" /></span><div><p className="text-sm font-bold">Registration locked</p><p className="mt-0.5 text-xs leading-5 text-amber-800">Your courses are confirmed. Contact Management if you need to make changes.</p></div></div> : <span
            className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              confirmed
                ? 'border-[#0A2B4F]/15 bg-[#0A2B4F]/5 text-[#0A2B4F]'
                : 'border-[#E5E7EB] bg-white text-[#495057]'
            }`}
          >
            {confirmed ? <CircleCheck className="h-3.5 w-3.5 text-[#0A2B4F]" aria-hidden="true" /> : <span className="h-2 w-2 rounded-full border border-[#6C757D]" aria-hidden="true" />}
            {confirmed ? 'Selection confirmed' : 'Not yet confirmed'}
          </span>}
        </div>

        {rules.dataConflict && <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Saved course details conflict with the catalogue. Contact the Information Unit before changing or confirming your selection.</p>}
        {!loading && !loadError && (rules.minimumUnits > 0 || rules.maximumUnits !== undefined || rules.projectRestriction) && (
          <section aria-label="Registration rules" className="mb-4 rounded-xl border border-navy/15 bg-white p-4 text-sm text-navy">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">Registration rules</h2>
              {rules.rulesLabel && <span className="rounded-full bg-navy/5 px-2.5 py-1 text-xs">{rules.rulesLabel}</span>}
              {rules.projectRestriction?.currentSessionCount !== undefined && (
                <p className="w-full text-xs text-slate-600 sm:ml-auto sm:w-auto">Current session of study: <span className="font-semibold text-navy">{formatOrdinal(rules.projectRestriction.currentSessionCount)}</span></p>
              )}
            </div>
            <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
              {rules.minimumUnits > 0 && <div><dt className="text-xs text-slate-600">Minimum units</dt><dd className="font-semibold">{rules.minimumUnits}</dd></div>}
              {rules.maximumUnits !== undefined && <div><dt className="text-xs text-slate-600">Maximum units</dt><dd className="font-semibold">{rules.maximumUnits}</dd></div>}
            </dl>
            {rules.projectRestriction && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                <p className="text-slate-600"><span className="font-semibold text-navy">{rules.projectRestriction.eligible ? "Project registration only:" : "Project courses unavailable this session:"}</span>{rules.projectRestriction.note && ` ${rules.projectRestriction.note}`}</p>
              </div>
            )}
          </section>
        )}
        <p className={`mb-4 text-xs ${locked || demo ? 'text-slate-500' : 'text-center font-semibold text-red-700 motion-safe:animate-pulse'}`}>{locked ? 'Your confirmed selection is now read-only.' : demo ? 'Demo selections are saved on this device only.' : 'Save your selection before confirming. Confirmation locks registration. Unlocking attracts a fee after Management approval.'}</p>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
          {/* ==================== Available courses ==================== */}
          <section
            aria-label="Available courses"
            className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm"
          >
            <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <h2 className="text-base font-bold text-[#212529]">Available courses</h2>

              <div className="relative sm:w-64">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Search className="h-3.5 w-3.5 text-[#6C757D]" aria-hidden="true" />
                </div>
                <input
                  type="search"
                  disabled={loading || loadError}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search courses"
                  aria-label="Search courses"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs text-[#212529] transition-colors placeholder:text-[#6C757D] focus:border-[#0A2B4F] focus:outline-none focus:ring-2 focus:ring-[#0A2B4F]/15"
                />
              </div>
            </div>

            {/* Toolbar — type filter + result count */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
              <label
                htmlFor="course-type-filter"
                className="text-xs font-medium text-[#495057]"
              >
                Show courses
              </label>
              <select
                id="course-type-filter"
                disabled={loading || loadError}
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#212529] transition-colors focus:border-[#0A2B4F] focus:outline-none focus:ring-2 focus:ring-[#0A2B4F]/15"
              >
                {TYPE_FILTERS.map((filter) => (
                  <option key={filter} value={filter}>
                    {filter}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#6C757D]">
                {!loading && !loadError && `${visibleCourses.length} ${visibleCourses.length === 1 ? 'course' : 'courses'} found`}
              </span>
            </div>

            {/* Course table */}
            {loading ? (
              <div role="status" aria-live="polite" className="flex min-h-48 items-center justify-center gap-3 px-5 py-12 text-sm text-navy">
                <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />
                <span>Loading registration…</span>
              </div>
            ) : loadError ? (
              <div role="alert" className="flex min-h-48 flex-col items-center justify-center gap-3 px-5 py-12 text-center text-sm text-red-700">
                <p>Unable to load course registration.</p>
                <button type="button" className={secondary} onClick={() => { setLoading(true); setLoadError(false); setAttempt((value) => value + 1) }}>Retry</button>
              </div>
            ) : <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-2xs uppercase tracking-wide text-[#495057]">
                    <th scope="col" className="w-16 px-4 py-3 font-semibold sm:px-5">
                      Select
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Code
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Course title
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Type
                    </th>
                    <th scope="col" className="w-20 px-4 py-3 text-right font-semibold sm:px-5">
                      Units
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCourses.map((course) => {
                    const isSelected = selected.has(courseSelectionKey(course))
                    return (
                      <tr
                        key={courseSelectionKey(course)}
                        className={`border-t border-[#E5E7EB]/70 transition-colors ${
                          isSelected ? 'bg-[#0A2B4F]/[0.03]' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-4 py-3 sm:px-5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={locked || rules.dataConflict || loading || loadError || !!action || (!selected.has(courseSelectionKey(course)) && isCourseRestricted(course, rules.projectRestriction))}
                            onChange={() => toggleCourse(courseSelectionKey(course))}
                            aria-label={`Select ${course.code} ${course.title}`}
                            className="h-4 w-4 cursor-pointer rounded border-[#CCCCCC] text-[#0A2B4F] focus:ring-2 focus:ring-[#0A2B4F]/25"
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-[#212529]">
                          {course.code}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#212529]">{course.title.toUpperCase()}{isCourseRestricted(course, rules.projectRestriction) && <span className="mt-1 block text-amber-800">Unavailable this session</span>}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md px-1.5 py-0.5 text-2xs font-semibold ${
                              course.type === 'Required'
                                ? 'bg-[#0A2B4F]/5 text-[#0A2B4F]' : course.type === 'Core' ? 'bg-[#4BB543]/5 text-[#4BB543]' : 'bg-[#FFBB00]/15 text-[#B98400]'
                            }`}
                          >
                            {course.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-[#212529] sm:px-5">
                          {course.units}
                        </td>
                      </tr>
                    )
                  })}

                  {visibleCourses.length === 0 && (
                    <tr className="border-t border-[#E5E7EB]/70">
                      <td colSpan={5} className="px-5 py-10 text-center">
                        <BookOpen
                          className="mx-auto h-6 w-6 text-[#6C757D]"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-xs font-medium text-[#495057]">
                          No courses match your search.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>}
          </section>

          {/* ==================== Your selection ==================== */}
          <section
            aria-label="Your selection"
            className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm"
          >
            <div className="border-b border-[#E5E7EB] p-4 sm:p-5">
              <h2 className="text-base font-bold text-[#212529]">Your selection</h2>
            </div>

            {/* Stats */}
            <div className="flex items-start gap-10 px-4 py-5 sm:px-5">
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#212529]">
                  {selectedCourses.length}
                </p>
                <p className="mt-0.5 text-2xs font-medium uppercase tracking-wide text-[#6C757D]">
                  Courses
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#212529]">{totalUnits}</p>
                <p className="mt-0.5 text-2xs font-medium uppercase tracking-wide text-[#6C757D]">
                  Total units
                </p>
              </div>
            </div>

            {/* Chosen courses */}
            <ul className="border-t border-[#E5E7EB]">
              {selectedCourses.map((course) => (
                <li
                  key={courseSelectionKey(course)}
                  className="flex items-center justify-between gap-3 border-b border-[#E5E7EB]/70 px-4 py-3.5 sm:px-5"
                >
                  <span className="text-xs font-semibold text-[#212529]">{course.code}</span>
                  <button
                    type="button"
                    onClick={() => toggleCourse(courseSelectionKey(course))}
                    disabled={locked || rules.dataConflict || loading || loadError || !!action}
                    aria-label={`Remove ${course.code} ${course.title}`}
                    className="text-xs font-medium text-[#495057] transition-colors hover:text-red-600"
                  >
                    Remove
                  </button>
                </li>
              ))}

              {selectedCourses.length === 0 && (
                <li className="px-4 py-8 text-center text-xs text-[#6C757D] sm:px-5">
                  No courses selected yet.
                </li>
              )}
            </ul>

            {/* Actions */}
            <div className="space-y-2.5 p-4 sm:p-5">
              <button
                type="button"
                onClick={() => void save(false)}
                disabled={loading || loadError || rules.dataConflict || locked || !!action || selectionSaved || !!draftViolation}
                aria-busy={action === 'draft'}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A2B4F] text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#12335A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {action === 'draft' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#FFBB00]" aria-hidden="true" />}
                {action === 'draft' ? 'Saving…' : selectionSaved ? 'Selection saved' : 'Save selection'}
              </button>

              <button
                type="button"
                onClick={requestConfirmation}
                disabled={!!confirmViolation || !selectionSaved || loading || loadError || rules.dataConflict || locked || !!action || confirmed}
                aria-busy={action === 'confirm'}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#0A2B4F]/20 bg-white text-sm font-semibold text-[#0A2B4F] transition-colors hover:bg-[#0A2B4F]/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {action === 'confirm' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CircleCheckBig className="h-4 w-4" aria-hidden="true" />}
                {action === 'confirm' ? 'Confirming…' : 'Confirm selection'}
              </button>

              {!locked && selectedCourses.length > 0 && confirmViolation && <p role="status" className="text-center text-xs text-amber-800">{confirmViolation}</p>}
              {!selectionSaved && selectedCourses.length > 0 && <p className="text-center text-2xs font-medium text-amber-700">Save your changes before confirming.</p>}

              <button
                type="button"
                onClick={handlePrint}
                disabled={loading || loadError || !!action}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#212529] transition-colors hover:border-[#0A2B4F]/30 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-[#1B3764]" aria-hidden="true" />
                Print course form
              </button>

              <p className="pt-1 text-2xs leading-relaxed text-[#6C757D]">
                {demo ? 'Printed output is a demo preview.' : 'Print your saved registration after confirmation.'}
              </p>
            </div>
          </section>
        </div>

        {/* Session footer line — mirrors the reference */}
        <div className="mt-8 flex flex-col gap-1 border-t border-[#E5E7EB] pt-4 text-xs text-[#6C757D] sm:flex-row sm:items-center sm:justify-between">
          <span>
            {COLLEGE.shortName}, {COLLEGE.university}
          </span>
          <span>
            Student registration · {session} · {student.matric}
          </span>
        </div>
      </main>

      {/* Clean Footer */}
      <PortalFooter />

      {/* Floating support chat — Information Unit */}
      <SupportChat />

      <FlashToast toast={toast} onDismiss={dismissToast} />
      {printOpen && <CourseFormsDialog onClose={() => setPrintOpen(false)} />}
      {confirmOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071D36]/65 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmOpen(false) }}><div role="alertdialog" aria-modal="true" aria-labelledby="confirm-course-title" aria-describedby="confirm-course-description" className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700"><TriangleAlert className="h-7 w-7" /></div><h2 id="confirm-course-title" className="mt-4 text-xl font-bold text-[#212529]">Confirm course registration?</h2><p id="confirm-course-description" className="mt-2 text-sm leading-6 text-[#495057]">This action is final. After confirmation, you cannot add or remove courses until your registration is unlocked. Unlocking attracts a fee after Management approval.</p><div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center"><button type="button" onClick={() => setConfirmOpen(false)} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#212529] hover:bg-slate-50">Review Courses</button><button type="button" onClick={() => { setConfirmOpen(false); void save(true) }} className="rounded-xl bg-[#0A2B4F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12335A]">Yes, Confirm and Lock</button></div></div></div>}
    </div>
  )
}
