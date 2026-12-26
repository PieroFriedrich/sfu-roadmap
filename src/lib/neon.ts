import { createClient } from '@neon/neon-js'
import { BetterAuthReactAdapter } from '@neon/neon-js/auth/react/adapters'
import { clean, EMPTY } from './progress.ts'
import type { Remote } from './sync.ts'

// These addresses are public: every visitor's browser uses them. What each person can reach is
// decided by the row-level security in db/. "npm run dev" uses the test copy of the database.
const LIVE = 'https://ep-raspy-cloud-af8p1hxj.c-2.us-west-2.aws.neon.tech/neondb'
const TEST = 'https://ep-delicate-dawn-afo8kie9.c-2.us-west-2.aws.neon.tech/neondb'

const client = createClient(import.meta.env.DEV ? TEST : LIVE, {
  auth: { adapter: BetterAuthReactAdapter() },
})

export const auth = client.auth

/** The progress row of one account. */
export function progressOf(userId: string): Remote {
  /** Another tab may have signed in as someone else, whose row must not get this progress. */
  async function check() {
    const { data } = await auth.getSession()
    if (data?.user.id !== userId) throw new Error('Not signed in to this account')
  }

  return {
    async load() {
      await check()
      const { data, error } = await client
        .from('progress')
        .select('data, version, updated_at')
        .eq('user_id', userId)
      if (error) throw error
      const row = data[0]
      if (!row) return { progress: EMPTY, version: 0, savedAt: null }
      return { progress: clean(row.data), version: row.version, savedAt: row.updated_at }
    },

    async save(progress, version) {
      await check()
      if (version === 0) {
        const { data, error } = await client
          .from('progress')
          .insert({ data: progress })
          .select('version')
        if (error?.code === '23505') return false // Another device made the row first.
        if (error) throw error
        return data[0].version
      }
      const { data, error } = await client
        .from('progress')
        .update({ data: progress })
        .eq('user_id', userId)
        .eq('version', version)
        .select('version')
      if (error) throw error
      return data.length > 0 && data[0].version
    },
  }
}

/** Deletes the signed-in account, its progress and its sign-in records. */
export async function deleteAccount() {
  const { error } = await client.rpc('delete_my_account')
  if (error) throw error
}
