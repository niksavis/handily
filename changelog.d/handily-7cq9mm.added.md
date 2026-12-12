- **simple-view names the file that took the output of a failed call.** When a failed `Bash`
  call has no error text and the last segment of its command sends its output to a named file
  with one plain `>` or `>>`, the line under the row reads `output went to cl-test.log` in
  place of `no output`, or `no error text · output went to cl-test.log`. (handily-7cq9mm)
