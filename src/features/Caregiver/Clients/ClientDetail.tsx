import { IClient } from '@api/types/patient.dto';
import Chip from '@lib/Common/Chip';
import Icon, { IconNameType } from '@lib/Common/Icon';
import ScrollingText from '@lib/Common/ScrollingText';
import { useTranslation } from 'react-i18next';

const ClientDetail = ({ client }: { client: IClient }) => {
  const { t } = useTranslation('dsp');
  const caregiverPatients =
    client.caregiverPatients
      ?.map((caregiverPatient) => {
        const caregiver = caregiverPatient?.caregiver;
        return {
          id: caregiver?.id ?? '',
          label:
            `${caregiver?.firstName || ''} ${caregiver?.lastName || ''}`.trim()
        };
      })
      .filter((item) => item.label) || [];

  return (
    <div className="bg-white border border-mediumDarkBorder rounded-[10px] mb-5 p-[12px] md:p-[20px]">
      <ScrollingText
        text={`${client.firstName || ''} ${client.lastName || ''}`}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-4">
        <InfoItem
          label={t('clientDetail.address')}
          value={client.address || t('clientDetail.noAddress')}
          icon="mapPin"
        />
        <InfoItem
          label={t('clientDetail.phone')}
          value={client.phone || t('clientDetail.noPhone')}
          icon="phone"
        />
        <InfoItem
          label={t('clientDetail.dspAssigned')}
          value={
            caregiverPatients.length ? (
              <Chip items={caregiverPatients} limit={2} />
            ) : (
              t('clientDetail.noDspAssigned')
            )
          }
          icon="usersRound"
        />
      </div>
      <div className="border border-mediumDarkBorder rounded-[10px] bg-grey100 mt-[20px] p-[12px] md:p-[20px]">
        <div className="flex items-center gap-1.5 mb-2">
          <Icon
            name="filetext"
            strokeWidth="2"
            className="size-[20px] stroke-grey500"
          />
          <span className="text-[14px] font-semibold text-grey500">
            {t('clientDetail.notes')}
          </span>
        </div>
        <p className="text-[12px] text-grey500 font-normal">
          {client.notes ? client.notes : t('clientDetail.notesUnavailable')}
        </p>
      </div>
    </div>
  );
};

const InfoItem = ({
  label,
  value,
  icon
}: {
  label: string;
  value: React.ReactNode;
  icon: IconNameType;
}) => (
  <div className="flex items-center gap-2.5">
    <Icon name={icon} className="size-[24px] stroke-grey500" />
    <div className="flex flex-col gap-1.5">
      <span className="text-[14px] font-semibold text-grey500 leading-none">
        {label}
      </span>
      {typeof value === 'string' ? (
        <span className="text-[12px] font-normal text-grey400 leading-none">
          {value}
        </span>
      ) : (
        value
      )}
    </div>
  </div>
);

export default ClientDetail;
