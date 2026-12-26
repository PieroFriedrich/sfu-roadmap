// Runs the tests after Claude edits a data file. If they fail, tells both Claude and you.
import { spawnSync } from 'node:child_process'
import { text } from 'node:stream/consumers'

const { tool_input } = JSON.parse(await text(process.stdin))
const isData = /\/src\/data\/[^/]+\.json$/.test(tool_input?.file_path ?? '')

if (isData) {
    const run = spawnSync('npm', ['test'], { cwd: process.env.CLAUDE_PROJECT_DIR, encoding: 'utf8' })
    if (run.status !== 0) {
        console.log(
            JSON.stringify({
                decision: 'block',
                reason: `npm test fails after this edit:\n${`${run.stdout}${run.stderr}`.slice(-4000)}`,
                systemMessage: 'Data check: npm test fails after the last edit.',
            }),
        )
    }
}