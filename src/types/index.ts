export interface City {
  id: string
  name: string
  created_at: string
}

export interface Property {
  id: string
  city_id: string
  name: string
  address: string
  created_at: string
  city?: City
}

export interface FlatType {
  id: string
  property_id: string
  name: string
  size_sqm: number | null
  amenities: string[]
  created_at: string
}

export interface Flat {
  id: string
  property_id: string
  flat_type_id: string | null
  unit_number: string
  floor_number: number
  size_sqm: number | null
  status: 'occupied' | 'vacant' | 'under_maintenance'
  notes: string | null
  created_at: string
  property?: Property
  flat_type?: FlatType
  tenant?: Tenant
}

export interface Tenant {
  id: string
  flat_id: string | null
  full_name: string
  phone: string | null
  email: string | null
  id_type: string | null
  id_number: string | null
  move_in_date: string | null
  move_out_date: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  flat?: Flat
  leases?: Lease[]
}

export type PaymentFrequency = 'monthly' | 'bi-annually' | 'annually' | 'every_3_years'

export interface Lease {
  id: string
  tenant_id: string
  flat_id: string
  rent_amount: number
  deposit_amount: number
  payment_frequency: PaymentFrequency
  lease_start: string
  lease_end: string | null
  is_active: boolean
  created_at: string
  tenant?: Tenant
  flat?: Flat
}

export type PaymentType = 'rent' | 'deposit' | 'late_fee' | 'other'

export interface Payment {
  id: string
  tenant_id: string
  flat_id: string
  lease_id: string | null
  amount: number
  payment_date: string
  payment_type: PaymentType
  notes: string | null
  created_at: string
  tenant?: Tenant
  flat?: Flat
  lease?: Lease
}

export interface Expense {
  id: string
  property_id: string
  flat_id: string | null
  category: string
  description: string | null
  amount: number
  vendor: string | null
  expense_date: string
  created_at: string
  property?: Property
  flat?: Flat
}

export interface DashboardStats {
  totalActiveTenants: number
  totalVacantFlats: number
  expectedAnnualRevenue: number
  actualRevenueYTD: number
  totalExpensesYTD: number
  netRevenue: number
  outstandingRent: number
}
