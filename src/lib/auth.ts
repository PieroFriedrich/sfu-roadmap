import { createAuthClient } from '@neon/neon-js/auth'
import { BetterAuthReactAdapter } from '@neon/neon-js/auth/react/adapters'

/** Address of the sign-in service. It is public: every visitor's browser uses it. */
const AUTH_URL =
  'https://ep-raspy-cloud-af8p1hxj.neonauth.c-2.us-west-2.aws.neon.tech/neondb/auth'

export const auth = createAuthClient(AUTH_URL, { adapter: BetterAuthReactAdapter() })
