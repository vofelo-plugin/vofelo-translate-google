# org.vofelo.google

The VOFELO v1 implementation lives under `native/`. The repository root retains the legacy Pot entry and settings. Keep releases for each format separate.

The translate export URL-encodes each language and text parameter. It splits long requests at whitespace or punctuation where possible. The entire request fails if any segment fails, or if it would need more than 16 calls. Verify both zh-CN and en and check a multi-line query over the encoded request limit.

For a single word the same Google request asks for pronunciation and examples. Optional `phonetic` is the source reading, never the target transliteration. `examples` holds up to three distinct plain-text sentences from examples and definitions. Missing metadata leaves the translation usable. The ordinary `text` stays suitable for speech and copying. Version 1.2.0 also returns `pronunciations`, `sentences` and part-of-speech groups in `senses` from the same request. Keep unlabelled readings unlabelled. Do not infer regions, audio or example translations.

From this directory in Windows PowerShell run `.\package.ps1`. The package is written to `out/` with its manifest at the ZIP root. Import the resulting `.vofplugin` through VOFELO, review the requested permissions, configure and enable it. Keep built packages and user configuration out of Git.

For a Standard build, supply the reviewed artifact to the application packager and record its exact SHA-256 and source revision in the application's plugin lock. Never reuse a published version for changed content.
