import type { Core, Topic, TeacherNote } from './types'

let corePromise: Promise<Core> | null = null
const topicCache = new Map<string, Promise<Topic | null>>()
let teacherPromise: Promise<Record<string, TeacherNote[]>> | null = null

export function loadCore(): Promise<Core> {
  if (!corePromise) corePromise = fetch('./packs/core.json').then(r => r.json())
  return corePromise
}

export function loadTopic(id: string): Promise<Topic | null> {
  if (!topicCache.has(id)) {
    topicCache.set(id, fetch(`./packs/topics/${id}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null))
  }
  return topicCache.get(id)!
}

export function loadTeacherOnly(): Promise<Record<string, TeacherNote[]>> {
  if (!teacherPromise) teacherPromise = fetch('./packs/teachers.json').then(r => r.json()).catch(() => ({}))
  return teacherPromise
}

export const PR_ORDER = { MUST: 0, HIGH: 1, MODERATE: 2, LOW: 3 } as const
export const PR_LABEL = { MUST: 'Must', HIGH: 'High', MODERATE: 'Moderate', LOW: 'Low' } as const
export const TAG_LABEL: Record<string, string> = { W: 'Written', V: 'Viva', L: 'Long case', S: 'Short case' }
export const LENSES = [
  { id: 'FINAL', label: 'Final Prof' },
  { id: 'FCPS1', label: 'FCPS-I' },
  { id: 'MD', label: 'MD' },
  { id: 'MRCP', label: 'MRCP' },
  { id: 'USMLE', label: 'USMLE' },
] as const

export function yearOf(y: string): number { const m = y.match(/(\d{4})/); return m ? +m[1] : 0 }
