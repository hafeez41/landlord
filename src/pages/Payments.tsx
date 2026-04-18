import { useState } from 'react'
import { usePayments, useCreatePayment, useDeletePayment } from '@/hooks/usePayments'
import { useTenants } from '@/hooks/useTenants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import EmptyState from '@/components/shared/EmptyState'
import { CreditCard, Plus, Search, Trash2 } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Lease } from '@/types'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const PAYMENT_TYPES = ['rent', 'deposit', 'late_fee', 'other'] as const

export default function Payments() {
  const { data: payments, isLoading } = usePayments()
  const { data: tenants } = useTenants()
  const createPayment = useCreatePayment()
  const deletePayment = useDeletePayment()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [addOpen, setAddOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id?: string }>({ open: false })

  const [form, setForm] = useState({
    tenant_id: '', amount: '', payment_date: new Date().toISOString().split('T')[0],
    payment_type: 'rent' as const, notes: ''
  })

  const { data: tenantLeases } = useQuery({
    queryKey: ['tenant-lease', form.tenant_id],
    queryFn: async () => {
      const { data } = await supabase.from('leases').select('*').eq('tenant_id', form.tenant_id).eq('is_active', true).single()
      return data as Lease
    },
    enabled: !!form.tenant_id,
  })

  const selectedTenant = (tenants ?? []).find(t => t.id === form.tenant_id)

  const filtered = (payments ?? []).filter(p => {
    const matchSearch = (p as any).tenant?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      (p as any).flat?.unit_number?.toLowerCase().includes(search.toLowerCase())
    const matchType = typeFilter === 'all' || p.payment_type === typeFilter
    return matchSearch && matchType
  })

  const totalFiltered = filtered.reduce((s, p) => s + p.amount, 0)

  const handleSubmit = () => {
    if (!form.tenant_id || !form.amount) return
    createPayment.mutate({
      tenant_id: form.tenant_id,
      flat_id: selectedTenant?.flat_id!,
      lease_id: tenantLeases?.id ?? null,
      amount: Number(form.amount),
      payment_date: form.payment_date,
      payment_type: form.payment_type,
      notes: form.notes || null,
    }, { onSuccess: () => { setAddOpen(false); setForm({ tenant_id: '', amount: '', payment_date: new Date().toISOString().split('T')[0], payment_type: 'rent', notes: '' }) } })
  }

  if (isLoading) return <div className="space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by tenant or flat..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {PAYMENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Log Payment</Button>
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-sm">
          <p className="text-muted-foreground">{filtered.length} payments</p>
          <p className="font-semibold">Total: {formatCurrency(totalFiltered)}</p>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payments found" description="Log your first payment or adjust your filters." action={{ label: 'Log Payment', onClick: () => setAddOpen(true) }} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Flat / Property</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{(p as any).tenant?.full_name ?? '—'}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    <span className="font-medium text-foreground">{(p as any).flat?.unit_number}</span>
                    {' — '}{(p as any).flat?.property?.name}
                  </TableCell>
                  <TableCell className="font-mono font-medium">{formatCurrency(p.amount)}</TableCell>
                  <TableCell>
                    <Badge variant={p.payment_type === 'rent' ? 'success' : p.payment_type === 'deposit' ? 'warning' : p.payment_type === 'late_fee' ? 'error' : 'secondary'}>
                      {p.payment_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(p.payment_date)}</TableCell>
                  <TableCell className="text-muted-foreground text-xs max-w-32 truncate">{p.notes ?? '—'}</TableCell>
                  <TableCell>
                    <Button size="icon" variant="ghost" className="text-destructive h-8 w-8" onClick={() => setDeleteConfirm({ open: true, id: p.id })}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Add Payment Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Log Payment</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tenant *</Label>
              <Select value={form.tenant_id} onValueChange={v => setForm(f => ({ ...f, tenant_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select tenant" /></SelectTrigger>
                <SelectContent>
                  {(tenants ?? []).map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.full_name} — {(t as any).flat?.unit_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Payment Type</Label>
                <Select value={form.payment_type} onValueChange={v => setForm(f => ({ ...f, payment_type: v as any }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{PAYMENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Date</Label>
                <Input className="mt-1" type="date" value={form.payment_date} onChange={e => setForm(f => ({ ...f, payment_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Amount *</Label>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                <Input className="pl-7" type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder={tenantLeases ? String(tenantLeases.rent_amount) : '0'} />
              </div>
              {tenantLeases && <p className="text-xs text-muted-foreground mt-1">Expected: {formatCurrency(tenantLeases.rent_amount)} / {tenantLeases.payment_frequency}</p>}
            </div>
            <div>
              <Label>Notes</Label>
              <Input className="mt-1" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional note" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createPayment.isPending || !form.tenant_id || !form.amount}>
              {createPayment.isPending ? 'Saving...' : 'Save Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title="Delete Payment"
        description="Are you sure you want to delete this payment record? This cannot be undone."
        onConfirm={() => deletePayment.mutate(deleteConfirm.id!, { onSuccess: () => setDeleteConfirm({ open: false }) })}
      />
    </div>
  )
}
