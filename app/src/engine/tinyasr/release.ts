// The TinyASR engine used, shared by the app and the script downloading it at build time

export const COMMIT = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84'

/** Where the files are served from, relative to the base path of the app. Ignored by git. */
export const DIRECTORY = `generated/tinyasr/${COMMIT}`

export interface ReleaseFile
{
	/** Path in the repository */
	source: string
	/** Name served by the app */
	file: string
	sha256: string
}

/** Needs relaxed SIMD, which not every browser has */
export const relaxed: ReleaseFile = { source: 'web/tinyasr-relaxed.wasm', file: 'tinyasr-relaxed.wasm', sha256: '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d' }
export const plain: ReleaseFile = { source: 'web/tinyasr.wasm', file: 'tinyasr.wasm', sha256: 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7' }
/** Has to be distributed with the builds */
export const license: ReleaseFile = { source: 'LICENSE', file: 'LICENSE.txt', sha256: 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30' }
