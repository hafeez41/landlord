import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Payment } from '@/types'
import { toast } from './use-toast'

export function usePayments(filters?: { tenantId?: string; flatId?: string; limit?: number }) {
  return useQuery({
    queryKey: ['payments', filters],
    queryFn: async () => {
      let q = supabase
        .from('payments')
        .select('*, tenant:tenants(id, full_name), flat:flats(id, unit_number, property:properties(name))')
        .order('payment_date', { ascending: false })
      if (filters?.tenantId) q = q.eq('tenant_id', filters.tenantId)
      if (filters?.flatId) q = q.eq('flat_id', filters.flatId)
      if (filters?.limit) q = q.limit(filters.limit)
      const { data, error } = await q
      if (error) throw error
      return data as Payment[]
    },
  })
}

export function useRecentPayments(limit = 10) {
  return useQuery({
    queryKey: ['payments', 'recent', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payments')
        .select('*, tenant:tenants(id, full_name), flat:flats(id, unit_number, property:properties(name, city:cities(name)))')
        .order('payment_date', { ascending: false })
        .limit(limit)
      if (error) throw error
      return data as Payment[]
    },
  })
}

export function useCreatePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Omit<Payment, 'id' | 'created_at' | 'tenant' | 'flat' | 'lease'>) => {
      const { data, error } = await supabase.from('payments').insert(input).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] })
      qc.invalidateQueries({ queryKey: ['tenants', 'overdue'] })
      toast({ title: 'Payment logged', variant: 'success' })
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeletePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('payments').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] })
      qc.invalidateQueries({ queryKey: ['tenants', 'overdue'] })
      toast({ title: 'Payment deleted', variant: 'success' })
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}
