import { useState } from 'react'
import { useExpenses, useCreateExpense, useDeleteExpense, EXPENSE_CATEGORIES } from '@/hooks/useExpenses'
import { useProperties } from '@/hooks/useProperties'
import { useFlats } from '@/hooks/useFlats'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import EmptyState from '@/components/shared/EmptyState'
import { Receipt, Plus, Search, Trash2 } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'

const CATEGORY_COLORS: Record<string, string> = {
  Plumbing: 'bg-blue-100 text-blue-700', Electrical: 'bg-yellow-100 text-yellow-700',
  Painting: 'bg-pink-100 text-pink-700', Roof: 'bg-orange-100 text-orange-700',
  General: 'bg-gray-100 text-gray-700', Security: 'bg-purple-100 text-purple-700',
  Landscaping: 'bg-green-100 text-green-700', Furniture: 'bg-teal-100 text-teal-700',
  Other: 'bg-slate-100 text-slate-700',
}

export default function Expenses() {
  const [filters, setFilters] = useState({ propertyId: 'all', category: 'all', from: '', to: '' })
  const [search, setSearch] = useState('')
  const { data: expenses, isLoading } = useExpenses({
    propertyId: filters.propertyId === 'all' ? undefined : filters.propertyId,
    category: filters.category === 'all' ? undefined : filters.category,
    from: filters.from || undefined,
    to: filters.to || undefined,
  })
  const { data: properties } = useProperties()
  const { data: allFlats } = useFlats()
  const createExpense = useCreateExpense()
  const deleteExpense = useDeleteExpense()

  const [addOpen, setAddOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id?: string }>({ open: false })
  const [form, setForm] = useState({
    property_id: '', flat_id: '__none__', category: '', description: '',
    amount: '', vendor: '', expense_date: new Date().toISOString().split('T')[0]
  })

  const propertyFlats = allFlats?.filter(f => f.property_id === form.property_id) ?? []

  const filtered = (expenses ?? []).filter(e =>
    e.description?.toLowerCase().includes(search.toLowerCase()) ||
    e.vendor?.toLowerCase().includes(search.toLowerCase()) ||
    (e as any).property?.name?.toLowerCase().includes(search.toLowerCase())
  )

  const totalFiltered = filtered.reduce((s, e) => s + e.amount, 0)

  const handleSubmit = () => {
    if (!form.property_id || !form.category || !form.amount) return
    createExpense.mutate({
      property_id: form.property_id,
      flat_id: (form.flat_id && form.flat_id !== '__none__') ? form.flat_id : null,
      category: form.category,
      description: form.description || null,
      amount: Number(form.amount),
      vendor: form.vendor || null,
      expense_date: form.expense_date,
    }, { onSuccess: () => { setAddOpen(false); setForm({ property_id: '', flat_id: '__none__', category: '', description: '', amount: '', vendor: '', expense_date: new Date().toISOString().split('T')[0] }) } })
  }

  if (isLoading) return <div className="space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>

  return (
    <div className="space-y-4">
      {/* Filters bar */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search expenses..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filters.propertyId} onValueChange={v => setFilters(f => ({ ...f, propertyId: v }))}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All properties" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All properties</SelectItem>
            {properties?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.category} onValueChange={v => setFilters(f => ({ ...f, category: v }))}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {EXPENSE_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="date" className="w-36" value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))} />
        <Input type="date" className="w-36" value={filters.to} onChange={e => setFilters(f => ({ ...f, to: e.target.value }))} />
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add Expense</Button>
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-sm">
          <p className="text-muted-foreground">{filtered.length} expenses</p>
          <p className="font-semibold text-red-600">Total: {formatCurrency(totalFiltered)}</p>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={Receipt} title="No expenses found" description="Log your first expense or adjust your filters." action={{ label: 'Add Expense', onClick: () => setAddOpen(true) }} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Flat</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{(e as any).property?.name}</TableCell>
                  <TableCell className="text-muted-foreground">{(e as any).flat?.unit_number ?? '—'}</TableCell>
                  <TableCell>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${CATEGORY_COLORS[e.category] ?? 'bg-gray-100 text-gray-700'}`}>
                      {e.category}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm max-w-48 truncate">{e.description ?? '—'}</TableCell>
                  <TableCell className="font-mono font-medium text-red-600">{formatCurrency(e.amount)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{e.vendor ?? '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(e.expense_date)}</TableCell>
                  <TableCell>
                    <Button size="icon" variant="ghost" className="text-destructive h-8 w-8" onClick={() => setDeleteConfirm({ open: true, id: e.id })}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Add Expense Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Property *</Label>
              <Select value={form.property_id} onValueChange={v => setForm(f => ({ ...f, property_id: v, flat_id: '__none__' }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select property" /></SelectTrigger>
                <SelectContent>{properties?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Flat (optional)</Label>
              <Select value={form.flat_id} onValueChange={v => setForm(f => ({ ...f, flat_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Property-level expense" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Property-level</SelectItem>
                  {propertyFlats.map(f => <SelectItem key={f.id} value={f.id}>{f.unit_number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category *</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{EXPENSE_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Date</Label>
                <Input className="mt-1" type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Input className="mt-1" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Amount *</Label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                  <Input className="pl-7" type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label>Vendor</Label>
                <Input className="mt-1" value={form.vendor} onChange={e => setForm(f => ({ ...f, vendor: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createExpense.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title="Delete Expense"
        description="Delete this expense record? This cannot be undone."
        onConfirm={() => deleteExpense.mutate(deleteConfirm.id!, { onSuccess: () => setDeleteConfirm({ open: false }) })}
      />
    </div>
  )
}
