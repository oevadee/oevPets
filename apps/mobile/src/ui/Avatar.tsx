import type { Item, Pet } from '@oevpets/core';
import { usePhotoUrl } from '@oevpets/data';
import { Image } from 'expo-image';
import { Text } from 'oev-design-system/native';
import { accentThemes, type AccentTheme } from 'oev-design-system/tokens';
import { StyleSheet, View } from 'react-native';

/** The order of the web's `Avatar`, so that everybody has the same colour in both apps. */
const HUES: AccentTheme[] = ['tangerine', 'cyberAqua', 'hotPink', 'sunshine', 'cobalt', 'electricLime', 'ultraviolet'];
const INK = accentThemes.ultraviolet.dark.background;

export type AvatarProps = {
  name: string;
  /** Picks the colour behind the letter. An id that never changes. */
  seed: string;
  /** `key` names the picture on this phone, as its link changes every hour. */
  picture?: { url: string; key: string } | null;
  size?: number;
};

/** A picture, or the first letter on a colour. Decoration: write the name beside it. */
export function Avatar({ name, seed, picture, size = 40 }: AvatarProps) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (picture) {
    return <Image source={{ uri: picture.url, cacheKey: picture.key }} style={shape} contentFit="cover" transition={150} accessible={false} />;
  }
  const hue = HUES[[...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % HUES.length]!;
  return (
    <View accessibilityElementsHidden style={[shape, styles.letter, { backgroundColor: accentThemes[hue].dark.accent }]}>
      <Text allowFontScaling={false} style={[styles.bold, { color: INK, fontSize: size * 0.42, lineHeight: size * 0.55 }]}>
        {[...name][0]?.toUpperCase()}
      </Text>
    </View>
  );
}

export function Photo({ of, size }: { of: Pick<Pet | Item, 'id' | 'name' | 'photoPath'>; size: number }) {
  const url = usePhotoUrl(of.photoPath);
  return <Avatar name={of.name} seed={of.id} size={size} picture={url && of.photoPath ? { url, key: of.photoPath } : null} />;
}

const styles = StyleSheet.create({
  letter: { alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
});
