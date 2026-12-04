import { thirdPartyRepository } from '@api/repositories/thirdParty';
import { GeoLocationResponse } from '@features/Caregiver/NewShift';

export const getReverseGeoLocation = async (
  latitude: string | number,
  longitude: string | number
) => {
  if (!latitude || !longitude) return '';
  const addressInfo =
    await thirdPartyRepository.getReverseGeoLocation<GeoLocationResponse>(
      latitude.toString(),
      longitude.toString()
    );
  const { locality, city, principalSubdivision, postcode, countryName } =
    addressInfo;
  const address = `${locality ? `${locality}, ` : ''}${city ? `${city}, ` : ''}${principalSubdivision ? `${principalSubdivision}, ` : ''}${postcode ? `${postcode} ` : ''}${countryName}`;
  return address;
};
