# webSynth

A browser synthesizer built as a **graph of audio nodes**: an 8-voice synth, a percussion instrument and a gain stage
written in C++ (compiled to WebAssembly), and an oscilloscope. You can play it with a piano keyboard or with your
arms, hands and face through the camera.

    Input (piano / camera) - - notes - ->  ( Synth )  --->  [ PercussionSynth (C++) ]  --->  [ Gain (C++) ]  --->  [ Output ]

## Run it
- Open **`index.html`** in a browser. No server and nothing to install.
- Or open **`dist/webSynth.html`**: the same page as one self-contained, minified file.
- Camera mode needs internet the first time (it downloads the pose and hand models).
- The AudioWorklet loads most reliably from a local server: `python3 -m http.server`, then open http://localhost:8000.
  Opened straight from disk it still works (see "Where the C++ runs").

## The graph
- `js/audio/audio-node.js` defines a node: `input`, `output`, `build(ctx)`, `dispose()`.
- `js/audio/graph.js` owns the AudioContext, the nodes and the connections (`add`, `connect`, `disconnect`, `remove`, `start`).
- **Synth** (`synth-node.js`): the whole synth as one node. It has two input sources, one selected at a time:
  the **wave generators** (8 voices, played by the keyboard) or the **camera** (one voice whose wave shape and pitch
  come from your body). Both go through the same filter, envelopes and compressor.
- **PercussionSynth** (`percussion-node.js`): a physical model of a struck plate or membrane, in C++. It plays the
  same notes as the synth and adds its sound on top of whatever arrives at its input.
- **Gain (C++)** (`gain-node.js`): a gain stage in C++, the simplest example of a C++ node.
- **Output**: the speakers, with the oscilloscope showing what arrives.

To add an effect: write a node with an `input` and an `output`, `graph.add(it)`, then `graph.connect(a, it); graph.connect(it, b)`.

## The page is a picture of the graph
`index.html` draws each node as its own shape with its controls inside it. The Synth is a circle; the other nodes are
cards running down the right-hand side (on narrower screens everything stacks, and on a phone the circle becomes a card).
- The **yellow outline** marks the audio nodes (Synth, PercussionSynth, Gain). New audio nodes add the `gnode-audio` class.
- `js/ui/graph-view.js` draws the edges. The solid "audio" arrows come straight from `graph.edges()`, so if the graph's
  connections change, the picture follows. They flow while sound is playing. The dashed "notes" arrows show that the
  Input plays the Synth and the PercussionSynth; the Input is not an audio node.
- **Arranging the nodes.** Each node has a move handle (top of its border) and a resize handle (lower-right edge; on the
  circle, its rim) (`js/ui/node-layout.js`). Drag them, or focus one and use the arrow keys. Resizing scales the whole
  node, controls included (40% to 160%). Nodes stay inside the page, the edges follow, pressing a node brings it to the
  front, the arrangement is remembered per screen width, and **Reset layout** puts everything back.
- To show a new node: add its shape to `index.html`, then in `main.js` call `view.node(node, element)` and add it to
  the `createNodeLayout` list.

