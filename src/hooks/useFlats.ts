import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Flat } from '@/types'
import { toast } from './use-toast'

export function useFlats(propertyId?: string) {
  return useQuery({
    queryKey: ['flats', propertyId],
    queryFn: async () => {
      let q = supabase
        .from('flats')
        .select('*, property:properties(*, city:cities(*)), flat_type:flat_types(*)')
        .order('unit_number')
      if (propertyId) q = q.eq('property_id', propertyId)
      const { data, error } = await q
      if (error) throw error
      return data as Flat[]
    },
  })
}

export function useVacantFlats(propertyId?: string) {
  return useQuery({
    queryKey: ['flats', 'vacant', propertyId],
    queryFn: async () => {
      let q = supabase
        .from('flats')
        .select('*, property:properties(*), flat_type:flat_types(*)')
        .eq('status', 'vacant')
        .order('unit_number')
      if (propertyId) q = q.eq('property_id', propertyId)
      const { data, error } = await q
      if (error) throw error
      return data as Flat[]
    },
  })
}

export function useCreateFlat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Omit<Flat, 'id' | 'created_at' | 'property' | 'flat_type' | 'tenant'>) => {
      const { data, error } = await supabase.from('flats').insert(input).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flats'] }); toast({ title: 'Flat created', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useUpdateFlat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<Flat> & { id: string }) => {
      const { error } = await supabase.from('flats').update(input).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flats'] }); toast({ title: 'Flat updated', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteFlat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('flats').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flats'] }); toast({ title: 'Flat deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}
