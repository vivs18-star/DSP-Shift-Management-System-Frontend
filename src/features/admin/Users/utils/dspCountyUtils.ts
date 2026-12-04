/** Normalize county labels for comparison ("Multnomah County" -> "multnomah"). */
export function normalizeDspCountyName(
  value: string | null | undefined
): string {
  if (!value) return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+county$/i, '')
    .replace(/\s+/g, ' ');
}

export function collectDspCountyNames(input: {
  county?: string | null;
  stateCounties?: Array<{ state?: string; counties?: string[] }> | null;
}): string[] {
  const names: string[] = [];
  for (const entry of input.stateCounties ?? []) {
    for (const county of entry.counties ?? []) {
      if (county?.trim()) names.push(county.trim());
    }
  }
  if (input.county?.trim()) {
    for (const part of input.county.split(',')) {
      if (part.trim()) names.push(part.trim());
    }
  }
  return names;
}

export function dspMatchesCounty(
  dsp: {
    county?: string | null;
    stateCounties?: Array<{ state?: string; counties?: string[] }> | null;
  },
  county: string | null | undefined
): boolean {
  const target = normalizeDspCountyName(county);
  if (!target) return true;
  const names = collectDspCountyNames(dsp);
  return names.some((name) => normalizeDspCountyName(name) === target);
}

/** GeoJSON county NAME (e.g. "Multnomah") -> canonical list label. */
export function oregonCountyLabelFromMapName(mapName: string): string {
  const trimmed = mapName.trim();
  if (!trimmed) return trimmed;
  if (/county$/i.test(trimmed)) return trimmed;
  return `${trimmed} County`;
}

export function mapCountyNameToGeoName(countyLabel: string): string {
  return countyLabel.replace(/\s+County$/i, '').trim();
}

type DspCountyFields = {
  county?: string | null;
  stateCounties?: Array<{ state?: string; counties?: string[] }> | null;
};

/**
 * DSP count per county label. A DSP assigned to several counties is counted
 * once in each of them (and never twice in the same county).
 */
export function countDspsByCounty(
  dsps: DspCountyFields[],
  countyLabels: string[]
): Record<string, number> {
  const labelByNorm = new Map<string, string>();
  const counts: Record<string, number> = {};
  for (const label of countyLabels) {
    labelByNorm.set(normalizeDspCountyName(label), label);
    counts[label] = 0;
  }
  for (const dsp of dsps) {
    const seen = new Set<string>();
    for (const name of collectDspCountyNames(dsp)) {
      const label = labelByNorm.get(normalizeDspCountyName(name));
      if (!label || seen.has(label)) continue;
      seen.add(label);
      counts[label] += 1;
    }
  }
  return counts;
}
