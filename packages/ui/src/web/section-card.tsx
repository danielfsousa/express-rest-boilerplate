import type { ReactNode } from 'react';
import { Card } from './primitives/card.tsx';
import { Divider } from './primitives/divider.tsx';
import { HStack } from './primitives/h-stack.tsx';
import { Heading } from './primitives/heading.tsx';
import { Text } from './primitives/text.tsx';
import { VStack } from './primitives/v-stack.tsx';

export interface SectionCardProps {
  title?: string;
  description?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

/** Bordered surface card with an optional section header and divider. */
export function SectionCard({ title, description, headerActions, children }: SectionCardProps) {
  const hasHeader = Boolean(title || description || headerActions);

  return (
    <Card>
      <VStack gap={4}>
        {hasHeader ? (
          <>
            <HStack justify="between" align="center" gap={4} wrap="wrap">
              <VStack gap={1}>
                {title ? <Heading level={3}>{title}</Heading> : null}
                {description ? <Text color="secondary">{description}</Text> : null}
              </VStack>
              {headerActions ? (
                <HStack align="center" gap={2}>
                  {headerActions}
                </HStack>
              ) : null}
            </HStack>
            <Divider />
          </>
        ) : null}
        {children}
      </VStack>
    </Card>
  );
}
