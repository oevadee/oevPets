import { keepSession } from './keepSession';

const REFRESH = 'http://localhost/auth/v1/token?grant_type=refresh_token';
const answer = (status: number, body: string) => keepSession(async () => new Response(body, { status }));

test('a clear no reaches auth-js, which signs out', async () => {
  const response = await answer(400, '{"error_code":"refresh_token_not_found"}')(REFRESH);
  expect(await response.json()).toEqual({ error_code: 'refresh_token_not_found' });
});

test.each([
  [429, '{"error_code":"over_request_rate_limit"}'],
  [540, ''],
  [403, '<html>Welcome to our wifi</html>'],
])('a refresh answered with %s counts as no connection', async (status, body) => {
  await expect(answer(status, body)(REFRESH)).rejects.toThrow(TypeError);
});

test('other requests keep their answer', async () => {
  expect((await answer(429, '')('http://localhost/rest/v1/profiles')).status).toBe(429);
});
