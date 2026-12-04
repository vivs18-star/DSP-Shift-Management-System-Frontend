// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/i18n';

import LanguageChangeConfirmModal from './LanguageChangeConfirmModal';

afterEach(cleanup);

describe('LanguageChangeConfirmModal', () => {
  it('renders one confirmation message and bilingual button labels for en to es', () => {
    render(
      <LanguageChangeConfirmModal
        isOpen
        fromLanguage="en"
        toLanguage="es"
        onConfirm={() => undefined}
        onDeny={() => undefined}
      />
    );

    expect(
      screen.getAllByText(
        'Are you sure you want to change your language to Spanish?'
      )
    ).toHaveLength(1);
    expect(
      screen.queryByText(
        '¿Está seguro de que desea cambiar su idioma a Español?'
      )
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });

  it('renders one confirmation message in the current language for es to en', () => {
    render(
      <LanguageChangeConfirmModal
        isOpen
        fromLanguage="es"
        toLanguage="en"
        onConfirm={() => undefined}
        onDeny={() => undefined}
      />
    );

    expect(
      screen.getAllByText(
        '¿Está seguro de que desea cambiar su idioma a Inglés?'
      )
    ).toHaveLength(1);
    expect(
      screen.queryByText(
        'Are you sure you want to change your language to English?'
      )
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('renders confirmation copy for en to ru', () => {
    render(
      <LanguageChangeConfirmModal
        isOpen
        fromLanguage="en"
        toLanguage="ru"
        onConfirm={() => undefined}
        onDeny={() => undefined}
      />
    );

    expect(
      screen.getAllByText(
        'Are you sure you want to change your language to Russian?'
      )
    ).toHaveLength(1);
    expect(
      screen.queryByText('Вы уверены, что хотите сменить язык на Русский?')
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
});
