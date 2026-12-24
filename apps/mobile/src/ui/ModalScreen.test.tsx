import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import type { ReactNode } from 'react';
import { Alert, Text } from 'react-native';

import { CancelButton, ModalScreen } from './ModalScreen';

const mockRouter = { back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const modal = (children: ReactNode) => <ThemeProvider><ModalScreen>{children}</ModalScreen></ThemeProvider>;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const discard = () => alert.mock.lastCall![2]!.find(({ text }) => text === 'Discard')!.onPress!();

beforeEach(() => jest.clearAllMocks());

test('can be closed until there is a form with its own way out', async () => {
  await render(modal(<Text>Loading</Text>));
  await press('Close');
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  await screen.rerender(modal(<CancelButton form={{ name: '' }} />));
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  await screen.rerender(modal(<Text>Failed</Text>));
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
});

test('a form that was not changed closes without a question', async () => {
  await render(modal(<CancelButton form={{ name: 'Rex', pets: ['a', 'b'] }} />));
  await screen.rerender(modal(<CancelButton form={{ name: 'Rex', pets: ['b', 'a'] }} />));
  await press('Cancel');
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
});

test('a changed form asks before it closes', async () => {
  await render(modal(<CancelButton form={{ name: '' }} />));
  await screen.rerender(modal(<CancelButton form={{ name: 'Rex' }} />));
  await press('Cancel');
  expect(alert).toHaveBeenCalledWith('Discard your changes?', expect.any(String), expect.any(Array));
  expect(mockRouter.back).not.toHaveBeenCalled();
  discard();
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

test('an answer after saving closed the form does not close another screen', async () => {
  await render(modal(<CancelButton form="" />));
  await screen.rerender(modal(<CancelButton form="Rex" />));
  await press('Cancel');
  await screen.unmount();
  discard();
  expect(mockRouter.back).not.toHaveBeenCalled();
});
