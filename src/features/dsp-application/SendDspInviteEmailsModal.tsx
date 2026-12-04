import { useCallback, useRef, useState, type ChangeEvent } from 'react';

import { useBulkInviteEmail } from '@api/dspApplication';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { toast } from '@lib/Common/Toast/toast';

import { parseInviteEmailCsv } from './parseInviteEmailCsv';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  canSend: boolean;
  hasActiveLink: boolean;
};

const SendDspInviteEmailsModal = ({
  isOpen,
  onClose,
  canSend,
  hasActiveLink
}: Props) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [emails, setEmails] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const bulkSend = useBulkInviteEmail();

  const reset = useCallback(() => {
    setFileName(null);
    setEmails([]);
    setParseError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        reset();
        return;
      }

      setParseError(null);
      setFileName(file.name);

      try {
        const text = await file.text();
        const parsed = parseInviteEmailCsv(text);
        if (!parsed.length) {
          throw new Error('No email addresses found in the CSV file.');
        }
        setEmails(parsed);
      } catch (error) {
        setEmails([]);
        setParseError(
          error instanceof Error ? error.message : 'Could not read CSV file.'
        );
      }
    },
    [reset]
  );

  const handleSend = useCallback(() => {
    if (!emails.length) return;

    bulkSend.mutate(emails, {
      onSuccess: (result) => {
        if (result.failed === 0) {
          toast.success(
            `Sent ${result.sent} invitation email${result.sent === 1 ? '' : 's'}.`
          );
          handleClose();
          return;
        }

        toast.warning(
          `Sent ${result.sent} of ${result.total}. ${result.failed} failed.`
        );
      },
      onError: () => {
        toast.error('Failed to send invitation emails.');
      }
    });
  }, [bulkSend, emails, handleClose]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Send Application Invites"
      width="md"
      parentClassName="z-[110]"
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-gray-600">
          Upload a CSV file with one email address per row. The message uses the
          New DSP Invitation template from System Settings → Notifications → New
          DSP Invitation, including your application link.
        </p>

        {!hasActiveLink && (
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Generate and activate the application link before sending invites.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            disabled={!canSend}
            className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border file:border-gray-200 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-50"
          />
          {fileName && !parseError && (
            <p className="text-xs text-gray-500">
              {fileName} — {emails.length} recipient
              {emails.length === 1 ? '' : 's'} ready to send
            </p>
          )}
          {parseError && <p className="text-xs text-red-600">{parseError}</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            title="Cancel"
            onClick={handleClose}
            isDisabled={bulkSend.isPending}
          />
          <Button
            variant="filled"
            title={bulkSend.isPending ? 'Sending...' : 'Send Emails'}
            onClick={handleSend}
            isLoading={bulkSend.isPending}
            isDisabled={
              !canSend ||
              !hasActiveLink ||
              !emails.length ||
              bulkSend.isPending ||
              Boolean(parseError)
            }
          />
        </div>
      </div>
    </Modal>
  );
};

export default SendDspInviteEmailsModal;
