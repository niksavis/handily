const WIDE = /[\u0100-\uffff]/g

export function escapedSign(unit) {
  return `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`
}

function readsEscapes(sourceCode, at) {
  if (sourceCode.text[at - 1] === '\\') return false
  const node = sourceCode.getNodeByRangeIndex(at)
  if (node?.type === 'Literal') return node.parent.type !== 'JSXAttribute'
  if (node?.type !== 'TemplateElement') return false
  return node.parent.parent.type !== 'TaggedTemplateExpression'
}

export const plainSigns = {
  meta: {
    type: 'problem',
    fixable: 'code',
    schema: [],
    messages: {
      wide: 'Write this sign as {{escape}} in a string. One sign above U+00FF makes the engine hold the whole file with two bytes for each character.',
    },
  },
  create(context) {
    const { sourceCode } = context
    return {
      Program() {
        for (const match of sourceCode.text.matchAll(WIDE)) {
          const at = match.index
          const escape = escapedSign(match[0])
          context.report({
            loc: {
              start: sourceCode.getLocFromIndex(at),
              end: sourceCode.getLocFromIndex(at + 1),
            },
            messageId: 'wide',
            data: { escape },
            fix: readsEscapes(sourceCode, at)
              ? (fixer) => fixer.replaceTextRange([at, at + 1], escape)
              : null,
          })
        }
      },
    }
  },
}
