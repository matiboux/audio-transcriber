# Audio Transcriber

Online audio transcription tool for recordings and meetings.


## Transcription models

Models run in the browser with [Transformers.js](https://github.com/huggingface/transformers.js),
on WebGPU when available and on WebAssembly otherwise. Audio never leaves the device.
The weights are downloaded from Hugging Face on first use, then cached by the browser.

The catalog is in [`app/src/models/catalog.ts`](app/src/models/catalog.ts).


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

Copyright (c) 2024-2025 [Matiboux](https://github.com/matiboux) ([matiboux.me](https://matiboux.me))

Licensed under the [MIT License](https://opensource.org/license/MIT). You can see a copy in the [LICENSE](LICENSE) file.
