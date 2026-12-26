import { z } from 'zod'

// Avoid dynamically compiled validators under the static site's content policy.
z.config({ jitless: true })
export { z }
