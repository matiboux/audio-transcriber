# TinyASR engine

`tinyasr.ts` calls the WebAssembly engine of [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr)
as its [web demo](https://dkaraush.github.io/tinyasr/web/) does, through the C API of `include/tinyasr.h`.

The engine is [licensed under the Apache License 2.0](https://github.com/dkaraush/tinyasr/blob/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/LICENSE).
It is neither committed here nor served with the app: the browser downloads it from GitHub along with the
first TinyASR model, from the commit set in [`source.ts`](source.ts), where its source is. It only runs if
it has the checksum set there.

The relaxed SIMD build is faster, the other one is for browsers without it. The demo also has
multithreaded builds, which need cross-origin isolation headers that GitHub Pages cannot send.
