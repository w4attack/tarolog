const rawStorage = window.localStorage
const storagePrototype = window.Storage.prototype

const storage = Object.create(storagePrototype) as Storage

for (const method of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
  Object.defineProperty(storage, method, {
    configurable: true,
    writable: true,
    enumerable: false,
    value: (...args: unknown[]) =>
      (storagePrototype[method] as (...methodArgs: unknown[]) => unknown).apply(rawStorage, args),
  })
}

Object.defineProperty(storage, 'length', {
  configurable: true,
  enumerable: false,
  get: () => rawStorage.length,
})

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  enumerable: true,
  value: storage,
})
