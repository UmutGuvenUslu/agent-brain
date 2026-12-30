---
name: test
description: Write tests that catch real bugs. Use when adding or improving tests.
metadata:
  tr: gerçek hataları yakalayan testler yazar
---

1. Find the project's test style and command (brain find test) and copy it.
2. Test behaviour through the public interface, not the implementation.
3. Cover: the normal case, limits (0, 1, many, maximum), invalid input, failure of a dependency, and every bug noted for this part.
4. One reason to fail per test. The name says what is expected.
5. No sleeping, no real network, no shared state, no dependence on order or on today's date.
6. Break the code on purpose once: a test that stays green is worthless.
7. Run the full suite and report the real numbers.
