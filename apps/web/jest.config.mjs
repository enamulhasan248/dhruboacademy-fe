import nextJest from 'next/jest.js'

const createJestConfig = nextJest({ dir: './' })

// ESM-only packages Jest must transform (pnpm keeps them under node_modules/.pnpm/<name>@…).
const ESM = [
  'next-intl',
  'use-intl',
  '@formatjs',
  '@schummar',
  'icu-minify',
  'intl-messageformat',
  'fractional-indexing',
  'media-chrome',
  'hls-video-element',
  'ce-la-react',
  'custom-media-element',
  'media-tracks',
  'hls.js',
]

const config = createJestConfig({
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/.next/'],
})

async function jestConfig() {
  const resolved = await config()
  return {
    ...resolved,
    transformIgnorePatterns: [
      `/node_modules/(?!(\\.pnpm/)?(${ESM.join('|')}))`,
      '^.+\\.module\\.(css|sass|scss)$',
    ],
  }
}

export default jestConfig
