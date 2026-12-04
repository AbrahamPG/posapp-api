import { OperationProfile, WorkspaceKey } from './workspace.types.js';

export const WORKSPACE_PROFILES: Record<
  OperationProfile,
  readonly WorkspaceKey[]
> = {
  restaurant: [
    'sales',
    'cash',
    'orders',
    'reservations',
    'inventory',
    'kitchen',
  ],

  hotel: [
    'reception',
    'reservations',
    'rooms',
    'cash',
    'inventory',
  ],

  tourism: [
    'reservations',
    'tours',
    'departures',
    'customers',
    'cash',
  ],

  general: [
    'sales',
    'cash',
    'products',
    'inventory',
    'appointments',
  ],
};

export const WORKSPACE_LABELS: Record<WorkspaceKey, string> = {
  sales: 'Ventas',
  cash: 'Caja',
  orders: 'Pedidos',
  reservations: 'Reservas',
  inventory: 'Inventario',
  kitchen: 'Cocina',
  reception: 'Recepción',
  rooms: 'Habitaciones',
  tours: 'Tours',
  departures: 'Salidas',
  customers: 'Clientes',
  products: 'Productos',
  appointments: 'Citas',
};