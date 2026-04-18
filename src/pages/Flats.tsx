import { useState } from 'react'
import { useFlats, useUpdateFlat, useDeleteFlat } from '@/hooks/useFlats'
import { useProperties } from '@/hooks/useProperties'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import EmptyState from '@/components/shared/EmptyState'
import { Home, Search, Trash2, Wrench, CheckCircle, Building2 } from 'lucide-react'
import { statusColor, statusLabel } from '@/lib/utils'
import type { Flat } from '@/types'

const STATUS_OPTIONS = ['all', 'occupied', 'vacant', 'under_maintenance']

export default function Flats() {
  const { data: flats, isLoading } = useFlats()
  const { data: properties } = useProperties()
  const updateFlat = useUpdateFlat()
  const deleteFlat = useDeleteFlat()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [propertyFilter, setPropertyFilter] = useState('all')
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; flat?: Flat }>({ open: false })

  const filtered = (flats ?? []).filter(f => {
    const matchSearch = f.unit_number.toLowerCase().includes(search.toLowerCase()) ||
      f.flat_type?.name?.toLowerCase().includes(search.toLowerCase()) ||
      f.property?.name?.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === 'all' || f.status === statusFilter
    const matchProp = propertyFilter === 'all' || f.property_id === propertyFilter
    return matchSearch && matchStatus && matchProp
  })

  const statusCounts = {
    occupied: (flats ?? []).filter(f => f.status === 'occupied').length,
    vacant: (flats ?? []).filter(f => f.status === 'vacant').length,
    under_maintenance: (flats ?? []).filter(f => f.status === 'under_maintenance').length,
  }

  if (isLoading) return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Occupied', count: statusCounts.occupied, color: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
          { label: 'Vacant', count: statusCounts.vacant, color: 'bg-amber-50 border-amber-200', text: 'text-amber-700' },
          { label: 'Maintenance', count: statusCounts.under_maintenance, color: 'bg-red-50 border-red-200', text: 'text-red-700' },
        ].map(s => (
          <Card key={s.label} className={`border ${s.color}`}>
            <CardContent className="p-4 text-center">
              <p className={`text-2xl font-bold ${s.text}`}>{s.count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search flats..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={propertyFilter} onValueChange={setPropertyFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All properties" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All properties</SelectItem>
            {properties?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s === 'all' ? 'All statuses' : statusLabel(s)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <EmptyState icon={Home} title="No flats found" description="Try adjusting your filters, or add flats via the Cities & Properties page." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map(flat => (
            <FlatCard
              key={flat.id}
              flat={flat}
              onSetMaintenance={() => updateFlat.mutate({ id: flat.id, status: flat.status === 'under_maintenance' ? 'vacant' : 'under_maintenance' })}
              onDelete={() => setDeleteConfirm({ open: true, flat })}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title="Delete Flat"
        description={`Delete flat "${deleteConfirm.flat?.unit_number}"? This cannot be undone.`}
        onConfirm={() => deleteFlat.mutate(deleteConfirm.flat!.id, { onSuccess: () => setDeleteConfirm({ open: false }) })}
      />
    </div>
  )
}

function FlatCard({ flat, onSetMaintenance, onDelete }: { flat: Flat; onSetMaintenance: () => void; onDelete: () => void }) {
  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow group">
      <div className={`h-1.5 w-full ${flat.status === 'occupied' ? 'bg-emerald-500' : flat.status === 'vacant' ? 'bg-amber-400' : 'bg-red-400'}`} />
      <CardContent className="p-3">
        <div className="flex items-start justify-between mb-2">
          <div>
            <p className="font-bold text-lg leading-none">{flat.unit_number}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{flat.flat_type?.name ?? '—'}</p>
          </div>
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusColor(flat.status)}`}>{statusLabel(flat.status)}</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Building2 className="h-3 w-3" />
          <span className="truncate">{flat.property?.name}</span>
        </div>
        {flat.size_sqm && <p className="text-xs text-muted-foreground mt-0.5">Floor {flat.floor_number} • {flat.size_sqm}sqm</p>}
        <div className="flex gap-1 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
          {flat.status !== 'occupied' && (
            <Button size="sm" variant="ghost" className="flex-1 h-7 text-xs" onClick={onSetMaintenance}>
              {flat.status === 'under_maintenance' ? <CheckCircle className="h-3 w-3" /> : <Wrench className="h-3 w-3" />}
              {flat.status === 'under_maintenance' ? 'Clear' : 'Maint.'}
            </Button>
          )}
          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={onDelete}><Trash2 className="h-3 w-3" /></Button>
        </div>
      </CardContent>
    </Card>
  )
}
