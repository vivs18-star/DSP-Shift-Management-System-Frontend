import clsx from 'clsx';

export function documentTypeBadgeClass(documentType: string | null): string {
  const type = documentType?.trim() || 'Other';
  switch (type) {
    case 'Care Plan':
      return 'bg-blue-50 text-blue-700';
    case 'Medical Record':
      return 'bg-red-50 text-red-700';
    case 'Time Sheet':
      return 'bg-green-50 text-green-700';
    case 'Incident Report':
      return 'bg-orange-50 text-orange-700';
    case 'Form Submission':
      return 'bg-indigo-50 text-indigo-700';
    case 'Training Certificate':
      return 'bg-purple-50 text-purple-700';
    case 'Photo ID':
      return 'bg-pink-50 text-pink-700';
    case 'Insurance Document':
      return 'bg-teal-50 text-teal-700';
    case 'Other':
    default:
      return 'bg-Gray-50 text-Graydark';
  }
}

export function recordTypeBadgeClass(relatedRoleLabel: string): string {
  switch (relatedRoleLabel) {
    case 'Client':
      return 'bg-teal-50 text-teal-800 border border-teal-200';
    case 'DSP':
      return 'bg-purple-50 text-purple-800 border border-purple-200';
    case 'Care Coordinator':
      return 'bg-orange-50 text-orange-800 border border-orange-200';
    default:
      return 'bg-Gray-50 text-Graydark border border-Gray';
  }
}

export function documentTypeBadgeProps(documentType: string | null) {
  return clsx(
    'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
    documentTypeBadgeClass(documentType)
  );
}

export function recordTypeBadgeProps(relatedRoleLabel: string) {
  return clsx(
    'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-1',
    recordTypeBadgeClass(relatedRoleLabel)
  );
}
