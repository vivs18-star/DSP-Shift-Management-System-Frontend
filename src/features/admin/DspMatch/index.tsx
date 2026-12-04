import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSearchDspMatch } from '@api/dspMatch';
import { useGetClientById, useGetPatientList } from '@api/patient';
import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { IPatient } from '@api/types/patient.dto';
import { ROUTES } from '@constant/routesPath';
import ApplicationReviewModal from '@features/dsp-application/ApplicationReviewModal';
import { combineName } from '@helper/index';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Select from '@lib/Common/Select';
import axios from 'axios';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  filterDspMatchResults,
  KNOWN_MATCH_CRITERIA
} from './dspMatchFilters';

import type {
  DspMatchResultItem,
  DspMatchSearchResponse
} from '@api/repositories/dspMatch';
import type { AddressSuggestion } from '@api/utils/addressSuggestion';

type SelectOption = { label: string; value: string };

const apiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError(error)) return fallback;
  const data = error.response?.data as { message?: string | string[] };
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }
  if (Array.isArray(data?.message) && data.message[0]) {
    return data.message[0];
  }
  return fallback;
};

const clientRecord = (clientData: unknown): Record<string, unknown> | null => {
  if (!clientData) return null;
  const wrapped = clientData as { data?: Record<string, unknown> };
  const raw = (wrapped.data ?? clientData) as Record<string, unknown>;
  return raw && typeof raw === 'object' ? raw : null;
};

