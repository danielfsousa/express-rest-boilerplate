import {
  Badge,
  Button,
  HStack,
  SectionCard,
  Text,
  ToggleGroup,
  ToggleGroupItem,
  useTheme,
  VStack,
} from '@starter/ui';
import type { ThemeMode } from '@starter/ui';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { AppLayout } from '../components/app-layout.tsx';
import { useSession } from '../features/auth/index.ts';
import { authClient } from '../lib/auth-client.ts';

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
});

function isThemeMode(value: string): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

function SettingsPage() {
  const { data: session } = useSession();
  const { mode, setMode } = useTheme();
  const navigate = useNavigate();

  async function handleSignOut(): Promise<void> {
    await authClient.signOut();
    await navigate({ to: '/' });
  }

  return (
    <AppLayout>
      <VStack gap={6}>
        <SectionCard title="Account" description="Manage your authenticated profile and session.">
          {session?.user ? (
            <HStack justify="between" align="center" gap={4} wrap="wrap">
              <VStack gap={1}>
                <HStack gap={2} align="center">
                  <Text weight="semibold">{session.user.name}</Text>
                  <Badge label="Authenticated" variant="success" />
                </HStack>
                <Text color="secondary">{session.user.email}</Text>
              </VStack>
              <Button
                label="Sign out"
                variant="secondary"
                size="sm"
                onPress={() => {
                  void handleSignOut();
                }}
              />
            </HStack>
          ) : (
            <HStack justify="between" align="center" gap={4} wrap="wrap">
              <Text color="secondary">Sign in to view your account details and workspaces.</Text>
              <Link to="/auth/sign-in">
                <Button label="Sign in" variant="primary" size="sm" />
              </Link>
            </HStack>
          )}
        </SectionCard>

        <SectionCard
          title="Appearance"
          description="Switch between Starter Stone light, dark, or system color mode."
        >
          <ToggleGroup
            value={[mode]}
            onValueChange={(nextValues) => {
              const selected = nextValues[0];
              if (selected && isThemeMode(selected)) {
                setMode(selected);
              }
            }}
          >
            <ToggleGroupItem value="light">Light</ToggleGroupItem>
            <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
            <ToggleGroupItem value="system">System</ToggleGroupItem>
          </ToggleGroup>
        </SectionCard>
      </VStack>
    </AppLayout>
  );
}
