import { useCallback, useMemo, useState } from 'react';

import {
  useApplicationList,
  useLinkInfo,
  useRegenerateLink,
  useToggleLink
} from '@api/dspApplication';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';

import ApplicationReviewModal from './ApplicationReviewModal';
import SendDspInviteEmailsModal from './SendDspInviteEmailsModal';

import type { ApplicationListItem } from '@api/repositories/dspApplication';

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const statusLabel: Record<string, string> = {
  NEW: 'New',
  CONVERTED: 'Converted',
  ARCHIVED: 'Archived'
};

const statusColor: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-700',
  CONVERTED: 'bg-green-100 text-green-700',
  ARCHIVED: 'bg-gray-100 text-gray-500'
};

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'ARCHIVED', label: 'Archived' }
];

const PotentialDspModal = ({ isOpen, onClose }: Props) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('NEW');
  const [page, setPage] = useState(1);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false);
  const [isSendEmailsOpen, setIsSendEmailsOpen] = useState(false);
  const dspPerm = usePermission('DSP_MANAGEMENT');

  const filters = useMemo(
    () => ({
      search: search || undefined,
      status: statusFilter === 'ALL' ? undefined : statusFilter || undefined,
      page,
      limit: 20
    }),
    [search, statusFilter, page]
  );

  const { data, isLoading, isError } = useApplicationList(filters);
  const { data: linkInfo } = useLinkInfo();
  const regenerateLink = useRegenerateLink();
  const toggleLink = useToggleLink();

  const portalOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const hasLink = Boolean(linkInfo?.token);
  const applicationUrl = linkInfo?.token
    ? `${portalOrigin}/apply/${linkInfo.token}`
    : null;

  const handleCopy = useCallback(() => {
    if (applicationUrl) {
      void navigator.clipboard.writeText(applicationUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [applicationUrl]);

  const handleRegenerate = useCallback(() => {
    setIsRegenerateOpen(true);
  }, []);

  const handleConfirmRegenerate = useCallback(() => {
    regenerateLink.mutate(undefined, {
      onSuccess: () => setIsRegenerateOpen(false)
    });
  }, [regenerateLink]);

  const handleToggle = useCallback(() => {
    if (linkInfo) {
      toggleLink.mutate(!linkInfo.enabled);
    }
  }, [linkInfo, toggleLink]);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Potential New DSP's"
        width="xl"
      >
        {isOpen && (
          <div className="flex flex-col gap-4">
            {/* Link tools */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Application Link
                </span>
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {dspPerm.canEdit && (
                    <Button
                      variant="outline"
                      title="Send Emails"
                      onClick={() => setIsSendEmailsOpen(true)}
                      className="!px-3 !py-2"
                      parentClassName="shrink-0"
                    />
                  )}
                  <Button
                    variant={linkInfo?.enabled ? 'filled' : 'outline'}
                    title={linkInfo?.enabled ? 'Active' : 'Disabled'}
                    onClick={handleToggle}
                    isLoading={toggleLink.isPending}
                    isDisabled={toggleLink.isPending}
                    className="!px-3 !py-2"
                    parentClassName="shrink-0"
                  />
                  <Button
                    variant="outline"
                    title={
                      regenerateLink.isPending
                        ? hasLink
                          ? 'Regenerating...'
                          : 'Generating...'
                        : hasLink
                          ? 'Regenerate'
                          : 'Generate'
                    }
                    onClick={handleRegenerate}
                    isLoading={regenerateLink.isPending}
                    isDisabled={regenerateLink.isPending}
                    className="!px-3 !py-2"
                    parentClassName="shrink-0"
                  />
                </div>
              </div>
              {applicationUrl ? (
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={applicationUrl}
                    className="flex-1 text-xs px-2 py-1 bg-white border border-gray-200 rounded truncate"
                  />
                  <Button
                    variant="filled"
                    title={copied ? 'Copied!' : 'Copy'}
                    onClick={handleCopy}
                    className="!px-3 !py-2"
                    parentClassName="shrink-0"
                  />
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  No link generated yet. Click Generate to create one.
                </p>
              )}
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-2">
              <InputField
                type="Search"
                placeholder="Search by name or email"
                icon="search"
                iconFirst
                iconClassName="text-muted-foreground"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                parentClassName="flex-1"
              />
              <Select
                options={STATUS_OPTIONS}
                value={
                  STATUS_OPTIONS.find(
                    (option) => option.value === statusFilter
                  ) ?? STATUS_OPTIONS[1]
                }
                onChange={(val) => {
                  const next =
                    (val as { value: string } | null)?.value ?? 'NEW';
                  setStatusFilter(next);
                  setPage(1);
                }}
                isSearchable={false}
                isClearable={false}
                placeholder="Status"
                portalRootId
                parentClassName="w-full sm:w-52 shrink-0"
              />
            </div>

            {/* List */}
            {isLoading ? (
              <div className="relative min-h-[200px]">
                <SectionLoader />
              </div>
            ) : isError ? (
              <div className="p-8 text-center text-sm text-red-500">
                Could not load applications. Restart the API if it was just
                updated, then reopen this popup.
              </div>
            ) : (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                {(data?.items?.length ?? 0) === 0 ? (
                  <div className="p-8 text-center text-sm text-gray-400">
                    No applications found
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="text-left px-3 py-2 font-medium text-gray-600">
                          Name
                        </th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600 hidden sm:table-cell">
                          Email
                        </th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600 hidden md:table-cell">
                          County
                        </th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600">
                          Status
                        </th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600 hidden sm:table-cell">
                          Submitted
                        </th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {data?.items.map((item: ApplicationListItem) => (
                        <tr
                          key={item.id}
                          className="border-b border-gray-100 last:border-0 hover:bg-gray-50 cursor-pointer"
                          onClick={() => setReviewId(item.id)}
                        >
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-gray-900">
                              {item.firstName} {item.lastName}
                            </div>
                            {item.emailAlreadyUser && (
                              <span className="text-xs text-amber-600">
                                Already a user
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-gray-600 hidden sm:table-cell">
                            {item.email}
                          </td>
                          <td className="px-3 py-2.5 text-gray-600 hidden md:table-cell">
                            {item.county ?? '-'}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${statusColor[item.status] ?? ''}`}
                            >
                              {statusLabel[item.status] ?? item.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-gray-500 hidden sm:table-cell">
                            {new Date(item.submittedAt).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setReviewId(item.id);
                              }}
                              className="text-xs text-orange-600 hover:underline"
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Pagination */}
            {data && data.total > data.limit && (
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>
                  Page {data.page} of {Math.ceil(data.total / data.limit)} (
                  {data.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-2 py-1 border rounded disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= Math.ceil(data.total / data.limit)}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2 py-1 border rounded disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmationModal
        isOpen={isRegenerateOpen}
        onClose={() => setIsRegenerateOpen(false)}
        onConfirm={handleConfirmRegenerate}
        title={hasLink ? 'Regenerate link?' : 'Generate link?'}
        description={
          hasLink
            ? 'The old link will stop working immediately.'
            : 'This creates the public application link for this site.'
        }
        confirmButtonText={hasLink ? 'Regenerate' : 'Generate'}
        cancelButtonText="Cancel"
        confirmButtonVariant={hasLink ? 'danger' : 'filled'}
        isLoading={regenerateLink.isPending}
        iconName="warninground"
        parentClassName="z-[110]"
      />

      {reviewId && (
        <ApplicationReviewModal
          isOpen
          applicationId={reviewId}
          onClose={() => setReviewId(null)}
        />
      )}

      <SendDspInviteEmailsModal
        isOpen={isSendEmailsOpen}
        onClose={() => setIsSendEmailsOpen(false)}
        canSend={dspPerm.canEdit}
        hasActiveLink={Boolean(linkInfo?.token && linkInfo?.enabled)}
      />
    </>
  );
};

export default PotentialDspModal;
