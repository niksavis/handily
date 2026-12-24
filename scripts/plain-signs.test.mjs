import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ESLint, Linter } from 'eslint'
import { plainSigns } from './plain-signs.mjs'

const linter = new Linter()
const config = {
  plugins: { handily: { rules: { 'plain-signs': plainSigns } } },
  rules: { 'handily/plain-signs': 'error' },
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
}

function fixed(code) {
  return linter.verifyAndFix(code, config)
}

function valueOf(code) {
  return new Function(`return ${code}`)()
}

test('a sign above U+00FF in a string, a template or a pattern becomes an escape of the same value', () => {
  for (const code of ["'\u2713 done'", '`\u2502 ${1} \u2502`', "'\u{1f600}'"]) {
    const result = fixed(code)
    assert.equal(result.messages.length, 0)
    assert.match(result.output, /^[\u0020-\u00ff]*$/)
    assert.equal(valueOf(result.output), valueOf(code))
  }
  const pattern = fixed('/^[\u2500-\u257f]$/')
  assert.equal(pattern.messages.length, 0)
  assert.ok(valueOf(pattern.output).test('\u2502'))
})

test('a sign where an escape means something else is reported and not changed', () => {
  for (const code of ["'\\\u2713'", 'String.raw`\u2713`', '<b>\u2713</b>', '<b c="\u2713" />']) {
    const result = fixed(code)
    assert.equal(result.output, code)
    assert.equal(result.messages.length, 1)
  }
})

test('a sign up to U+00FF passes', () => {
  assert.equal(fixed("'\u00b7 \u00d7'").messages.length, 0)
})

test('the rule holds for the code that the engine loads and not for a test', async () => {
  const eslint = new ESLint({ cwd: `${import.meta.dirname}/..` })
  const rules = async (path) => (await eslint.calculateConfigForFile(path)).rules
  const loaded = await rules('mods/handily-board/hooks/register.tsx')
  const tested = await rules('mods/handily-board/board.test.ts')
  assert.deepEqual(loaded['handily/plain-signs'], [2])
  assert.equal(tested['handily/plain-signs'], undefined)
})
