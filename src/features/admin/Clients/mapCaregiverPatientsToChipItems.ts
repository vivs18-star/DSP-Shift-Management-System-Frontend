import type { ChipItem } from '@lib/Common/Chip';

/** API join loads `dsp`; older code used `caregiver`. */
export type CaregiverPatientRow = {
  dsp?: {
    id?: string;
    firstName?: string | null;
    lastName?: string | null;
  };
  caregiver?: {
    id?: string;
    firstName?: string | null;
    lastName?: string | null;
  };
};

export function mapCaregiverPatientsToChipItems(
  rows: CaregiverPatientRow[] | undefined
): ChipItem[] {
  if (!rows?.length) return [];
  return rows
    .map((row): ChipItem | null => {
      const u = row.dsp ?? row.caregiver;
      const id = u?.id;
      const label = `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim();
      if (!label && !id) return null;
      return {
        id: id ?? label,
        label: label || '—'
      };
    })
    .filter((x): x is ChipItem => x != null);
}
