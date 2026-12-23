import { today } from '@oevpets/core';
import { useExportData } from '@oevpets/data';
import { File, Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { Button, SettingsCard, Text } from 'oev-design-system/native';
import { Share } from 'react-native';

import { ErrorText } from './ErrorText';

/** Taking everything along, and leaving. */
export function DataSettings() {
  const router = useRouter();
  const data = useExportData();
  const share = async () => {
    const json = await data.mutateAsync();
    const file = new File(Paths.cache, `oevpets-${today()}.json`);
    file.write(json);
    await Share.share({ url: file.uri });
  };
  return (
    <SettingsCard title="Your data" icon="externaldrive.fill">
      <Text variant="caption" color="textMuted">
        One file with everything in your households, for other programs to read. Photos are not in it.
      </Text>
      {/* What went wrong shows below. */}
      <Button variant="soft" icon="square.and.arrow.up" label="Export my data" loading={data.isPending} onPress={() => void share().catch(() => {})} />
      <ErrorText>{data.error?.message}</ErrorText>
      <Button variant="danger" label="Delete account" onPress={() => router.push('/delete-account')} />
    </SettingsCard>
  );
}
