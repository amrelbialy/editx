const shared = require("../image-editor/playwright-ct.config.js");

module.exports = {
  ...shared,
  testDir: "./tests",
  snapshotDir: "./tests/snapshots",
  outputDir: "./test-results",
  use: {
    ...shared.use,
    ctPort: 3101,
  },
};
