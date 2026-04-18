import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { City, Property, FlatType } from '@/types'
import { toast } from './use-toast'

// ——— Cities ———
export function useCities() {
  return useQuery({
    queryKey: ['cities'],
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('*').order('name')
      if (error) throw error
      return data as City[]
    },
  })
}

export function useCreateCity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase.from('cities').insert({ name }).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cities'] }); toast({ title: 'City created', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useUpdateCity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await supabase.from('cities').update({ name }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cities'] }); toast({ title: 'City updated', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteCity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cities').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cities'] }); toast({ title: 'City deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

// ——— Properties ———
export function useProperties(cityId?: string) {
  return useQuery({
    queryKey: ['properties', cityId],
    queryFn: async () => {
      let q = supabase.from('properties').select('*, city:cities(*)').order('name')
      if (cityId) q = q.eq('city_id', cityId)
      const { data, error } = await q
      if (error) throw error
      return data as Property[]
    },
  })
}

export function useCreateProperty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { city_id: string; name: string; address: string }) => {
      const { data, error } = await supabase.from('properties').insert(input).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['properties'] }); toast({ title: 'Property created', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useUpdateProperty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; name?: string; address?: string; city_id?: string }) => {
      const { error } = await supabase.from('properties').update(input).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['properties'] }); toast({ title: 'Property updated', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteProperty() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('properties').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['properties'] }); toast({ title: 'Property deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

// ——— Flat Types ———
export function useFlatTypes(propertyId?: string) {
  return useQuery({
    queryKey: ['flat_types', propertyId],
    queryFn: async () => {
      let q = supabase.from('flat_types').select('*').order('name')
      if (propertyId) q = q.eq('property_id', propertyId)
      const { data, error } = await q
      if (error) throw error
      return data as FlatType[]
    },
    enabled: !!propertyId || propertyId === undefined,
  })
}

export function useCreateFlatType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Omit<FlatType, 'id' | 'created_at'>) => {
      const { data, error } = await supabase.from('flat_types').insert(input).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flat_types'] }); toast({ title: 'Flat type created', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}

export function useDeleteFlatType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('flat_types').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flat_types'] }); toast({ title: 'Flat type deleted', variant: 'success' }) },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  })
}
