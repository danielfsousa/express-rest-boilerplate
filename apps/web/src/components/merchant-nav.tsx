import { Button, HStack } from '@starter/ui';
import { Link } from '@tanstack/react-router';

export type MerchantSection = 'settings' | 'books' | 'orders' | 'billing' | 'exports';

export interface MerchantNavProps {
  storeSlug: string;
  active: MerchantSection;
}

export function MerchantNav({ storeSlug, active }: MerchantNavProps) {
  return (
    <HStack gap={2} wrap="wrap">
      <Link to="/dashboard/$storeSlug" params={{ storeSlug }}>
        <Button
          label="Store Settings"
          variant={active === 'settings' ? 'primary' : 'secondary'}
          size="sm"
        />
      </Link>
      <Link to="/dashboard/$storeSlug/books" params={{ storeSlug }}>
        <Button
          label="Manage Books"
          variant={active === 'books' ? 'primary' : 'secondary'}
          size="sm"
        />
      </Link>
      <Link to="/dashboard/$storeSlug/orders" params={{ storeSlug }}>
        <Button
          label="Manage Orders"
          variant={active === 'orders' ? 'primary' : 'secondary'}
          size="sm"
        />
      </Link>
      <Link to="/dashboard/$storeSlug/billing" params={{ storeSlug }}>
        <Button
          label="Billing"
          variant={active === 'billing' ? 'primary' : 'secondary'}
          size="sm"
        />
      </Link>
      <Link to="/dashboard/$storeSlug/exports" params={{ storeSlug }}>
        <Button
          label="Exports"
          variant={active === 'exports' ? 'primary' : 'secondary'}
          size="sm"
        />
      </Link>
      <Link to="/s/$storeSlug" params={{ storeSlug }}>
        <Button label="View Storefront" variant="ghost" size="sm" />
      </Link>
    </HStack>
  );
}
