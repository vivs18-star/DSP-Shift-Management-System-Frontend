// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.category ? `${key}:${String(options.category)}` : key
  })
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('@lib/Common/Modal', () => ({
  default: () => {
    throw new Error('Condensed categories must not open a modal');
  }
}));

import { CondensedCategorySection } from './CondensedCategorySection';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { SystemConfigLookupItem } from '@api/types/systemConfig.dto';

afterEach(cleanup);

const item = (id: string, label: string, sourceLabelKey = id) =>
  ({
    id,
    label,
    sourceLabelKey,
    category: 'GOALS',
    status: 'PENDING'
  }) as unknown as ShiftCarePlanItemDTO;

function Harness({
  items,
  options
}: {
  items: ShiftCarePlanItemDTO[];
  options?: SystemConfigLookupItem[];
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <CondensedCategorySection
      categoryLabel="Goals"
      color="#DBEAFE"
      items={items}
      options={options}
      expanded={expanded}
      onToggle={() => setExpanded((prev) => !prev)}
      hasInvalid={false}
      textClassName=""
      mutedTextClassName=""
      renderItems={(rows) =>
        rows.map((row) => <li key={row.id}>{row.label}</li>)
      }
    />
  );
}

describe('CondensedCategorySection', () => {
  it('starts collapsed and expands the item list inline on click', () => {
    render(<Harness items={[item('a', 'Brush teeth'), item('b', 'Walk')]} />);

    const toggle = screen.getByRole('button', {
      name: 'newShift.carePlan.condensedOpen:Goals'
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Brush teeth')).toBeNull();

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('condensed-category-panel')).toBeTruthy();
    expect(screen.getByText('Brush teeth')).toBeTruthy();
    expect(screen.getByText('Walk')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(toggle);
    expect(screen.queryByText('Brush teeth')).toBeNull();
  });

  it('lists every subcategory with its items when expanded', () => {
    const options = [
      { id: 'p1', label: 'Hygiene', metadata: {} },
      { id: 'p2', label: 'Mobility', metadata: {} },
      { id: 'c1', label: 'Brush teeth', metadata: { parentId: 'p1' } },
      { id: 'c2', label: 'Walk', metadata: { parentId: 'p2' } }
    ] as unknown as SystemConfigLookupItem[];

    render(
      <Harness
        items={[item('a', 'Brush teeth', 'c1'), item('b', 'Walk', 'c2')]}
        options={options}
      />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'newShift.carePlan.condensedOpen:Goals'
      })
    );

    expect(screen.getByText('Hygiene')).toBeTruthy();
    expect(screen.getByText('Mobility')).toBeTruthy();
    expect(screen.getByText('Brush teeth')).toBeTruthy();
    expect(screen.getByText('Walk')).toBeTruthy();
  });
});
