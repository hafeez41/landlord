import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Tenant, Lease, Payment } from '@/types'
import { toast } from './use-toast'
import { annualizeRent } from '@/lib/utils'
import { addMonths, addYears, isAfter, parseISO } from 'date-fns'

export function useTenants() {
  return useQuery({
    queryKey: ['tenants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select('*, flat:flats(*, property:properties(*, city:cities(*)), flat_type:flat_types(*)), leases(*)')
        .eq('is_active', true)
        .order('full_name')
      if (error) throw error
      return data as (Tenant & { leases: Lease[] })[]
    },
  })
}

export function useAllTenants() {
  return useQuery({
    queryKey: ['tenants', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select('*, flat:flats(*, property:properties(*, city:cities(*)), flat_type:flat_types(*)), leases(*)')
        .order('full_name')
      if (error) throw error
      return data as (Tenant & { leases: Lease[] })[]
    },
  })
}

export function useTenantWithPayments(tenantId: string) {
  return useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select('*, flat:flats(*, property:properties(*), flat_type:flat_types(*)), leases(*), payments(*)')
        .eq('id', tenantId)
        .single()
      if (error) throw error
      return data as Tenant & { leases: Lease[]; payments: Payment[] }
    },
    enabled: !!tenantId,
  })
}

export function useCreateTenant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      tenant: Omit<Tenant, 'id' | 'created_at' | 'flat' | 'leases'>
      lease: { rent_amount: number; deposit_amount: number; payment_frequency: string; lease_start: string; lease_end?: string }
      depositAmount: number
    }) => {
      // Insert tenant
      const { data: tenantData, error: tenantErr } = await supabase
        .from('tenants')
        .insert(input.tenant)
        .select()
        .single()
      if (tenantErr) throw tenantErr

      // Update flat to occupied
      const { error: flatErr } = await supabase
        .from('flats')
        .update({ status: 'occupied' })
        .eq('id', input.tenant.flat_id!)
      if (flatErr) throw flatErr

      // Insert lease
      const { data: leaseData, error: leaseErr } = await supabase
        .from('leases')
        .insert({ tenant_id: tenantData.id, flat_id: input.tenant.flat_id, ...input.lease })
        .select()
        .single()
      if (leaseErr) throw leaseErr

      // Insert deposit payment
      if (input.depositAmount > 0) {
        const { error: payErr } = await supabase.from('payments').insert({
          tenant_id: tenantData.id,
          flat_id: input.tenant.flat_id,
          lease_id: leaseData.id,
          amount: input.depositAmount,
          payment_date: input.lease.lease_start,
          payment_type: 'deposit',
        })
        if (payErr) throw payErr
      }

      return tenantData
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenants'] })
      qc.invalidateQueries({ queryKey: ['flats'] })
      qc.invalidateQueries({ queryKey: ['payments'] })
      toast({ title: 'Tenant added successfully', variant: 'success' })
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useUpdateTenant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<Tenant> & { id: string }) => {
      const { error } = await supabase.from('tenants').update(input).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); toast({ title: 'Tenant updated', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeactivateTenant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, flat_id, move_out_date }: { id: string; flat_id: string; move_out_date: string }) => {
      const { error: tErr } = await supabase.from('tenants').update({ is_active: false, move_out_date, flat_id: null }).eq('id', id)
      if (tErr) throw tErr
      const { error: fErr } = await supabase.from('flats').update({ status: 'vacant' }).eq('id', flat_id)
      if (fErr) throw fErr
      await supabase.from('leases').update({ is_active: false }).eq('tenant_id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenants'] })
      qc.invalidateQueries({ queryKey: ['flats'] })
      toast({ title: 'Tenant moved out', variant: 'success' })
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteTenant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tenants').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); toast({ title: 'Tenant deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

/** Determine if a tenant is overdue based on their active lease and payments. */
export function isOverdue(lease: Lease, payments: Payment[]): boolean {
  if (!lease) return false
  const today = new Date()
  const start = parseISO(lease.lease_start)
  const rentPayments = payments.filter(p => p.payment_type === 'rent')

  switch (lease.payment_frequency) {
    case 'monthly': {
      // Expected: one rent payment per month from lease start to today
      const expectedMonths: Date[] = []
      let d = start
      while (!isAfter(d, today)) {
        expectedMonths.push(d)
        d = addMonths(d, 1)
      }
      return expectedMonths.length > rentPayments.length
    }
    case 'bi-annually': {
      let d = start
      let expected = 0
      while (!isAfter(d, today)) { expected++; d = addMonths(d, 6) }
      return expected > rentPayments.length
    }
    case 'annually': {
      let d = start
      let expected = 0
      while (!isAfter(d, today)) { expected++; d = addYears(d, 1) }
      return expected > rentPayments.length
    }
    case 'every_3_years': {
      let d = start
      let expected = 0
      while (!isAfter(d, today)) { expected++; d = addYears(d, 3) }
      return expected > rentPayments.length
    }
    default: return false
  }
}

export function useOverdueTenants() {
  return useQuery({
    queryKey: ['tenants', 'overdue'],
    queryFn: async () => {
      const { data: tenants, error: tErr } = await supabase
        .from('tenants')
        .select('*, flat:flats(*, property:properties(*)), leases(*)')
        .eq('is_active', true)
      if (tErr) throw tErr

      const overdueList: Array<typeof tenants[0] & { outstanding: number }> = []
      for (const t of tenants ?? []) {
        const activeLease = (t.leases as Lease[]).find(l => l.is_active)
        if (!activeLease) continue
        const { data: pays } = await supabase
          .from('payments')
          .select('*')
          .eq('tenant_id', t.id)
          .eq('payment_type', 'rent')
        const payments = (pays ?? []) as Payment[]
        if (isOverdue(activeLease, payments)) {
          const paidTotal = payments.reduce((s, p) => s + p.amount, 0)
          const expectedTotal = annualizeRent(activeLease.rent_amount, activeLease.payment_frequency)
          overdueList.push({ ...t, outstanding: Math.max(0, expectedTotal - paidTotal) })
        }
      }
      return overdueList
    },
  })
}
