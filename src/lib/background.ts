import type { BackgroundKey } from './types'

export interface BackgroundPreset {
  key: BackgroundKey
  label: string
  hex: string
  note: string
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { key: 'white', label: '白底', hex: '#ffffff', note: '护照 / 签证 / 考试' },
  { key: 'blue', label: '蓝底', hex: '#438edb', note: '社保 / 入职 / 学籍' },
  { key: 'red', label: '红底', hex: '#d9001b', note: '结婚证 / 部分证件' },
  { key: 'grey', label: '灰底', hex: '#e6e8eb', note: '部分签证' },
]

export function presetHex(key: BackgroundKey, custom: string): string {
  if (key === 'custom') return custom
  return BACKGROUND_PRESETS.find((item) => item.key === key)?.hex ?? '#ffffff'
}

export function backgroundLabel(key: BackgroundKey, custom: string): string {
  if (key === 'custom') return `自定义 ${custom.toUpperCase()}`
  return BACKGROUND_PRESETS.find((item) => item.key === key)?.label ?? '背景'
}
