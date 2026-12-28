export type Priority = 'MUST' | 'HIGH' | 'MODERATE' | 'LOW'
export type Lens = 'FINAL' | 'FCPS1' | 'MD' | 'MRCP' | 'USMLE'

export interface PastQ { n: number; text: string; parts: string[]; times: number; years: string[]; priority: Priority; type: string }
export interface TopicIndex {
  id: string; sid: string; paper: 'P1' | 'P2'; system: string; name: string
  pr: Priority; qc: number; last: string; parts: { part: string; pct: number; prio: Priority }[]
  qs: PastQ[]; authored: boolean; teacher: number
}
export interface System { id: string; paper: 'P1' | 'P2'; name: string; group: string; ds: string[] }
export interface CaseItem { q: string; tag: string }
export interface CaseSection { title: string; m: string[]; tp: string[]; items: CaseItem[] }
export interface LongCase { id: string; t: string; m: string[]; src: string; sec: CaseSection[] }
export interface CaseSystem { id: string; name: string; cases: LongCase[] }
export interface Core { built: string; counts: Record<string, number>; topics: TopicIndex[]; systems: System[]; cases: CaseSystem[] }

export interface NoteSec { h: string; md: string; src?: string }
export interface MarkPoint { t: string; m: number; must?: boolean }
export interface Saq { id: string; past?: number; q: string; marks: number; points: MarkPoint[]; model?: string }
export interface Mcq {
  id: string; type: 'SBA' | 'MTF' | 'SAQ'; exam?: string[]; stem: string; check?: boolean; img?: string; tags?: string[]; answer?: string; points?: string[]
  opts?: { t: string; ok: boolean; why?: string }[]; items?: { t: string; ok: boolean; why?: string }[]; flip?: string
}
export interface VivaNode { id: string; lvl: number; q: string; pts: { t: string; must?: boolean }[]; if_missed?: string }
export interface ImageSlot { slot: number; route: 'svg' | 'flow' | 'real'; shows: string; prompt?: string; check?: string }
export interface TeacherNote { file: string; title: string; teacher: string; date: string; md: string }
export interface Topic {
  id: string; title: string; status: 'unchecked' | 'checked'; author: string; updated: string
  sources?: { book: string; ed?: string; page?: string }[]
  notes: NoteSec[]; lens?: Partial<Record<Lens, string>>; saq?: Saq[]; mcq?: Mcq[]; viva?: VivaNode[]
  cards?: { f: string; b: string }[]; images?: ImageSlot[]; teacherNotes?: TeacherNote[]
  diagrams?: { slot: number; svg: string; title: string }[]
}
