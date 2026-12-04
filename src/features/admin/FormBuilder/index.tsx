import { useEffect, useState } from 'react';

import { useLocation } from 'react-router-dom';

import SubmissionList from './components/SubmissionList';
import TemplateList from './components/TemplateList';
import VersionsPage from './components/VersionsPage';
import EditorPage from './EditorPage';
import PreviewPage from './PreviewPage';

import type { FormTemplateDTO, FormTemplateVersionDTO } from './api/types';

type PreviewBackTarget = 'list' | 'editor' | 'versions';

type View =
  | { type: 'list' }
  | {
      type: 'editor';
      templateId: string;
      initialFolderId?: string;
    }
  | {
      type: 'preview';
      templateId: string;
      version?: number;
      previewBack: PreviewBackTarget;
    }
  | { type: 'versions'; templateId: string }
  | { type: 'submissions'; templateId: string; templateName: string };

const FormBuilder = () => {
  const location = useLocation();
  const [view, setView] = useState<View>({ type: 'list' });

  useEffect(() => {
    const state = location.state as { templateId?: string } | null;
    const templateId = state?.templateId;
    if (!templateId) return;
    setView({
      type: 'editor',
      templateId
    });
  }, [location.state]);

  const handleNavigateToList = () => setView({ type: 'list' });

  const handleCreateTemplate = (folderId?: string) =>
    setView({ type: 'editor', templateId: 'new', initialFolderId: folderId });

  const handleCreated = (templateId: string) =>
    setView({ type: 'editor', templateId });

  const handleEditTemplate = (template: FormTemplateDTO) =>
    setView({ type: 'editor', templateId: template.id });

  const handleViewTemplate = (template: FormTemplateDTO) =>
    setView({ type: 'editor', templateId: template.id });

  const handleViewVersions = (template: FormTemplateDTO) =>
    setView({ type: 'versions', templateId: template.id });

  const handleViewSubmissions = (template: FormTemplateDTO) =>
    setView({
      type: 'submissions',
      templateId: template.id,
      templateName: template.name
    });

  switch (view.type) {
    case 'list':
      return (
        <TemplateList
          onCreateTemplate={handleCreateTemplate}
          onViewTemplate={handleViewTemplate}
          onEditTemplate={handleEditTemplate}
          onViewVersions={handleViewVersions}
          onViewSubmissions={handleViewSubmissions}
        />
      );
    case 'editor':
      return (
        <EditorPage
          templateId={view.templateId}
          initialFolderId={view.initialFolderId}
          onBack={handleNavigateToList}
          onTemplateCreated={handleCreated}
          onPreview={(templateId = view.templateId) =>
            setView({
              type: 'preview',
              templateId,
              previewBack: 'editor'
            })
          }
          onVersions={(templateId = view.templateId) =>
            setView({ type: 'versions', templateId })
          }
        />
      );
    case 'preview':
      return (
        <PreviewPage
          templateId={view.templateId}
          version={view.version}
          onBack={() => {
            if (view.previewBack === 'list') {
              handleNavigateToList();
            } else if (view.previewBack === 'versions') {
              setView({ type: 'versions', templateId: view.templateId });
            } else {
              setView({ type: 'editor', templateId: view.templateId });
            }
          }}
        />
      );
    case 'versions':
      return (
        <VersionsPage
          templateId={view.templateId}
          onBack={handleNavigateToList}
          onViewVersion={(v: FormTemplateVersionDTO) =>
            setView({
              type: 'preview',
              templateId: view.templateId,
              version: v.version,
              previewBack: 'versions'
            })
          }
          onEditDraftVersion={() =>
            setView({ type: 'editor', templateId: view.templateId })
          }
        />
      );
    case 'submissions':
      return (
        <SubmissionList
          templateId={view.templateId}
          templateName={view.templateName}
          onBack={handleNavigateToList}
        />
      );
    default:
      return null;
  }
};

export default FormBuilder;
