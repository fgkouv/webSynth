# webSynth

A browser synthesizer: 8-voice polyphony, oscillator, 24 dB lowpass filter, filter and amplitude envelopes,
a piano keyboard, and a camera mode where your arms, hands and face shape the wave and set the pitch.

## Run it
Open `index.html` in a browser. No server or install needed.
(Camera mode needs internet the first time, to download the pose and hand models.)

## How it's organised: a graph of audio nodes
The audio engine is a **graph**. Right now it has two nodes, the whole synth and then a gain stage written in C++:

    [ Synth ] ---> [ Gain (C++) ] ---> [ Output ] ---> speakers + oscilloscope

- `audio-node.js` defines what a node is: `input`, `output`, `build(ctx)`, `dispose()`.
- `graph.js` owns the AudioContext, the nodes and the connections (`add`, `connect`, `disconnect`, `remove`, `start`).
- `synth-node.js` is the synth packaged as a node. It has no input (it's a source) and its output goes to the graph.
- **Inside the synth node there are two input sources, one selected at a time** (`setSource`):
  - `wave`: the wave generators, 8 voices played by the piano keyboard (`oscillator.js`, `voice-manager.js`).
  - `camera`: the camera source (`camera-source.js`), one voice whose wave shape and pitch come from your body.
  Selecting one silences the other. Both share the same filter, envelopes and compressor.
- `wasm-node.js` is a node whose core is a C++ class (see below); `gain-node.js` is the example built on it.
- The piano keyboard, Camera mode's tracking and the oscilloscope sit outside the graph and talk to it.

To add an effect later: write a node with an `input` and an `output`, `graph.add(it)`, then
`graph.connect(synth, effect); graph.connect(effect, graph.output)`.

## The page is a picture of the graph
`index.html` draws each node as its own shape with its controls inside it:

    [ Input: piano / camera ] - - notes - - >  ( Synth )  ---audio--->  [ Gain (C++) ]  ---audio--->  [ Output + scope ]

- Nodes with the accent-coloured outline (Synth and Gain) are the audio nodes in the graph; the Input (dashed) and
  the Output (plain) are not.
- The **Synth** is a circle holding the oscillator, filter, filter envelope and amplitude envelope controls.
- The **Gain (C++)** node holds its knob and a status line. The **Output** node holds the oscilloscope.
- The **Input** (piano, or the camera view in Camera mode) isn't an audio node: it sends notes to the synth,
  so it is drawn with a dashed "notes" edge.
- `js/ui/graph-view.js` draws the edges. The solid "audio" arrows come straight from `graph.edges()`, so if the
  graph's connections change, the picture follows. The arrows flow while sound is playing.
- On wide screens the nodes sit side by side; on narrower screens they stack, and on a phone the circle becomes a
  rounded card so it fits.

**Arranging the nodes.** Every node has two handles on its border (`js/ui/node-layout.js`):
- the move handle (top of the border): drag to move the node, or focus it and use the arrow keys (8 px, Shift for 32 px);
- the resize handle (lower-right edge; on the circle, its rim): drag to scale the node, or use the arrow keys (5% a press).
Resizing scales the whole node, controls included, from 40% to 160%, so the circle stays round and the controls stay
inside it. Nodes stay inside the page sideways and can't go above the top; the page grows to hold nodes moved below.
Pressing on a node brings it to the front. The edges follow the nodes wherever they go. The arrangement is saved in
the browser (separately for wide, medium and phone widths), and **Reset layout** in the header puts everything back.

The yellow outline marks the audio nodes (Synth and Gain). New audio nodes should add the `gnode-audio` class.

To show a new node: add its shape to `index.html`, then in `main.js` call `view.node(node, element)` and add it to the
`createNodeLayout` list.

## C++ nodes (WebAssembly)
A node can run C++ code that processes the audio one sample at a time. The C++ is compiled to WebAssembly and runs
in an AudioWorklet on the browser's audio thread.

    cpp/audio_processor.h   the interface a C++ core implements: prepare(), setParam(), process()
    cpp/gain_processor.h    the example core: multiplies each sample by a gain (smoothed, so no clicks)
    cpp/wasm_api.cpp        the small C interface JavaScript calls; picks which core is compiled in
    cpp/build.sh            compiles to WebAssembly and writes js/audio/wasm/gain-wasm.js

Where the C++ runs (`wasm-node.js` tries these in order and uses the first that works):
1. **AudioWorklet**, the browser's audio thread. The script is passed to the browser as a Blob URL, or as a `data:`
   URL when the page is opened from disk, because Chrome refuses Blob URLs and relative files on `file://` pages.
2. **Main thread**, via a ScriptProcessorNode, for browsers that won't load a worklet from a local file.
   It runs the same compiled C++ but adds a little delay, and the node's status line says "compatibility mode".
3. If neither works, the audio passes through unprocessed and the status line says why.
Serving the folder (`python3 -m http.server`, then open http://localhost:8000) is the most reliable way to get the AudioWorklet.

How it fits together: the worklet (`wasm-worklet.js`) gets 128 samples from the browser, copies them into the
module's input buffers, calls `wasm_process()`, and copies the result out. `wasm-node.js` is generic: it loads the
module, makes a knob per parameter, and forwards knob changes to `setParam()`. It doesn't know what the C++ does.

To rebuild after editing the C++: `bash cpp/build.sh` (needs `clang++` and `wasm-ld`; Ubuntu: `apt install clang lld`),
then `node build.js` if you want the single-file copy. The compiled module is embedded in
`js/audio/wasm/gain-wasm.js`, so running the page needs no compiler.

To add another C++ node: write a class like `GainProcessor`, point `PROCESSOR` in `wasm_api.cpp` at it, rebuild,
and add a small JS file like `gain-node.js` that lists its parameters.

## Layout
```
index.html          the one page; loads the css and js below (script order matters)
css/style.css
js/
  main.js           builds the graph, connects the input modes and the scope
  audio/            the audio engine: audio-node (node contract), graph (context + nodes + connections),
                    synth-node (the whole synth as one node), and what's inside it: oscillator, camera-source,
                    filter, filter-envelope, amplitude-envelope, adsr (shared), voice, voice-manager;
                    plus the C++ node: wasm-node (generic host), wasm-worklet (audio thread), gain-node (example),
                    wasm/gain-wasm.js (generated)
  input/            ways to play: keyboard, and camera mode = pose-tracker (camera + body/hands),
                    gesture-map (anchor points -> wave + pitch), camera-mode (switch + wiring)
  ui/               knob widget, oscilloscope, graph-view (draws the edges between the node shapes)
cpp/                the C++ source and its build script (see above)
build.js            optional: `node build.js` writes dist/webSynth.html, a single-file copy
dist/               generated output (don't edit)
```
Each file adds itself to one global object, `WS`, so the page also works when opened straight from disk.
