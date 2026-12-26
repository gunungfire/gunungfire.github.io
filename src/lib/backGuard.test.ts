import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBackGuard, type BackGuardHost } from './backGuard.ts'

/** Riwayat peramban tiruan: mundurnya selesai belakangan, seperti aslinya. */
function fakeHost() {
  const stack: unknown[] = [{ lama: 1 }]
  const listeners = new Set<() => void>()
  let at = 0
  let left = false
  const back = () => {
    setTimeout(() => {
      if (at === 0) {
        left = true
        return
      }
      at--
      for (const run of [...listeners]) run()
    }, 5)
  }
  const host: BackGuardHost = {
    history: {
      get state() {
        return stack[at]
      },
      pushState(state: unknown) {
        stack.length = at + 1
        stack.push(state)
        at++
      },
      back,
    },
    addEventListener: (_type, run) => void listeners.add(run),
    removeEventListener: (_type, run) => void listeners.delete(run),
    setTimeout: (run, ms) => setTimeout(run, ms) as unknown as number,
    clearTimeout: (id) => clearTimeout(id),
  }
  return { host, back, at: () => at, left: () => left, listeners }
}

const settle = () => new Promise((done) => setTimeout(done, 40))

test('Back menutup dialog dan tidak meninggalkan app', async () => {
  const f = fakeHost()
  const guard = createBackGuard(f.host)
  let closed = 0
  const release = guard(() => {
    closed++
    release()
  })
  assert.equal(f.at(), 1)
  f.back()
  await settle()
  assert.deepEqual([closed, f.at(), f.left()], [1, 0, false])
  assert.equal(f.listeners.size, 0)
})

test('dialog yang ditutup lewat tombol tidak menyisakan entri riwayat', async () => {
  const f = fakeHost()
  const release = createBackGuard(f.host)(() => assert.fail('tidak boleh dipanggil'))
  release()
  await settle()
  assert.equal(f.at(), 0)
  assert.equal(f.listeners.size, 0)
})

test('pasang, lepas, pasang lagi memakai satu entri yang sama', async () => {
  // Urutan StrictMode di mode pengembangan.
  const f = fakeHost()
  const guard = createBackGuard(f.host)
  let closed = 0
  guard(() => closed++)()
  guard(() => closed++)
  await settle()
  assert.deepEqual([closed, f.at()], [0, 1])
})

test('dialog yang dibuka selagi entri lama dibuang tetap terbuka dan dijaga', async () => {
  const f = fakeHost()
  const guard = createBackGuard(f.host)
  let closed = 0
  guard(() => closed++)()
  await new Promise((done) => setTimeout(done, 2))
  guard(() => closed++)
  await settle()
  assert.deepEqual([closed, f.at()], [0, 1])
  f.back()
  await settle()
  assert.deepEqual([closed, f.at(), f.left()], [1, 0, false])
})
