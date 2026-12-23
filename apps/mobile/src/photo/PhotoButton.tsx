import { Button, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';

import { choosePhoto, type ChosenPhoto } from './choosePhoto';

/** Lets somebody pick the picture of a pet or a thing. */
export function PhotoButton({ has, saving, problem, onChoose }: {
  has: boolean;
  saving: boolean;
  problem: string | undefined;
  onChoose: (photo: ChosenPhoto) => void;
}) {
  const [unreadable, setUnreadable] = useState(false);

  async function choose() {
    setUnreadable(false);
    try {
      const photo = await choosePhoto();
      if (photo) onChoose(photo);
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <View style={styles.photo}>
      <Button variant="soft" label={has ? 'Change photo' : 'Add photo'} loading={saving} onPress={() => void choose()} />
      <ErrorText>{unreadable ? 'This picture cannot be opened. Try another one.' : problem}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({ photo: { flexShrink: 1, gap: spacing.xs } });
