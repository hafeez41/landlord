import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency, annualizeRent, formatDate } from '@/lib/utils'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend
} from 'recharts'
import { TrendingUp, TrendingDown, DollarSign, Home, BarChart3, Percent, Receipt } from 'lucide-react'
import { format, startOfYear, parseISO, addMonths, addYears, isAfter } from 'date-fns'

const COLORS = ['#065f46', '#10b981', '#34d399', '#6ee7b7', '#f59e0b', '#fbbf24', '#d97706']

type Level = 'portfolio' | 'city' | 'property' | 'flat' | 'tenant'

function useAnalyticsData() {
  return useQuery({
    queryKey: ['analytics-all'],
    queryFn: async () => {
      const [citiesRes, propertiesRes, flatsRes, tenantsRes, leasesRes, paymentsRes, expensesRes] = await Promise.all([
        supabase.from('cities').select('*').order('name'),
        supabase.from('properties').select('*, city:cities(*)').order('name'),
        supabase.from('flats').select('*, property:properties(*, city:cities(*)), flat_type:flat_types(*)').order('unit_number'),
        supabase.from('tenants').select('*, flat:flats(id, unit_number, property:properties(id, name, city:cities(id, name)))').order('full_name'),
        supabase.from('leases').select('*').order('created_at'),
        supabase.from('payments').select('*').order('payment_date', { ascending: false }),
        supabase.from('expenses').select('*, property:properties(id, name, city:cities(id, name))').order('expense_date', { ascending: false }),
      ])
      return {
        cities: citiesRes.data ?? [],
        properties: propertiesRes.data ?? [],
        flats: flatsRes.data ?? [],
        tenants: tenantsRes.data ?? [],
        leases: leasesRes.data ?? [],
        payments: paymentsRes.data ?? [],
        expenses: expensesRes.data ?? [],
      }
    },
    staleTime: 1000 * 60 * 5,
  })
}

