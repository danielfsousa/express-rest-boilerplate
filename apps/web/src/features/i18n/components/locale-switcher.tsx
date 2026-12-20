import { Button, HStack } from '@starter/ui';
import { SUPPORTED_LOCALES } from '@starter/i18n';
import { useLocale } from '../locale-provider.tsx';

export function LocaleSwitcher() {
  const { locale, setLocale, enabled } = useLocale();

  if (!enabled) {
    return null;
  }

  return (
    <HStack gap={1} align="center">
      {SUPPORTED_LOCALES.map((candidate) => (
        <Button
          key={candidate}
          label={candidate}
          size="sm"
          variant={locale === candidate ? 'primary' : 'ghost'}
          onClick={() => {
            setLocale(candidate);
          }}
        />
      ))}
    </HStack>
  );
}
