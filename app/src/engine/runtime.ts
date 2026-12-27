// How models run, for the workers that load them
import { env, LogLevel } from '@huggingface/transformers'

// Serve the runtime with the app instead of fetching it from a CDN
import asyncifyWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import asyncifyMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import plainWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import plainMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'

env.allowLocalModels = false
// Keep the build the library picked for this browser: older Safari needs the plain one
const defaultPaths = env.backends.onnx.wasm!.wasmPaths as { mjs?: string } | undefined
env.backends.onnx.wasm!.wasmPaths = defaultPaths?.mjs && !String(defaultPaths.mjs).includes('asyncify')
	? { wasm: plainWasmUrl, mjs: plainMjsUrl }
	: { wasm: asyncifyWasmUrl, mjs: asyncifyMjsUrl }

/** Makes the library and ONNX Runtime tell everything, which is a lot */
export function setVerbose(verbose: boolean)
{
	if (verbose)
	{
		env.logLevel = LogLevel.DEBUG
	}
}
