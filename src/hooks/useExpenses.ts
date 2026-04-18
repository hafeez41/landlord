import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Expense } from '@/types'
import { toast } from './use-toast'

export function useExpenses(filters?: { propertyId?: string; flatId?: string; category?: string; from?: string; to?: string }) {
  return useQuery({
    queryKey: ['expenses', filters],
    queryFn: async () => {
      let q = supabase
        .from('expenses')
        .select('*, property:properties(id, name, city:cities(id, name)), flat:flats(id, unit_number)')
        .order('expense_date', { ascending: false })
      if (filters?.propertyId) q = q.eq('property_id', filters.propertyId)
      if (filters?.flatId) q = q.eq('flat_id', filters.flatId)
      if (filters?.category) q = q.eq('category', filters.category)
      if (filters?.from) q = q.gte('expense_date', filters.from)
      if (filters?.to) q = q.lte('expense_date', filters.to)
      const { data, error } = await q
      if (error) throw error
      return data as Expense[]
    },
  })
}

export function useCreateExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Omit<Expense, 'id' | 'created_at' | 'property' | 'flat'>) => {
      const { data, error } = await supabase.from('expenses').insert(input).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expenses'] }); toast({ title: 'Expense logged', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useUpdateExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<Expense> & { id: string }) => {
      const { error } = await supabase.from('expenses').update(input).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expenses'] }); toast({ title: 'Expense updated', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('expenses').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expenses'] }); toast({ title: 'Expense deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export const EXPENSE_CATEGORIES = ['Plumbing', 'Electrical', 'Painting', 'Roof', 'General', 'Security', 'Landscaping', 'Furniture', 'Other']