const DspMatch = () => {
  const { t } = useTranslation('dspMatch');
  const navigate = useNavigate();
  const searchMutation = useSearchDspMatch();

  const [emergencyMode, setEmergencyMode] = useState(false);
  const [client, setClient] = useState<SelectOption | null>(null);
  const [address, setAddress] = useState('');
  const [county, setCounty] = useState('');
  const [state, setState] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>();
  const [longitude, setLongitude] = useState<number | undefined>();
  const [addressError, setAddressError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [result, setResult] = useState<DspMatchSearchResponse | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const [reviewApplicationId, setReviewApplicationId] = useState<string | null>(
    null
  );

  const { data: clientsData } = useGetPatientList({
    limit: 1000,
    columns: ['id', 'firstName', 'lastName', 'address', 'county'],
    optionsOnly: true
  });

  const { data: selectedClientData } = useGetClientById(
    client?.value ?? '',
    Boolean(client?.value)
  );

  const clientOptions = useMemo(() => {
    const rows = (clientsData as unknown as IPatient[]) || [];
    return rows
      .map((item) => ({
        label: combineName({ names: [item.firstName, item.lastName] }),
        value: item.id!
      }))
      .filter((option): option is SelectOption => Boolean(option.value));
  }, [clientsData]);

  useEffect(() => {
    if (!client?.value) return;
    const record = clientRecord(selectedClientData);
    if (!record) return;

    const nextAddress =
      typeof record.address === 'string' ? record.address : '';
    const nextCounty = typeof record.county === 'string' ? record.county : '';
    const lat = Number(record.patientLatitude);
    const lng = Number(record.patientLongitude);

    setAddress(nextAddress);
    setCounty(nextCounty);
    setState('');
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setLatitude(lat);
      setLongitude(lng);
    } else {
      setLatitude(undefined);
      setLongitude(undefined);
    }
    setAddressError(null);
  }, [client?.value, selectedClientData]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: AddressSuggestion) => {
      setAddress(suggestion.address);
      setAddressError(null);
      try {
        const details = await addressAutocompleteRepository.details(
          suggestion.id
        );
        if (!details) return;
        if (details.address) setAddress(details.address);
        if (details.county) setCounty(details.county);
        if (details.state) setState(details.state);
        if (
          details.latitude != null &&
          details.longitude != null &&
          Number.isFinite(details.latitude) &&
          Number.isFinite(details.longitude)
        ) {
          setLatitude(details.latitude);
          setLongitude(details.longitude);
        }
      } catch {
        // Keep typed address; backend can geocode on search.
      }
    },
    []
  );

  const handleClear = () => {
    setClient(null);
    setAddress('');
    setCounty('');
    setState('');
    setLatitude(undefined);
    setLongitude(undefined);
    setAddressError(null);
    setSearchError(null);
    setResult(null);
    setHasSearched(false);
  };

  const handleSearch = async () => {
    const trimmedAddress = address.trim();
    const trimmedCounty = county.trim();
    let valid = true;
    if (!trimmedAddress) {
      setAddressError(t('errors.addressRequired'));
      valid = false;
    } else {
      setAddressError(null);
    }
    if (!valid) return;

    setSearchError(null);
    try {
      const response = await searchMutation.mutateAsync({
        mode: emergencyMode ? 'EMERGENCY' : 'NORMAL',
        address: trimmedAddress,
        county: trimmedCounty,
        ...(state.trim() ? { state: state.trim() } : {}),
        ...(client?.value ? { clientId: client.value } : {}),
        ...(latitude != null && longitude != null
          ? { latitude, longitude }
          : {})
      });
      const payload =
        (response as { data?: DspMatchSearchResponse })?.data ??
        (response as unknown as DspMatchSearchResponse);
      if (typeof payload?.state === 'string' && payload.state.trim()) {
        setState(payload.state.trim());
      }
      if (typeof payload?.county === 'string' && payload.county.trim()) {
        setCounty(payload.county.trim());
      }
      setResult(payload);
      setHasSearched(true);
    } catch (error) {
      setResult(null);
      setHasSearched(true);
      setSearchError(apiErrorMessage(error, t('errors.searchFailed')));
    }
  };

  const results = useMemo(
    () => filterDspMatchResults(result?.results ?? [], { acceptingOnly }),
    [result?.results, acceptingOnly]
  );
  const totalResults = result?.results?.length ?? 0;

  const setEmergencyMatchMode = (next: boolean) => {
    setEmergencyMode(next);
    setResult(null);
    setHasSearched(false);
    setSearchError(null);
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">
            {emergencyMode ? t('emergencyTitle') : t('title')}
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            {emergencyMode ? t('emergencySubtitle') : t('subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setEmergencyMatchMode(!emergencyMode)}
            className={clsx(
              'rounded-md px-4 py-2 text-sm font-semibold border transition-colors',
              emergencyMode
                ? 'bg-red-600 text-black border-red-700'
                : 'bg-card text-foreground border-border hover:bg-muted/40'
            )}
            aria-pressed={emergencyMode}
          >
            {t('emergencyMatch')}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={emergencyMode}
            aria-label={t('emergencyMatch')}
            onClick={() => setEmergencyMatchMode(!emergencyMode)}
            className={clsx(
              'relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
              emergencyMode
                ? 'bg-red-600 border-red-700 focus-visible:ring-red-500'
                : 'bg-muted border-border focus-visible:ring-primary'
            )}
          >
            <span
              className={clsx(
                'pointer-events-none inline-block size-7 rounded-full bg-white shadow-md ring-0 transition-transform duration-200',
                emergencyMode ? 'translate-x-7' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 md:p-5">
        <Select
          label={t('clientOptional')}
          placeholder={t('clientPlaceholder')}
          isClearable
          options={clientOptions}
          value={client}
          onChange={(val) => {
            const next = val as SelectOption | null;
            setClient(next);
            if (!next) {
              setLatitude(undefined);
              setLongitude(undefined);
            }
            setResult(null);
            setHasSearched(false);
          }}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AddressAutocompleteInput
            label={t('address')}
            placeholder={t('addressPlaceholder')}
            value={address}
            onChange={(value) => {
              setAddress(value);
              setLatitude(undefined);
              setLongitude(undefined);
              setState('');
              setAddressError(null);
            }}
            onSelectSuggestion={(suggestion) => {
              void handleSelectSuggestion(suggestion);
            }}
            error={addressError ?? undefined}
            isRequired
            showStatus={false}
          />
          <div>
            <InputField
              type="text"
              label={t('county')}
              placeholder={t('countyPlaceholder')}
              value={county}
              onChange={(event) => {
                setCounty(event.target.value);
              }}
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              {t('countyHint')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="filled"
            title={searchMutation.isPending ? t('searching') : t('search')}
            onClick={() => {
              void handleSearch();
            }}
            isDisabled={searchMutation.isPending}
            isLoading={searchMutation.isPending}
            className="min-w-36"
          />
          <Button
            variant="outline"
            title={t('clear')}
            onClick={handleClear}
            isDisabled={searchMutation.isPending}
          />
        </div>
        {searchError ? (
          <p className="text-sm text-destructive">{searchError}</p>
        ) : null}

        <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{t('logic.title')}</p>
          <ul className="mt-1 list-disc pl-4 space-y-1">
            <li>{t('logic.address')}</li>
            <li>{t('logic.county')}</li>
            <li>{t('logic.normal')}</li>
            <li>{t('logic.emergency')}</li>
            <li>{t('logic.potential')}</li>
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            {t('resultsHeading')}
          </h2>
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={acceptingOnly}
              onChange={(event) => setAcceptingOnly(event.target.checked)}
            />
            {t('filters.acceptingOnly')}
          </label>
        </div>
        {searchMutation.isPending ? (
          <div className="relative min-h-40">
            <SectionLoader />
          </div>
        ) : null}
        {!searchMutation.isPending && !hasSearched ? (
          <p className="text-sm text-muted-foreground">{t('emptyPrompt')}</p>
        ) : null}
        {!searchMutation.isPending &&
        hasSearched &&
        !searchError &&
        results.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {totalResults > 0 ? t('noFilteredResults') : t('noResults')}
          </p>
        ) : null}
        {!searchMutation.isPending && results.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {results.map((item) => (
              <MatchResultRow
                key={`${item.sourceType}-${item.id}`}
                item={item}
                onViewDsp={() =>
                  navigate(ROUTES.ADMIN_DSP_DETAIL.navigatePath!(item.id))
                }
                onReviewApplication={() => setReviewApplicationId(item.id)}
              />
            ))}
          </ul>
        ) : null}
      </div>

      {reviewApplicationId ? (
        <ApplicationReviewModal
          isOpen
          applicationId={reviewApplicationId}
          onClose={() => setReviewApplicationId(null)}
        />
      ) : null}
    </div>
  );
};

const MatchResultRow = ({
  item,
  onViewDsp,
  onReviewApplication
}: {
  item: DspMatchResultItem;
  onViewDsp: () => void;
  onReviewApplication: () => void;
}) => {
  const { t } = useTranslation('dspMatch');
  const isPotential = item.sourceType === 'POTENTIAL_DSP';
  const name = combineName({ names: [item.firstName, item.lastName] });

  return (
    <li className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base font-semibold text-foreground">
              {name}
            </span>
            <span
              className={clsx(
                'text-xs font-medium px-2 py-0.5 rounded',
                isPotential
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              )}
            >
              {isPotential ? t('badge.potential') : t('badge.dsp')}
            </span>
          </div>
          <div className="text-sm text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            {item.county ? (
              <span>
                {t('fields.county')}: {item.county}
              </span>
            ) : null}
            {item.distanceMiles != null ? (
              <span>
                {t('fields.distance')}:{' '}
                {t('miles', { count: item.distanceMiles })}
              </span>
            ) : null}
            {item.distanceLabel ? (
              <span>
                {t('fields.range')}: {item.distanceLabel}
              </span>
            ) : null}
          </div>
        </div>
        <Button
          variant="outline"
          title={
            isPotential ? t('actions.reviewApplication') : t('actions.viewDsp')
          }
          onClick={isPotential ? onReviewApplication : onViewDsp}
          className="shrink-0"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
        {item.phone ? (
          <span>
            {t('fields.phone')}: {item.phone}
          </span>
        ) : null}
        {item.email ? (
          <span>
            {t('fields.email')}: {item.email}
          </span>
        ) : null}
        {item.acceptingNewClients != null ? (
          <span>
            {t('fields.accepting')}:{' '}
            {item.acceptingNewClients ? t('yes') : t('no')}
          </span>
        ) : null}
        <span>
          {t('fields.emergency')}:{' '}
          {item.emergencyShiftCoverage ? t('yes') : t('no')}
        </span>
      </div>
      {item.matchedCriteria?.length ? (
        <div
          className="flex flex-wrap gap-2"
          aria-label={t('matchedCriteria')}
        >
          {item.matchedCriteria.map((criterion) => (
            <span
              key={criterion}
              className="text-xs font-medium px-2 py-0.5 rounded-full border border-border bg-muted/40 text-foreground"
            >
              {(KNOWN_MATCH_CRITERIA as readonly string[]).includes(criterion)
                ? t(`criteria.${criterion}`)
                : criterion}
            </span>
          ))}
        </div>
      ) : null}
    </li>
  );
};

export default DspMatch;
