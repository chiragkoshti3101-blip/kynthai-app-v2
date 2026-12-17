import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

/**
 * H15: npm is the single package manager (Vercel installs with npm).
 * This replaces the previous fake test, which only asserted that the
 * string "magicast" existed somewhere in the lockfile. It now checks the
 * invariants that actually diverged: Prisma client/CLI alignment, the
 * lockfile root matching package.json, and pinned Node/npm engines.
 * pnpm-lock.yaml / pnpm-workspace.yaml are deleted in this PR; the
 * workflow patch converts CI/deploy from pnpm to npm (see PR description).
 */
describe('single lockfile / package manager (H15)', () => {
  const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'))
  const lock = JSON.parse(readFileSync(resolve(process.cwd(), 'package-lock.json'), 'utf8'))

  it('declares npm and pinned Node engines', () => {
    expect(pkg.packageManager).toMatch(/^npm@/)
    expect(pkg.engines?.node).toBe('22.x')
    expect(pkg.pnpm).toBeUndefined()
  })

  it('aligns Prisma client and CLI exactly', () => {
    expect(pkg.dependencies['@prisma/client']).toBe(pkg.devDependencies['prisma'])
    expect(lock.packages['node_modules/@prisma/client'].version).toBe(
      pkg.dependencies['@prisma/client'],
    )
    expect(lock.packages['node_modules/prisma'].version).toBe(
      pkg.devDependencies['prisma'],
    )
  })

  it('lockfile root mirrors package.json dependencies', () => {
    expect(lock.packages[''].dependencies).toEqual(pkg.dependencies)
    expect(lock.packages[''].devDependencies).toEqual(pkg.devDependencies)
    expect(lock.packages[''].engines).toEqual(pkg.engines)
  })
})
