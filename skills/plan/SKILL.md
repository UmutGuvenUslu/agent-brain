---
name: plan
description: Plan a feature or a larger change before writing code. Use for work that touches several files or has more than one reasonable design.
metadata:
  tr: büyük işi koda başlamadan planlar
---

1. brain find the subject: earlier decisions and bugs bind the plan.
2. State the goal, what is out of scope, and how you will know it works (a command or a visible result).
3. Read the code you will touch. Name the files.
4. If two designs are reasonable, compare them in one line each and pick one. Ask only when the choice is the user's to make.
5. List 3 to 7 steps, each small enough to verify by itself, riskiest first.
6. Note what could break: data, API users, permissions, old clients. Say how to go back.
7. Save the choice: brain add 'd: X not Y: reason'.
