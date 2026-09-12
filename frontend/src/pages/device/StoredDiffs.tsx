import { StoredDiffsView } from '@/components/StoredDiffsView'

/**
 * Device tab: diffs archived to S3 for this device. Diffs are keyed by whatever
 * target ran the diff (often the IP/alias), so we match the device's whole name
 * set — hostname, IP, and aliases — not just the hostname.
 */
export function StoredDiffs({ host, matchHosts }: { host: string; matchHosts?: string[] }) {
  return (
    <StoredDiffsView
      matchHosts={matchHosts && matchHosts.length ? matchHosts : [host]}
      showHostColumn={false}
      showSearch={false}
    />
  )
}
