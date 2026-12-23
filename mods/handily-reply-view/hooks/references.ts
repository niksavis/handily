export type Definition = { address: string; at: number }

export type Definitions = ReadonlyMap<string, Definition>

export type ReferenceLook = 'words' | 'link'

const DEFINITION =
  /^[\s>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+[\s>]*)*\[([^^\]][^\]]*)\]:[ \t]*<?([^\s<>]+)>?(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*$/
const CODE_ESCAPE_OR_REFERENCE =
  /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|\\[\s\S]|(?<![\p{L}\p{N}_\])])(!?)\[((?:[^[\]\\`]|\\.|`[^`\n]*`)+)\](?:\[([^[\]\n]*)\](?!\()|(?![([:]))/gu
const PLAIN_ADDRESS = /^[^()\\`]+$/
const LETTER = /\p{L}/u

function nameOf(label: string): string {
  return label.trim().replaceAll(/\s+/g, ' ').toLowerCase()
}

export function definedAddress(line: string): string | null {
  return DEFINITION.exec(line)?.[2] ?? null
}

export function definitionsOf(lines: readonly string[]): Definitions {
  const found = new Map<string, Definition>()
  for (const [at, line] of lines.entries()) {
    const [, label, address] = DEFINITION.exec(line) ?? []
    if (label === undefined || address === undefined) continue
    const name = nameOf(label)
    if (!found.has(name)) found.set(name, { address, at })
  }
  return found
}

function linkTo(words: string, address: string): string {
  return `[${words}](${PLAIN_ADDRESS.test(address) ? address : `<${address}>`})`
}

function resolvedOnce(
  text: string,
  start: number,
  definitions: Definitions,
  look: ReferenceLook,
): string {
  return text.replace(
    CODE_ESCAPE_OR_REFERENCE,
    (
      found: string,
      _ticks: string | undefined,
      picture: string | undefined,
      words: string | undefined,
      label: string | undefined,
      offset: number,
    ) => {
      if (words === undefined) return found
      if (picture === '!' && text[offset - 1] === '[' && label !== undefined) return words
      const definition = definitions.get(
        nameOf(label === undefined || label === '' ? words : label),
      )
      const isKnown = definition !== undefined && definition.at < start
      if (definition !== undefined && (isKnown || (look === 'link' && label !== undefined))) {
        return linkTo(words, definition.address)
      }
      if (label === undefined || !LETTER.test(words)) return found
      const isIndex = words.length === 1 && label.length === 1
      return isIndex ? found : words
    },
  )
}

export function resolvedReferences(
  lines: readonly string[],
  start: number,
  definitions: Definitions,
  look: ReferenceLook,
): string[] {
  const text = lines.join('\n')
  if (!text.includes('[')) return [...lines]
  const once = resolvedOnce(text, start, definitions, look)
  return resolvedOnce(once, start, definitions, look).split('\n')
}
