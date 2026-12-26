import { lib, references as moduleSources } from './library'
import buildDemo, { references as demoSources } from './demo-prep-16w'
export { lib, fdcIds, sourcesFor } from './library'
export const references: Record<string, string[]> = { ...moduleSources, 'demo-prep-16w': demoSources }
export const demo = buildDemo(lib)
