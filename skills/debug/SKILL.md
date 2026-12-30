---
name: debug
description: Find the root cause of a bug instead of patching the symptom. Use for errors, failing tests, crashes and wrong results.
metadata:
  tr: hatayı susturmaz, kök nedenini bulur
---

1. brain find the error text and the part it happens in; it may be solved already.
2. Reproduce it. Write down the exact input, output and full error. No reproduction, no fix.
3. Narrow it down: what changed last, which layer still has correct data? Halve the search space each time.
4. State one hypothesis and the observation that would disprove it. Test that. One change at a time.
5. Fix the cause where it starts. If you only silence it, say so.
6. Add a test that fails without the fix. Run the related tests.
7. Look for the same mistake elsewhere in the code.
8. brain add 'b: symptom: cause -> fix'. After two failed attempts, stop and rethink the hypothesis.
