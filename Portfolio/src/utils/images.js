// Project photos live in src/assets/images/projects/<project-id>/01.jpg … 05.jpg.
// Adding a photo to a folder is enough for it to appear in that project's gallery.
const projectImageModules = import.meta.glob('../assets/images/projects/*/*.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default',
})

export function getProjectImages(projectId) {
  const folder = `/projects/${projectId}/`
  return Object.keys(projectImageModules)
    .filter((path) => path.includes(folder))
    .sort()
    .map((path) => projectImageModules[path])
}

export function getProjectCover(projectId, index = 0) {
  return getProjectImages(projectId)[index]
}
