- **An idle session with the board uses much less processor time.** Every redraw of the board also
  drew each tool row on the screen again, through every mod. Now a redraw draws only the board and
  the line above the prompt. With 40 tool rows on the screen, an idle session went from 9.4 to 2.2
  percent of a processor core. (handily-4aybeg)
