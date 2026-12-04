import { useState } from 'react';

import { IClient } from '@api/types/patient.dto';
import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import ScrollingText from '@lib/Common/ScrollingText';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

export type ClientCardLayout = 'grid' | 'list';

const ClientCard = ({
  client,
  layout = 'grid'
}: {
  client: IClient;
  /** `list` renders a compact full-width row (name, address, action). */
  layout?: ClientCardLayout;
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { openCreateShift } = useDspShiftModal();
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const clientName =
    `${client.firstName || ''} ${client.lastName || ''}`.trim();

  const handleConfirm = () => {
    setIsConfirmModalOpen(false);
    openCreateShift(client.id);
  };

  const isList = layout === 'list';

  const addNewShiftButton = (
    <Button
      variant="filled"
      onClick={(e) => {
        e.stopPropagation();
        setIsConfirmModalOpen(true);
      }}
      title={t('clients.addNewShift')}
      className="whitespace-nowrap rounded-md lg:rounded-10px py-1! px-2! lg:py-2! lg:px-3! text-10px! lg:text-xs! leading-3.5! lg:leading-4!"
      parentClassName="shrink-0"
    />
  );

  const address = (
    <div className="flex items-start gap-2 min-w-0">
      <Icon name="location" className="text-muted-foreground mt-1" />
      <span className="text-13px sm:text-sm leading-5 font-normal text-muted-foreground">
        {client.address || t('clients.addressUnavailable')}
      </span>
    </div>
  );

  return (
    <>
      {isList ? (
        <div
          data-testid="client-row"
          className="w-full bg-card rounded-14px px-3 py-2.5 sm:px-5 sm:py-3 border border-border cursor-pointer flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-5"
          onClick={() => {
            navigate(ROUTES.CLIENT_DETAIL.path.replace(':id', client.id));
          }}
        >
          <div className="min-w-0 sm:w-1/3">
            <ScrollingText text={clientName} />
          </div>
          <div className="min-w-0 flex-1">{address}</div>
          <div className="shrink-0 self-start sm:self-center">
            {addNewShiftButton}
          </div>
        </div>
      ) : (
        <div
          data-testid="client-card"
          className="w-full bg-card rounded-14px p-3 sm:p-5 border border-border cursor-pointer flex flex-col gap-1.5"
          onClick={() => {
            navigate(ROUTES.CLIENT_DETAIL.path.replace(':id', client.id));
          }}
        >
          {/*
           * Header: the name takes the free space and ellipsizes (#1089); the
           * button keeps its natural width. When the card is too narrow for
           * a readable name next to the button, the button wraps to its own row.
           */}
          <div
            data-testid="client-card-header"
            className="flex flex-wrap items-start gap-1.5"
          >
            <h2
              data-testid="client-card-name"
              title={clientName}
              className="grow basis-32 min-w-0 truncate sm:text-lg leading-5 sm:leading-6 text-foreground font-semibold text-[16px] md:text-[18px]"
            >
              {clientName}
            </h2>
            {addNewShiftButton}
          </div>
          {address}
        </div>
      )}

      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        title={t('clients.startNewShift')}
        footerInnerClassName="gap-5"
        footer={
          <>
            <Button
              variant="outline"
              title={t('buttons.cancel', { ns: 'common' })}
              onClick={(e) => {
                e.stopPropagation();
                setIsConfirmModalOpen(false);
              }}
              className="w-full rounded-10px font-semibold!"
              parentClassName="w-2/4"
            />
            <Button
              variant="filled"
              title={t('clients.startShift')}
              onClick={(e) => {
                e.stopPropagation();
                handleConfirm();
              }}
              className="w-full rounded-10px font-semibold!"
              parentClassName="w-2/4"
            />
          </>
        }
      >
        <div className="flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
            <Icon name="info" className=" icon-wrapper w-7 h-7 text-primary" />
          </div>

          <p className="text-lg sm:text-base text-muted-foreground/80">
            <Trans
              i18nKey="clients.confirmStartShift"
              ns="dsp"
              values={{ name: clientName }}
              components={{ strong: <b /> }}
            />
          </p>
        </div>
      </Modal>
    </>
  );
};

export default ClientCard;
