
export const PLAN_LIMIT_CATALOG = [
  {
    key: 'maxBusinessPhotos',
    description: 'Cantidad máxima de fotografías del negocio',
  },
  {
    key: 'maxUsers',
    description: 'Cantidad máxima de miembros de la organización',
  },
  {
    key: 'maxProducts',
    description: 'Cantidad máxima de productos registrados',
  },
] as const;

export type PlanLimitKey =
  (typeof PLAN_LIMIT_CATALOG)[number]['key'];
