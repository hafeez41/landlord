import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '₦0'
  return `₦${amount.toLocaleString('en-NG')}`
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, 'dd/MM/yyyy')
  } catch {
    return '—'
  }
}

export function annualizeRent(amount: number, frequency: string): number {
  switch (frequency) {
    case 'monthly': return amount * 12
    case 'bi-annually': return amount * 2
    case 'annually': return amount
    case 'every_3_years': return amount / 3
    default: return amount
  }
}

export function frequencyLabel(frequency: string): string {
  switch (frequency) {
    case 'monthly': return 'Monthly'
    case 'bi-annually': return 'Bi-annually'
    case 'annually': return 'Annually'
    case 'every_3_years': return 'Every 3 years'
    default: return frequency
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case 'occupied': return 'bg-emerald-100 text-emerald-800'
    case 'vacant': return 'bg-amber-100 text-amber-800'
    case 'under_maintenance': return 'bg-red-100 text-red-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'occupied': return 'Occupied'
    case 'vacant': return 'Vacant'
    case 'under_maintenance': return 'Maintenance'
    default: return status
  }
}
