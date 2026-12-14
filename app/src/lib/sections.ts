// Library sections and the notes libraries inside them.
// A notes library with `id` matching content/notes/<id>/ shows its subjects; without content it shows "coming soon".
import type { SceneId } from '../components/Mascot'
export interface Shelf { id: string; title: string; note?: string }
export interface Section { id: string; title: string; sub: string; scene: SceneId; kind: 'paper' | 'shelves'; paper?: 'P1' | 'P2'; shelves?: Shelf[] }
export const SECTIONS: Section[] = [
  { id: 'paper-1', title: 'Paper I', sub: 'Final Prof Medicine · written, viva, cases', scene: 'finalprof', kind: 'paper', paper: 'P1' },
  { id: 'paper-2', title: 'Paper II', sub: 'Final Prof Medicine and allied', scene: 'finalprof', kind: 'paper', paper: 'P2' },
  { id: 'mrcp-1', title: 'MRCP Part 1', sub: 'Notes and question banks', scene: 'mrcp', kind: 'shelves', shelves: [
    { id: 'pashtaste1', title: 'PashTaste 1 · Notes' }, { id: 'pashmedisyn1', title: 'PashMediSyn 1 · Notes' }] },
  { id: 'mrcp-2', title: 'MRCP Part 2', sub: 'Notes and question banks', scene: 'mrcp', kind: 'shelves', shelves: [
    { id: 'pashtaste2', title: 'PashTaste 2 · Notes' }, { id: 'pashmedisyn2', title: 'PashMediSyn 2 · Notes' }] },
  { id: 'postgrad', title: 'Post-graduation', sub: 'FCPS Part-I · MD Part-1', scene: 'postgrad', kind: 'shelves', shelves: [
    { id: 'fcps1', title: 'FCPS Part-I' }, { id: 'md1', title: 'MD Part-1 (residency admission)' }] },
  { id: 'usmle', title: 'USMLE', sub: 'Step 1 · Step 2 CK', scene: 'usmle', kind: 'shelves', shelves: [
    { id: 'imbosss', title: "I'mBosss Notes" }] },
]
