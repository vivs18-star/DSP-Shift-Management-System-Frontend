import type { OptionTypeGlobal } from '@lib/Common/Select';

export function filterValuesToStateOptions(
  values: string[],
  options: OptionTypeGlobal[]
): string[] {
  const allowed = new Set(options.map((option) => option.value));
  return values.filter((value) => allowed.has(value));
}

export function mergeSelectedLocationOptions(
  options: OptionTypeGlobal[],
  selectedValues: string[]
): OptionTypeGlobal[] {
  const merged = new Map<string, OptionTypeGlobal>();
  for (const option of options) {
    merged.set(option.value, option);
  }
  for (const value of selectedValues) {
    if (!merged.has(value)) {
      merged.set(value, { label: value, value });
    }
  }
  return [...merged.values()].sort((a, b) => a.value.localeCompare(b.value));
}
