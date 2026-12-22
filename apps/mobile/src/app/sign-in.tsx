import { checkEmail, checkPassword, MIN_PASSWORD, signInMessages, signUpMessages } from '@oevpets/core';
import { Button, Screen, Segmented, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { account } from '@/session/client';
import { Field } from '@/ui/Field';

type Mode = 'in' | 'up';
type Errors = { email?: string | null; password?: string | null; form?: string | null };

export default function SignInScreen() {
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function submit() {
    const found: Errors = {
      email: checkEmail(email),
      // An old password may be shorter than the rule of today.
      password: mode === 'up' ? checkPassword(password) : password ? null : 'Enter your password.',
    };
    setErrors(found);
    if (found.email || found.password) return;
    setLoading(true);
    let message: string | null = null;
    if (mode === 'in') {
      const result = await account.signIn(email, password);
      if (result !== 'ok') message = signInMessages[result];
    } else {
      const result = await account.signUp(email, password);
      if (result !== 'ok') message = signUpMessages[result];
    }
    // After 'ok' the session changes, and the layout shows the next screen.
    setErrors({ form: message });
    setLoading(false);
  }

  return (
    <Screen scroll style={styles.screen}>
      <Text variant="title">oevPets</Text>
      <Text color="textMuted">Food, walks, meds, toys and gear for your pets.</Text>
      <Segmented
        label="Sign in or create an account"
        value={mode}
        onChange={(next) => {
          setMode(next);
          setErrors({});
        }}
        options={[
          { value: 'in', label: 'Sign in' },
          { value: 'up', label: 'Create account' },
        ]}
      />
      <Field
        label="Email"
        keyboardType="email-address"
        textContentType="username"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
      />
      <Field
        label="Password"
        secureTextEntry
        textContentType={mode === 'up' ? 'newPassword' : 'password'}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
        note={mode === 'up' ? `At least ${MIN_PASSWORD} characters.` : null}
        error={errors.password}
      />
      {errors.form ? <Text variant="caption" color="danger" accessibilityRole="alert">{errors.form}</Text> : null}
      <Button large label={mode === 'up' ? 'Create account' : 'Sign in'} loading={loading} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
