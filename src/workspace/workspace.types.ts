export type OperationProfile =
  | 'hotel'
  | 'restaurant'
  | 'tourism'
  | 'general';

export type WorkspaceKey =
  | 'sales'
  | 'cash'
  | 'orders'
  | 'reservations'
  | 'inventory'
  | 'kitchen'
  | 'reception'
  | 'rooms'
  | 'tours'
  | 'departures'
  | 'customers'
  | 'products'
  | 'appointments';

export type WorkspaceAccessMode = 'all' | 'selected';