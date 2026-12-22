const { configure } = require('@testing-library/react-native');

// The first test in a file also loads the whole screen. On a busy machine that takes longer than
// the one second that a lookup waits by default. A lookup that finds its element never waits.
configure({ asyncUtilTimeout: 10_000 });
