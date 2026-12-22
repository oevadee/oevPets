import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';

import SignInScreen from '@/app/sign-in';
import { account } from '@/session/client';

jest.mock('@/session/client', () => ({ account: { signIn: jest.fn(), signUp: jest.fn() } }));

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(async () => {
  jest.mocked(account.signIn).mockReset();
  await render(<ThemeProvider><SignInScreen /></ThemeProvider>);
});

test('typing mistakes are shown before anything is sent', async () => {
  await type('Email', 'ana');
  await press('Sign in');
  expect(screen.getByText(/Enter an email address/)).toBeTruthy();
  expect(screen.getByText('Enter your password.')).toBeTruthy();
  expect(account.signIn).not.toHaveBeenCalled();
});

test('says when the password is wrong, and can be tried again', async () => {
  jest.mocked(account.signIn).mockResolvedValue('wrong-password');
  await type('Email', 'ana@example.com');
  await type('Password', 'nope');
  await press('Sign in');
  await waitFor(() => expect(screen.getByText('The email or password is not right.')).toBeTruthy());
  jest.mocked(account.signIn).mockResolvedValue('ok');
  await press('Sign in');
  await waitFor(() => expect(screen.queryByText('The email or password is not right.')).toBeNull());
  expect(account.signIn).toHaveBeenCalledTimes(2);
});
