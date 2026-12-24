/** Connected Google Drives that take new files, Primary first (empty for people who do not manage storage). */
export const uploadTargets = (storage) => (storage?.connections ?? []).filter((c) => c.status === 'connected' && c.acceptsUploads)

/** Whether this person can upload now: to the Primary, or (storage managers) to another connected account. */
export const canStore = (storage) => Boolean(storage?.connected || uploadTargets(storage).length)

/** The account chosen to start with: the Primary, unless it is full or not working. */
export function defaultTarget(storage) {
  const targets = uploadTargets(storage)
  return (targets.find((c) => c.quota?.level !== 'full') ?? targets[0])?.id ?? ''
}
