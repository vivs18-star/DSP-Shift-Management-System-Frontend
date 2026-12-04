export const PREFERRED_COMMUNICATION_METHODS = [
  'email',
  'text',
  'phone_call'
] as const;

export type PreferredCommunicationMethod =
  (typeof PREFERRED_COMMUNICATION_METHODS)[number];

export function isPreferredCommunicationMethod(
  value: string | null | undefined
): value is PreferredCommunicationMethod {
  return (
    !!value &&
    (PREFERRED_COMMUNICATION_METHODS as readonly string[]).includes(value)
  );
}
