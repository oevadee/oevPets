import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';

import SignInScreen from '@/app/sign-in';
import WelcomeScreen from '@/app/welcome';
import { account } from '@/session/client';

const mockReload = jest.fn();
jest.mock('@/session/SessionProvider', () => ({ useSession: () => ({ reload: mockReload }) }));
jest.mock('@/session/client', () => ({
  account: { signIn: jest.fn(), signUp: jest.fn(), forgot: jest.fn(), knownProfile: jest.fn(), saveProfile: jest.fn() },
}));

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => jest.resetAllMocks());

describe('signing in', () => {
  beforeEach(async () => {
    await render(<ThemeProvider><SignInScreen /></ThemeProvider>);
  });

  test('typing mistakes are shown before anything is sent', async () => {
    await type('Email', 'ana');
    await press('Sign in');
    expect(screen.getByText('That email address does not look right.')).toBeTruthy();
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
    expect(account.signIn).toHaveBeenCalledWith('ana@example.com', 'nope');
  });

  test('makes an account, and says when a link in an email comes first', async () => {
    jest.mocked(account.signUp).mockResolvedValue('confirm');
    await press('Create an account');
    await type('Email', 'ana@example.com');
    await type('Password', 'long enough');
    await press('Create account');
    expect(await screen.findByText(/^Almost there\./)).toBeTruthy();
    expect(account.signUp).toHaveBeenCalledWith('ana@example.com', 'long enough');
  });

  test('sends a link for a forgotten password', async () => {
    jest.mocked(account.forgot).mockResolvedValue('sent');
    await type('Email', 'ana@example.com');
    await press('Forgot password?');
    expect(await screen.findByText(/a link is on its way/)).toBeTruthy();
    expect(account.forgot).toHaveBeenCalledWith('ana@example.com');
  });

  test('is the first screen, so there is nothing to go back to or to skip', () => {
    expect(screen.getByText('Welcome to oevPets')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
  });
});

describe('somebody new', () => {
  const show = () => render(<ThemeProvider><WelcomeScreen /></ThemeProvider>);

  test('starts with the name from another app, and goes on once the profile is loaded', async () => {
    jest.mocked(account.knownProfile).mockResolvedValue({ name: 'Ana', username: null });
    jest.mocked(account.saveProfile).mockResolvedValue('ok');
    mockReload.mockResolvedValue(true);
    await show();
    expect(await screen.findByDisplayValue('Ana')).toBeTruthy();
    await type('Username', '@Ana.K');
    await press('Continue');
    await waitFor(() => expect(mockReload).toHaveBeenCalled());
    expect(account.saveProfile).toHaveBeenCalledWith('ana.k', 'Ana');
  });

  test('gets no empty form when their name cannot be loaded, as it could rename them in every app', async () => {
    jest.mocked(account.knownProfile).mockRejectedValueOnce(new Error('Could not load your profile.'));
    await show();
    expect(await screen.findByText('Could not load your profile.')).toBeTruthy();
    expect(screen.queryByLabelText('Username')).toBeNull();
    jest.mocked(account.knownProfile).mockResolvedValue({ name: 'Ana', username: 'ana' });
    await press('Try again');
    expect(await screen.findByDisplayValue('ana')).toBeTruthy();
    expect(account.saveProfile).not.toHaveBeenCalled();
  });

  test('is told when the username is taken, and when the profile could not be loaded', async () => {
    jest.mocked(account.knownProfile).mockResolvedValue({ name: null, username: null });
    jest.mocked(account.saveProfile).mockResolvedValue('taken');
    await show();
    await screen.findByLabelText('Name');
    await type('Name', 'Ana');
    await type('Username', 'ana');
    await press('Continue');
    expect(await screen.findByText('Somebody already has this username.')).toBeTruthy();
    expect(mockReload).not.toHaveBeenCalled();

    jest.mocked(account.saveProfile).mockResolvedValue('ok');
    mockReload.mockResolvedValue(false);
    await press('Continue');
    expect(await screen.findByText(/^No connection\./)).toBeTruthy();
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
  });
});
