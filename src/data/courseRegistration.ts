import { COURSE_CATALOGUE, currentSession, currentStudent, DEFAULT_SELECTED_CODES, MIN_REGISTRATION_UNITS } from './portal'
import type { CourseOption } from '../types'
import { rememberCourseForm } from './courseForms'
import { isDemoSession } from './auth'
import { courseRequest, courseList, object } from './courseApi'
import { isCourseFreePhdProgramme } from './degree'

const key = () => `pgc.course-registration.${currentStudent().applicationNumber}.${currentSession()}`
const lockKey = () => `pgc.info-lock.${currentStudent().applicationNumber}`
export function infoIsLocked() { return sessionStorage.getItem(lockKey()) === '1' }
export function setInfoLocked(locked: boolean) { sessionStorage.setItem(lockKey(), locked ? '1' : '0') }
export interface CourseRegistration {
  session: string
  courses: CourseOption[]
  selectedCodes: string[]
  confirmed: boolean
  locked: boolean
  dataConflict?: boolean
  minimumUnits: number
  maximumUnits?: number
  rulesLabel?: string
  projectRestriction?: { eligible: boolean; note: string; appliesFrom?: number; currentSessionCount?: number }
}

// Project courses are currently identified by their six units.
export const courseSelectionKey = (course: CourseOption) => course.id === undefined ? course.code : String(course.id)
export const isProjectCourse = (course: CourseOption) => course.units === 6

export function isCourseRestricted(course: CourseOption, restriction: CourseRegistration['projectRestriction']): boolean {
  return restriction !== undefined && isProjectCourse(course) !== restriction.eligible
}

export function selectionRuleError(
  courses: CourseOption[],
  rules: Pick<CourseRegistration, 'minimumUnits' | 'maximumUnits' | 'projectRestriction'>,
  confirm: boolean,
): string | undefined {
  const units = courses.reduce((sum, course) => sum + course.units, 0)
  if (courses.some((course) => isCourseRestricted(course, rules.projectRestriction))) {
    return rules.projectRestriction?.eligible
      ? 'Only project courses can be registered this session. Remove taught courses from your selection.'
      : 'Remove Project, Dissertation or Term Paper courses before saving.'
  }
  if (rules.maximumUnits !== undefined && units > rules.maximumUnits) return `Select no more than ${rules.maximumUnits} units.`
  if (confirm && !courses.length) return 'Select at least one course before confirming.'
  if (confirm && units < rules.minimumUnits) return `Select at least ${rules.minimumUnits} units before confirming.`
}
export async function loadCourseRegistration(signal: AbortSignal): Promise<CourseRegistration> {
  if (isDemoSession()) {
    let saved: { codes?: unknown; confirmed?: unknown } | null = null
    try { saved = JSON.parse(localStorage.getItem(key()) || 'null') } catch { /* Ignore invalid optional draft. */ }
    const codes = Array.isArray(saved?.codes) && saved.codes.every((code) => typeof code === 'string') ? saved.codes.filter((code) => COURSE_CATALOGUE.some((course) => course.code === code)) : DEFAULT_SELECTED_CODES
    return { session: currentSession(), courses: COURSE_CATALOGUE, selectedCodes: COURSE_CATALOGUE.filter((course) => codes.includes(course.code)).map(courseSelectionKey), confirmed: saved?.confirmed === true, locked: infoIsLocked(), minimumUnits: MIN_REGISTRATION_UNITS }
  }
  const [available, registered] = await Promise.all([courseRequest('available', signal), courseRequest('registered', signal)])
  const courses = courseList(available.data)
  const rules = available.registration_rules == null ? {} : object(available.registration_rules)
  const limits = rules.unit_limits == null ? {} : object(rules.unit_limits)
  const project = rules.project_restriction == null ? {} : object(rules.project_restriction)
  const registeredRows = Array.isArray(registered.data) ? registered.data.map(object) : []
  const registeredIds = new Set(registeredRows.map((row) => Number(row.course_id ?? row.id)))
  const dataConflict = registeredRows.some((row) => {
    const course = courses.find((entry) => entry.id === Number(row.course_id ?? row.id))
    return !course || course.code !== row.course_code
  })
  const summary = object(registered.summary)
  if (typeof summary.locked !== 'boolean' || typeof summary.session !== 'string' || available.session !== summary.session) throw new Error('Course session information changed. Please reload.')
  setInfoLocked(summary.locked)
  return {
    session: summary.session, courses, selectedCodes: courses.filter((course) => registeredIds.has(course.id!)).map(courseSelectionKey), dataConflict, locked: summary.locked, confirmed: summary.locked,
    minimumUnits: typeof limits.min === 'number' ? limits.min : 0,
    maximumUnits: typeof limits.max === 'number' ? limits.max : undefined,
    rulesLabel: typeof limits.label === 'string' ? limits.label : undefined,
    projectRestriction: typeof project.eligible === 'boolean' ? {
      eligible: project.eligible,
      note: typeof project.note === 'string' ? project.note : '',
      appliesFrom: typeof project.applies_from_session === 'number' ? project.applies_from_session : undefined,
      currentSessionCount: typeof project.current_session_count === 'number' ? project.current_session_count : undefined,
    } : undefined,
  }
}
export async function saveCourseRegistration(courses: CourseOption[], confirm: boolean, signal: AbortSignal): Promise<void> {
  if (isDemoSession()) {
    if (infoIsLocked()) throw new Error('Student information is locked.')
    localStorage.setItem(key(), JSON.stringify({ codes: courses.map((course) => course.code), confirmed: confirm }))
    if (confirm) { rememberCourseForm(courses); setInfoLocked(true) }
    return
  }
  if (courses.some((course) => !Number.isInteger(course.id) || course.id! <= 0)) throw new Error('A selected course has no valid course ID. Please reload.')
  await courseRequest('register', signal, { course_ids: courses.map((course) => course.id) })
  if (confirm) {
    await confirmCourseRegistration(signal)
  }
}

export async function confirmCourseRegistration(signal: AbortSignal): Promise<void> {
  if (isDemoSession()) {
    const registration = await loadCourseRegistration(signal)
    const courses = registration.courses.filter((course) => registration.selectedCodes.includes(courseSelectionKey(course)))
    if (!courses.length) throw new Error('No courses registered. Please select courses before confirming.')
    await saveCourseRegistration(courses, true, signal)
  } else {
    if (!isCourseFreePhdProgramme(currentStudent().degree)) {
      const registration = await loadCourseRegistration(signal)
      if (registration.dataConflict) throw new Error("Saved course details conflict with the catalogue. Contact the Information Unit.")
      const selected = registration.courses.filter((course) => registration.selectedCodes.includes(courseSelectionKey(course)))
      const violation = selectionRuleError(selected, registration, true)
      if (violation) throw new Error(violation)
    }
    await courseRequest('confirm', signal, {})
  }
  setInfoLocked(true)
}

export async function loadCourseLock(signal: AbortSignal): Promise<boolean> {
  if (isDemoSession()) return infoIsLocked()
  const payload = await courseRequest('status', signal)
  const status = object(payload.data)
  if (typeof status.locked !== 'boolean') throw new Error('Invalid registration status.')
  setInfoLocked(status.locked)
  return status.locked
}
