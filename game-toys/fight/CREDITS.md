# Credits

Everything you see and hear was made for this toy, from code in this folder: the figures and the place are sculpted by `tools/sculpt/`,
the porcelain painting by `src/render/paint.js`, the animation is hand-posed in `src/anim/`, and all sounds and music are synthesised by
`tools/sound/`. No outside models, textures, recordings, fonts or motion capture.

| What | Where from | Licence | In the finished toy? |
|---|---|---|---|
| three.js 0.188.0 (drawing library) | https://github.com/mrdoob/three.js | MIT | Yes, bundled in `play/toll.js`; notice in `play/LICENSES.txt` |
| meshoptimizer (thins the sculpted meshes) | https://github.com/zeux/meshoptimizer | MIT | No, build tool |
| esbuild (bundler) | https://github.com/evanw/esbuild | MIT | No, build tool |
| puppeteer-core (automatic play-testing) | https://github.com/puppeteer/puppeteer | Apache-2.0 | No, test tool |
