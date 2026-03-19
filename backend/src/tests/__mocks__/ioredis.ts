const store = new Map<string, string>()
const sortedSets = new Map<string, Map<string, number>>()

class RedisMock {
  async get(key: string): Promise<string | null> {
    return store.get(key) ?? null
  }

  async set(key: string, value: string, ..._args: unknown[]): Promise<'OK'> {
    store.set(key, value)
    return 'OK'
  }

  async del(key: string): Promise<number> {
    return store.delete(key) ? 1 : 0
  }

  async zadd(key: string, score: number, member: string): Promise<number> {
    if (!sortedSets.has(key)) sortedSets.set(key, new Map())
    sortedSets.get(key)!.set(member, score)
    return 1
  }

  async zrangebyscore(key: string, min: number | string, max: number | string): Promise<string[]> {
    const set = sortedSets.get(key)
    if (!set) return []
    const minN = min === '-inf' ? -Infinity : Number(min)
    const maxN = max === '+inf' ? Infinity : Number(max)
    return [...set.entries()]
      .filter(([, score]) => score >= minN && score <= maxN)
      .map(([member]) => member)
  }

  async zremrangebyscore(_key: string, _min: number | string, _max: number | string): Promise<number> {
    return 0
  }

  async lpush(key: string, value: string): Promise<number> {
    const list = store.get(key) ? JSON.parse(store.get(key)!) : []
    list.unshift(value)
    store.set(key, JSON.stringify(list))
    return list.length
  }

  async ltrim(key: string, start: number, stop: number): Promise<'OK'> {
    return 'OK'
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return []
  }

  async publish(_channel: string, _message: string): Promise<number> {
    return 0
  }

  async subscribe(_channel: string): Promise<void> {}
  async unsubscribe(_channel: string): Promise<void> {}

  on(_event: string, _handler: unknown): this { return this }
  connect(): Promise<void> { return Promise.resolve() }
  quit(): Promise<void> { return Promise.resolve() }
  disconnect(): void {}
  duplicate(): RedisMock { return new RedisMock() }
}

export default RedisMock
module.exports = RedisMock
