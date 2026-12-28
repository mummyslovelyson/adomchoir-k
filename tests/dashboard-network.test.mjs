import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

async function withApp(check) {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  try {
    const store = await server.ssrLoadModule('/src/lib/db.js')
    const client = await server.ssrLoadModule('/src/lib/api.js')
    await check(store, client)
  } finally {
    await server.close()
  }
}

const dropped = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })

test('dashboard reads recover after a dropped connection for members and administrators', () =>
  withApp(async (store, { api }) => {
    for (const role of ['member','admin']) {
      const user = { id: role, role }
      store.resetWorkspace(user)
      let calls = 0
      api.get = async url => {
        assert.equal(url, '/bootstrap')
        if (++calls === 1) throw dropped()
        return { data: { user, users:[user], db:{ members:[user], payments:[] } } }
      }
      assert.equal((await store.hydrateAppFromApi()).ok, true)
      assert.equal(calls, 2)
      assert.equal(store.getDB().members[0].role, role)
    }
  }))

test('session network failures preserve data and a rejected cookie still allows anonymous browsing', () =>
  withApp(async (store, { api, dataApi }) => {
    const user = {id:'one', role:'member'}
    const valid = {user, db:{members:[user]}}
    dataApi.bootstrap = async () => valid
    await store.hydrateAppFromApi()
    dataApi.bootstrap = async () => ({user:null, db:{}, hasRefreshCookie:true})
    api.post = async () => { throw dropped() }
    const failed = await store.hydrateAppFromApi()
    assert.match(failed.error, /connection|offline/i)
    assert.equal(store.getDB().members.length, 1)
    store.resetWorkspace()
    api.post = async () => { throw {response:{status:401}} }
    assert.equal((await store.hydrateAppFromApi()).ok, true)
  }))

test('concurrent 401 responses share one refresh and retry with the new token', () =>
  withApp(async (_, { api, setMemoryAccessToken }) => {
    setMemoryAccessToken('expired')
    let refreshes = 0
    api.defaults.adapter = async config => {
      if (config.url === '/auth/csrf-token') return { data: {csrfToken:'fixture'} }
      if (config.url === '/auth/refresh-token') {
        refreshes++
        return {data:{accessToken:'renewed'}}
      }
      if (config.headers.Authorization !== 'Bearer renewed') throw {config,response:{status:401}}
      return {data:'loaded'}
    }
    const responses = await Promise.all([api.get('/notifications'),api.get('/messages')])
    assert.deepEqual(responses.map(r=>r.data), ['loaded','loaded'])
    assert.equal(refreshes, 1)
  }))

test('a delayed refresh cannot replace a different login', () =>
  withApp(async (_, { api, setMemoryAccessToken, refreshSession }) => {
    let finish
    api.post = () => new Promise(resolve => { finish = resolve })
    const old = refreshSession()
    setMemoryAccessToken('new-login')
    finish({data:{accessToken:'old-token'}})
    await assert.rejects(old,{code:'ERR_CANCELED'})
    api.defaults.adapter = async config => ({data:config.headers.Authorization})
    assert.equal((await api.get('/bootstrap')).data,'Bearer new-login')
  }))
