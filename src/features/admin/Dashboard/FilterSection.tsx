import { useGetPatientList } from '@api/patient';
import { IUser, USER_ROLE } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import Select from '@lib/Common/Select';
import moment from 'moment';
import { useForm, Controller } from 'react-hook-form';
import { MultiValue, ActionMeta } from 'react-select';
import * as yup from 'yup';

const filterSchema = yup.object().shape({
  caregiver: yup
    .array()
    .of(
      yup.object().shape({
        label: yup.string().required(),
        value: yup.string().required()
      })
    )
    .nullable()
    .defined()
    .test(
      'at-least-one',
      'At least one DSP or client is required',
      function (value) {
        const { client } = this.parent;
        return (value && value.length > 0) || (client && client.length > 0);
      }
    ),
  client: yup
    .array()
    .of(
      yup.object().shape({
        label: yup.string().required(),
        value: yup.string().required()
      })
    )
    .nullable()
    .defined()
    .test(
      'at-least-one',
      'At least one DSP or client is required',
      function (value) {
        const { caregiver } = this.parent;
        return (
          (value && value.length > 0) || (caregiver && caregiver.length > 0)
        );
      }
    ),
  startDate: yup.date().nullable().defined().default(null),
  endDate: yup.date().nullable().defined().default(null)
});

type SelectOption = { label: string; value: string };
type FilterFormValues = yup.InferType<typeof filterSchema>;

interface FilterSectionProps {
  onApply: (filters: FilterData) => void;
}

export interface FilterData {
  dspId: string;
  clientId: string;
  startDate?: string;
  endDate?: string;
}

const FilterSection = ({ onApply }: FilterSectionProps) => {
  const {
    control,
    handleSubmit,
    watch,
    formState: { errors }
  } = useForm<FilterFormValues>({
    resolver: yupResolver(filterSchema),
    defaultValues: {
      caregiver: [],
      client: [],
      startDate: null,
      endDate: null
    }
  });

  const watchedStartDate = watch('startDate');
  const watchedEndDate = watch('endDate');

  const { data: caregiversData, isLoading } = useGetUserList<IUser>({
    userType: USER_ROLE.DSP,
    limit: 100,
    page: 1
  });

  const { data: clientsData, isLoading: clientsLoading } = useGetPatientList({
    limit: 100,
    page: 1,
    optionsOnly: true
  });

  const caregiverOptions: SelectOption[] = [{ label: 'All DSP', value: 'all' }];
  caregiversData?.rows?.forEach((user) => {
    if (user.id) {
      caregiverOptions.push({
        label: combineName({ names: [user.firstName, user.lastName] }),
        value: user.id
      });
    }
  });

  const clientOptions: SelectOption[] = [
    { label: 'All Clients', value: 'all' }
  ];
  clientsData?.forEach((client) => {
    if (client && client.id) {
      clientOptions.push({
        label: combineName({ names: [client?.firstName, client?.lastName] }),
        value: client?.id
      });
    }
  });

  const handleApply = (data: FilterFormValues) => {
    const dspIds =
      data?.caregiver?.[0]?.value === 'all'
        ? caregiverOptions
            .filter((option) => option.value !== 'all')
            .map((o) => o.value)
        : (data?.caregiver || []).map((o) => o.value as string);
    const clientIds =
      data?.client?.[0]?.value === 'all'
        ? clientOptions
            .filter((option) => option.value !== 'all')
            .map((o) => o.value)
        : (data?.client || []).map((o) => o.value as string);

    onApply({
      dspId: dspIds.join(','),
      clientId: clientIds.join(','),
      startDate: data.startDate
        ? moment(data.startDate).format('YYYY-MM-DD')
        : undefined,
      endDate: data.endDate
        ? moment(data.endDate).format('YYYY-MM-DD')
        : undefined
    });
  };

  return (
    <div className="bg-card rounded-14px p-3 sm:p-5 border border-border">
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Filter by DSp */}
          {/* Filter by DSp */}
          <Controller
            name="caregiver"
            control={control}
            render={({ field }) => (
              <Select
                label="Filter by DSP"
                placeholder="Select"
                isMulti={true}
                options={caregiverOptions}
                className="w-full"
                isLoading={isLoading}
                isClearable
                value={field.value}
                onChange={(
                  newValue: MultiValue<SelectOption>,
                  actionMeta: ActionMeta<SelectOption>
                ) => {
                  if (
                    actionMeta.action === 'select-option' &&
                    actionMeta.option?.value === 'all'
                  ) {
                    field.onChange([actionMeta.option]);
                  } else if (
                    actionMeta.action === 'select-option' &&
                    actionMeta.option?.value !== 'all'
                  ) {
                    const filtered = (newValue as SelectOption[]).filter(
                      (i) => i.value !== 'all'
                    );
                    field.onChange(filtered);
                  } else {
                    field.onChange(newValue);
                  }
                }}
                isOptionDisabled={(option: SelectOption) => {
                  const selected = field.value as SelectOption[];
                  const isAllSelected =
                    Array.isArray(selected) &&
                    selected.some((i) => i.value === 'all');
                  return isAllSelected && option.value !== 'all';
                }}
                error={errors.caregiver?.message}
              />
            )}
          />
          {/* Filter by Client */}
          <Controller
            name="client"
            control={control}
            render={({ field }) => (
              <Select
                label="Filter by Client"
                placeholder="Select"
                isMulti={true}
                options={clientOptions}
                className="w-full"
                isLoading={clientsLoading}
                isClearable
                value={field.value}
                onChange={(
                  newValue: MultiValue<SelectOption>,
                  actionMeta: ActionMeta<SelectOption>
                ) => {
                  if (
                    actionMeta.action === 'select-option' &&
                    actionMeta.option?.value === 'all'
                  ) {
                    field.onChange([actionMeta.option]);
                  } else if (
                    actionMeta.action === 'select-option' &&
                    actionMeta.option?.value !== 'all'
                  ) {
                    const filtered = (newValue as SelectOption[]).filter(
                      (i) => i.value !== ''
                    );
                    field.onChange(filtered);
                  } else {
                    field.onChange(newValue);
                  }
                }}
                isOptionDisabled={(option: SelectOption) => {
                  const selected = field.value as SelectOption[];
                  const isAllSelected =
                    Array.isArray(selected) &&
                    selected.some((i) => i.value === 'all');
                  return isAllSelected && option.value !== 'all';
                }}
                error={errors.client?.message}
              />
            )}
          />
        </div>
        {/* Date Range */}
        <div className="flex flex-col gap-1.5">
          <label className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
            Date Range
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Controller
              name="startDate"
              control={control}
              render={({ field }) => (
                <CustomDatePicker
                  selected={field.value}
                  onChange={field.onChange}
                  placeholderText="MM/DD/YYYY"
                  maxDate={watchedEndDate || undefined}
                  isClearable
                />
              )}
            />
            <Controller
              name="endDate"
              control={control}
              render={({ field }) => (
                <CustomDatePicker
                  selected={field.value}
                  onChange={field.onChange}
                  placeholderText="MM/DD/YYYY"
                  minDate={watchedStartDate || undefined}
                  isClearable
                />
              )}
            />
          </div>
        </div>
        {/* Apply Filters Button */}
        <Button
          title="Apply Filters"
          variant="filled"
          className="w-full rounded-10px font-medium!"
          onClick={() => handleSubmit(handleApply)()}
          icon={<Icon name="filter" className="icon-wrapper w-18px h-18px" />}
          isIconFirst
        />
      </div>
    </div>
  );
};

export default FilterSection;
