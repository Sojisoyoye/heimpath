import { z } from "zod"

// Must be imported first in main.tsx before any module constructs a Zod schema.
// Disabling Zod v4 JIT prevents it from probing `new Function("")`, which
// triggers a `script-src` CSP violation under `script-src 'self'`.
z.config({ jitless: true })
