import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { setTimeout as delay } from 'node:timers/promises'

test('maintenance failures preserve edits, wait for explicit retry and omit settings from snapshots', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  try {
    const store = await server.ssrLoadModule('/src/lib/db.js')
    const { api, dataApi } = await server.ssrLoadModule('/src/lib/api.js')
    const calls = []
    api.put = async (path, body) => {
      calls.push({ path, body })
      if (calls.length === 1) throw { response: { status: 503, data: { code: 'MAINTENANCE_MODE', message: 'Maintenance' } } }
      return { data: { success: true, data: {} } }
    }
    store.setDB({ settings: { maintenanceMode: true }, events: [1] })
    await delay(2300)
    assert.deepEqual(calls, [{ path: '/state', body: { db: { events: [1] } } }])
    assert.equal(store.useDatabaseStore.getState().syncError, 'Maintenance')
    assert.equal(store.isDbSyncPending(), true)
    assert.equal((await store.hydrateAppFromApi()).skipped, 'sync-pending')
    await store.retryDBSync()
    assert.equal(calls.length, 2)
    assert.equal(store.isDbSyncPending(), false)
    assert.equal(store.useDatabaseStore.getState().syncError, null)
    api.patch = async (path, body) => {
      assert.equal(path, '/admin/settings')
      assert.deepEqual(body, { maintenanceMode: false })
      return { data: { success: true, data: { maintenance_mode: false } } }
    }
    assert.equal((await dataApi.saveSettings({ maintenanceMode: false })).maintenance_mode, false)
  } finally {
    await server.close()
  }
})

test('admin refresh preserves the directory on failed, incomplete or anonymous responses', async () => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  try {
    const store = await server.ssrLoadModule('/src/lib/db.js')
    const { dataApi, api } = await server.ssrLoadModule('/src/lib/api.js')
    const admin = { id: 'admin-fixture', role: 'admin' }
    const account = { id: 'member-fixture', role: 'member' }
    const payload = { user: admin, users: [admin, account], db: { members: [account], payments: [] } }
    store.resetWorkspace(admin)
    dataApi.bootstrap = async () => payload
    assert.equal((await store.hydrateAppFromApi()).ok, true)
    assert.equal(store.getUsers().length, 2)
    for (const bad of [{ ...payload, users: [] }, { user: null, users: [], db: {} }]) {
      dataApi.bootstrap = async () => bad
      api.post = async () => { throw new Error('expired') }
      assert.equal((await store.hydrateAppFromApi()).ok, false)
      assert.equal(store.getUsers().length, 2)
      assert.equal(store.getDB().members.length, 1)
    }
    dataApi.syncUsers = async changes => {
      assert.deepEqual(changes.map(u => u.id), [account.id])
      throw new Error('failed')
    }
    assert.equal((await store.saveUsers([admin, { ...account, name: 'Updated' }])).ok, false)
    assert.equal(store.getUsers()[1].name, undefined)
    dataApi.bootstrap = async () => payload
    assert.equal((await store.hydrateAppFromApi()).ok, true)
    assert.equal(store.useDatabaseStore.getState().error, null)
    store.resetWorkspace()
    assert.equal(store.getUsers().length, 0)
  } finally {
    await server.close()
  }
})
