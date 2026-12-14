import { useEffect, useState } from 'react'
import Icon from '../../components/icons/Icon'
import { fetchProjectCover } from '../../services/projects.service'
import { cn } from '../../utils/cn'

// Object URLs for covers already loaded, keyed by project and version, so lists don't refetch them.
const cache = new Map()

/**
 * A project's cover image. Covers are stored by the Server and need the signed-in session,
 * so they are fetched with the API client rather than a plain <img src>.
 */
export default function ProjectCover({ project, className }) {
  const key = project.hasCover ? `${project.id}:${project.coverVersion}` : null
  const [loaded, setLoaded] = useState(() => (key ? { key, url: cache.get(key) ?? null } : null))
  const url = loaded?.key === key ? loaded.url : (key && cache.get(key)) || null

  useEffect(() => {
    if (!key || cache.has(key)) return undefined
    let active = true
    fetchProjectCover(project.id)
      .then((blob) => {
        const objectUrl = URL.createObjectURL(blob)
        cache.set(key, objectUrl)
        if (active) setLoaded({ key, url: objectUrl })
      })
      .catch(() => active && setLoaded({ key, url: null }))
    return () => {
      active = false
    }
  }, [key, project.id])

  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-gradient-to-br from-cream to-ivory', className)}>
      {url ? (
        <img src={url} alt={`${project.name} cover`} className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center text-bronze/70" aria-hidden="true">
          <Icon name="building-2" size={44} strokeWidth={1.2} />
        </div>
      )}
    </div>
  )
}
