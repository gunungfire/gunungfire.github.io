import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageTitle, searchWithVolcano, volcanoFromSearch } from './volcanoLink.ts'
import { DEFAULT_VOLCANO_ID, VOLCANOES } from './volcanoes.ts'

test('tautan setiap gunung menyebut gunungnya, termasuk gunung bawaan', () => {
  for (const { id } of VOLCANOES) {
    assert.equal(volcanoFromSearch(searchWithVolcano('', id)), id)
  }
  assert.equal(searchWithVolcano('', DEFAULT_VOLCANO_ID), `?gunung=${DEFAULT_VOLCANO_ID}`)
})

test('parameter lain di alamat tidak hilang saat gunung diganti', () => {
  assert.equal(searchWithVolcano('?demo=1&gunung=semeru', 'ibu'), '?demo=1&gunung=ibu')
})

test('judul tab menyebut gunung yang sedang dibuka', () => {
  assert.equal(pageTitle('Semeru'), 'Semeru — Pantau Gunung Berapi')
})

test('nama gunung yang tidak dikenal diabaikan', () => {
  assert.equal(volcanoFromSearch('?gunung=merapi-palsu'), null)
  assert.equal(volcanoFromSearch('?gunung='), null)
  assert.equal(volcanoFromSearch(''), null)
})
