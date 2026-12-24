import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { Row, Rows } from './Rows';

test('a hairline goes between rows, and not above the first', async () => {
  await render(<ThemeProvider><Rows>{null}{['a', 'b', 'c'].map((name) => <Row key={name} title={name} />)}</Rows></ThemeProvider>);
  const lines = JSON.stringify(screen.toJSON()).match(/"borderTopWidth":[\d.]+/g);
  expect(lines).toEqual(Array(2).fill(`"borderTopWidth":${StyleSheet.hairlineWidth}`));
});

test('a row says its details, and opens', async () => {
  const open = jest.fn();
  await render(<ThemeProvider><Row title="Rex" lines={['45 min · 2 km', false, '']} onPress={open} /></ThemeProvider>);
  await fireEvent.press(screen.getByRole('button', { name: 'Rex, 45 min · 2 km' }));
  expect(open).toHaveBeenCalled();
});
