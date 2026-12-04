import type { ActionItem } from '../api/types';

export interface GeofenceSuggestionContext {
  suggestedLatitude: number;
  suggestedLongitude: number;
  clockInCount: number;
  radiusValue: number;
  radiusUnit: string;
  visitIds: string[];
}

export function isGeofenceSuggestionItem(item: ActionItem): boolean {
  return item.alertType === 'GEOFENCE_SUGGESTION';
}

export function getGeofenceSuggestionContext(
  item: ActionItem
): GeofenceSuggestionContext | null {
  if (!isGeofenceSuggestionItem(item) || !item.context) return null;

  const ctx = item.context;
  const suggestedLatitude = Number(ctx.suggestedLatitude);
  const suggestedLongitude = Number(ctx.suggestedLongitude);
  if (
    !Number.isFinite(suggestedLatitude) ||
    !Number.isFinite(suggestedLongitude)
  ) {
    return null;
  }

  return {
    suggestedLatitude,
    suggestedLongitude,
    clockInCount: Number(ctx.clockInCount) || 0,
    radiusValue: Number(ctx.radiusValue) || 0,
    radiusUnit: String(ctx.radiusUnit ?? ''),
    visitIds: Array.isArray(ctx.visitIds)
      ? ctx.visitIds.map((id: string | number) => String(id))
      : []
  };
}

export function getGeofenceSuggestionMapsUrl(
  context: GeofenceSuggestionContext
): string {
  return `https://www.google.com/maps?q=${context.suggestedLatitude},${context.suggestedLongitude}`;
}
