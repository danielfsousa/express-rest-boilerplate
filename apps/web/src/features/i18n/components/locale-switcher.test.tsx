// @vitest-environment jsdom
import { m } from '@starter/i18n';
import { StarterThemeProvider, Text } from '@starter/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vite-plus/test';
import { LocaleProvider, useLocale } from '../locale-provider.tsx';
import { LocaleSwitcher } from './locale-switcher.tsx';

afterEach(() => {
  cleanup();
});

function Probe() {
  const { locale } = useLocale();
  return <Text>{m.app_title({}, { locale })}</Text>;
}

describe('LocaleSwitcher', () => {
  test('switches between en and pt-BR', () => {
    render(
      <StarterThemeProvider>
        <LocaleProvider>
          <LocaleSwitcher />
          <Probe />
        </LocaleProvider>
      </StarterThemeProvider>,
    );

    expect(screen.getByText('Bookstore Platform')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'pt-BR' }));
    expect(screen.getByText('Plataforma de Livraria')).toBeTruthy();
  });
});
