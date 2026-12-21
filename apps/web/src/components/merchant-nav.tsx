import { Button, HStack } from '@starter/ui';
import { Link } from '@tanstack/react-router';

export type MerchantSection = 'settings' | 'books' | 'orders' | 'billing' | 'exports';

export interface MerchantNavProps {
  storeSlug: string;
  active: MerchantSection;
}

export function MerchantNav({ storeSlug, active }: MerchantNavProps) {
  return (
    <nav aria-label="Store navigation">
      <HStack gap={2} wrap="wrap">
        {MERCHANT_NAV_ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <Link
              key={item.id}
              to={item.to}
              params={{ storeSlug }}
              aria-current={isActive ? 'page' : undefined}
            >
              <Button label={item.label} variant={isActive ? 'primary' : 'secondary'} size="sm" />
            </Link>
          );
        })}
        <Link to="/s/$storeSlug" params={{ storeSlug }}>
          <Button label="View Storefront" variant="ghost" size="sm" />
        </Link>
      </HStack>
    </nav>
  );
}

interface MerchantNavItem {
  id: MerchantSection;
  label: string;
  to:
    | '/dashboard/$storeSlug'
    | '/dashboard/$storeSlug/books'
    | '/dashboard/$storeSlug/orders'
    | '/dashboard/$storeSlug/billing'
    | '/dashboard/$storeSlug/exports';
}

const MERCHANT_NAV_ITEMS: ReadonlyArray<MerchantNavItem> = [
  { id: 'settings', label: 'Store Settings', to: '/dashboard/$storeSlug' },
  { id: 'books', label: 'Manage Books', to: '/dashboard/$storeSlug/books' },
  { id: 'orders', label: 'Manage Orders', to: '/dashboard/$storeSlug/orders' },
  { id: 'billing', label: 'Billing', to: '/dashboard/$storeSlug/billing' },
  { id: 'exports', label: 'Exports', to: '/dashboard/$storeSlug/exports' },
];