function MetricCard({ title, value, sub, icon: Icon, positive }: { title: string; value: string; sub?: string; icon: any; positive?: boolean }) {
  return (
    <Card className="border-0 shadow-sm bg-white">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{title}</p>
            <p className={`text-xl font-bold ${positive === false ? 'text-red-600' : positive === true ? 'text-emerald-700' : 'text-foreground'}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="h-4 w-4 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function computeMetrics(leases: any[], payments: any[], expenses: any[], flats: any[]) {
  const today = new Date()
  const yearStart = startOfYear(today)

  const activeLeases = leases.filter(l => l.is_active)
  const expectedAnnual = activeLeases.reduce((s, l) => s + annualizeRent(l.rent_amount, l.payment_frequency), 0)

  const rentPaymentsYTD = payments.filter(p => p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart)
  const actualYTD = rentPaymentsYTD.reduce((s, p) => s + p.amount, 0)
  const allRentPayments = payments.filter(p => p.payment_type === 'rent')
  const allTime = allRentPayments.reduce((s, p) => s + p.amount, 0)

  const expensesYTD = expenses.filter(e => new Date(e.expense_date) >= yearStart).reduce((s, e) => s + e.amount, 0)
  const allExpenses = expenses.reduce((s, e) => s + e.amount, 0)

  const totalFlats = flats.length
  const occupiedFlats = flats.filter(f => f.status === 'occupied').length
  const occupancyRate = totalFlats > 0 ? Math.round((occupiedFlats / totalFlats) * 100) : 0

  const collectionRate = expectedAnnual > 0 ? Math.round((actualYTD / (expectedAnnual / 12 * (today.getMonth() + 1))) * 100) : 0
  const avgRent = activeLeases.length > 0 ? Math.round(activeLeases.reduce((s, l) => s + annualizeRent(l.rent_amount, l.payment_frequency), 0) / activeLeases.length) : 0

  return { expectedAnnual, actualYTD, allTime, expensesYTD, allExpenses, netYTD: actualYTD - expensesYTD, occupancyRate, collectionRate, avgRent, occupiedFlats, totalFlats }
}

function MonthlyTrendChart({ payments, expenses }: { payments: any[]; expenses: any[] }) {
  const today = new Date()
  const data = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1)
    const label = format(d, 'MMM yy')
    const mStart = new Date(d.getFullYear(), d.getMonth(), 1)
    const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    const collected = payments.filter(p => p.payment_type === 'rent' && new Date(p.payment_date) >= mStart && new Date(p.payment_date) <= mEnd).reduce((s, p) => s + p.amount, 0)
    const spent = expenses.filter(e => new Date(e.expense_date) >= mStart && new Date(e.expense_date) <= mEnd).reduce((s, e) => s + e.amount, 0)
    return { month: label, revenue: collected, expenses: spent, net: collected - spent }
  })
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
        <YAxis tickFormatter={v => `₦${(v / 1e6).toFixed(1)}M`} tick={{ fontSize: 10 }} />
        <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
        <Legend />
        <Area type="monotone" dataKey="revenue" stackId="1" stroke="#065f46" fill="#d1fae5" name="Revenue" />
        <Area type="monotone" dataKey="expenses" stackId="2" stroke="#ef4444" fill="#fee2e2" name="Expenses" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function ExpenseBreakdown({ expenses }: { expenses: any[] }) {
  const byCategory = expenses.reduce((acc: Record<string, number>, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount
    return acc
  }, {})
  const data = Object.entries(byCategory).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" outerRadius={80} dataKey="value" paddingAngle={3}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
        </PieChart>
      </ResponsiveContainer>
      <div className="space-y-2">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
              {d.name}
            </span>
            <span className="font-medium">{formatCurrency(d.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ——— Portfolio Level ———
function PortfolioLevel({ data }: { data: any }) {
  const { cities, properties, flats, leases, payments, expenses } = data
  const m = computeMetrics(leases, payments, expenses, flats)
  const today = new Date()
  const yearStart = startOfYear(today)

  const cityData = cities.map((city: any) => {
    const cityProps = properties.filter((p: any) => p.city_id === city.id)
    const propIds = cityProps.map((p: any) => p.id)
    const cityFlats = flats.filter((f: any) => propIds.includes(f.property_id))
    const flatIds = cityFlats.map((f: any) => f.id)
    const cityLeases = leases.filter((l: any) => flatIds.includes(l.flat_id) && l.is_active)
    const expected = cityLeases.reduce((s: number, l: any) => s + annualizeRent(l.rent_amount, l.payment_frequency), 0)
    const collected = payments.filter((p: any) => flatIds.includes(p.flat_id) && p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart).reduce((s: number, p: any) => s + p.amount, 0)
    const spent = expenses.filter((e: any) => propIds.includes(e.property_id) && new Date(e.expense_date) >= yearStart).reduce((s: number, e: any) => s + e.amount, 0)
    const occupied = cityFlats.filter((f: any) => f.status === 'occupied').length
    return { city: city.name, expected, collected, expenses: spent, net: collected - spent, occupancy: cityFlats.length > 0 ? Math.round(occupied / cityFlats.length * 100) : 0, flats: cityFlats.length }
  })

  const leaseExpiry = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1)
    const label = format(d, 'MMM yy')
    const count = leases.filter((l: any) => { if (!l.lease_end) return false; const e = parseISO(l.lease_end); return e.getFullYear() === d.getFullYear() && e.getMonth() === d.getMonth() }).length
    return { month: label, count }
  })

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Expected Annual" value={formatCurrency(m.expectedAnnual)} icon={TrendingUp} positive />
        <MetricCard title="Collected YTD" value={formatCurrency(m.actualYTD)} icon={DollarSign} positive />
        <MetricCard title="Expenses YTD" value={formatCurrency(m.expensesYTD)} icon={TrendingDown} positive={false} />
        <MetricCard title="Net YTD" value={formatCurrency(m.netYTD)} icon={BarChart3} positive={m.netYTD >= 0} />
        <MetricCard title="Occupancy Rate" value={`${m.occupancyRate}%`} sub={`${m.occupiedFlats} of ${m.totalFlats} flats`} icon={Home} />
        <MetricCard title="Collection Rate" value={`${Math.min(m.collectionRate, 100)}%`} sub="YTD vs expected" icon={Percent} />
        <MetricCard title="Avg Annual Rent" value={formatCurrency(m.avgRent)} sub="Per active lease" icon={DollarSign} />
        <MetricCard title="All-time Revenue" value={formatCurrency(m.allTime)} icon={TrendingUp} positive />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Revenue by City (YTD)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={cityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="city" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={v => `₦${(v / 1e6).toFixed(1)}M`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
                <Bar dataKey="expected" fill="#d1fae5" name="Expected" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" fill="#065f46" name="Collected" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Expense Breakdown</CardTitle></CardHeader>
          <CardContent><ExpenseBreakdown expenses={expenses} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Revenue vs Expenses (12 Months)</CardTitle></CardHeader>
        <CardContent><MonthlyTrendChart payments={payments} expenses={expenses} /></CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Lease Expiry Timeline (Next 12 Months)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={leaseExpiry}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#f59e0b" name="Expiring leases" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">City Comparison</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>City</TableHead><TableHead>Expected</TableHead><TableHead>Collected</TableHead><TableHead>Net</TableHead><TableHead>Occ%</TableHead></TableRow></TableHeader>
              <TableBody>
                {cityData.map((c: any) => (
                  <TableRow key={c.city}>
                    <TableCell className="font-medium">{c.city}</TableCell>
                    <TableCell className="font-mono text-xs">{formatCurrency(c.expected)}</TableCell>
                    <TableCell className="font-mono text-xs text-emerald-700">{formatCurrency(c.collected)}</TableCell>
                    <TableCell className={`font-mono text-xs font-semibold ${c.net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{formatCurrency(c.net)}</TableCell>
                    <TableCell><Badge variant={c.occupancy >= 80 ? 'success' : c.occupancy >= 50 ? 'warning' : 'error'}>{c.occupancy}%</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ——— City Level ———
function CityLevel({ data, cityId }: { data: any; cityId: string }) {
  const { properties, flats, leases, payments, expenses } = data
  const cityProps = properties.filter((p: any) => p.city_id === cityId)
  const propIds = cityProps.map((p: any) => p.id)
  const cityFlats = flats.filter((f: any) => propIds.includes(f.property_id))
  const flatIds = cityFlats.map((f: any) => f.id)
  const cityLeases = leases.filter((l: any) => flatIds.includes(l.flat_id))
  const cityPayments = payments.filter((p: any) => flatIds.includes(p.flat_id))
  const cityExpenses = expenses.filter((e: any) => propIds.includes(e.property_id))
  const m = computeMetrics(cityLeases, cityPayments, cityExpenses, cityFlats)
  const yearStart = startOfYear(new Date())

  const propData = cityProps.map((prop: any) => {
    const pFlats = cityFlats.filter((f: any) => f.property_id === prop.id)
    const pFlatIds = pFlats.map((f: any) => f.id)
    const pLeases = leases.filter((l: any) => pFlatIds.includes(l.flat_id) && l.is_active)
    const expected = pLeases.reduce((s: number, l: any) => s + annualizeRent(l.rent_amount, l.payment_frequency), 0)
    const collected = payments.filter((p: any) => pFlatIds.includes(p.flat_id) && p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart).reduce((s: number, p: any) => s + p.amount, 0)
    const spent = cityExpenses.filter((e: any) => e.property_id === prop.id).reduce((s: number, e: any) => s + e.amount, 0)
    const occupied = pFlats.filter((f: any) => f.status === 'occupied').length
    return { name: prop.name, expected, collected, net: collected - spent, occupancy: pFlats.length > 0 ? Math.round(occupied / pFlats.length * 100) : 0, flats: pFlats.length }
  })

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Expected Annual" value={formatCurrency(m.expectedAnnual)} icon={TrendingUp} positive />
        <MetricCard title="Collected YTD" value={formatCurrency(m.actualYTD)} icon={DollarSign} positive />
        <MetricCard title="Expenses YTD" value={formatCurrency(m.expensesYTD)} icon={TrendingDown} positive={false} />
        <MetricCard title="Net YTD" value={formatCurrency(m.netYTD)} icon={BarChart3} positive={m.netYTD >= 0} />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Properties Ranked</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Property</TableHead><TableHead>Expected</TableHead><TableHead>Collected YTD</TableHead><TableHead>Net</TableHead><TableHead>Occ%</TableHead></TableRow></TableHeader>
            <TableBody>
              {propData.sort((a: any, b: any) => b.collected - a.collected).map((p: any) => (
                <TableRow key={p.name}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="font-mono text-xs">{formatCurrency(p.expected)}</TableCell>
                  <TableCell className="font-mono text-xs text-emerald-700">{formatCurrency(p.collected)}</TableCell>
                  <TableCell className={`font-mono text-xs font-semibold ${p.net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{formatCurrency(p.net)}</TableCell>
                  <TableCell><Badge variant={p.occupancy >= 80 ? 'success' : p.occupancy >= 50 ? 'warning' : 'error'}>{p.occupancy}%</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Monthly Revenue Trend</CardTitle></CardHeader>
        <CardContent><MonthlyTrendChart payments={cityPayments} expenses={cityExpenses} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Expense Breakdown</CardTitle></CardHeader>
        <CardContent><ExpenseBreakdown expenses={cityExpenses} /></CardContent>
      </Card>
    </div>
  )
}

// ——— Property Level ———
function PropertyLevel({ data, propertyId }: { data: any; propertyId: string }) {
  const { flats, leases, payments, expenses, tenants } = data
  const propFlats = flats.filter((f: any) => f.property_id === propertyId)
  const flatIds = propFlats.map((f: any) => f.id)
  const propLeases = leases.filter((l: any) => flatIds.includes(l.flat_id))
  const propPayments = payments.filter((p: any) => flatIds.includes(p.flat_id))
  const propExpenses = expenses.filter((e: any) => e.property_id === propertyId)
  const m = computeMetrics(propLeases, propPayments, propExpenses, propFlats)
  const yearStart = startOfYear(new Date())

  const flatBreakdown = propFlats.map((flat: any) => {
    const flatLease = leases.find((l: any) => l.flat_id === flat.id && l.is_active)
    const tenant = tenants.find((t: any) => t.flat_id === flat.id)
    const yearPayments = propPayments.filter((p: any) => p.flat_id === flat.id && p.payment_type === 'rent' && new Date(p.payment_date) >= yearStart)
    const yearCollected = yearPayments.reduce((s: number, p: any) => s + p.amount, 0)
    const flatExpenses = propExpenses.filter((e: any) => e.flat_id === flat.id).reduce((s: number, e: any) => s + e.amount, 0)
    const annualized = flatLease ? annualizeRent(flatLease.rent_amount, flatLease.payment_frequency) : 0
    return { unit: flat.unit_number, type: flat.flat_type?.name, status: flat.status, tenant: tenant?.full_name, annualized, collected: yearCollected, expenses: flatExpenses, net: yearCollected - flatExpenses }
  })

  const topExpCategories = propExpenses.reduce((acc: Record<string, number>, e: any) => { acc[e.category] = (acc[e.category] || 0) + e.amount; return acc }, {})
  const expCatData = Object.entries(topExpCategories).map(([name, value]) => ({ name, value })).sort((a: any, b: any) => b.value - a.value)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard title="Expected Annual" value={formatCurrency(m.expectedAnnual)} icon={TrendingUp} positive />
        <MetricCard title="Collected YTD" value={formatCurrency(m.actualYTD)} icon={DollarSign} positive />
        <MetricCard title="Expenses (all)" value={formatCurrency(propExpenses.reduce((s: number, e: any) => s + e.amount, 0))} icon={TrendingDown} positive={false} />
        <MetricCard title="Occupancy" value={`${m.occupancyRate}%`} sub={`${m.occupiedFlats}/${m.totalFlats} units`} icon={Home} />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Flat-by-flat P&L (YTD)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Unit</TableHead><TableHead>Type</TableHead><TableHead>Tenant</TableHead><TableHead>Status</TableHead><TableHead>Annual Rent</TableHead><TableHead>Collected YTD</TableHead><TableHead>Expenses</TableHead><TableHead>Net</TableHead></TableRow></TableHeader>
            <TableBody>
              {flatBreakdown.map((f: any) => (
                <TableRow key={f.unit}>
                  <TableCell className="font-bold">{f.unit}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{f.type ?? '—'}</TableCell>
                  <TableCell className="text-sm">{f.tenant ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell><Badge variant={f.status === 'occupied' ? 'success' : f.status === 'vacant' ? 'warning' : 'error'}>{f.status}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{f.annualized > 0 ? formatCurrency(f.annualized) : '—'}</TableCell>
                  <TableCell className="font-mono text-xs text-emerald-700">{formatCurrency(f.collected)}</TableCell>
                  <TableCell className="font-mono text-xs text-red-600">{formatCurrency(f.expenses)}</TableCell>
                  <TableCell className={`font-mono text-xs font-semibold ${f.net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{formatCurrency(f.net)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Monthly Revenue Trend</CardTitle></CardHeader>
          <CardContent><MonthlyTrendChart payments={propPayments} expenses={propExpenses} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Top Expense Categories</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3 mt-2">
              {expCatData.map((c: any, i: number) => (
                <div key={c.name} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1"><span>{c.name}</span><span className="font-medium">{formatCurrency(c.value)}</span></div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(c.value / (expCatData[0].value as number)) * 100}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ——— Flat Level ———
function FlatLevel({ data, flatId, year }: { data: any; flatId: string; year: number }) {
  const { leases, payments, expenses } = data
  const flatLease = leases.find((l: any) => l.flat_id === flatId && l.is_active)
  const flatPayments = payments.filter((p: any) => p.flat_id === flatId)
  const flatExpenses = expenses.filter((e: any) => e.flat_id === flatId)

  const yearStart = new Date(year, 0, 1)
  const yearEnd = new Date(year, 11, 31)

  const yearPayments = flatPayments.filter((p: any) => { const d = new Date(p.payment_date); return d >= yearStart && d <= yearEnd })
  const yearExpenses = flatExpenses.filter((e: any) => { const d = new Date(e.expense_date); return d >= yearStart && d <= yearEnd })

  const rentCollected = yearPayments.filter((p: any) => p.payment_type === 'rent').reduce((s: number, p: any) => s + p.amount, 0)
  const allRentCollected = flatPayments.filter((p: any) => p.payment_type === 'rent').reduce((s: number, p: any) => s + p.amount, 0)
  const totalExpenses = yearExpenses.reduce((s: number, e: any) => s + e.amount, 0)
  const expectedAnnual = flatLease ? annualizeRent(flatLease.rent_amount, flatLease.payment_frequency) : 0
  const outstanding = Math.max(0, expectedAnnual - rentCollected)

  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(year, i, 1)
    const mEnd = new Date(year, i + 1, 0)
    const collected = yearPayments.filter((p: any) => p.payment_type === 'rent' && new Date(p.payment_date) >= d && new Date(p.payment_date) <= mEnd).reduce((s: number, p: any) => s + p.amount, 0)
    const spent = yearExpenses.filter((e: any) => new Date(e.expense_date) >= d && new Date(e.expense_date) <= mEnd).reduce((s: number, e: any) => s + e.amount, 0)
    return { month: format(d, 'MMM'), collected, expenses: spent }
  })

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <MetricCard title="Expected Annual" value={formatCurrency(expectedAnnual)} icon={TrendingUp} />
        <MetricCard title={`Collected (${year})`} value={formatCurrency(rentCollected)} icon={DollarSign} positive />
        <MetricCard title="Outstanding" value={formatCurrency(outstanding)} icon={TrendingDown} positive={outstanding === 0} />
        <MetricCard title={`Expenses (${year})`} value={formatCurrency(totalExpenses)} icon={Receipt} positive={false} />
        <MetricCard title="Net Income" value={formatCurrency(rentCollected - totalExpenses)} icon={BarChart3} positive={rentCollected > totalExpenses} />
        <MetricCard title="All-time Collected" value={formatCurrency(allRentCollected)} icon={TrendingUp} />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Payment Timeline ({year})</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={v => `₦${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
              <Bar dataKey="collected" fill="#065f46" name="Collected" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expenses" fill="#ef4444" name="Expenses" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
            <TableBody>
              {yearPayments.sort((a: any, b: any) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()).map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell>{formatDate(p.payment_date)}</TableCell>
                  <TableCell className="font-mono">{formatCurrency(p.amount)}</TableCell>
                  <TableCell><Badge variant={p.payment_type === 'rent' ? 'success' : 'secondary'}>{p.payment_type}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{p.notes ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

// ——— Tenant Level ———
function TenantLevel({ data, tenantId }: { data: any; tenantId: string }) {
  const { tenants, leases, payments, expenses, flats } = data
  const tenant = tenants.find((t: any) => t.id === tenantId)
  const activeLease = leases.find((l: any) => l.tenant_id === tenantId && l.is_active)
  const tenantPayments = payments.filter((p: any) => p.tenant_id === tenantId)
  const tenantFlat = flats.find((f: any) => f.id === tenant?.flat_id)
  const flatExpenses = tenantFlat ? expenses.filter((e: any) => e.flat_id === tenantFlat.id) : []

  const rentPayments = tenantPayments.filter((p: any) => p.payment_type === 'rent')
  const totalPaid = rentPayments.reduce((s: number, p: any) => s + p.amount, 0)
  const annualized = activeLease ? annualizeRent(activeLease.rent_amount, activeLease.payment_frequency) : 0
  const totalExpected = activeLease ? (() => {
    const start = parseISO(activeLease.lease_start)
    const today = new Date()
    let expected = 0
    let d = start
    while (!isAfter(d, today)) {
      expected += activeLease.rent_amount
      if (activeLease.payment_frequency === 'monthly') d = addMonths(d, 1)
      else if (activeLease.payment_frequency === 'bi-annually') d = addMonths(d, 6)
      else if (activeLease.payment_frequency === 'annually') d = addYears(d, 1)
      else d = addYears(d, 3)
    }
    return expected
  })() : 0
  const outstanding = Math.max(0, totalExpected - totalPaid)

  const consistencyScore = totalExpected > 0 && activeLease ? Math.min(100, Math.round((totalPaid / totalExpected) * 100)) : 0

  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const today = new Date()
    const d = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1)
    const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0)
    const collected = rentPayments.filter((p: any) => new Date(p.payment_date) >= d && new Date(p.payment_date) <= mEnd).reduce((s: number, p: any) => s + p.amount, 0)
    const spent = flatExpenses.filter((e: any) => new Date(e.expense_date) >= d && new Date(e.expense_date) <= mEnd).reduce((s: number, e: any) => s + e.amount, 0)
    return { month: format(d, 'MMM yy'), revenue: collected, expenses: spent }
  })

  if (!tenant) return <p className="text-muted-foreground">Select a tenant to view details.</p>

  return (
    <div className="space-y-6">
      <div className="p-4 bg-muted/40 rounded-xl flex flex-wrap gap-4 text-sm">
        <div><p className="text-xs text-muted-foreground">Tenant</p><p className="font-semibold">{tenant.full_name}</p></div>
        <div><p className="text-xs text-muted-foreground">Flat</p><p className="font-semibold">{tenantFlat?.unit_number ?? '—'} — {(tenantFlat as any)?.property?.name}</p></div>
        <div><p className="text-xs text-muted-foreground">Phone</p><p className="font-semibold">{tenant.phone ?? '—'}</p></div>
        <div><p className="text-xs text-muted-foreground">Email</p><p className="font-semibold">{tenant.email ?? '—'}</p></div>
        <div><p className="text-xs text-muted-foreground">Move-in</p><p className="font-semibold">{formatDate(tenant.move_in_date)}</p></div>
        {activeLease && <div><p className="text-xs text-muted-foreground">Lease End</p><p className="font-semibold">{formatDate(activeLease.lease_end)}</p></div>}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <MetricCard title="Total Paid (rent)" value={formatCurrency(totalPaid)} icon={DollarSign} positive />
        <MetricCard title="Total Expected" value={formatCurrency(totalExpected)} icon={TrendingUp} />
        <MetricCard title="Outstanding" value={formatCurrency(outstanding)} icon={TrendingDown} positive={outstanding === 0} />
        <MetricCard title="Annual Rent" value={formatCurrency(annualized)} icon={BarChart3} />
        <MetricCard title="Payment Score" value={`${consistencyScore}%`} sub="On-time consistency" icon={Percent} positive={consistencyScore >= 90} />
        <MetricCard title="Flat Expenses" value={formatCurrency(flatExpenses.reduce((s: number, e: any) => s + e.amount, 0))} icon={TrendingDown} positive={false} />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Revenue vs Expenses (Last 12 Months)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={v => `₦${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} />
              <Area type="monotone" dataKey="revenue" stroke="#065f46" fill="#d1fae5" name="Revenue" />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="#fee2e2" name="Flat Expenses" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
            <TableBody>
              {tenantPayments.sort((a: any, b: any) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()).map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell>{formatDate(p.payment_date)}</TableCell>
                  <TableCell className="font-mono">{formatCurrency(p.amount)}</TableCell>
                  <TableCell><Badge variant={p.payment_type === 'rent' ? 'success' : p.payment_type === 'deposit' ? 'warning' : 'secondary'}>{p.payment_type}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{p.notes ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

// ——— Main Analytics Page ———
export default function Analytics() {
  const { data, isLoading } = useAnalyticsData()
  const [level, setLevel] = useState<Level>('portfolio')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedProperty, setSelectedProperty] = useState('')
  const [selectedFlat, setSelectedFlat] = useState('')
  const [selectedTenant, setSelectedTenant] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())

  const currentYear = new Date().getFullYear()
  const yearOptions = [currentYear - 2, currentYear - 1, currentYear]

  if (isLoading) return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full" />
      <div className="grid grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      <div className="grid grid-cols-2 gap-6"><Skeleton className="h-60" /><Skeleton className="h-60" /></div>
    </div>
  )

  if (!data) return null

  return (
    <div className="space-y-6">
      {/* Level Selector */}
      <Card className="bg-gradient-to-r from-primary/5 to-amber-50 border-0">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">ANALYSIS LEVEL</p>
              <div className="flex gap-1 flex-wrap">
                {(['portfolio', 'city', 'property', 'flat', 'tenant'] as Level[]).map(l => (
                  <button
                    key={l}
                    onClick={() => setLevel(l)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${level === l ? 'bg-primary text-white shadow-sm' : 'bg-white border text-muted-foreground hover:border-primary hover:text-primary'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {level === 'city' && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">CITY</p>
                <Select value={selectedCity} onValueChange={setSelectedCity}>
                  <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="Select city" /></SelectTrigger>
                  <SelectContent>{data.cities.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}

            {level === 'property' && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">PROPERTY</p>
                <Select value={selectedProperty} onValueChange={setSelectedProperty}>
                  <SelectTrigger className="w-44 bg-white"><SelectValue placeholder="Select property" /></SelectTrigger>
                  <SelectContent>{data.properties.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}

            {level === 'flat' && (
              <>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">FLAT</p>
                  <Select value={selectedFlat} onValueChange={setSelectedFlat}>
                    <SelectTrigger className="w-44 bg-white"><SelectValue placeholder="Select flat" /></SelectTrigger>
                    <SelectContent>
                      {data.flats.map((f: any) => <SelectItem key={f.id} value={f.id}>{f.unit_number} — {f.property?.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">YEAR</p>
                  <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
                    <SelectTrigger className="w-28 bg-white"><SelectValue /></SelectTrigger>
                    <SelectContent>{yearOptions.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </>
            )}

            {level === 'tenant' && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">TENANT</p>
                <Select value={selectedTenant} onValueChange={setSelectedTenant}>
                  <SelectTrigger className="w-52 bg-white"><SelectValue placeholder="Select tenant" /></SelectTrigger>
                  <SelectContent>
                    {data.tenants.filter((t: any) => t.is_active).map((t: any) => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Level Content */}
      {level === 'portfolio' && <PortfolioLevel data={data} />}
      {level === 'city' && selectedCity && <CityLevel data={data} cityId={selectedCity} />}
      {level === 'city' && !selectedCity && <p className="text-muted-foreground text-center py-12">Select a city to view analytics.</p>}
      {level === 'property' && selectedProperty && <PropertyLevel data={data} propertyId={selectedProperty} />}
      {level === 'property' && !selectedProperty && <p className="text-muted-foreground text-center py-12">Select a property to view analytics.</p>}
      {level === 'flat' && selectedFlat && <FlatLevel data={data} flatId={selectedFlat} year={year} />}
      {level === 'flat' && !selectedFlat && <p className="text-muted-foreground text-center py-12">Select a flat to view analytics.</p>}
      {level === 'tenant' && selectedTenant && <TenantLevel data={data} tenantId={selectedTenant} />}
      {level === 'tenant' && !selectedTenant && <p className="text-muted-foreground text-center py-12">Select a tenant to view analytics.</p>}
    </div>
  )
}
