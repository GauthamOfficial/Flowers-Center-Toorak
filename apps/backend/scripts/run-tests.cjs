const { spawnSync } = require("node:child_process")

const [testType, ...args] = process.argv.slice(2)
const result = spawnSync(
  process.execPath,
  ["--experimental-vm-modules", require.resolve("jest/bin/jest"), "--runInBand", ...args],
  { env: { ...process.env, TEST_TYPE: testType }, stdio: "inherit" }
)

if (result.error) {
  throw result.error
}
process.exitCode = result.status ?? 1
