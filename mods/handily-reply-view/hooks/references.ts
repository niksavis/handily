export type Definition = { address: string; at: number }

export type Definitions = ReadonlyMap<string, Definition>

const DEFINITION =
  /^ {0,3}(?:(?:>|(?:[-*+]|\d{1,9}[.)])[ \t]) {0,3})*\[([^\]]+)\]:[ \t]*<?([^\s<>]+)>?(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*$/
const LABEL_AT_START =
  /^( {0,3}(?:(?:>|(?:[-*+]|\d{1,9}[.)])[ \t]) {0,3})*)(?=\[(?:\\.|[^\]\\])+\]:)/
const NESTED_LABEL_AT_START = /^((?:\s|>|(?:[-*+]|\d{1,9}[.)])[ \t])*)(?=\[(?:\\.|[^\]\\])+\]:)/
const CODE_ESCAPE_OR_REFERENCE =
  /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|\\[\s\S]|(?<![\p{L}\p{N}_\])])(!?)\[((?:[^[\]\\`]|\\.|`[^`\n]*`)+)\](?:\[([^[\]\n]*)\](?!\()|(?![([:]))/gu
const PLAIN_ADDRESS = /^[^()\\`]+$/

function nameOf(label: string): string {
  return label.trim().replaceAll(/\s+/g, ' ').toLowerCase()
}

export function isDefinition(line: string): boolean {
  return DEFINITION.test(line)
}

export function withShownDefinitions(lines: readonly string[], isNested: boolean): string {
  const label = isNested ? NESTED_LABEL_AT_START : LABEL_AT_START
  return lines.map((line) => line.replace(label, (before) => `${before}\\`)).join('\n')
}

export function definitionsOf(lines: readonly string[], linksAhead = false): Definitions {
  const found = new Map<string, Definition>()
  for (const [at, line] of lines.entries()) {
    const [, label, address] = DEFINITION.exec(line) ?? []
    if (label === undefined || address === undefined) continue
    const name = nameOf(label)
    if (!found.has(name)) found.set(name, { address, at: linksAhead ? -1 : at })
  }
  return found
}

function linkTo(words: string, address: string): string {
  return `[${words}](${PLAIN_ADDRESS.test(address) ? address : `<${address}>`})`
}

function resolvedOnce(text: string, start: number, definitions: Definitions): string {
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
      const name = nameOf(label === undefined || label === '' ? words : label)
      const definition = definitions.get(name)
      if (definition === undefined || definition.at >= start) return found
      const isInside = picture === '!' && text[offset - 1] === '[' && label !== undefined
      return isInside ? words : linkTo(words, definition.address)
    },
  )
}

export function resolvedReferences(
  lines: readonly string[],
  start: number,
  definitions: Definitions,
): string[] {
  const text = lines.join('\n')
  if (!text.includes('[')) return [...lines]
  const once = resolvedOnce(text, start, definitions)
  return resolvedOnce(once, start, definitions).split('\n')
}
