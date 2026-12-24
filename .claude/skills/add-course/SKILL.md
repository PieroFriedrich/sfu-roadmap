---
name: add-course
description: Add an SFU course and its prerequisites to the roadmap
arguments: [dept, number]
disable-model-invocation: true
---
Add $dept $number to `src/data/courses.json`.
1. Run `npm run course:fetch -- $dept $number`. If it fails, stop and report the error.
2. If it says `prereq` is needed, write it from `prereqText`, in the same format as the other courses.
   Mention any corequisites it printed.
3. Run `npm test`.
4. List prerequisite courses missing from the file, but do not add them.
5. Use the prereq-checker agent on $dept $number. Report what it finds, and ask before fixing anything.