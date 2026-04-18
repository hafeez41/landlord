import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTenants, useDeactivateTenant, useDeleteTenant, isOverdue } from '@/hooks/useTenants'
import { usePayments } from '@/hooks/usePayments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import EmptyState from '@/components/shared/EmptyState'
import { Users, Plus, Search, AlertCircle, LogOut, Trash2, Eye } from 'lucide-react'
import { formatCurrency, formatDate, frequencyLabel, annualizeRent } from '@/lib/utils'
import type { Lease, Payment } from '@/types'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export default function Tenants() {
  const navigate = useNavigate()
  const { data: tenants, isLoading } = useTenants()
  const deactivate = useDeactivateTenant()
  const deleteTenant = useDeleteTenant()

  const [search, setSearch] = useState('')
  const [moveOutDialog, setMoveOutDialog] = useState<{ open: boolean; tenantId?: string; flatId?: string; name?: string }>({ open: false })
  const [moveOutDate, setMoveOutDate] = useState(new Date().toISOString().split('T')[0])
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id?: string; name?: string }>({ open: false })
  const [viewDialog, setViewDialog] = useState<{ open: boolean; tenantId?: string }>({ open: false })

  const filtered = (tenants ?? []).filter(t =>
    t.full_name.toLowerCase().includes(search.toLowerCase()) ||
    t.flat?.unit_number?.toLowerCase().includes(search.toLowerCase()) ||
    t.flat?.property?.name?.toLowerCase().includes(search.toLowerCase())
  )

  if (isLoading) return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name, flat, property..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Button onClick={() => navigate('/tenants/add')}>
          <Plus className="h-4 w-4" /> Add Tenant
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No tenants found" description="Add your first tenant or adjust your search." action={{ label: 'Add Tenant', onClick: () => navigate('/tenants/add') }} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Flat</TableHead>
                <TableHead>Rent</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Move-in</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(tenant => {
                const activeLease = (tenant.leases as Lease[])?.find(l => l.is_active)
                return (
                  <TenantRow
                    key={tenant.id}
                    tenant={tenant}
                    activeLease={activeLease}
                    onView={() => setViewDialog({ open: true, tenantId: tenant.id })}
                    onMoveOut={() => setMoveOutDialog({ open: true, tenantId: tenant.id, flatId: tenant.flat_id ?? '', name: tenant.full_name })}
                    onDelete={() => setDeleteConfirm({ open: true, id: tenant.id, name: tenant.full_name })}
                  />
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Move Out Dialog */}
      <Dialog open={moveOutDialog.open} onOpenChange={o => setMoveOutDialog(d => ({ ...d, open: o }))}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Move Out Tenant</DialogTitle>
            <DialogDescription>Recording move-out for {moveOutDialog.name}. Their flat will be set to vacant.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <Label>Move-out Date</Label>
            <Input type="date" value={moveOutDate} onChange={e => setMoveOutDate(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveOutDialog(d => ({ ...d, open: false }))}>Cancel</Button>
            <Button onClick={() => deactivate.mutate(
              { id: moveOutDialog.tenantId!, flat_id: moveOutDialog.flatId!, move_out_date: moveOutDate },
              { onSuccess: () => setMoveOutDialog({ open: false }) }
            )}>Confirm Move Out</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      {viewDialog.tenantId && (
        <TenantViewDialog
          tenantId={viewDialog.tenantId}
          open={viewDialog.open}
          onClose={() => setViewDialog({ open: false })}
        />
      )}

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title="Delete Tenant"
        description={`Permanently delete "${deleteConfirm.name}" and all their records?`}
        onConfirm={() => deleteTenant.mutate(deleteConfirm.id!, { onSuccess: () => setDeleteConfirm({ open: false }) })}
      />
    </div>
  )
}

function TenantRow({ tenant, activeLease, onView, onMoveOut, onDelete }: {
  tenant: any; activeLease?: Lease; onView: () => void; onMoveOut: () => void; onDelete: () => void
}) {
  const { data: payments } = useQuery({
    queryKey: ['payments', 'tenant', tenant.id],
    queryFn: async () => {
      const { data } = await supabase.from('payments').select('*').eq('tenant_id', tenant.id).eq('payment_type', 'rent')
      return (data ?? []) as Payment[]
    },
  })

  const overdue = activeLease && payments ? isOverdue(activeLease, payments) : false

  return (
    <TableRow className={overdue ? 'bg-red-50 hover:bg-red-100' : ''}>
      <TableCell>
        <div className="flex items-center gap-2">
          {overdue && <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />}
          <div>
            <p className="font-medium">{tenant.full_name}</p>
            <p className="text-xs text-muted-foreground">{tenant.email}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <p className="font-medium">{tenant.flat?.unit_number ?? '—'}</p>
        <p className="text-xs text-muted-foreground">{tenant.flat?.property?.name}</p>
      </TableCell>
      <TableCell className="font-mono">{activeLease ? formatCurrency(activeLease.rent_amount) : '—'}</TableCell>
      <TableCell>{activeLease ? <Badge variant="secondary">{frequencyLabel(activeLease.payment_frequency)}</Badge> : '—'}</TableCell>
      <TableCell className="text-muted-foreground">{formatDate(tenant.move_in_date)}</TableCell>
      <TableCell>
        {overdue
          ? <Badge variant="error">Overdue</Badge>
          : <Badge variant="success">Current</Badge>
        }
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          <Button size="icon" variant="ghost" onClick={onView}><Eye className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onMoveOut}><LogOut className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" className="text-destructive" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

function TenantViewDialog({ tenantId, open, onClose }: { tenantId: string; open: boolean; onClose: () => void }) {
  const { data: payments } = usePayments({ tenantId })
  const { data: tenant } = useQuery({
    queryKey: ['tenant-detail', tenantId],
    queryFn: async () => {
      const { data } = await supabase.from('tenants').select('*, flat:flats(*, property:properties(*), flat_type:flat_types(*)), leases(*)').eq('id', tenantId).single()
      return data
    },
    enabled: !!tenantId,
  })

  const activeLease = tenant?.leases?.find((l: Lease) => l.is_active)
  const totalPaid = (payments ?? []).filter(p => p.payment_type === 'rent').reduce((s, p) => s + p.amount, 0)

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tenant?.full_name}</DialogTitle>
          <DialogDescription>
            {tenant?.flat?.unit_number} — {tenant?.flat?.property?.name} • {tenant?.phone} • {tenant?.email}
          </DialogDescription>
        </DialogHeader>
        {activeLease && (
          <div className="grid grid-cols-2 gap-3 p-4 bg-muted/40 rounded-xl text-sm">
            <div><p className="text-muted-foreground">Rent</p><p className="font-semibold">{formatCurrency(activeLease.rent_amount)} / {frequencyLabel(activeLease.payment_frequency)}</p></div>
            <div><p className="text-muted-foreground">Annual (approx)</p><p className="font-semibold">{formatCurrency(annualizeRent(activeLease.rent_amount, activeLease.payment_frequency))}</p></div>
            <div><p className="text-muted-foreground">Lease Start</p><p className="font-semibold">{formatDate(activeLease.lease_start)}</p></div>
            <div><p className="text-muted-foreground">Lease End</p><p className="font-semibold">{formatDate(activeLease.lease_end)}</p></div>
            <div><p className="text-muted-foreground">Total Paid (rent)</p><p className="font-semibold text-emerald-700">{formatCurrency(totalPaid)}</p></div>
            <div><p className="text-muted-foreground">ID</p><p className="font-semibold">{tenant?.id_type}: {tenant?.id_number}</p></div>
          </div>
        )}
        <div>
          <h4 className="font-semibold text-sm mb-2">Payment History</h4>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
            <TableBody>
              {(payments ?? []).map(p => (
                <TableRow key={p.id}>
                  <TableCell>{formatDate(p.payment_date)}</TableCell>
                  <TableCell className="font-mono">{formatCurrency(p.amount)}</TableCell>
                  <TableCell><Badge variant={p.payment_type === 'rent' ? 'success' : 'secondary'}>{p.payment_type}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{p.notes ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
