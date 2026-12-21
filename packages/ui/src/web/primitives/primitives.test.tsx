// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import { Badge } from './badge.tsx';
import { Banner } from './banner.tsx';
import { Button } from './button.tsx';
import { Divider } from './divider.tsx';
import { Section } from './section.tsx';
import { Switch } from './switch.tsx';
import { TextArea } from './text-area.tsx';
import { TextInput } from './text-input.tsx';
import { StarterThemeProvider } from '../starter-theme-provider.tsx';
import { Theme, useTheme } from './theme.tsx';

if (globalThis.PointerEvent === undefined) {
  Object.defineProperty(globalThis, 'PointerEvent', {
    value: MouseEvent,
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  cleanup();
});

function ThemeToggleProbe() {
  const { mode, setMode } = useTheme();
  return (
    <button
      type="button"
      onClick={() => {
        setMode(mode === 'dark' ? 'light' : 'dark');
      }}
    >
      mode:{mode}
    </button>
  );
}

function InteractiveControlsProbe() {
  const [text, setText] = useState('initial');
  const [notes, setNotes] = useState('');
  const [enabled, setEnabled] = useState(false);

  return (
    <Section dividers={['top', 'bottom']}>
      <Badge label="Beta" variant="info" />
      <Divider orientation="vertical" />
      <TextInput label="Search" value={text} onChange={setText} hasClear />
      <TextArea label="Notes" value={notes} onChange={setNotes} description="Optional notes" />
      <Switch label="Alerts" value={enabled} onChange={setEnabled} />
    </Section>
  );
}

describe('@starter/ui Tailwind v4 + Base UI primitives', () => {
  test('Banner dismisses when dismiss button is clicked', () => {
    const onDismiss = vi.fn();
    render(
      <Banner
        status="warning"
        title="Heads up"
        description="Check config"
        isDismissable
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText('Heads up')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Heads up')).toBeNull();
  });

  test('TextInput clear button, TextArea input, and Switch toggle update state', () => {
    render(<InteractiveControlsProbe />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear input' }));
    expect(screen.getByLabelText<HTMLInputElement>('Search').value).toBe('');

    const notesInput = screen.getByLabelText<HTMLTextAreaElement>('Notes');
    fireEvent.change(notesInput, { target: { value: 'Ship v2' } });
    expect(notesInput.value).toBe('Ship v2');

    const toggle = screen.getByRole('switch', { name: 'Alerts' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  test('Button blocks clicks when loading and Theme switches mode', () => {
    const onPress = vi.fn();
    const { rerender } = render(
      <Theme mode="light">
        <ThemeToggleProbe />
        <Button label="Saving" isLoading onPress={onPress} />
        <Button type="reset" label="Reset" />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Saving/i }));
    expect(onPress).not.toHaveBeenCalled();

    const modeBtn = screen.getByRole('button', { name: 'mode:light' });
    fireEvent.click(modeBtn);
    expect(screen.getByRole('button', { name: 'mode:dark' })).toBeTruthy();

    rerender(
      <Theme mode="dark">
        <ThemeToggleProbe />
      </Theme>,
    );
    expect(screen.getByRole('button', { name: 'mode:dark' })).toBeTruthy();

    rerender(
      <Theme mode="light">
        <ThemeToggleProbe />
      </Theme>,
    );
    expect(screen.getByRole('button', { name: 'mode:light' })).toBeTruthy();
  });

  test('StarterThemeProvider persists uncontrolled theme to localStorage and respects same-tab clear', () => {
    window.localStorage.removeItem('starter-theme');

    const { unmount } = render(
      <StarterThemeProvider>
        <ThemeToggleProbe />
      </StarterThemeProvider>,
    );

    expect(screen.getByRole('button', { name: 'mode:system' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'mode:system' }));
    expect(screen.getByRole('button', { name: 'mode:dark' })).toBeTruthy();
    expect(window.localStorage.getItem('starter-theme')).toBe('dark');
    unmount();

    const restored = render(
      <StarterThemeProvider>
        <ThemeToggleProbe />
      </StarterThemeProvider>,
    );
    expect(screen.getByRole('button', { name: 'mode:dark' })).toBeTruthy();
    restored.unmount();

    window.localStorage.removeItem('starter-theme');
    render(
      <StarterThemeProvider>
        <ThemeToggleProbe />
      </StarterThemeProvider>,
    );
    expect(screen.getByRole('button', { name: 'mode:system' })).toBeTruthy();
  });
});
