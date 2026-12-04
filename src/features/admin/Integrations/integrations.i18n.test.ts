import { describe, expect, it } from 'vitest';

import i18n from '@/i18n';

describe('integrations locale value labels', () => {
  it('translates Russian eXPRES codes and destinations', async () => {
    await i18n.changeLanguage('ru');
    const t = i18n.getFixedT('ru', 'integrations');
    expect(t('mapping.codes.ZC', { defaultValue: '2:1 Same Agency' })).toBe(
      '2:1 То же агентство'
    );
    expect(t('mapping.codes.WE', { defaultValue: 'Community Mileage' })).toBe(
      'Пробег по сообществу'
    );
    expect(t('mapper.fields.secondary-code')).toBe('Дополнительный код');
    expect(t('mapper.dataFields.client')).toBe('Клиент');
    expect(t('tabs.export')).toBe('2. Фильтр и экспорт');
  });

  it('translates Spanish eXPRES codes and destinations', async () => {
    await i18n.changeLanguage('es');
    const t = i18n.getFixedT('es', 'integrations');
    expect(t('mapping.codes.WE')).toBe('Kilometraje comunitario');
    expect(t('mapping.codes.R3')).toBe('Apoyo 3:1');
    expect(t('mapper.fields.service-code')).toBe('Código de servicio');
    expect(t('mapper.dataFields.date')).toBe('Fecha del servicio');
    expect(t('tabs.map')).toBe('1. Asociar documento');
  });
});
