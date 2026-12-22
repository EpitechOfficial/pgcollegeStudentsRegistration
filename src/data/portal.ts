import {
  BadgeCheck,
  Banknote,
  BookOpen,
  ClipboardList,
  Clock,
  CreditCard,
  FileCheck,
  FileText,
  GraduationCap,
  HeartPulse,
  Landmark,
  Lock,
  Printer,
  Receipt,
  RefreshCw,
  ScanEye,
  Upload,
  Files,
} from 'lucide-react'
import type { CourseOption, FinancialSummary, ServiceSection, Student } from '../types'
import { authenticatedUser, isDemoSession } from './auth'

/* ------------------------------------------------------------------ */
/* Institutional identity — official contacts of the Postgraduate      */
/* College, University of Ibadan (pgcollege.ui.edu.ng)                 */
/* ------------------------------------------------------------------ */
export const COLLEGE = {
  shortName: 'The Postgraduate College',
  university: 'University of Ibadan',
  portalTitle: 'Registration Portal',
  email: 'informationdesk@pgcollege.ui.edu.ng',
  altEmail: 'pgcollegeuiinformationdesk@gmail.com',
  phone: '+234 907 1871 740',
  address: 'University of Ibadan, Oyo State, Nigeria',
} as const

export const CURRENT_SESSION = '2025/2026' as const

/* ------------------------------------------------------------------ */
/* Signed-in student (portal session data)                             */
/* ------------------------------------------------------------------ */
export const STUDENT: Student = {
  name: 'Test Student',
  nameForForms: 'Test Student',
  matric: '03571',
  applicationNumber: 'PGS202403571',
  degree: 'Test Degree',
  modeOfStudy: 'Full-time',
  programme: 'Test Programme',
  department: 'Test Department',
  faculty: 'Test Faculty',
}

/** Current profile from /auth/user, with demo data reserved for demo sessions. */
export function currentStudent(): Student {
  const user = authenticatedUser()
  if (!user || isDemoSession()) return STUDENT

  const profile = user.programme
  const stringValue = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim() : '-'
  return {
    name: stringValue(user.name),
    nameForForms: stringValue(user.nameForForms),
    matric: stringValue(user.matric ?? user.matric_no ?? user.matric_number),
    applicationNumber: stringValue(user.numeration),
    degree: stringValue(profile?.degree),
    modeOfStudy: stringValue(profile?.mode_of_study),
    programme: stringValue(profile?.field_title ?? profile?.field_of_interest ?? profile?.degree),
    department: stringValue(profile?.department),
    faculty: stringValue(profile?.faculty),
  }
}

export function currentSession(): string {
  return authenticatedUser()?.session || CURRENT_SESSION
}

/* ------------------------------------------------------------------ */
/* Financial summary — the three approved metrics only                 */
/* ------------------------------------------------------------------ */
export const SCHOOL_FEE_ITEMS = [
  { description: 'Registration-Tuition Fee', amount: 30_000 },
  { description: 'Examination Fee', amount: 50_000 },
  { description: 'Health Insurance Premium', amount: 7_500 },
  { description: 'Postgraduate Development Fee', amount: 10_000 },
  { description: 'Postgraduate Regulations and Publications Fee', amount: 10_000 },
  { description: 'I.D. Card', amount: 12_500 },
  { description: 'U.I. Development Levy', amount: 10_000 },
  { description: 'Faculty Registration', amount: 5_000 },
  { description: 'Departmental Registration (Major)', amount: 7_500 },
  { description: 'Portal Access Fees', amount: 4_000 },
  { description: 'Students Welfare Insurance Scheme', amount: 1_000 },
  { description: 'Library Registration', amount: 4_000 },
  { description: 'Sports', amount: 1_000 },
  { description: 'Student Union fee/levy', amount: 200 },
  { description: 'Career and Counselling', amount: 1_000 },
  { description: 'Supervision Fee', amount: 25_000 },
  { description: 'Department Facilities Upgrade Fee', amount: 10_000 },
  { description: 'ITeMS Internet Fee', amount: 8_000 },
  { description: 'Induction-Oath taking fees', amount: 5_000 },
  { description: 'Lapse Registration Charge', amount: 0 },
  { description: 'Program Tuition/Fee (Late Registration Charge)', amount: 0 },
  { description: 'Utility Fee', amount: 20_000 },
]

