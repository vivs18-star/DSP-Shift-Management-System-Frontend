import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

export type ConflictField = {
  field: string;
  localValue: string;
  serverValue: string;
};

type Props = {
  isOpen: boolean;
  conflicts: ConflictField[];
  onKeepLocal: () => void;
  onUseServer: () => void;
  onDismiss: () => void;
};

const ReconcileModal = ({
  isOpen,
  conflicts,
  onKeepLocal,
  onUseServer,
  onDismiss
}: Props) => {
  const { t } = useTranslation('dsp');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDismiss}
      title={t('currentShift.reconcile.title')}
      width="md"
    >
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-grey400">
          {t('currentShift.reconcile.description')}
        </p>

        {conflicts.length > 0 && (
          <div className="max-h-[200px] overflow-y-auto rounded-lg border border-grey100">
            <table className="w-full text-left text-xs">
              <thead className="bg-grey50">
                <tr>
                  <th className="px-3 py-2 font-medium text-grey500">
                    {t('currentShift.reconcile.field')}
                  </th>
                  <th className="px-3 py-2 font-medium text-grey500">
                    {t('currentShift.reconcile.thisDevice')}
                  </th>
                  <th className="px-3 py-2 font-medium text-grey500">
                    {t('currentShift.reconcile.server')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {conflicts.map((c) => (
                  <tr key={c.field} className="border-t border-grey100">
                    <td className="px-3 py-2 font-medium text-grey500">
                      {c.field}
                    </td>
                    <td className="max-w-[120px] truncate px-3 py-2 text-grey400">
                      {c.localValue || t('currentShift.reconcile.empty')}
                    </td>
                    <td className="max-w-[120px] truncate px-3 py-2 text-grey400">
                      {c.serverValue || t('currentShift.reconcile.empty')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="none"
            title={t('currentShift.reconcile.keepDevice')}
            onClick={onKeepLocal}
            className="h-9 rounded-lg border border-grey200 px-4 text-sm font-medium text-grey500 hover:bg-grey50"
          />
          <Button
            type="button"
            variant="none"
            title={t('currentShift.reconcile.useServer')}
            onClick={onUseServer}
            className="h-9 rounded-lg bg-dsp-cta px-4 text-sm font-medium text-on-brand hover:bg-dsp-cta/90"
          />
        </div>
      </div>
    </Modal>
  );
};

export default ReconcileModal;
