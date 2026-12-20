import type { Ledger, RestSettings } from './types'
import { isWorkday, netMinutes, restSettings } from './rest.ts'

export const defaultNetSalary = 8000

export function workCostSettings(ledger: Ledger) {
  const schedule = restSettings(ledger.homeCards?.find(card => card.type === 'rest')?.rest)
  return {schedule, salary: ledger.display?.netSalary ?? defaultNetSalary}
}

export function monthlyWorkMinutes(date: string, schedule: RestSettings): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0
  const [year, month] = date.split('-').map(Number)
  if (month < 1 || month > 12) return 0
  const minutes = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : NaN
  const start = minutes(schedule.workStart)
  const end = minutes(schedule.workEnd)
  const daily = netMinutes(start, end < start ? end + 1440 : end, schedule)
  let days = 0
  const lastDay = new Date(year, month, 0).getDate()
  for (let day = 1; day <= lastDay; day++) {
    if (isWorkday(schedule, new Date(year, month - 1, day, 12))) days++
  }
  return Number.isFinite(daily) ? daily * days : 0
}

export function expenseWorkMinutes(amount: number, date: string, salary: number, schedule: RestSettings): number | null {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(salary) || salary <= 0) return null
  const monthly = monthlyWorkMinutes(date, schedule)
  return monthly > 0 ? amount / salary * monthly : null
}

export function formatWorkMinutes(minutes: number): string {
  if (minutes > 0 && minutes < 1) return '不足1分钟'
  const rounded = Math.round(minutes)
  const hours = Math.floor(rounded / 60)
  const remainder = rounded % 60
  return hours > 0 ? `${hours}小时${remainder ? remainder + '分' : ''}` : `${remainder}分钟`
}