export const SCHOOL_FEE_TOTAL = SCHOOL_FEE_ITEMS.reduce((total, item) => total + item.amount, 0)

export const SCHOOL_FEE_SCHEDULE = {
  faculty: STUDENT.faculty,
  department: STUDENT.department,
  modeOfStudy: STUDENT.modeOfStudy,
  degree: STUDENT.degree,
  studentType: 'New',
  session: CURRENT_SESSION,
  items: SCHOOL_FEE_ITEMS,
}

export const FINANCIALS: FinancialSummary = {
  totalFees: SCHOOL_FEE_TOTAL,
  sessionPaid: 180_000 >= SCHOOL_FEE_TOTAL,
  originalTotalFees: null,
  amountPaid: 180_000,
  walletBalance: 0,
  session: CURRENT_SESSION,
}

/* ------------------------------------------------------------------ */
/* Service catalogue — exact portal wording, grouped into sections     */
/* ------------------------------------------------------------------ */
export const SERVICE_SECTIONS: ServiceSection[] = [
  {
    id: 'process',
    title: 'Process',
    note: 'Registration and programme documents',
    services: [
      { id: 'generate-invoice', label: 'Pay School Fees', icon: CreditCard },
      { id: 'suspend-programme', label: 'Suspend Programme', icon: Landmark },
      { id: 'reactivation-suspension', label: 'Reactivate Suspended Programme', icon: FileText },
      { id: 'reactivation-lapsed', label: 'Reactivate Lapsed Programme', icon: FileText },
      { id: 'clearance-form', label: 'Admission Clearance Certificate', icon: FileCheck },
      { id: 'result-notification', label: 'Print Notification of Result', icon: Printer },
    ],
  },
  {
    id: 'payments',
    title: 'Payments',
    note: 'Fees, receipts and financial clearance',
    services: [
      { id: 'sundry-payment', label: 'Sundry Payment', icon: CreditCard, action: 'external-link', externalUrl: 'https://apps.pgcollege.ui.edu.ng/sundry/apply_new.jsp' },
      { id: 'schedule-of-fees', label: 'Schedule of Fees', icon: Receipt },
      { id: 'payment-record', label: 'Payment Records', icon: CreditCard },
      // { id: 'print-receipt', label: 'Print Receipt', icon: ReceiptText },
      { id: 'financial-clearance', label: 'Print Financial Clearance', icon: BadgeCheck },
    ],
  },
  {
    id: 'course-form',
    title: 'Course Form',
    note: 'Course registration for the current session',
    services: [
      { id: 'register-courses', label: 'Register Courses', icon: BookOpen, action: 'register-courses' },
      { id: 'print-course-form', label: 'Print Course Form', icon: Printer },
      { id: 'lock-up', label: 'Lock Up', icon: Lock, action: 'lock-info' },
    ],
  },
  {
    id: 'medicals',
    title: 'Medicals / Passport',
    note: 'Health record and personal details',
    services: [
      { id: 'edit-medical', label: 'Medical Record', icon: HeartPulse },
      { id: 'upload-passport', label: 'Upload Passport', icon: Upload },
    ],
  },
  {
    id: 'examination',
    title: 'Examination Process',
    note: 'Thesis title and doctoral administration',
    services: [
      { id: 'thesis-title', label: 'Registration of Title of Thesis', icon: FileText, action: 'external-link', externalUrl: 'https://app.pgcollege.ui.edu.ng/thesis/student/' },
      { id: 'track-thesis', label: 'Track Registration of Title of Thesis', icon: ClipboardList, action: 'external-link', externalUrl: 'https://app.pgcollege.ui.edu.ng/thesis/student/track.php' },
      { id: 'print-thesis', label: 'Print Registration of Title of Thesis', icon: Printer, action: 'external-link', externalUrl: 'https://app.pgcollege.ui.edu.ng/thesis/student/print-letter.php' },
      // The signed destination is supplied per student as conversion_url by /auth/user.
      { id: 'conversion', label: 'M.Phil/Ph.D to Ph.D Conversion', icon: GraduationCap, action: 'external-link' },
      { id: 'correction', label: 'Certification of Correction of Thesis', icon: ScanEye, action: 'external-link', externalUrl: 'https://apps.pgcollege.ui.edu.ng/pgforms/correction_fac.jsp' },
      { id: 'doctoral-academy', label: 'Doctoral Academy', icon: RefreshCw, action: 'external-link', externalUrl: 'https://pgcollege-lms.vercel.app/' },
    ],
  },
  {
    id: 'wallet',
    title: 'Wallet',
    note: 'Deposits and online payments',
    services: [
      { id: 'deposit', label: 'Deposit', icon: Banknote },
      { id: 'make-payment', label: 'Make Payment', icon: CreditCard },
      { id: 'history', label: 'History', icon: Clock },
    ],
  },
  {
    id: 'application-documents',
    title: 'Application Documents',
    note: 'One payment unlocks all admission application documents',
    services: [
      { id: 'application-form', label: 'Application Form', icon: FileText },
      { id: 'eligibility-form', label: 'Eligibility Form', icon: FileCheck },
      { id: 'transcript-label', label: 'Transcript Label Form', icon: Printer },
      { id: 'acceptance-form', label: 'Acceptance Form', icon: BadgeCheck },
      { id: 'application-status', label: 'Application Status', icon: ClipboardList },
      { id: 'photo-card', label: 'Photo Card', icon: Files },
      { id: 'admission-letter', label: 'Admission Letter', icon: GraduationCap },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Course catalogue — the courses a student may register this session,  */
/* mirroring the approved programme outline for M.Sc. Economics.        */
/* ------------------------------------------------------------------ */
export const COURSE_CATALOGUE: CourseOption[] = [
  { code: 'RES 701', title: 'Research Methodology', type: 'Required', units: 3 },
  { code: 'STA 701', title: 'Statistical Methods', type: 'Required', units: 3 },
  { code: 'GST 701', title: 'Academic Writing and Communication', type: 'Required', units: 2 },
  { code: 'RES 703', title: 'Research Ethics', type: 'Elective', units: 2 },
  { code: 'RES 705', title: 'Qualitative Research Methods', type: 'Elective', units: 3 },
  { code: 'RES 707', title: 'Quantitative Research Methods', type: 'Elective', units: 3 },
]

/** Courses pre-selected when the registration screen opens. */
export const DEFAULT_SELECTED_CODES: string[] = ['RES 701', 'STA 701', 'GST 701', 'RES 703']

/** The minimum number of units a postgraduate student must register each session. */
export const MIN_REGISTRATION_UNITS = 10

export const TOTAL_SERVICE_COUNT = SERVICE_SECTIONS.reduce(
  (total, section) => total + section.services.length,
  0,
)

/* ------------------------------------------------------------------ */
/* Formatting helper                                                   */
/* ------------------------------------------------------------------ */
export function studentCurrencySymbol(): '₦' | '$' {
  const nationality = authenticatedUser()?.nationality?.trim().toLowerCase()
  return nationality && nationality !== 'nigeria' ? '$' : '₦'
}

export function formatStudentAmount(amount: number, options?: Intl.NumberFormatOptions): string {
  return `${studentCurrencySymbol()}${amount.toLocaleString('en-NG', options)}`
}
