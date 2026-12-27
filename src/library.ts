export function matchesLibrary(group: string, title: string, filter: string, search: string) {
  return (!filter || group === filter) && title.toLowerCase().includes(search.trim().toLowerCase())
}

export function matchesStatus(updated: string | undefined, due: string | undefined, status: string, today: string, completed = false) {
  if (status === 'completed') return completed
  if (status === 'started') return !!updated && !completed
  if (status === 'new') return !updated && !completed
  if (status === 'unseen') return due === ''
  if (status === 'due') return !!due && due <= today
  if (status === 'scheduled') return !!due && due > today
  return true
}

export function pageItems<T>(items: T[], page: number, size: number) {
  return items.slice((page - 1) * size, page * size)
}

export function answersMatch(answer: string, expected: string) {
  const normalize = (value: string) => value.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ')
  return normalize(answer) === normalize(expected)
}
