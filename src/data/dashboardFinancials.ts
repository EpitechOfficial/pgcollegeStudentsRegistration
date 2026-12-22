import type { FinancialSummary } from '../types'
import { loadFeeSchedule } from './paymentsApi'
import { loadPayments } from './payments'
import { loadWalletBalance } from './wallet'

export async function loadDashboardFinancials(signal: AbortSignal): Promise<FinancialSummary> {
  const [schedule, payments, wallet] = await Promise.all([
    loadFeeSchedule(signal),
    loadPayments(signal, true),
    loadWalletBalance(signal),
  ])
  const schoolPayments = payments.records.filter((record) => record.feeType === 'school-fees' && record.status === 'successful')
  const amountPaid = schoolPayments.reduce((total, record) => total + record.amount, 0)
  const sessionPayments = schoolPayments.filter((record) => record.session === schedule.session)
  const sessionAmountPaid = sessionPayments.reduce((total, record) => total + record.amount, 0)
  const sessionPaid = sessionPayments.length > 0 && sessionAmountPaid >= schedule.total
  return { totalFees: schedule.total, originalTotalFees: schedule.originalAmount, amountPaid, walletBalance: wallet.balance, session: schedule.session, sessionPaid }
}
