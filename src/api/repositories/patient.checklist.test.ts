import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
}));

vi.mock('@api/BaseApiClient', () => ({
  BaseApiClient: class {
    get = http.get;
    post = http.post;
    put = http.put;
    delete = http.delete;
  }
}));

import { patientRepository } from '@api/repositories/patient';

const state = {
  carePlanLabels: [{ id: 'item-1', label: 'Walk' }],
  carePlanCustomOptions: []
};
const envelope = { success: true, message: 'ok', data: state };

describe('patientRepository checklist items', () => {
  beforeEach(() => {
    for (const fn of Object.values(http)) {
      fn.mockReset();
      fn.mockResolvedValue({ data: envelope });
    }
  });

  it('reads the checklist from GET /patient/:id/checklist-items', async () => {
    await expect(patientRepository.getChecklistItems('p-1')).resolves.toEqual(
      envelope
    );
    expect(http.get).toHaveBeenCalledWith('/patient/p-1/checklist-items');
  });

  it('replaces the whole list with PUT /patient/:id/checklist-items', async () => {
    const data = {
      carePlanLabels: state.carePlanLabels,
      carePlanCustomOptions: ['Custom'],
      changeReason: 'Updated plan'
    };
    await expect(
      patientRepository.replaceChecklistItems('p-1', data)
    ).resolves.toEqual(envelope);
    expect(http.put).toHaveBeenCalledWith('/patient/p-1/checklist-items', data);
  });

  it('adds one item with POST /patient/:id/checklist-items', async () => {
    const data = { label: 'Bathe', changeReason: 'New need' };
    await patientRepository.addChecklistItem('p-1', data);
    expect(http.post).toHaveBeenCalledWith(
      '/patient/p-1/checklist-items',
      data
    );
  });

  it('updates one item with PUT /patient/:id/checklist-items/:itemId', async () => {
    const data = { documentLink: null };
    await patientRepository.updateChecklistItem('p-1', 'item-1', data);
    expect(http.put).toHaveBeenCalledWith(
      '/patient/p-1/checklist-items/item-1',
      data
    );
  });

  it('removes one item with DELETE, sending changeReason only when given', async () => {
    await patientRepository.removeChecklistItem('p-1', 'item-1', 'Not needed');
    expect(http.delete).toHaveBeenLastCalledWith(
      '/patient/p-1/checklist-items/item-1',
      { params: { changeReason: 'Not needed' } }
    );

    await patientRepository.removeChecklistItem('p-1', 'item-1');
    expect(http.delete).toHaveBeenLastCalledWith(
      '/patient/p-1/checklist-items/item-1',
      undefined
    );
  });
});
