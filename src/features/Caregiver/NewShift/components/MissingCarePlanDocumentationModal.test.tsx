// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import MissingCarePlanDocumentationModal from './MissingCarePlanDocumentationModal';

import type { AiValidationSubmitResult } from '@api/types/visits.dto';

const validation: AiValidationSubmitResult = {
  status: 'FAILED',
  missingCarePlans: ['Nutrition'],
  canForceSubmit: true,
  errorType: null
};

afterEach(cleanup);

describe('MissingCarePlanDocumentationModal', () => {
  it('uses proceed-anyway terminology while preserving the force-submit action', () => {
    const onForceSubmit = vi.fn();

    render(
      <MissingCarePlanDocumentationModal
        isOpen
        validation={validation}
        onUpdateDocumentation={vi.fn()}
        onForceSubmit={onForceSubmit}
      />
    );

    const proceedAnywayButton = screen.getByRole('button', {
      name: /proceed anyway/i
    });

    expect(proceedAnywayButton).toBeTruthy();
    expect(screen.queryByText(/force submit/i)).toBeNull();
    fireEvent.click(proceedAnywayButton);
    expect(onForceSubmit).toHaveBeenCalledTimes(1);
  });

  it('ignores another proceed-anyway click while force submit is in flight', async () => {
    let resolveForceSubmit: (() => void) | undefined;
    const onForceSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveForceSubmit = resolve;
        })
    );

    render(
      <MissingCarePlanDocumentationModal
        isOpen
        validation={validation}
        onUpdateDocumentation={vi.fn()}
        onForceSubmit={onForceSubmit}
      />
    );

    const proceedAnywayButton = screen.getByRole('button', {
      name: /proceed anyway/i
    });
    fireEvent.click(proceedAnywayButton);
    await waitFor(() => expect(onForceSubmit).toHaveBeenCalledTimes(1));
    fireEvent.click(proceedAnywayButton);

    expect(onForceSubmit).toHaveBeenCalledTimes(1);
    resolveForceSubmit?.();
  });
});
