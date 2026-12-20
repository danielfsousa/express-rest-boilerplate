import type { ReactNode } from 'react';
import { HStack } from './primitives/h-stack.tsx';
import { Text } from './primitives/text.tsx';
import { VStack } from './primitives/v-stack.tsx';

export interface DataRowProps {
  title: string;
  subtitle?: string;
  status?: ReactNode;
  actions?: ReactNode;
}

/** Consistent horizontal row for catalog items, records, and entity lists. */
export function DataRow({ title, subtitle, status, actions }: DataRowProps) {
  return (
    <HStack
      justify="between"
      align="center"
      gap={4}
      wrap="wrap"
      className="rounded-element border border-border-hairline bg-surface px-4 py-3"
    >
      <VStack gap={1}>
        <HStack align="center" gap={2}>
          <Text weight="semibold">{title}</Text>
          {status}
        </HStack>
        {subtitle ? <Text color="secondary">{subtitle}</Text> : null}
      </VStack>
      {actions ? (
        <HStack gap={2} align="center">
          {actions}
        </HStack>
      ) : null}
    </HStack>
  );
}
