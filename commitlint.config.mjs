export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // The part that changed. Optional, for changes that touch all of them.
    'scope-enum': [2, 'always', ['mobile', 'web', 'core', 'data', 'db', 'deps', 'release']],
  },
};
