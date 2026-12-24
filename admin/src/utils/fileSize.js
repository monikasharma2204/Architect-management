/** "15 GB", "2.4 GB", "4.2 MB", "820 KB" */
export function storageSize(bytes) {
  if (bytes == null) return ''
  const GB = 1024 ** 3
  if (bytes >= GB) return `${(bytes / GB).toFixed(bytes >= 10 * GB ? 0 : 1)} GB`
  return fileSize(bytes)
}

/** "4.2 MB", "820 KB" */
export function fileSize(bytes) {
  if (bytes == null) return ''
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`
  return bytes > 0 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : '0 KB'
}
