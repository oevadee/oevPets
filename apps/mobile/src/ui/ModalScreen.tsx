import { Screen, spacing } from 'oev-design-system/native';
import { useConfirmDiscard } from 'oev-design-system/navigation';
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

const Modal = createContext({
  setChanged: (_: boolean) => {},
  leave: (close: () => void) => close(),
});

/** The root of every modal. Closing it asks first while a form in it has changes: see `useUnsaved`. */
export function ModalScreen({ children }: { children: ReactNode }) {
  const [isChanged, setChanged] = useState(false);
  const leave = useConfirmDiscard(isChanged);
  return (
    <Screen scroll style={styles.screen}>
      <Modal value={{ setChanged, leave }}>{children}</Modal>
    </Screen>
  );
}

/** Closes the modal without a question, once its form is saved or its subject deleted: `leave(() => router.back())`. */
export const useLeave = () => useContext(Modal).leave;

/** The order in a list does not count: choosing somebody again puts them last. */
const asText = (form: unknown) =>
  JSON.stringify(form, (_, value) => (Array.isArray(value) ? value.map((one) => JSON.stringify(one)).sort() : value));

/** For the form in a modal: it has changes when it is not what it was at the start. */
export function useUnsaved(form: unknown) {
  const { setChanged } = useContext(Modal);
  const [start] = useState(() => asText(form));
  const isChanged = asText(form) !== start;
  useLayoutEffect(() => {
    setChanged(isChanged);
    return () => setChanged(false);
  }, [isChanged, setChanged]);
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
