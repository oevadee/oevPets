import { useRouter } from 'expo-router';
import { Button, confirmDiscard, Screen, spacing } from 'oev-design-system/native';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

const SetHasCancel = createContext<(has: boolean) => void>(() => {});

/**
 * The root of every modal. They have no swipe to close, so it has a Close button for as long as there is no form
 * with a `CancelButton`: while loading, after a failure, or when there is nothing to fill in.
 */
export function ModalScreen({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [hasCancel, setHasCancel] = useState(false);
  return (
    <Screen scroll style={styles.screen}>
      <SetHasCancel value={setHasCancel}>{children}</SetHasCancel>
      {hasCancel ? null : <Button variant="quiet" label="Close" onPress={() => router.back()} />}
    </Screen>
  );
}

/** The order in a list does not count: choosing somebody again puts them last. */
const asText = (form: unknown) =>
  JSON.stringify(form, (_, value) => (Array.isArray(value) ? value.map((one) => JSON.stringify(one)).sort() : value));

/** Leaves a form. Asks first when `form` is not what it was at the start. */
export function CancelButton({ form }: { form: unknown }) {
  const router = useRouter();
  const [start] = useState(() => asText(form));
  const setHasCancel = useContext(SetHasCancel);
  const isOpen = useRef(true);
  useLayoutEffect(() => {
    setHasCancel(true);
    return () => setHasCancel(false);
  }, [setHasCancel]);
  useEffect(() => {
    isOpen.current = true;
    return () => void (isOpen.current = false);
  }, []);

  function leave() {
    if (asText(form) === start) return router.back();
    confirmDiscard('Discard your changes?', 'They have not been saved.', () => {
      // Saving may have closed the form behind the question.
      if (isOpen.current) router.back();
    }, 'Keep editing');
  }
  return <Button variant="quiet" label="Cancel" onPress={leave} />;
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
