export const CONFIGURABLE_ALERT_PLACEHOLDER_KEYS = [
  'name',
  'email',
  'alertName',
  'clientName',
  'availableHours',
  'threshold'
] as const;

export type ConfigurableAlertPlaceholderKey =
  (typeof CONFIGURABLE_ALERT_PLACEHOLDER_KEYS)[number];

export const HARD_CODED_ALERT_PLACEHOLDER_KEYS: Record<string, readonly string[]> =
  {
    TIME_CARD_CHANGE_REQUEST: [
      'name',
      'requesterName',
      'clientName',
      'fieldToChange',
      'shiftDate'
    ],
    BLACKOUT_EXCEPTION_REQUEST: [
      'name',
      'requesterName',
      'clientName',
      'blackoutReason',
      'explanation'
    ]
  };

export const getUnsupportedConfigurablePlaceholders = (body: string) => {
  const allowed = new Set<string>(CONFIGURABLE_ALERT_PLACEHOLDER_KEYS);
  const invalid = new Set<string>();
  body.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, key: string) => {
    const normalizedKey = key.trim();
    if (!allowed.has(normalizedKey)) {
      invalid.add(normalizedKey);
    }
    return match;
  });
  return [...invalid];
};

export const getUnsupportedHardCodedPlaceholders = (
  alertKey: string,
  ...templates: string[]
) => {
  const allowed = new Set(HARD_CODED_ALERT_PLACEHOLDER_KEYS[alertKey] ?? []);
  const invalid = new Set<string>();

  for (const template of templates) {
    template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, key: string) => {
      const normalizedKey = key.trim();
      if (!allowed.has(normalizedKey)) {
        invalid.add(normalizedKey);
      }
      return match;
    });
  }

  return [...invalid];
};
