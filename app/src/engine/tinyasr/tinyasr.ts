// Runs TinyASR with its own WebAssembly engine, as its web demo does (see README.md)

/** Beam width of the decoder, 0 for the default of the library */
const BEAM = 0
const ERROR_BYTES = 512

/** The part of the C API used here, pointers are numbers */
interface Engine
{
	memory: WebAssembly.Memory
	tinyasr_alloc(bytes: number): number
	tinyasr_dealloc(pointer: number, bytes: number): void
	tinyasr_load(asr: number, asrBytes: number, vad: number, vadBytes: number, error: number, errorBytes: number): number
	tinyasr_set_para(model: number, para: number, paraBytes: number, error: number, errorBytes: number): number
	tinyasr_file_new(model: number, language: number, beam: number, error: number, errorBytes: number): number
	tinyasr_file_push(file: number, samples: number, count: number): void
	tinyasr_file_finish(file: number): void
	tinyasr_file_next(file: number): number
	tinyasr_file_free(file: number): void
}

/** A word, or a line break marked as joined to the one before */
interface TinyAsrWord
{
	text: string
	/** In seconds */
	start: number
	end: number
	join?: boolean
}

export interface TinyAsrResult
{
	text: string
	chunks: { text: string, timestamp: [number, number] }[]
}

export interface TinyAsrFiles
{
	/** Speech recognition, for one or a few languages */
	model: Uint8Array
	/** Finds speech in the audio */
	vad: Uint8Array
	/** Breaks long text into paragraphs */
	paragraphs: Uint8Array
}

export async function createTinyAsr(wasm: BufferSource, { model, vad, paragraphs }: TinyAsrFiles)
{
	const { instance } = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } })
	const engine = instance.exports as unknown as Engine

	// Views are made anew each time, the memory can grow on any call
	const bytes = () => new Uint8Array(engine.memory.buffer)
	const readString = (pointer: number) =>
	{
		const memory = bytes()
		return new TextDecoder().decode(memory.slice(pointer, memory.indexOf(0, pointer)))
	}

	/** Copies data into the engine for the time of a call */
	function withBytes<T>(data: Uint8Array, call: (pointer: number, length: number) => T): T
	{
		const pointer = engine.tinyasr_alloc(data.length)
		bytes().set(data, pointer)
		try
		{
			return call(pointer, data.length)
		}
		finally
		{
			engine.tinyasr_dealloc(pointer, data.length)
		}
	}

	/** Makes a call that returns nothing and writes why when it fails */
	function checked(call: (error: number, errorBytes: number) => number, failure: string): number
	{
		const error = engine.tinyasr_alloc(ERROR_BYTES)
		bytes().fill(0, error, error + ERROR_BYTES)
		const result = call(error, ERROR_BYTES)
		const reason = readString(error)
		engine.tinyasr_dealloc(error, ERROR_BYTES)
		if (!result)
		{
			throw new Error(reason || failure)
		}
		return result
	}

	const loaded = withBytes(model, (asr, asrBytes) => withBytes(vad, (vadPointer, vadBytes) =>
		checked((...error) => engine.tinyasr_load(asr, asrBytes, vadPointer, vadBytes, ...error), 'Could not load the model'),
	))
	withBytes(paragraphs, (para, paraBytes) =>
		checked((...error) => engine.tinyasr_set_para(loaded, para, paraBytes, ...error), 'Could not load the paragraph model'),
	)

	/** Text said in audio at 16 kHz */
	return function transcribe(audio: Float32Array, language: string): TinyAsrResult
	{
		const file = withBytes(new TextEncoder().encode(`${language}\0`), code =>
			checked((...error) => engine.tinyasr_file_new(loaded, code, BEAM, ...error), 'Could not start recognition'),
		)
		const words: TinyAsrWord[] = []
		const drain = () =>
		{
			for (let found = engine.tinyasr_file_next(file); found; found = engine.tinyasr_file_next(file))
			{
				words.push(...JSON.parse(readString(found)) as TinyAsrWord[])
			}
		}

		try
		{
			withBytes(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength), pointer =>
				engine.tinyasr_file_push(file, pointer, audio.length),
			)
			drain()
			engine.tinyasr_file_finish(file)
			drain()
		}
		finally
		{
			engine.tinyasr_file_free(file)
		}

		return {
			text: words.map((word, i) => i && !word.join ? ` ${word.text}` : word.text).join(''),
			chunks: words.map(({ text, start, end }) => ({ text, timestamp: [ start, end ] })),
		}
	}
}
