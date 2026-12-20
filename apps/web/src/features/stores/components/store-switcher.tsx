import { Button, HStack, Text } from '@starter/ui';
import { Link } from '@tanstack/react-router';
import { useSession } from '#/features/auth/index.ts';
import { useStores } from '../hooks/use-stores.ts';

export function StoreSwitcher({ activeSlug }: { activeSlug?: string }) {
  const { data: session } = useSession();
  const { data } = useStores({ enabled: Boolean(session?.user) });

  if (!data || data.stores.length === 0) {
    return null;
  }

  return (
    <HStack gap={1} align="center">
      <Text color="secondary">Stores:</Text>
      {data.stores.map((store) => (
        <Link key={store.id} to="/dashboard/$storeSlug" params={{ storeSlug: store.slug }}>
          <Button
            label={store.name}
            variant={store.slug === activeSlug ? 'primary' : 'ghost'}
            size="sm"
          />
        </Link>
      ))}
    </HStack>
  );
}
