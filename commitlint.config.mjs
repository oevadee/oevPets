export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Long lines in the body are fine: links and trailers don't wrap.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    // The part that changed. Optional, for changes that touch all of them.
    'scope-enum': [2, 'always', ['mobile', 'web', 'core', 'data', 'db', 'deps', 'release']],
  },
};
