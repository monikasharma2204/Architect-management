// Project photos live in src/assets/images/projects/<project-id>/ (01.jpg, 02.jpg …).
// Adding a photo to a folder is enough for it to appear in that project's gallery.
// Sub-folders are ignored, so raw site photos can be kept there without being published.
const projectImageModules = import.meta.glob('../assets/images/projects/*/*.{jpg,jpeg,JPG,JPEG,png,webp,avif}', {
  eager: true,
  import: 'default',
})

/**
 * All photos of a project, sorted by file name.
 * `cover` (a file name in the folder) moves that photo to the front, so it is used as the cover.
 */
export function getProjectImages(projectId, cover) {
  const folder = `/projects/${projectId}/`
  const paths = Object.keys(projectImageModules)
    .filter((path) => path.includes(folder))
    .sort()
  const coverPath = cover && paths.find((path) => path.endsWith(`/${cover}`))
  const ordered = coverPath ? [coverPath, ...paths.filter((path) => path !== coverPath)] : paths
  return ordered.map((path) => projectImageModules[path])
}

export function getProjectCover(projectId, index = 0) {
  return getProjectImages(projectId)[index]
}
