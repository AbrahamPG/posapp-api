
export type FeatureStatus =
  | 'available'
  | 'coming_soon'
  | 'deprecated';

export type FeatureKind =
  | 'module'
  | 'capability';

export type FeatureValue = boolean | number;

export interface FeatureDefinition {
  key: string;
  name: string;
  description: string;
  kind: FeatureKind;
  status: FeatureStatus;
  isFree: boolean;
  defaultValue: FeatureValue;
}
