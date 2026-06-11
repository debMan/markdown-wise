// @ts-check
const esbuild = require('esbuild')
const isProduction = process.argv.includes('--production')
const isWatch = process.argv.includes('--watch')

/** @type {import('esbuild').BuildOptions} */
const baseConfig = {
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  sourcemap: !isProduction,
  minify: isProduction,
}

async function build() {
  const ctx = await esbuild.context({
    ...baseConfig,
    entryPoints: ['src/extension.ts'],
    outfile: 'dist/extension.js',
  })

  if (isWatch) {
    await ctx.watch()
    console.log('Watching for changes...')
  } else {
    await ctx.rebuild()
    await ctx.dispose()
    console.log('Build complete.')
  }
}

build().catch((err) => {
  console.error(err)
  process.exit(1)
})
