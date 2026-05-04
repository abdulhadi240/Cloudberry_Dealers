export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  color: string;
  status: 'Active' | 'In Progress' | 'Wholesale' | 'Sold';
  days_in_stock: number;
  test_drives: number;
  image_url?: string;
  vin: string;
  stock_number: string;
}

export interface MarketInsight {
  label: string;
  value: string;
  trend: 'up' | 'down' | 'neutral';
  change: string;
}

export interface KPI {
  title: string;
  value: string;
  description: string;
  trend: string;
}
