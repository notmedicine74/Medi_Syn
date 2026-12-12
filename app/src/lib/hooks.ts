import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadCore, loadTopic } from './content'
import type { Core, Topic } from './types'
import { db } from './db'

export function useCore(): Core | null {
  const [c, setC] = useState<Core | null>(null)
  useEffect(() => { loadCore().then(setC) }, [])
  return c
}

export function useTopic(id: string | undefined): Topic | null | undefined {
  const [t, setT] = useState<Topic | null | undefined>(undefined)
  useEffect(() => { setT(undefined); if (id) loadTopic(id).then(setT) }, [id])
  return t
}

export function useSetting<T>(key: string, dflt: T): [T, (v: T) => void] {
  const row = useLiveQuery(() => db.settings.get(key), [key])
  const v = (row?.value as T) ?? dflt
  return [v, (nv: T) => { db.settings.put({ key, value: nv }) }]
}

export function useFlag(id: string): [boolean, (v: boolean) => void] {
  const row = useLiveQuery(() => db.flags.get(id), [id])
  return [!!row?.value, (v: boolean) => { db.flags.put({ id, value: v, at: Date.now() }) }]
}
