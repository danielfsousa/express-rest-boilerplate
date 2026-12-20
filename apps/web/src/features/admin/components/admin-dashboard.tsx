import {
  Banner,
  Button,
  Card,
  EmptyState,
  Heading,
  HStack,
  Spinner,
  Text,
  VStack,
} from '@starter/ui';
import type { AdminStoreSummary, AdminUserSummary } from '@starter/contracts';
import { useState } from 'react';
import { formatCurrency } from '#/lib/format.ts';
import { captureWebException, getErrorMessage } from '#/lib/sentry.ts';
import {
  useAdminOverview,
  useImpersonateUser,
  useUpdateAdminStorePlan,
  useUpdateAdminUser,
} from '../hooks/use-admin.ts';

export interface AdminDashboardProps {
  onImpersonated?: ((userId: string) => void) | undefined;
}

export function AdminDashboard({ onImpersonated }: AdminDashboardProps) {
  const { data: overview, isLoading, error, refetch } = useAdminOverview();
  const updateStorePlan = useUpdateAdminStorePlan();
  const updateUser = useUpdateAdminUser();
  const impersonateUser = useImpersonateUser();
  const [impersonatedBanner, setImpersonatedBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return <Spinner />;
  }

  if (error || !overview) {
    return (
      <Banner
        status="error"
        title="Unable to load SaaS admin overview"
        description={error?.message ?? 'Ensure your account has the platform admin role.'}
      >
        <Button
          label="Retry"
          variant="secondary"
          size="sm"
          onClick={() => {
            void refetch();
          }}
        />
      </Banner>
    );
  }

  async function handleTogglePlan(store: AdminStoreSummary) {
    setActionError(null);
    const nextPlan = store.plan === 'pro' ? 'free' : 'pro';
    try {
      await updateStorePlan.mutateAsync({
        storeSlug: store.slug,
        input: { plan: nextPlan, status: 'active' },
      });
    } catch (mutationError: unknown) {
      captureWebException(mutationError, { source: 'AdminDashboard', action: 'togglePlan' });
      setActionError(getErrorMessage(mutationError, 'Could not update store plan.'));
    }
  }

  async function handleToggleBan(targetUser: AdminUserSummary) {
    setActionError(null);
    const nextBanned = !targetUser.banned;
    try {
      await updateUser.mutateAsync({
        userId: targetUser.id,
        input: {
          banned: nextBanned,
          banReason: nextBanned ? 'Suspended by platform administrator' : null,
        },
      });
    } catch (mutationError: unknown) {
      captureWebException(mutationError, { source: 'AdminDashboard', action: 'toggleBan' });
      setActionError(getErrorMessage(mutationError, 'Could not update user status.'));
    }
  }

  async function handleToggleRole(targetUser: AdminUserSummary) {
    setActionError(null);
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      await updateUser.mutateAsync({
        userId: targetUser.id,
        input: { role: nextRole },
      });
    } catch (mutationError: unknown) {
      captureWebException(mutationError, { source: 'AdminDashboard', action: 'toggleRole' });
      setActionError(getErrorMessage(mutationError, 'Could not update user role.'));
    }
  }

  async function handleImpersonate(targetUser: AdminUserSummary) {
    setActionError(null);
    try {
      await impersonateUser.mutateAsync(targetUser.id);
      setImpersonatedBanner(`Now impersonating ${targetUser.email}`);
      onImpersonated?.(targetUser.id);
    } catch (mutationError: unknown) {
      captureWebException(mutationError, { source: 'AdminDashboard', action: 'impersonate' });
      setActionError(getErrorMessage(mutationError, 'Could not start impersonation session.'));
    }
  }

  return (
    <VStack gap={6}>
      <HStack gap={4} wrap="wrap">
        <Card>
          <VStack gap={1}>
            <Text>Total stores</Text>
            <Heading level={3}>{String(overview.totalStores)}</Heading>
          </VStack>
        </Card>
        <Card>
          <VStack gap={1}>
            <Text>Active Pro stores</Text>
            <Heading level={3}>{String(overview.activeProStores)}</Heading>
          </VStack>
        </Card>
        <Card>
          <VStack gap={1}>
            <Text>Total users</Text>
            <Heading level={3}>{String(overview.totalUsers)}</Heading>
          </VStack>
        </Card>
        <Card>
          <VStack gap={1}>
            <Text>Platform GMV</Text>
            <Heading level={3}>{formatCurrency(overview.totalRevenueCents, 'USD')}</Heading>
          </VStack>
        </Card>
      </HStack>

      {actionError ? (
        <Banner status="error" title="Admin action failed" description={actionError} />
      ) : null}

      {impersonatedBanner ? (
        <Banner status="info" title="Impersonation active" description={impersonatedBanner} />
      ) : null}

      <Card>
        <VStack gap={4}>
          <Heading level={3}>Tenant stores and billing</Heading>
          {overview.stores.length === 0 ? (
            <EmptyState
              title="No tenant stores yet"
              description="Stores created by merchants will appear here with billing and order metrics."
              isCompact
            />
          ) : null}
          {overview.stores.map((store) => (
            <HStack key={store.id} justify="between" align="center" gap={4}>
              <VStack gap={1}>
                <HStack gap={2} align="center">
                  <Heading level={4}>{store.name}</Heading>
                  <Text color="secondary">({store.slug})</Text>
                  <Text weight="semibold">{store.plan === 'pro' ? 'Pro' : 'Free'}</Text>
                </HStack>
                <Text>
                  {String(store.publishedBookCount)} published books, {String(store.orderCount)}{' '}
                  orders, {formatCurrency(store.revenueCents, 'USD')} revenue
                </Text>
              </VStack>
              <HStack gap={2} align="center">
                <Button
                  label={store.plan === 'pro' ? 'Downgrade to Free' : 'Grant Pro'}
                  variant={store.plan === 'pro' ? 'secondary' : 'primary'}
                  size="sm"
                  isLoading={updateStorePlan.isPending}
                  onClick={() => {
                    void handleTogglePlan(store);
                  }}
                />
              </HStack>
            </HStack>
          ))}
        </VStack>
      </Card>

      <Card>
        <VStack gap={4}>
          <Heading level={3}>Users and impersonation</Heading>
          {overview.users.length === 0 ? (
            <EmptyState
              title="No users registered yet"
              description="Registered accounts will appear here for role management and support impersonation."
              isCompact
            />
          ) : null}
          {overview.users.map((targetUser) => (
            <HStack key={targetUser.id} justify="between" align="center" gap={4}>
              <VStack gap={1}>
                <HStack gap={2} align="center">
                  <Heading level={4}>{targetUser.name}</Heading>
                  <Text>{targetUser.email}</Text>
                  <Text color="secondary">({targetUser.role})</Text>
                  {targetUser.banned ? <Text color="secondary">Banned</Text> : null}
                </HStack>
                <Text>{String(targetUser.storeCount)} store memberships</Text>
              </VStack>
              <HStack gap={2} align="center">
                <Button
                  label={`Impersonate ${targetUser.name}`}
                  variant="secondary"
                  size="sm"
                  isDisabled={targetUser.banned}
                  isLoading={impersonateUser.isPending}
                  onClick={() => {
                    void handleImpersonate(targetUser);
                  }}
                />
                <Button
                  label={targetUser.role === 'admin' ? 'Demote to user' : 'Make admin'}
                  variant="ghost"
                  size="sm"
                  isLoading={updateUser.isPending}
                  onClick={() => {
                    void handleToggleRole(targetUser);
                  }}
                />
                <Button
                  label={targetUser.banned ? 'Unban user' : 'Ban user'}
                  variant="ghost"
                  size="sm"
                  isLoading={updateUser.isPending}
                  onClick={() => {
                    void handleToggleBan(targetUser);
                  }}
                />
              </HStack>
            </HStack>
          ))}
        </VStack>
      </Card>
    </VStack>
  );
}
