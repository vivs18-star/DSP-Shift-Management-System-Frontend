/** Parse a comma-separated mailing address into parts (US-style). */
export function parseAddressParts(address: string | null | undefined): {
  streetAddress: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
} {
  const raw = address?.trim() ?? '';
  const parts = raw.split(',').map((p) => p.trim());
  let streetAddress = raw;
  let city = '';
  let state = '';
  let pincode = '';
  let country = 'US';

  if (parts.length >= 4) {
    country = parts[parts.length - 1];
    const stateZip = parts[parts.length - 2].split(' ').filter(Boolean);
    if (stateZip.length >= 2) {
      pincode = stateZip[stateZip.length - 1];
      state = stateZip.slice(0, -1).join(' ');
    } else {
      state = parts[parts.length - 2];
    }
    city = parts[parts.length - 3];
    streetAddress = parts.slice(0, -3).join(', ');
  } else if (parts.length === 3) {
    const stateZip = parts[2].split(' ').filter(Boolean);
    if (stateZip.length >= 2) {
      pincode = stateZip[stateZip.length - 1];
      state = stateZip.slice(0, -1).join(' ');
    } else {
      state = parts[2];
    }
    city = parts[1];
    streetAddress = parts[0];
  }

  return { streetAddress, city, state, pincode, country };
}
