import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import { useSearchParams } from 'react-router-dom';

import { useDspForms } from './api/hooks';
import AssignedFormsList, {
  type AssignedFormsFilter
} from './components/AssignedFormsList';
import AssignedFormSubmit from './components/AssignedFormSubmit';
import DspSubmissionView from './components/DspSubmissionView';
import {
  clearStoredFormsQaOverride,
  FORMS_QA_LOADING_MS,
  readFormsQaOverride,
  type FormsQaOverride
} from './utils/formsQaOverride';
import { normalizeDspFormList } from './utils/normalizeDspForms';

import type { DspFormTemplateListItem } from '@features/admin/FormBuilder/api/types';

type ViewMode = 'list' | 'submit' | 'view';

const EMPTY_FORMS: DspFormTemplateListItem[] = [];

interface AssignedFormsProps {
  headerAction?: ReactNode;
}

const AssignedForms = ({ headerAction }: AssignedFormsProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<ViewMode>('list');
  const [filter, setFilter] = useState<AssignedFormsFilter>('all');
  const [selectedForm, setSelectedForm] =
    useState<DspFormTemplateListItem | null>(null);

  const query = useDspForms();
  const { refetch } = query;
  // QA-only override (`?qaFormsState=empty|error|loading`, alias `?qaForms=`,
  // or the `qaFormsState` localStorage key; never in production) so the
  // empty, error-with-retry and loading states can be checked on accounts
  // that always have forms and whose request cannot be made to fail (#1056).
  const [qaOverride, setQaOverride] = useState<FormsQaOverride | null>(
    readFormsQaOverride
  );

  // A forced "loading" behaves like a request that never answers: skeletons
  // until the request timeout, then the error state with Retry.
  useEffect(() => {
    if (qaOverride !== 'loading') return;
    const timer = setTimeout(() => setQaOverride('error'), FORMS_QA_LOADING_MS);
    return () => clearTimeout(timer);
  }, [qaOverride]);

  const data =
    qaOverride === 'empty' ? EMPTY_FORMS : qaOverride ? undefined : query.data;
  const isLoading =
    qaOverride === 'loading' ? true : qaOverride ? false : query.isLoading;
  const isError =
    qaOverride === 'error' ? true : qaOverride ? false : query.isError;

  const forms = useMemo(() => normalizeDspFormList(data), [data]);
  // A failed refetch keeps the last good list; only show the error state when
  // there is nothing to render.
  const loadFailed = isError && data === undefined;

  const handleRetry = useCallback(() => {
    if (qaOverride) {
      // Retry from a forced state loads the real list.
      clearStoredFormsQaOverride();
      setQaOverride(null);
    }
    void refetch();
  }, [qaOverride, refetch]);

  const openAssignedForm = useCallback((form: DspFormTemplateListItem) => {
    setSelectedForm(form);
    setMode(
      form.template.templateType === 'CARE_PLAN' || form.hasSubmitted
        ? 'view'
        : 'submit'
    );
  }, []);

  useEffect(() => {
    const templateId = searchParams.get('templateId');
    if (!templateId || isLoading || mode !== 'list') return;

    // `useDspForms` is scoped to the logged-in user. Only auto-open a form
    // that the API confirms is currently assigned and visible to this viewer.
    const assignedForm = forms.find((form) => form.template.id === templateId);
    if (!assignedForm) return;

    openAssignedForm(assignedForm);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('templateId');
        return next;
      },
      { replace: true }
    );
  }, [forms, isLoading, mode, openAssignedForm, searchParams, setSearchParams]);

  const currentForm = useMemo(() => {
    if (!selectedForm) return null;
    return (
      forms.find((item) => {
        if (selectedForm.submissionId) {
          return item.submissionId === selectedForm.submissionId;
        }
        return (
          item.template.id === selectedForm.template.id &&
          item.publishedVersion.id === selectedForm.publishedVersion.id &&
          !item.submissionId
        );
      }) ?? selectedForm
    );
  }, [forms, selectedForm]);

  const handleBackToList = () => {
    setMode('list');
    setSelectedForm(null);
  };

  if (mode === 'submit' && currentForm) {
    return (
      <AssignedFormSubmit
        form={currentForm}
        onBack={handleBackToList}
        onSubmitted={() => setMode('view')}
      />
    );
  }

  if (mode === 'view' && currentForm) {
    return <DspSubmissionView form={currentForm} onBack={handleBackToList} />;
  }

  return (
    <AssignedFormsList
      forms={forms}
      isLoading={isLoading}
      isError={loadFailed}
      onRetry={handleRetry}
      filter={filter}
      onFilterChange={setFilter}
      headerAction={headerAction}
      onOpenForm={openAssignedForm}
      onViewSubmission={(form) => {
        setSelectedForm(form);
        setMode('view');
      }}
    />
  );
};

export default AssignedForms;
