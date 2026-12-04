// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import CarePlanSelectedItemsTable from './CarePlanSelectedItemsTable';

import type { CarePlanSelectedField } from './CarePlanSelectedItemsList';

vi.mock('@api/systemConfig', () => ({
  useGetSystemConfigByCategory: () => ({
    data: [
      {
        id: 'cat-1',
        label: 'Daily Living',
        metadata: { key: 'DAILY_LIVING', color: '#FFD6F5' }
      }
    ]
  })
}));

afterEach(() => {
  cleanup();
});

const items: CarePlanSelectedField[] = [
  {
    _key: 'a',
    id: 'a',
    label: 'Brush teeth',
    actionable: true,
    frequencyKind: 'ONCE_PER_SHIFT',
    commentRequired: false,
    timeRequired: true,
    timeHelpText: 'Time In/Out',
    category: 'DAILY_LIVING',
    categoryColor: '#FFD6F5',
    frequency: ''
  },
  {
    _key: 'b',
    id: 'b',
    label: 'Walk',
    actionable: true,
    frequencyKind: 'EVERY_N_HOURS',
    intervalHours: 4,
    commentRequired: true,
    commentHelpText: 'How far?',
    timeRequired: false,
    category: 'DAILY_LIVING',
    categoryColor: '#FFD6F5',
    frequency: ''
  }
];

const renderTable = (onUpdate = vi.fn()) =>
  render(
    <CarePlanSelectedItemsTable
      items={items}
      editingIndex={null}
      editLabel=""
      onEditLabelChange={vi.fn()}
      onStartEdit={vi.fn()}
      onCommitEdit={vi.fn()}
      onCancelEdit={vi.fn()}
      onRemove={vi.fn()}
      onUpdate={onUpdate}
      parseLabel={(label) => String(label)}
    />
  );

describe('CarePlanSelectedItemsTable', () => {
  it('renders one row per item and one column per option', () => {
    renderTable();
    const [head, body] = screen.getAllByRole('rowgroup');
    const headers = within(head)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual([
      'Item',
      'Category',
      'Frequency',
      'Timing settings',
      'Notes required',
      'Note help text',
      'Time required',
      'Time help text',
      'Actions'
    ]);
    expect(within(body).getAllByRole('row')).toHaveLength(2);
    expect(screen.getAllByText('Daily Living')).toHaveLength(2);
    expect(
      (
        screen.getByRole('checkbox', {
          name: 'Time required for Brush teeth'
        }) as HTMLInputElement
      ).checked
    ).toBe(true);
    expect(
      (screen.getByRole('spinbutton', { name: 'Hours between' }) as HTMLInputElement)
        .value
    ).toBe('4');
  });

  it('updates the row when a requirement cell is toggled', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    renderTable(onUpdate);

    await user.click(
      screen.getByRole('checkbox', { name: 'Notes required for Brush teeth' })
    );

    expect(onUpdate).toHaveBeenCalledWith(
      0,
      expect.objectContaining({
        id: 'a',
        commentRequired: true,
        commentHelpText: 'Notes',
        timeRequired: true
      })
    );
  });

  it('offers the structured timing options instead of free text', () => {
    renderTable();
    const select = screen.getByRole('combobox', {
      name: 'Frequency for Brush teeth'
    }) as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.value)).toEqual([
      'ONCE_PER_SHIFT',
      'AT_SHIFT_START',
      'AT_SHIFT_END',
      'DAILY',
      'WEEKLY',
      'EVERY_X_DAYS',
      'EVERY_N_HOURS',
      'N_TIMES_PER_DAY'
    ]);
    expect(select.options[0].textContent).toBe('Every shift');
  });

  it('clears settings of the previous timing when the timing changes', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    renderTable(onUpdate);

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Frequency for Walk' }),
      'EVERY_X_DAYS'
    );

    const row = onUpdate.mock.calls[0][1];
    expect(onUpdate.mock.calls[0][0]).toBe(1);
    expect(row.frequencyKind).toBe('EVERY_X_DAYS');
    expect(row.intervalHours).toBeUndefined();
    expect(row.frequency).toBe('');
  });

  it('shows and requires days between for Every X days', () => {
    render(
      <CarePlanSelectedItemsTable
        items={[
          {
            ...items[0],
            frequencyKind: 'EVERY_X_DAYS',
            intervalDays: null
          }
        ]}
        editingIndex={null}
        editLabel=""
        onEditLabelChange={vi.fn()}
        onStartEdit={vi.fn()}
        onCommitEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onRemove={vi.fn()}
        onUpdate={vi.fn()}
        parseLabel={(label) => String(label)}
      />
    );
    expect(
      screen.getByRole('spinbutton', { name: 'Days between for Brush teeth' })
    ).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(
      'Enter a whole number of days (1-365).'
    );
  });

  it('shows a day of week picker for Weekly', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    render(
      <CarePlanSelectedItemsTable
        items={[{ ...items[0], frequencyKind: 'WEEKLY' }]}
        editingIndex={null}
        editLabel=""
        onEditLabelChange={vi.fn()}
        onStartEdit={vi.fn()}
        onCommitEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onRemove={vi.fn()}
        onUpdate={onUpdate}
        parseLabel={(label) => String(label)}
      />
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Day of week for Brush teeth' }),
      '1'
    );
    expect(onUpdate).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ frequencyKind: 'WEEKLY', dayOfWeek: 1 })
    );
  });
});
