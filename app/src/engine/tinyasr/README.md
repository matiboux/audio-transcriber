# TinyASR engine

`tinyasr.ts` calls the WebAssembly engine of [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr)
as its [web demo](https://dkaraush.github.io/tinyasr/web/) does, through the C API of `include/tinyasr.h`.

The engine is [licensed under the Apache License 2.0](https://github.com/dkaraush/tinyasr/blob/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/LICENSE).
It is not committed here: [`fetch-tinyasr.ts`](../../../scripts/fetch-tinyasr.ts) downloads it from GitHub,
with its license, from the commit and with the checksums set in [`release.ts`](release.ts). `pnpm run dev`
and `pnpm run build` run it first, so both need access to GitHub the first time.

The app serves these files itself, and the browser only downloads the engine along with the first TinyASR
model. It only runs if it has the expected checksum.

The relaxed SIMD build is faster, the other one is for browsers without it. The demo also has
multithreaded builds, which need cross-origin isolation headers that GitHub Pages cannot send.
