import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProperties } from '@/hooks/useProperties'
import { useVacantFlats } from '@/hooks/useFlats'
import { useCreateTenant } from '@/hooks/useTenants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronRight, ChevronLeft, Check, Building2, User, FileText, CheckCircle2 } from 'lucide-react'
import { formatCurrency, annualizeRent, frequencyLabel } from '@/lib/utils'

const STEPS = [
  { id: 1, label: 'Select Property', icon: Building2 },
  { id: 2, label: 'Personal Details', icon: User },
  { id: 3, label: 'Lease Terms', icon: FileText },
  { id: 4, label: 'Confirm', icon: CheckCircle2 },
]

const ID_TYPES = ['NIN', 'International Passport', 'Drivers License', 'Voters Card', 'Other']
const FREQ_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'bi-annually', label: 'Bi-annually (every 6 months)' },
  { value: 'annually', label: 'Annually (every year)' },
  { value: 'every_3_years', label: 'Every 3 Years' },
]

export default function AddTenant() {
  const navigate = useNavigate()
  const createTenant = useCreateTenant()
  const [step, setStep] = useState(1)

  // Step 1
  const [selectedPropertyId, setSelectedPropertyId] = useState('')
  const [selectedFlatId, setSelectedFlatId] = useState('')

  // Step 2
  const [personal, setPersonal] = useState({
    full_name: '', phone: '', email: '',
    id_type: '', id_number: '', move_in_date: new Date().toISOString().split('T')[0], notes: ''
  })

  // Step 3
  const [lease, setLease] = useState({
    rent_amount: '', deposit_amount: '', payment_frequency: 'monthly',
    lease_start: new Date().toISOString().split('T')[0], lease_end: ''
  })

  const { data: properties } = useProperties()
  const { data: vacantFlats } = useVacantFlats(selectedPropertyId || undefined)

  const selectedFlat = vacantFlats?.find(f => f.id === selectedFlatId)
  const selectedProperty = properties?.find(p => p.id === selectedPropertyId)

  const canNextStep1 = selectedPropertyId && selectedFlatId
  const canNextStep2 = personal.full_name.trim() && personal.move_in_date
  const canNextStep3 = lease.rent_amount && lease.payment_frequency && lease.lease_start

  const handleSubmit = () => {
    createTenant.mutate({
      tenant: {
        flat_id: selectedFlatId,
        full_name: personal.full_name,
        phone: personal.phone || null,
        email: personal.email || null,
        id_type: personal.id_type || null,
        id_number: personal.id_number || null,
        move_in_date: personal.move_in_date,
        move_out_date: null,
        notes: personal.notes || null,
        is_active: true,
      },
      lease: {
        rent_amount: Number(lease.rent_amount),
        deposit_amount: Number(lease.deposit_amount) || 0,
        payment_frequency: lease.payment_frequency,
        lease_start: lease.lease_start,
        lease_end: lease.lease_end || undefined,
      },
      depositAmount: Number(lease.deposit_amount) || 0,
    }, { onSuccess: () => navigate('/tenants') })
  }

  const annualized = lease.rent_amount ? annualizeRent(Number(lease.rent_amount), lease.payment_frequency) : 0

  return (
    <div className="max-w-2xl mx-auto">
      {/* Stepper */}
      <div className="flex items-center justify-between mb-8">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center">
            <div className="flex flex-col items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                step > s.id ? 'bg-primary border-primary text-white' :
                step === s.id ? 'border-primary text-primary' : 'border-muted text-muted-foreground'
              }`}>
                {step > s.id ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
              </div>
              <p className={`text-xs mt-1 hidden sm:block ${step === s.id ? 'text-primary font-medium' : 'text-muted-foreground'}`}>{s.label}</p>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`h-0.5 w-12 sm:w-24 mx-2 mb-4 sm:mb-0 transition-colors ${step > s.id ? 'bg-primary' : 'bg-muted'}`} />
            )}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <Card>
            <CardHeader><CardTitle className="text-lg">{STEPS[step - 1].label}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {/* Step 1: Property + Flat */}
              {step === 1 && (
                <>
                  <div>
                    <Label>Property</Label>
                    <Select value={selectedPropertyId} onValueChange={v => { setSelectedPropertyId(v); setSelectedFlatId('') }}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select a property" /></SelectTrigger>
                      <SelectContent>
                        {(properties ?? []).map(p => <SelectItem key={p.id} value={p.id}>{p.name} — {(p as any).city?.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedPropertyId && (
                    <div>
                      <Label>Vacant Flat</Label>
                      {(!vacantFlats || vacantFlats.length === 0) ? (
                        <p className="text-sm text-muted-foreground mt-2 p-3 bg-amber-50 rounded-lg">No vacant flats in this property.</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 mt-2">
                          {vacantFlats.map(f => (
                            <button
                              key={f.id}
                              onClick={() => setSelectedFlatId(f.id)}
                              className={`p-3 rounded-xl border-2 text-left transition-all ${selectedFlatId === f.id ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                            >
                              <p className="font-bold">{f.unit_number}</p>
                              <p className="text-xs text-muted-foreground">{f.flat_type?.name}</p>
                              {f.size_sqm && <p className="text-xs text-muted-foreground">{f.size_sqm}sqm</p>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Step 2: Personal Details */}
              {step === 2 && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2"><Label>Full Name *</Label><Input className="mt-1" value={personal.full_name} onChange={e => setPersonal(p => ({ ...p, full_name: e.target.value }))} /></div>
                    <div><Label>Phone</Label><Input className="mt-1" value={personal.phone} onChange={e => setPersonal(p => ({ ...p, phone: e.target.value }))} /></div>
                    <div><Label>Email</Label><Input className="mt-1" type="email" value={personal.email} onChange={e => setPersonal(p => ({ ...p, email: e.target.value }))} /></div>
                    <div>
                      <Label>ID Type</Label>
                      <Select value={personal.id_type} onValueChange={v => setPersonal(p => ({ ...p, id_type: v }))}>
                        <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>{ID_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div><Label>ID Number</Label><Input className="mt-1" value={personal.id_number} onChange={e => setPersonal(p => ({ ...p, id_number: e.target.value }))} /></div>
                    <div><Label>Move-in Date *</Label><Input className="mt-1" type="date" value={personal.move_in_date} onChange={e => setPersonal(p => ({ ...p, move_in_date: e.target.value }))} /></div>
                    <div className="col-span-2"><Label>Notes</Label><Textarea className="mt-1" value={personal.notes} onChange={e => setPersonal(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
                  </div>
                </>
              )}

              {/* Step 3: Lease Terms */}
              {step === 3 && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Payment Frequency *</Label>
                      <Select value={lease.payment_frequency} onValueChange={v => setLease(l => ({ ...l, payment_frequency: v }))}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>{FREQ_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Rent Amount *</Label>
                      <div className="relative mt-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₦</span>
                        <Input className="pl-7" type="number" value={lease.rent_amount} onChange={e => setLease(l => ({ ...l, rent_amount: e.target.value }))} placeholder="0" />
                      </div>
                      {lease.rent_amount && <p className="text-xs text-muted-foreground mt-1">≈ {formatCurrency(annualized)} / year</p>}
                    </div>
                    <div>
                      <Label>Deposit Amount</Label>
                      <div className="relative mt-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₦</span>
                        <Input className="pl-7" type="number" value={lease.deposit_amount} onChange={e => setLease(l => ({ ...l, deposit_amount: e.target.value }))} placeholder="0" />
                      </div>
                    </div>
                    <div />
                    <div><Label>Lease Start *</Label><Input className="mt-1" type="date" value={lease.lease_start} onChange={e => setLease(l => ({ ...l, lease_start: e.target.value }))} /></div>
                    <div><Label>Lease End</Label><Input className="mt-1" type="date" value={lease.lease_end} onChange={e => setLease(l => ({ ...l, lease_end: e.target.value }))} /></div>
                  </div>
                </>
              )}

              {/* Step 4: Confirm */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <ConfirmRow label="Property" value={selectedProperty?.name ?? '—'} />
                    <ConfirmRow label="Flat" value={`${selectedFlat?.unit_number} (${selectedFlat?.flat_type?.name})`} />
                    <ConfirmRow label="Tenant Name" value={personal.full_name} />
                    <ConfirmRow label="Phone" value={personal.phone || '—'} />
                    <ConfirmRow label="Email" value={personal.email || '—'} />
                    <ConfirmRow label="ID" value={personal.id_number ? `${personal.id_type}: ${personal.id_number}` : '—'} />
                    <ConfirmRow label="Move-in Date" value={personal.move_in_date} />
                    <ConfirmRow label="Frequency" value={frequencyLabel(lease.payment_frequency)} />
                    <ConfirmRow label="Rent Amount" value={formatCurrency(Number(lease.rent_amount))} />
                    <ConfirmRow label="Annual Rent" value={formatCurrency(annualized)} />
                    <ConfirmRow label="Deposit" value={formatCurrency(Number(lease.deposit_amount))} />
                    <ConfirmRow label="Lease End" value={lease.lease_end || 'Open-ended'} />
                  </div>
                  {personal.notes && (
                    <div className="p-3 bg-muted/40 rounded-lg text-sm">
                      <p className="font-medium text-xs text-muted-foreground mb-1">NOTES</p>
                      <p>{personal.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="flex justify-between mt-6">
        <Button variant="outline" onClick={() => step === 1 ? navigate('/tenants') : setStep(s => s - 1)}>
          <ChevronLeft className="h-4 w-4" /> {step === 1 ? 'Cancel' : 'Back'}
        </Button>
        {step < 4 ? (
          <Button
            onClick={() => setStep(s => s + 1)}
            disabled={step === 1 ? !canNextStep1 : step === 2 ? !canNextStep2 : !canNextStep3}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={createTenant.isPending} className="bg-primary">
            <CheckCircle2 className="h-4 w-4" />
            {createTenant.isPending ? 'Saving...' : 'Add Tenant'}
          </Button>
        )}
      </div>
    </div>
  )
}

function ConfirmRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 bg-muted/40 rounded-lg">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium mt-0.5">{value}</p>
    </div>
  )
}
