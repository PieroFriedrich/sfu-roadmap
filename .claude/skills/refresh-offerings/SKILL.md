---
name: refresh-offerings
description: Update the terms SFU offers each course in. Use when the user asks for newer course terms, or after courses are added.
---
Update `src/data/offerings.json`. Never edit it by hand.
1. Run `npm run offerings:fetch`. If it fails, stop and report the error.
2. Run `npm test`.
3. Use `git diff` to compare the new file with the old one. List newly published terms, and courses whose usual terms changed.
4. Ask me whether to keep the changes. If I say no, restore the old file with git. Do not commit unless I ask.