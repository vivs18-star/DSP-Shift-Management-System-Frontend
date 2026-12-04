export type MultiSelectOption = { value: string; label: string };

/** Append options for selected values absent from the loaded (date-scoped) list. */
export const mergeMultiSelectOptions = (
  loadedOptions: MultiSelectOption[],
  selectedValues: string[],
  resolveMissingLabel: (value: string) => string = (value) => value
): MultiSelectOption[] => {
  if (selectedValues.length === 0) {
    return loadedOptions;
  }

  const existing = new Set(loadedOptions.map((option) => option.value));
  const synthesized: MultiSelectOption[] = [];

  for (const value of selectedValues) {
    if (!existing.has(value)) {
      existing.add(value);
      synthesized.push({ value, label: resolveMissingLabel(value) });
    }
  }

  return synthesized.length === 0
    ? loadedOptions
    : [...loadedOptions, ...synthesized];
};

/** Selected options in filter order; works with merged lists while options are loading. */
export const multiSelectValueOptions = (
  options: MultiSelectOption[],
  selectedValues: string[]
): MultiSelectOption[] => {
  if (selectedValues.length === 0) {
    return [];
  }

  const byValue = new Map(options.map((option) => [option.value, option]));
  return selectedValues
    .map((value) => byValue.get(value))
    .filter((option): option is MultiSelectOption => option !== undefined);
};
