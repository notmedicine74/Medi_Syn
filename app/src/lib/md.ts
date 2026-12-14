import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({ gfm: true, breaks: true })
export function mdToHtml(md: string): string {
  return DOMPurify.sanitize(marked.parse(md || '', { async: false }) as string)
}

export function cleanSvg(svg: string): string {
  return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } })
}

export function cleanHtml(h: string): string { return DOMPurify.sanitize(h) }
