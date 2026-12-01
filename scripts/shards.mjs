export const concurrentTestFiles = 2

function sumOf(values) {
  return values.reduce((sum, value) => sum + value, 0)
}

function compareText(a, b) {
  if (a < b) return -1
  return a > b ? 1 : 0
}

export function shardCost(items, concurrency = concurrentTestFiles) {
  const weightsByMod = new Map()
  for (const { mod, weight } of items) {
    weightsByMod.set(mod.name, [...(weightsByMod.get(mod.name) ?? []), weight])
  }
  return sumOf(
    [...weightsByMod.values()].map((weights) => Math.max(...weights, sumOf(weights) / concurrency)),
  )
}

export function planShards(items, count) {
  const sorted = items.toSorted((a, b) => b.weight - a.weight || compareText(a.key, b.key))
  const shards = Array.from({ length: count }, () => [])
  for (const item of sorted) {
    const costs = shards.map((shard) => shardCost([...shard, item]))
    shards[costs.indexOf(Math.min(...costs))].push(item)
  }
  return shards
}
