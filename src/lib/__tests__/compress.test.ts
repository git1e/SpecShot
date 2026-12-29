import { describe, expect, it } from 'vitest'
import { padJpegBytes, padJpegToBytes, readJpegDpi, setJpegDpi } from '../compress'

/** 构造一个带 JFIF APP0 的最小 JPEG 字节流 */
function fakeJpeg(payloadBytes = 40): Uint8Array<ArrayBuffer> {
  const app0 = [
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0x00,
  ]
  const data = new Uint8Array(2 + app0.length + payloadBytes + 2)
  data.set([0xff, 0xd8], 0)
  data.set(app0, 2)
  data.fill(0x11, 2 + app0.length, 2 + app0.length + payloadBytes)
  data.set([0xff, 0xd9], data.length - 2)
  return data
}

describe('JPEG 体积补足', () => {
  it('通过 COM 段把体积补到目标值', () => {
    const source = fakeJpeg(100)
    const padded = padJpegBytes(source, 5000)
    expect(padded.length).toBeGreaterThanOrEqual(5000)
    expect(padded[0]).toBe(0xff)
    expect(padded[1]).toBe(0xd8)
    // COM 段标记紧跟在 SOI 之后
    expect(padded[2]).toBe(0xff)
    expect(padded[3]).toBe(0xfe)
  })

  it('目标小于源文件时不做处理', () => {
    const source = fakeJpeg(100)
    expect(padJpegBytes(source, 10).length).toBe(source.length)
  })

  it('补足后的 Blob 体积落在目标附近', async () => {
    const blob = new Blob([fakeJpeg(100)], { type: 'image/jpeg' })
    const padded = await padJpegToBytes(blob, 20480)
    expect(padded.size).toBe(20480)
  })
})

describe('JPEG DPI 写入与读取', () => {
  it('写入 300dpi 后可以读回', async () => {
    const blob = new Blob([fakeJpeg(80)], { type: 'image/jpeg' })
    const patched = await setJpegDpi(blob, 300)
    expect(await readJpegDpi(patched)).toBe(300)
  })

  it('没有 JFIF 段时也能插入并读回', async () => {
    const src = fakeJpeg(80)
    // 去掉 APP0（长度 18），只保留 SOI + 数据 + EOI
    const stripped = new Uint8Array([...src.subarray(0, 2), ...src.subarray(20)])
    const patched = await setJpegDpi(new Blob([stripped], { type: 'image/jpeg' }), 350)
    expect(await readJpegDpi(patched)).toBe(350)
  })
})
