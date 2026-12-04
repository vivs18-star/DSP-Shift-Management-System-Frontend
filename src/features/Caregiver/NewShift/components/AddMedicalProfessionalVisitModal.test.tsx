// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import AddMedicalProfessionalVisitModal from './AddMedicalProfessionalVisitModal';

vi.mock('@lib/Common/CustomDatePicker', () => ({
  CustomDatePicker: ({
    label,
    onChange
  }: {
    label?: string;
    onChange?: (value: Date | null) => void;
  }) => (
    <button type="button" onClick={() => onChange?.(new Date())}>
      {label}
    </button>
  )
}));

vi.mock('@lib/Common/TimeSelect', () => ({
  default: ({
    label,
    value,
    onChange
  }: {
    label?: string;
    value?: string;
    onChange?: (value: string) => void;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </label>
  )
}));

vi.mock('@lib/Common/Select', () => ({
  default: ({
    label,
    options,
    onChange
  }: {
    label?: string;
    options?: Array<{ label: string; value: string }>;
    onChange?: (option: { label: string; value: string } | null) => void;
  }) => (
    <label>
      {label}
      <select
        aria-label={label}
        defaultValue=""
        onChange={(e) => {
          const option =
            options?.find((item) => item.value === e.target.value) ?? null;
          onChange?.(option);
        }}
      >
        <option value="">Select</option>
        {(options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}));

afterEach(() => {
  cleanup();
});

describe('AddMedicalProfessionalVisitModal', () => {
  it('requires Other freeform text before Add is enabled', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();

    render(
      <AddMedicalProfessionalVisitModal
        isOpen
        onClose={vi.fn()}
        onAdd={onAdd}
      />
    );

    await user.selectOptions(
      screen.getByRole('combobox', { name: /medical professional/i }),
      'OTHER'
    );
    await user.type(
      screen.getByPlaceholderText(/brief reason for the visit/i),
      'follow-up'
    );

    const addButton = screen.getByRole('button', {
      name: /^add$/i
    }) as HTMLButtonElement;
    expect(addButton.disabled).toBe(true);

    await user.type(
      screen.getByPlaceholderText(/describe the professional/i),
      'Nutritionist'
    );
    expect(addButton.disabled).toBe(false);
  });
});
