# Style

## Code

Before writing code, stop at the first step that works:

1. Does this need to exist at all? If the task does not ask for it, skip it.
2. Is it already in this repo? Reuse it.
3. Does the platform or standard library do it (TextDecoder, Uint8Array, Blob, URL)? Use that.
4. Does an allowed dependency do it? Use that.
5. Only then write the smallest code that works.

No abstractions with one user, no config for values that never change, no code for later.
Every module with logic has tests next to it in `test/`.

## Comments

Comments explain why, never what. One or two lines. Most functions need none. Never narrate a
change ("added", "now", "fixed", "new"). Describe the code as it is. No banner comments, no
commented-out code, no TODO without a reason.

## Words a person reads

This covers comments, UI text, error messages and the README. Short plain sentences. No em dashes
or en dashes. No marketing words such as seamless, robust, powerful, comprehensive, leverage,
effortless. No words such as crucial, delve, enhance, showcase, additionally. Say what the thing
does.
