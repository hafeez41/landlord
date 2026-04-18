import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string
  subtitle?: string
  icon: LucideIcon
  color?: 'green' | 'amber' | 'red' | 'blue' | 'gray'
  loading?: boolean
}

const colorMap = {
  green: { bg: 'bg-emerald-50', icon: 'bg-emerald-100 text-emerald-700', value: 'text-emerald-700' },
  amber: { bg: 'bg-amber-50', icon: 'bg-amber-100 text-amber-700', value: 'text-amber-700' },
  red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-700', value: 'text-red-700' },
  blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-700', value: 'text-blue-700' },
  gray: { bg: 'bg-gray-50', icon: 'bg-gray-100 text-gray-700', value: 'text-gray-700' },
}

export default function StatCard({ title, value, subtitle, icon: Icon, color = 'gray', loading }: StatCardProps) {
  const colors = colorMap[color]

  if (loading) {
    return (
      <Card>
        <CardContent className="p-5">
          <Skeleton className="h-4 w-24 mb-3" />
          <Skeleton className="h-7 w-32 mb-1" />
          <Skeleton className="h-3 w-20" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={cn('border-0 shadow-sm', colors.bg)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">{title}</p>
            <p className={cn('text-2xl font-bold', colors.value)}>{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', colors.icon)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
