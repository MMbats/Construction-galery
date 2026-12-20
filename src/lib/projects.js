// Group houses by project for dropdowns. With a single project there is no need for headings.
export function groupByProject(houses) {
  const groups = new Map()
  for (const h of houses) {
    const name = h.projects?.name ?? 'Project'
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(h)
  }
  return [...groups].map(([project, list]) => ({ project, houses: list }))
}