## C++ nodes (WebAssembly)
A node can run C++ that processes the audio one sample at a time. The C++ is compiled to WebAssembly and runs in an
AudioWorklet on the browser's audio thread.

    cpp/audio_processor.h        the interface a core implements: prepare(), setParam(), process(), and note events
    cpp/gain_processor.h         example core: multiplies each sample by a gain (smoothed so it doesn't click)
    cpp/percussion_processor.h   the PercussionSynth core: 16 voices of MembraneModel, parameters, note handling
    cpp/physical_model/          PhysicalModel.h / .cpp: the MembraneModel class that makes the sound
    cpp/wasm_api.cpp             the small C interface JavaScript calls; the core is chosen when building
    cpp/build.sh                 compiles everything and embeds the results in js/audio/wasm/*.js

**Changing the instrument.** The sound is made entirely by `cpp/physical_model/PhysicalModel.h/.cpp`. Edit them,
run `bash cpp/build.sh`, and the page plays the new sound. No JavaScript changes are needed (as long as the controls
stay the same). The model is standard C++17 with no external libraries.

**The PercussionSynth's controls** are Stiffness, Damping, Thickness, Material (Bright metallic or Dark woody) and
Master Volume. Their order is the `Param` enum in `percussion_processor.h` and the `params` list in
`js/audio/percussion-node.js`; if the two ever disagree the node's status line says so. Stiffness, Damping, Thickness and
Material shape each new note as it starts; Master Volume acts immediately. Pressing nearer the bottom of a piano key
strikes harder (velocity 0.25 to 1; computer keys play at 0.8).

**To add another C++ node:** write a class like `GainProcessor`, add a `build` line in `cpp/build.sh`, and a small JS file
like `gain-node.js` that lists its controls. `js/audio/wasm-node.js` is generic and needs no changes.

### Where the C++ runs
`wasm-node.js` tries these in order and uses the first that works:
1. **AudioWorklet**, the browser's audio thread. The script is given to the browser as a Blob URL, or as a `data:` URL
   when the page is opened from disk, because Chrome refuses Blob URLs and relative files on `file://` pages.
2. **Main thread**, through a ScriptProcessorNode, for browsers that won't load a worklet from a local file. Same C++,
   a little more delay; the status line says "compatibility mode".
3. If neither works, the audio passes through unprocessed and the status line says why.

The PercussionSynth also exists in a **SIMD** build, used automatically when the browser supports WebAssembly SIMD
(with the plain build as the fallback). Both builds produce identical output.

## Building
- **C++ to WebAssembly:** `bash cpp/build.sh`. Needs `clang++` with a WASI C/C++ library and nothing else.
  Ubuntu/Debian: `apt install clang lld wasi-libc libc++-dev-wasm32 libc++abi-dev-wasm32 libclang-rt-dev-wasm32`.
  Elsewhere: install [wasi-sdk](https://github.com/WebAssembly/wasi-sdk) and run `CXX=/opt/wasi-sdk/bin/clang++ bash cpp/build.sh`.
  The compiled modules are already in `js/audio/wasm/`, so running the page needs no compiler.
- **Single file:** `node build.js` writes `dist/webSynth.html`. Run `npm install` first to have the JavaScript minified
  (it uses terser); without it the build still works and leaves the JavaScript as it is. `node build.js --no-min` skips
  minification. (`npm run build:cpp` and `npm run build` do the same.)

## Performance notes
Measured here, with all 16 percussion voices sounding at once on low notes (the most expensive case):

| | cost on the audio thread |
|---|---|
| model as first ported | 10.3% of one thread |
| plain build, optimized | 6.9% |
| SIMD build | 2.9% |

- The optimization in the model is a decay-only loop used once the 5 ms strike pulse is over (the force is then exactly
  zero, so skipping it changes nothing: the output is byte-identical to before).
- `-O3` matters (`-O2` is much slower here). `-ffast-math` and `wasm-opt` were tried and not used: slower or no faster,
  and `-ffast-math` would change the numbers.
- The oscilloscope's analysis was reworked to cost about 7 times less main-thread time (88 to 12 ms per second while a
  note plays), with the same picture.
- Dense chords can add up past full scale (20 simultaneous strikes reach about 1.9); lower Master Volume or the Gain
  node if that happens.

## Layout
```
index.html           the page; loads the css and js below (script order matters)
css/style.css
js/
  main.js            builds the graph, connects the input modes, the scope and the node layout
  audio/             the audio engine: audio-node, graph, synth-node and what's inside it (oscillator, camera-source,
                     filter, filter-envelope, amplitude-envelope, adsr, voice, voice-manager);
                     the C++ nodes: wasm-node (generic host), wasm-worklet (audio thread), gain-node, percussion-node;
                     wasm/ (generated: the compiled modules as base64)
  input/             ways to play: keyboard, and camera mode = pose-tracker + gesture-map + camera-mode
  ui/                knob, choice, oscilloscope, graph-view, node-layout
cpp/                 the C++ source and its build script (see above); cpp/build/ holds the compiled .wasm files
build.js             bundles everything into dist/webSynth.html
package.json         optional, only for the minifier
dist/                generated output (don't edit)
```
Each JavaScript file adds itself to one global object, `WS`, so the page also works when opened straight from disk.
