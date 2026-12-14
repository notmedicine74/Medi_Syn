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

export interface NotesLib { id: string; title: string; exam: string; credit: string; subjects: { slug: string; name: string; topics: { n: number; title: string }[] }[] }
export interface NotesSubject { subject: string; topics: { n: number; title: string; md: string }[] }
let notesIdx: Promise<NotesLib[]> | null = null
const notesSub = new Map<string, Promise<NotesSubject | null>>()
export function loadNotesIndex(): Promise<NotesLib[]> {
  if (!notesIdx) notesIdx = fetch('./packs/notes/index.json').then(r => (r.ok ? r.json() : [])).catch(() => [])
  return notesIdx
}
export function loadNotesSubject(src: string, slug: string): Promise<NotesSubject | null> {
  const k = `${src}/${slug}`
  if (!notesSub.has(k)) notesSub.set(k, fetch(`./packs/notes/${src}/${slug}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null))
  return notesSub.get(k)!
}
export const EXAM_LABEL: Record<string, string> = { FINAL: 'Final Prof', FCPS1: 'FCPS Part-I', MD: 'MD Part-1', MRCP1: 'MRCP Part 1', MRCP2: 'MRCP Part 2', USMLE: 'USMLE' }

export interface QaItem { id: string; q: string[]; a: string; see?: string; noAnswer?: boolean; tags: string[]; topics: string[] }
export interface QaSection { h: string; qa: QaItem[] }
export interface QaChapter { paper: number; ch: number; title: string; sections: QaSection[] }
export interface QaIndexItem { slug: string; paper: number; ch: number; title: string; sections: number; qas: number }
let qaIdx: Promise<QaIndexItem[]> | null = null
const qaCh = new Map<string, Promise<QaChapter | null>>()
export function loadQaIndex(): Promise<QaIndexItem[]> {
  if (!qaIdx) qaIdx = fetch('./packs/qa/finalprof/index.json').then(r => (r.ok ? r.json() : [])).catch(() => [])
  return qaIdx
}
export function loadQaChapter(slug: string): Promise<QaChapter | null> {
  if (!qaCh.has(slug)) qaCh.set(slug, fetch(`./packs/qa/finalprof/${slug}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null))
  return qaCh.get(slug)!
}

export interface Crosswalk { qaTopic: Record<string, string>; qaSystem: Record<string, string>; chapterSystems: Record<string, string[]>; notesTopic: Record<string, string> }
let cwPromise: Promise<Crosswalk> | null = null
export function loadCrosswalk(): Promise<Crosswalk> {
  if (!cwPromise) cwPromise = fetch('./packs/crosswalk.json').then(r => (r.ok ? r.json() : null)).catch(() => null)
    .then(x => x || { qaTopic: {}, qaSystem: {}, chapterSystems: {}, notesTopic: {} })
  return cwPromise
}
