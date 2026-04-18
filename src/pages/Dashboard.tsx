import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Users, Home, TrendingUp, DollarSign, Receipt, ArrowUpRight, AlertCircle, Calendar } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import StatCard from '@/components/shared/StatCard'
import { formatCurrency, formatDate, annualizeRent } from '@/lib/utils'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts'
import { addDays, format, parseISO, isWithinInterval, startOfYear } from 'date-fns'
import type { Lease, Payment } from '@/types'
import { useNavigate } from 'react-router-dom'

function useDashboardData() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const [tenantsRes, flatsRes, paymentsRes, expensesRes, leasesRes] = await Promise.all([
        supabase.from('tenants').select('id, is_active, flat_id').eq('is_active', true),
        supabase.from('flats').select('id, status, property_id, property:properties(city_id, city:cities(id, name))'),
        supabase.from('payments').select('id, amount, payment_date, payment_type, tenant_id, flat_id'),
        supabase.from('expenses').select('id, amount, expense_date'),
        supabase.from('leases').select('id, tenant_id, flat_id, rent_amount, payment_frequency, lease_start, lease_end, is_active').eq('is_active', true),
      ])
      return {
        tenants: tenantsRes.data ?? [],
        flats: flatsRes.data ?? [],
        payments: paymentsRes.data ?? [] as Payment[],
        expenses: expensesRes.data ?? [],
        leases: leasesRes.data ?? [] as Lease[],
      }
    },
  })
}

const COLORS = ['#065f46', '#10b981', '#f59e0b', '#fbbf24', '#d97706']

