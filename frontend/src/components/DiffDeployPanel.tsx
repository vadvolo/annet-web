import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { runConfigCommand } from '@/lib/endpoints'
import type { CommandRequest, CommandResponse } from '@/lib/types'
import { Button, Card, CardHeader, ErrorPanel, Field, Input } from './ui/primitives'
import { Modal } from './ui/Modal'
import { CommandResults } from './CommandResults'
import { IconDiff, IconRocket } from './icons'
import { useToast } from './ui/Toast'
import { ApiError } from '@/lib/api'
import { parseList } from '@/lib/format'

// Common annet generator names offered as quick filters (free text otherwise).
const GENERATOR_SUGGESTIONS = ['interfaces', 'acl', 'bgp', 'ospf', 'vlan', 'ntp', 'snmp']

/**
 * Runs `diff` for a target (filters + optional container), shows the result,
 * then allows `deploy` (with dry-run + explicit confirmation).
 *
 * `targetLabel` and `targetValid` let callers gate the actions until a target
 * is chosen (e.g. the standalone Diff page).
 */
export function DiffDeployPanel({
  request,
  targetValid = true,
  targetSummary,
}: {
  request: CommandRequest
  targetValid?: boolean
  targetSummary?: string
}) {
  const toast = useToast()
  const [diffResult, setDiffResult] = useState<CommandResponse | null>(null)
  const [deployResult, setDeployResult] = useState<CommandResponse | null>(null)
  const [dryRun, setDryRun] = useState(true)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [genInput, setGenInput] = useState('')
  const [exclInput, setExclInput] = useState('')

  // Merge generator selection (-g / -G) into the caller-supplied target request.
  const effectiveRequest = useMemo<CommandRequest>(() => {
    const generators = parseList(genInput)
    const exclude = parseList(exclInput)
    return {
      ...request,
      ...(generators.length ? { generators } : {}),
      ...(exclude.length ? { exclude_generators: exclude } : {}),
    }
  }, [request, genInput, exclInput])

  // Changing the generator scope invalidates a previously calculated diff.
  const resetResults = () => {
    setDiffResult(null)
    setDeployResult(null)
  }

  const diffM = useMutation({
    mutationFn: () => runConfigCommand('diff', effectiveRequest),
    onSuccess: (res) => {
      setDiffResult(res)
      setDeployResult(null)
    },
    onError: (e) => toast.error(errMessage(e)),
  })

  const deployM = useMutation({
    mutationFn: () => runConfigCommand('deploy', { ...effectiveRequest, dry_run: dryRun }),
    onSuccess: (res) => {
      setDeployResult(res)
      setConfirmOpen(false)
      if (res.success) toast.success(dryRun ? 'Dry-run completed' : 'Deploy completed')
      else toast.error('Deploy finished with errors')
    },
    onError: (e) => {
      toast.error(errMessage(e))
      setConfirmOpen(false)
    },
  })

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Configuration diff"
          subtitle={targetSummary}
          action={
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => diffM.mutate()} loading={diffM.isPending} disabled={!targetValid}>
                <IconDiff className="h-4 w-4" />
                Calculate diff
              </Button>
              <Button
                variant="primary"
                onClick={() => setConfirmOpen(true)}
                disabled={!targetValid || !diffResult}
                title={!diffResult ? 'Calculate a diff first' : undefined}
              >
                <IconRocket className="h-4 w-4" />
                Deploy
              </Button>
            </div>
          }
        />
        <div className="space-y-4 border-b border-ink-700/70 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Generators (-g)" hint="Only these generators. Empty = all.">
              <Input
                value={genInput}
                onChange={(e) => {
                  setGenInput(e.target.value)
                  resetResults()
                }}
                placeholder="interfaces bgp"
                className="font-mono"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label="Exclude generators (-G)" hint="Skip these generators.">
              <Input
                value={exclInput}
                onChange={(e) => {
                  setExclInput(e.target.value)
                  resetResults()
                }}
                placeholder="acl"
                className="font-mono"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Quick add:</span>
            {GENERATOR_SUGGESTIONS.map((g) => {
              const active = parseList(genInput).includes(g)
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    const current = parseList(genInput)
                    const next = active ? current.filter((x) => x !== g) : [...current, g]
                    setGenInput(next.join(' '))
                    resetResults()
                  }}
                  className={
                    'rounded-full border px-2.5 py-1 font-mono text-xs transition-colors ' +
                    (active
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-ink-600 text-slate-400 hover:text-slate-200')
                  }
                >
                  {g}
                </button>
              )
            })}
          </div>
        </div>
        <div className="p-5">
          {diffM.isError && <ErrorPanel message={errMessage(diffM.error)} />}
          {diffResult ? (
            <CommandResults response={diffResult} diff />
          ) : (
            !diffM.isPending && (
              <p className="text-sm text-slate-500">
                Run <span className="text-slate-300">Calculate diff</span> to preview pending configuration changes.
              </p>
            )
          )}
        </div>
      </Card>

      {deployResult && (
        <Card>
          <CardHeader title={dryRun ? 'Deploy — dry run' : 'Deploy result'} />
          <div className="p-5">
            <CommandResults response={deployResult} />
          </div>
        </Card>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm deploy"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={dryRun ? 'primary' : 'danger'}
              loading={deployM.isPending}
              onClick={() => deployM.mutate()}
            >
              {dryRun ? 'Run dry-run' : 'Deploy for real'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm text-slate-300">
          <p>
            You are about to deploy configuration to:
            <br />
            <span className="font-mono text-slate-100">{targetSummary || 'the selected target'}</span>
          </p>
          <p className="text-xs text-slate-400">
            Generators:{' '}
            <span className="font-mono text-slate-200">
              {effectiveRequest.generators?.length ? effectiveRequest.generators.join(', ') : 'all'}
            </span>
            {effectiveRequest.exclude_generators?.length && (
              <>
                {' '}· excluding{' '}
                <span className="font-mono text-slate-200">{effectiveRequest.exclude_generators.join(', ')}</span>
              </>
            )}
          </p>
          <label className="flex items-start gap-3 rounded-lg border border-ink-700 bg-ink-850 p-3">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-cyan-400"
            />
            <span>
              <span className="block font-medium text-slate-100">Dry run</span>
              <span className="block text-xs text-slate-400">
                Preview the deploy without committing changes to devices.
              </span>
            </span>
          </label>
          {!dryRun && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-200">
              This will push configuration to live devices.
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}

function errMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message
  if (e instanceof Error) return e.message
  return 'Request failed'
}
