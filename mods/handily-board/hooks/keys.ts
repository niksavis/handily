export type KeyLine = readonly [keys: string, effect: string]

export const KEYS_HOTKEY = 'h'
export const UNFOCUSED_KEYS = `keys: ctrl+x tab, then ${KEYS_HOTKEY}`

export const BOARD_PANE_KEYS: readonly KeyLine[] = [
  ['ctrl+x tab', 'gives the keyboard to the board pane, then to the next pane'],
  ['Tab, Shift+Tab', 'moves the focus to the next or the previous button'],
  ['Enter', 'presses the button that has the focus'],
  ['Esc', 'gives the keyboard back to the prompt; the board stays open'],
  ['f, s, o', 'shows or hides the last 5 checks of the file, shell or other family'],
  ['1 to 5', 'opens or closes the agent with that digit'],
  ['6 to 9', 'presses the recommended button of an open task for you'],
  ['h', 'shows or hides these keys'],
]

export const HISTORY_PANE_KEYS: readonly KeyLine[] = [
  ['up, down, Tab', 'move between the rows and the buttons'],
  ['Enter', 'opens or closes a row, or presses a button'],
  ['m', 'adds 20 older rows'],
  ['h', 'shows or hides these keys'],
  ['Esc', 'gives the keyboard back'],
  ['ctrl+x tab', 'gives the keyboard to the pane from the prompt'],
]

function keyBlock(head: string, keys: readonly KeyLine[]): string[] {
  const width = Math.max(...keys.map(([key]) => key.length))
  return [head, ...keys.map(([key, effect]) => `  ${key.padEnd(width)}  ${effect}`)]
}

export function keysReply(): string {
  return [
    ...keyBlock('Keys of the this session pane:', BOARD_PANE_KEYS),
    '',
    ...keyBlock('Keys of the history pane:', HISTORY_PANE_KEYS),
    '',
    'A key works only while its pane holds the keyboard. A key typed in the prompt presses nothing.',
  ].join('\n')
}
