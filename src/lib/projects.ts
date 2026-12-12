import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

/** All projects of one kind, in display order. */
export async function projectsOf(kind: 'case' | 'lab'): Promise<Project[]> {
  return (await getCollection('projects'))
    .filter((p) => p.data.kind === kind)
    .sort((a, b) => a.data.order - b.data.order);
}

/** The first outcome that has a number — headlines the case-study card. */
export function headline(p: Project) {
  return p.data.outcomes.find((o) => o.value);
}