export default function Dashboard() {
  const { data, isLoading } = useDashboardData()
  const navigate = useNavigate()

  const today = new Date()
  const yearStart = startOfYear(today)

  const totalActiveTenants = data?.tenants.length ?? 0
  const totalVacantFlats = data?.flats.filter(f => f.status === 'vacant').length ?? 0
  const totalFlats = data?.flats.length ?? 0

  const expectedAnnualRevenue = (data?.leases ?? []).reduce((sum, l) => sum + annualizeRent(l.rent_amount, l.payment_frequency), 0)

  const rentPaymentsYTD = (data?.payments ?? []).filter(p =>
    p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart
  )
  const actualRevenueYTD = rentPaymentsYTD.reduce((s, p) => s + p.amount, 0)

  const expensesYTD = (data?.expenses ?? []).filter(e =>
    new Date(e.expense_date) >= yearStart
  ).reduce((s, e) => s + e.amount, 0)

  const netRevenue = actualRevenueYTD - expensesYTD

  // Monthly revenue chart (last 12 months)
  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1)
    const monthStr = format(d, 'MMM yy')
    const monthStart = new Date(d.getFullYear(), d.getMonth(), 1)
    const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    const collected = (data?.payments ?? [])
      .filter(p => p.payment_type === 'rent' && new Date(p.payment_date) >= monthStart && new Date(p.payment_date) <= monthEnd)
      .reduce((s, p) => s + p.amount, 0)
    return { month: monthStr, collected }
  })

  // Revenue by city
  const cityRevenue: Record<string, { expected: number; collected: number }> = {}
  ;(data?.leases ?? []).forEach(l => {
    const flat = data?.flats.find(f => f.id === l.flat_id) as any
    const cityName = flat?.property?.city?.name ?? 'Unknown'
    if (!cityRevenue[cityName]) cityRevenue[cityName] = { expected: 0, collected: 0 }
    cityRevenue[cityName].expected += annualizeRent(l.rent_amount, l.payment_frequency)
  })
  ;(data?.payments ?? []).filter(p => p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart).forEach(p => {
    const flat = data?.flats.find(f => f.id === p.flat_id) as any
    const cityName = flat?.property?.city?.name ?? 'Unknown'
    if (!cityRevenue[cityName]) cityRevenue[cityName] = { expected: 0, collected: 0 }
    cityRevenue[cityName].collected += p.amount
  })
  const cityChartData = Object.entries(cityRevenue).map(([city, v]) => ({ city, ...v }))

  // Occupancy donut
  const occupied = data?.flats.filter(f => f.status === 'occupied').length ?? 0
  const vacant = data?.flats.filter(f => f.status === 'vacant').length ?? 0
  const maintenance = data?.flats.filter(f => f.status === 'under_maintenance').length ?? 0
  const occupancyData = [
    { name: 'Occupied', value: occupied },
    { name: 'Vacant', value: vacant },
    { name: 'Maintenance', value: maintenance },
  ]

  // Expiring leases (next 60 days)
  const expiringLeases = (data?.leases ?? []).filter(l => {
    if (!l.lease_end) return false
    const end = parseISO(l.lease_end)
    return isWithinInterval(end, { start: today, end: addDays(today, 60) })
  })

  // Recent payments
  const recentPayments = [...(data?.payments ?? [])]
    .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())
    .slice(0, 10)

  if (isLoading) return <DashboardSkeleton />

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Active Tenants" value={String(totalActiveTenants)} icon={Users} color="green" />
        <StatCard title="Vacant Flats" value={`${totalVacantFlats} / ${totalFlats}`} icon={Home} color="amber" />
        <StatCard title="Expected Annual Revenue" value={formatCurrency(expectedAnnualRevenue)} icon={TrendingUp} color="blue" subtitle="All active leases" />
        <StatCard title="Collected YTD" value={formatCurrency(actualRevenueYTD)} icon={DollarSign} color="green" subtitle={`of ${formatCurrency(expectedAnnualRevenue / 12 * today.getMonth() + today.getDate() / 30)} expected`} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Expenses YTD" value={formatCurrency(expensesYTD)} icon={Receipt} color="red" />
        <StatCard title="Net Revenue YTD" value={formatCurrency(netRevenue)} icon={ArrowUpRight} color={netRevenue >= 0 ? 'green' : 'red'} />
        <StatCard
          title="Outstanding Rent"
          value={formatCurrency(expectedAnnualRevenue / 12 - actualRevenueYTD / Math.max(1, today.getMonth() + 1))}
          icon={AlertCircle}
          color="red"
          subtitle="Estimated overdue"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue by City */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Revenue by City (YTD)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={cityChartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="city" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={v => `₦${(v / 1e6).toFixed(1)}M`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
                <Bar dataKey="expected" fill="#d1fae5" name="Expected" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" fill="#065f46" name="Collected" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Occupancy Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Occupancy</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={occupancyData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                  {occupancyData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-1.5 mt-2">
              {occupancyData.map((d, i) => (
                <div key={d.name} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ background: COLORS[i] }} />
                    {d.name}
                  </span>
                  <span className="font-medium">{d.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Trend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly Revenue (Last 12 Months)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={v => `₦${(v / 1e6).toFixed(1)}M`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
              <Line type="monotone" dataKey="collected" stroke="#065f46" strokeWidth={2} dot={{ r: 3 }} name="Collected" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Payments */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Payments</CardTitle>
            <button onClick={() => navigate('/payments')} className="text-xs text-primary hover:underline">View all</button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentPayments.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No payments yet</TableCell></TableRow>
                ) : recentPayments.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{(p as any).tenant?.full_name ?? '—'}</TableCell>
                    <TableCell className="font-mono">{formatCurrency(p.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={p.payment_type === 'rent' ? 'success' : p.payment_type === 'deposit' ? 'warning' : 'secondary'}>
                        {p.payment_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(p.payment_date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Expiring Leases */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-500" />
              Expiring in 60 Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            {expiringLeases.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No leases expiring soon</p>
            ) : (
              <div className="space-y-3">
                {expiringLeases.map(l => (
                  <div key={l.id} className="flex items-center justify-between p-2 bg-amber-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">{(l as any).tenant?.full_name ?? 'Tenant'}</p>
                      <p className="text-xs text-muted-foreground">{(l as any).flat?.unit_number ?? '—'}</p>
                    </div>
                    <Badge variant="warning">{formatDate(l.lease_end)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Skeleton className="h-72 lg:col-span-2 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <Skeleton className="h-60 rounded-xl" />
    </div>
  )
}
