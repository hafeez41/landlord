import { useState } from 'react'
import { useCities, useCreateCity, useUpdateCity, useDeleteCity, useProperties, useCreateProperty, useUpdateProperty, useDeleteProperty, useFlatTypes, useCreateFlatType, useDeleteFlatType } from '@/hooks/useProperties'
import { useFlats, useCreateFlat, useDeleteFlat, useUpdateFlat } from '@/hooks/useFlats'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import EmptyState from '@/components/shared/EmptyState'
import { Building2, Plus, Pencil, Trash2, ChevronDown, ChevronRight, Home } from 'lucide-react'
import { statusColor, statusLabel } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import type { City, Property } from '@/types'

export default function Cities() {
  const { data: cities, isLoading } = useCities()
  const { data: properties } = useProperties()
  const [expandedCities, setExpandedCities] = useState<Set<string>>(new Set())
  const [expandedProps, setExpandedProps] = useState<Set<string>>(new Set())

  // City CRUD
  const createCity = useCreateCity()
  const updateCity = useUpdateCity()
  const deleteCity = useDeleteCity()
  const [cityDialog, setCityDialog] = useState<{ open: boolean; mode: 'add' | 'edit'; city?: City }>({ open: false, mode: 'add' })
  const [cityName, setCityName] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; type: string; id: string; name: string }>({ open: false, type: '', id: '', name: '' })

  // Property CRUD
  const createProp = useCreateProperty()
  const updateProp = useUpdateProperty()
  const deleteProp = useDeleteProperty()
  const [propDialog, setPropDialog] = useState<{ open: boolean; mode: 'add' | 'edit'; prop?: Property; cityId?: string }>({ open: false, mode: 'add' })
  const [propForm, setPropForm] = useState({ name: '', address: '', city_id: '' })

  const toggleCity = (id: string) => setExpandedCities(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleProp = (id: string) => setExpandedProps(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const handleCitySubmit = () => {
    if (!cityName.trim()) return
    if (cityDialog.mode === 'add') createCity.mutate(cityName.trim(), { onSuccess: () => setCityDialog({ open: false, mode: 'add' }) })
    else updateCity.mutate({ id: cityDialog.city!.id, name: cityName.trim() }, { onSuccess: () => setCityDialog({ open: false, mode: 'add' }) })
  }

  const handlePropSubmit = () => {
    if (!propForm.name.trim() || !propForm.address.trim()) return
    if (propDialog.mode === 'add') {
      createProp.mutate({ ...propForm, city_id: propDialog.cityId! }, { onSuccess: () => setPropDialog({ open: false, mode: 'add' }) })
    } else {
      updateProp.mutate({ id: propDialog.prop!.id, ...propForm }, { onSuccess: () => setPropDialog({ open: false, mode: 'add' }) })
    }
  }

  if (isLoading) return (
    <div className="space-y-4">
      {[1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{cities?.length ?? 0} cities, {properties?.length ?? 0} properties</p>
        <Button onClick={() => { setCityName(''); setCityDialog({ open: true, mode: 'add' }) }} size="sm">
          <Plus className="h-4 w-4" /> Add City
        </Button>
      </div>

      {(!cities || cities.length === 0) ? (
        <EmptyState icon={Building2} title="No cities yet" description="Add your first city to start organizing your properties." action={{ label: 'Add City', onClick: () => setCityDialog({ open: true, mode: 'add' }) }} />
      ) : cities.map(city => {
        const cityProps = (properties ?? []).filter(p => p.city_id === city.id)
        const isOpen = expandedCities.has(city.id)
        return (
          <Card key={city.id} className="overflow-hidden">
            <div
              className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-muted/30 transition-colors"
              onClick={() => toggleCity(city.id)}
            >
              <div className="flex items-center gap-3">
                {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                <Building2 className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="font-semibold">{city.name}</h3>
                  <p className="text-xs text-muted-foreground">{cityProps.length} properties</p>
                </div>
              </div>
              <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                <Button size="sm" variant="outline" onClick={() => { setPropForm({ name: '', address: '', city_id: city.id }); setPropDialog({ open: true, mode: 'add', cityId: city.id }) }}>
                  <Plus className="h-3.5 w-3.5" /> Property
                </Button>
                <Button size="icon" variant="ghost" onClick={() => { setCityName(city.name); setCityDialog({ open: true, mode: 'edit', city }) }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setDeleteConfirm({ open: true, type: 'city', id: city.id, name: city.name })}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <AnimatePresence>
              {isOpen && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="border-t px-5 py-3 space-y-3 bg-muted/20">
                    {cityProps.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No properties in {city.name} yet.</p>
                    ) : cityProps.map(prop => (
                      <PropertyRow
                        key={prop.id}
                        property={prop}
                        expanded={expandedProps.has(prop.id)}
                        onToggle={() => toggleProp(prop.id)}
                        onEdit={() => { setPropForm({ name: prop.name, address: prop.address, city_id: prop.city_id }); setPropDialog({ open: true, mode: 'edit', prop }) }}
                        onDelete={() => setDeleteConfirm({ open: true, type: 'property', id: prop.id, name: prop.name })}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        )
      })}

      {/* City Dialog */}
      <Dialog open={cityDialog.open} onOpenChange={o => setCityDialog(d => ({ ...d, open: o }))}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{cityDialog.mode === 'add' ? 'Add City' : 'Edit City'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label>City Name</Label>
            <Input value={cityName} onChange={e => setCityName(e.target.value)} placeholder="e.g. Minna" onKeyDown={e => e.key === 'Enter' && handleCitySubmit()} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCityDialog(d => ({ ...d, open: false }))}>Cancel</Button>
            <Button onClick={handleCitySubmit} disabled={createCity.isPending || updateCity.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Property Dialog */}
      <Dialog open={propDialog.open} onOpenChange={o => setPropDialog(d => ({ ...d, open: o }))}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{propDialog.mode === 'add' ? 'Add Property' : 'Edit Property'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Property Name</Label><Input className="mt-1" value={propForm.name} onChange={e => setPropForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. GRA Estate" /></div>
            <div><Label>Address</Label><Textarea className="mt-1" value={propForm.address} onChange={e => setPropForm(f => ({ ...f, address: e.target.value }))} placeholder="Full address" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPropDialog(d => ({ ...d, open: false }))}>Cancel</Button>
            <Button onClick={handlePropSubmit} disabled={createProp.isPending || updateProp.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title={`Delete ${deleteConfirm.type}`}
        description={`Are you sure you want to delete "${deleteConfirm.name}"? This action cannot be undone.`}
        onConfirm={() => {
          if (deleteConfirm.type === 'city') deleteCity.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(d => ({ ...d, open: false })) })
          else deleteProp.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(d => ({ ...d, open: false })) })
        }}
      />
    </div>
  )
}

function PropertyRow({ property, expanded, onToggle, onEdit, onDelete }: {
  property: Property; expanded: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void
}) {
  const { data: flats } = useFlats(property.id)
  const { data: flatTypes } = useFlatTypes(property.id)
  const createFlatType = useCreateFlatType()
  const deleteFlatType = useDeleteFlatType()
  const createFlat = useCreateFlat()
  const updateFlat = useUpdateFlat()
  const deleteFlat = useDeleteFlat()

  const [ftDialog, setFtDialog] = useState(false)
  const [ftForm, setFtForm] = useState({ name: '', size_sqm: '', amenities: '' })
  const [flatDialog, setFlatDialog] = useState(false)
  const [flatForm, setFlatForm] = useState({ unit_number: '', floor_number: '1', flat_type_id: '__none__', size_sqm: '', notes: '', status: 'vacant' as const })
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string; name: string }>({ open: false, id: '', name: '' })

  const handleFtSubmit = () => {
    createFlatType.mutate({
      property_id: property.id,
      name: ftForm.name,
      size_sqm: ftForm.size_sqm ? Number(ftForm.size_sqm) : null,
      amenities: ftForm.amenities.split(',').map(a => a.trim()).filter(Boolean),
    }, { onSuccess: () => { setFtDialog(false); setFtForm({ name: '', size_sqm: '', amenities: '' }) } })
  }

  const handleFlatSubmit = () => {
    createFlat.mutate({
      property_id: property.id,
      unit_number: flatForm.unit_number,
      floor_number: Number(flatForm.floor_number),
      flat_type_id: (flatForm.flat_type_id && flatForm.flat_type_id !== '__none__') ? flatForm.flat_type_id : null,
      size_sqm: flatForm.size_sqm ? Number(flatForm.size_sqm) : null,
      notes: flatForm.notes || null,
      status: flatForm.status,
    }, { onSuccess: () => { setFlatDialog(false) } })
  }

  return (
    <Card className="border-muted">
      <div className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/20 transition-colors" onClick={onToggle}>
        <div className="flex items-center gap-3">
          {expanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
          <Home className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="font-medium text-sm">{property.name}</p>
            <p className="text-xs text-muted-foreground">{property.address} • {flats?.length ?? 0} flats</p>
          </div>
        </div>
        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
          <Button size="sm" variant="ghost" className="text-xs h-7 px-2" onClick={() => setFlatDialog(true)}><Plus className="h-3 w-3" /> Flat</Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 px-2" onClick={() => setFtDialog(true)}><Plus className="h-3 w-3" /> Type</Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="border-t px-4 py-3">
              {/* Flat Types */}
              {flatTypes && flatTypes.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-medium text-muted-foreground mb-2">FLAT TYPES</p>
                  <div className="flex flex-wrap gap-2">
                    {flatTypes.map(ft => (
                      <div key={ft.id} className="flex items-center gap-1.5 bg-secondary rounded-lg px-2.5 py-1 text-xs">
                        <span className="font-medium">{ft.name}</span>
                        {ft.size_sqm && <span className="text-muted-foreground">{ft.size_sqm}sqm</span>}
                        <button onClick={() => deleteFlatType.mutate(ft.id)} className="text-muted-foreground hover:text-destructive ml-1">×</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Flats */}
              <p className="text-xs font-medium text-muted-foreground mb-2">FLATS</p>
              {(!flats || flats.length === 0) ? (
                <p className="text-xs text-muted-foreground">No flats yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {flats.map(flat => (
                    <div key={flat.id} className="border rounded-lg p-2 text-xs group relative">
                      <p className="font-semibold">{flat.unit_number}</p>
                      <p className="text-muted-foreground">{flat.flat_type?.name}</p>
                      <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${statusColor(flat.status)}`}>{statusLabel(flat.status)}</span>
                      <div className="absolute top-1 right-1 hidden group-hover:flex gap-0.5">
                        <button onClick={() => updateFlat.mutate({ id: flat.id, status: flat.status === 'vacant' ? 'under_maintenance' : 'vacant' })} className="text-muted-foreground hover:text-primary p-0.5">
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button onClick={() => setDeleteConfirm({ open: true, id: flat.id, name: `Flat ${flat.unit_number}` })} className="text-muted-foreground hover:text-destructive p-0.5">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flat Type Dialog */}
      <Dialog open={ftDialog} onOpenChange={setFtDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add Flat Type</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name</Label><Input className="mt-1" value={ftForm.name} onChange={e => setFtForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. 2 Bedroom" /></div>
            <div><Label>Size (sqm)</Label><Input className="mt-1" type="number" value={ftForm.size_sqm} onChange={e => setFtForm(f => ({ ...f, size_sqm: e.target.value }))} /></div>
            <div><Label>Amenities (comma-separated)</Label><Input className="mt-1" value={ftForm.amenities} onChange={e => setFtForm(f => ({ ...f, amenities: e.target.value }))} placeholder="Water, Electricity, Security" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFtDialog(false)}>Cancel</Button>
            <Button onClick={handleFtSubmit}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Flat Dialog */}
      <Dialog open={flatDialog} onOpenChange={setFlatDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add Flat</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Unit Number</Label><Input className="mt-1" value={flatForm.unit_number} onChange={e => setFlatForm(f => ({ ...f, unit_number: e.target.value }))} placeholder="e.g. A1" /></div>
            <div><Label>Floor</Label><Input className="mt-1" type="number" value={flatForm.floor_number} onChange={e => setFlatForm(f => ({ ...f, floor_number: e.target.value }))} /></div>
            <div>
              <Label>Type</Label>
              <Select value={flatForm.flat_type_id} onValueChange={v => setFlatForm(f => ({ ...f, flat_type_id: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select type (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No type</SelectItem>
                  {flatTypes?.map(ft => <SelectItem key={ft.id} value={ft.id}>{ft.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={flatForm.status} onValueChange={v => setFlatForm(f => ({ ...f, status: v as any }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="vacant">Vacant</SelectItem>
                  <SelectItem value="occupied">Occupied</SelectItem>
                  <SelectItem value="under_maintenance">Under Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFlatDialog(false)}>Cancel</Button>
            <Button onClick={handleFlatSubmit}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={o => setDeleteConfirm(d => ({ ...d, open: o }))}
        title="Delete Flat"
        description={`Delete "${deleteConfirm.name}"? This cannot be undone.`}
        onConfirm={() => deleteFlat.mutate(deleteConfirm.id, { onSuccess: () => setDeleteConfirm(d => ({ ...d, open: false })) })}
      />
    </Card>
  )
}
