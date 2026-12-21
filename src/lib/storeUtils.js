import { create } from 'zustand'

/**
 * Creates a pure in-memory Zustand store (no browser localStorage or sessionStorage).
 */
export const createMemoryStore = (initializer) => create((set, get) => initializer(set, get))

export const createPersistentStore = (_key, initializer) => createMemoryStore(initializer)
