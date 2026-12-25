import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Button, ThemeProvider } from 'oev-design-system/native';
import { useModalOptions } from 'oev-design-system/navigation';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ModalScreen, useLeave, useUnsaved } from './ModalScreen';

// The real navigation, as it is what stops a modal from closing.

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
let save: () => void;

function Form() {
  const [pets, setPets] = useState(['a', 'b']);
  const leave = useLeave();
  save = () => leave(router.back);
  useUnsaved({ name: 'Rex', pets });
  return (
    <>
      <Button label="Turn around" onPress={() => setPets(['b', 'a'])} />
      <Button label="Add" onPress={() => setPets([...pets, 'c'])} />
    </>
  );
}
function Root() {
  const modal = useModalOptions();
  return <ThemeProvider><Stack><Stack.Screen name="form" options={modal('Edit')} /></Stack></ThemeProvider>;
}
const routes = { _layout: Root, index: () => null, list: () => null, form: () => <ModalScreen><Form /></ModalScreen> };

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const discard = () => act(async () => alert.mock.lastCall![2]!.find(({ text }) => text === 'Discard')!.onPress!());

beforeEach(async () => {
  jest.clearAllMocks();
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => router.push('/list'));
  await act(async () => router.push('/form'));
});

test('a form that was not changed closes without a question, also when only the order is another', async () => {
  await press('Turn around');
  await press('Cancel');
  expect(alert).not.toHaveBeenCalled();
  expect(screen).toHavePathname('/list');
});

test('a changed form asks before it closes', async () => {
  await press('Add');
  await press('Cancel');
  expect(alert).toHaveBeenCalledWith('Discard your changes?', expect.any(String), expect.any(Array));
  expect(screen).toHavePathname('/form');
  await discard();
  expect(screen).toHavePathname('/list');
});

test('a saved form closes without a question', async () => {
  await press('Add');
  await act(async () => save());
  expect(alert).not.toHaveBeenCalled();
  expect(screen).toHavePathname('/list');
});

test('an answer after saving closed the form does not close another screen', async () => {
  await press('Add');
  await press('Cancel');
  await act(async () => save());
  expect(screen).toHavePathname('/list');
  await discard();
  expect(screen).toHavePathname('/list');
});
