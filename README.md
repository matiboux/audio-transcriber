# Audio Transcriber

Online audio transcription tool for recordings and meetings.


## Transcription models

Models run in the browser with [Transformers.js](https://github.com/huggingface/transformers.js),
on WebGPU when available and on WebAssembly otherwise. TinyASR runs with
[its own WebAssembly engine](app/src/engine/tinyasr/README.md), on the processor. Audio never leaves the device.
The weights are downloaded from Hugging Face on first use, then cached by the browser,
as is the TinyASR engine, served by the app.

The catalog is in [`app/src/models/catalog.ts`](app/src/models/catalog.ts).

### Capabilities

What each family can do, and what the app currently offers (✅ offered, ➖ the model can but the app does not, ❌ no).

| Capability | Whisper | Distil-Whisper | Moonshine | Parakeet CTC | Cohere Transcribe 2 | TinyASR |
| --- | --- | --- | --- | --- | --- | --- |
| Languages | 99+ (16 offered) | English | English | English | 14 | 8, in three packs [7] |
| Language detection | ➖ [1] | ❌ | ❌ | ❌ | ✅ | ➖ [8] |
| Translation to English | ➖ [2] | ❌ | ❌ | ❌ | ❌ | ❌ |
| Segment timestamps | ✅ | ➖ [3] | ❌ | ❌ | ❌ | ✅ |
| Word timestamps | ➖ [4] | ➖ [4] | ❌ | ❌ | ✅ | ➖ [9] |
| Verbatim or clean mode | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Punctuation and capitals | ✅ | ✅ | ✅ | ❌ [5] | ✅ | ✅ |
| Speaker diarization [6] | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

1. Whisper identifies languages, but Transformers.js does not implement it yet and falls back to English,
   so the app always sends a language.
2. Not Large v3 Turbo, which [was not trained for translation](https://github.com/openai/whisper#available-models-and-languages).
3. Documented for [Distil-Whisper Large v3.5](https://huggingface.co/distil-whisper/distil-large-v3.5),
   not for Distil-Whisper Small.
4. Needs weights exported with cross-attentions, such as the `_timestamped` repositories
   (e.g. `onnx-community/whisper-base_timestamped`). The ones in the catalog do not have them.
5. [Parakeet CTC](https://huggingface.co/nvidia/parakeet-ctc-0.6b) writes in the lowercase English alphabet.
6. No speech model does it by itself, see below.
7. [Telegram TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) covers 75 languages. The catalog has
   the packs for English, Russian and Ukrainian, for French and German, and for Spanish, Italian and Portuguese.
8. A separate model, `tinylid`, does it.
9. The engine times each word, which the app groups into lines.

The table follows the model cards and the Transformers.js version pinned by the app.

### Subtitles

A transcript with timestamps or speakers can also be downloaded as SRT or WebVTT subtitles.

### Speaker diarization

Speakers are identified before transcribing, then each of their turns is transcribed on its own,
so it works with every model. Each line starts with the time of the turn and the speaker.

Two more models are downloaded on first use (about 33 MB). Voices are compared with WebGPU when
there is one, except on phones, and everything else runs on WebAssembly:

- [pyannote segmentation 3.0](https://huggingface.co/onnx-community/pyannote-segmentation-3.0) (MIT)
  finds speech and speaker changes.
- [WeSpeaker ResNet34-LM](https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM)
  ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), by the [WeSpeaker](https://github.com/wenet-e2e/wespeaker) authors)
  compares voices, which are then grouped.

The number of speakers is guessed unless set. Expect mistakes with overlapping voices,
similar voices, very short answers and noisy recordings.


### Offline use and speed

A service worker ([`app/public/sw.js`](app/public/sw.js)) keeps the app files in the browser, so the app can be
installed and opened without a network once it was visited twice. It also makes the page
[cross-origin isolated](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated),
which lets models run on several processor threads. It takes effect from the second visit, in Chromium and Firefox.
Safari does not support the `credentialless` mode it relies on, and stays on one thread.


## Getting started

### Development

Use this command to run the site locally for development:

```sh
docker compose watch
# or: docker compose up -d
```

Using `watch`, you'll benefit from file changes watching for sync & rebuild.

Use [DockerC](https://github.com/matiboux/dockerc) for shortened commands: `dockerc - @w`.

The site will be available at [http://localhost:8080](http://localhost:8080).


### Production

Use this command to run the site locally for production:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
# or: docker compose -f docker-compose.yml up -d
```

Use [DockerC](https://github.com/matiboux/dockerc) for shortened commands: `dockerc prod`.

The site will be available at [http://localhost:8080](http://localhost:8080).


## License

Copyright (c) 2024-2027 [Matiboux](https://github.com/matiboux) ([matiboux.me](https://matiboux.me))

Licensed under the [MIT License](https://opensource.org/license/MIT). You can see a copy in the [LICENSE](LICENSE) file.

The [TinyASR engine](app/src/engine/tinyasr/README.md), which the build downloads from its repository and the app serves,
is licensed under the Apache License 2.0.
