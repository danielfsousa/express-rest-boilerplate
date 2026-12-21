import type { ReactNode } from 'react';
import { HStack } from './primitives/h-stack.tsx';
import { Heading } from './primitives/heading.tsx';
import { Text } from './primitives/text.tsx';
import { VStack } from './primitives/v-stack.tsx';

export interface PageShellProps {
  banner?: ReactNode;
  title?: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** Standard page frame with optional top banner, header bar, and vertical stack. */
export function PageShell({ banner, title, subtitle, actions, children }: PageShellProps) {
  const hasHeader = Boolean(title || subtitle || actions);

  return (
    <VStack gap={6} padding={6} className="mx-auto w-full max-w-6xl">
      {banner}
      {hasHeader ? (
        <header>
          <HStack justify="between" align="center" gap={4} wrap="wrap">
            <VStack gap={1}>
              {typeof title === 'string' ? <Heading level={2}>{title}</Heading> : title}
              {subtitle ? <Text color="secondary">{subtitle}</Text> : null}
            </VStack>
            {actions ? (
              <HStack align="center" gap={2} wrap="wrap">
                {actions}
              </HStack>
            ) : null}
          </HStack>
        </header>
      ) : null}
      <main>
        <VStack gap={6}>{children}</VStack>
      </main>
    </VStack>
  );
}
