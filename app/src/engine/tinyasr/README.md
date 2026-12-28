# TinyASR engine

`tinyasr.ts` calls the WebAssembly engine of [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr)
as its [web demo](https://dkaraush.github.io/tinyasr/web/) does, through the C API of `include/tinyasr.h`.

The engine is [licensed under the GNU GPL v3.0 or later](https://github.com/dkaraush/tinyasr/blob/39021c5372df3d311c9968583c60331e03ab097b/LICENSE),
unlike this repository, so it is neither committed here nor served with the app. The browser downloads it
from GitHub along with the first TinyASR model, from the commit set in [`source.ts`](source.ts), where its
source is. It only runs if it has the checksum set there.

The relaxed SIMD build is faster, the other one is for browsers without it. The demo also has
multithreaded builds, which need cross-origin isolation headers that GitHub Pages cannot send.
