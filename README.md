# webSynth

A browser synthesizer: 8-voice polyphony, oscillator, 24 dB lowpass filter, filter and amplitude envelopes,
a piano keyboard, and a camera mode where your arms, hands and face shape the wave and set the pitch.

## Run it
Open `index.html` in a browser. No server or install needed.
(Camera mode needs internet the first time, to download the pose and hand models.)

## How it's organised: a graph of audio nodes
The audio engine is a **graph**. Right now it has one node, the whole synth:

    [ Synth ] ---> [ Output ] ---> speakers + oscilloscope

- `audio-node.js` defines what a node is: `input`, `output`, `build(ctx)`, `dispose()`.
- `graph.js` owns the AudioContext, the nodes and the connections (`add`, `connect`, `disconnect`, `remove`, `start`).
- `synth-node.js` is the synth packaged as a node. It has no input (it's a source) and its output goes to the graph.
- **Inside the synth node there are two input sources, one selected at a time** (`setSource`):
  - `wave`: the wave generators, 8 voices played by the piano keyboard (`oscillator.js`, `voice-manager.js`).
  - `camera`: the camera source (`camera-source.js`), one voice whose wave shape and pitch come from your body.
  Selecting one silences the other. Both share the same filter, envelopes and compressor.
- The piano keyboard, Camera mode's tracking and the oscilloscope sit outside the graph and talk to it.

To add an effect later: write a node with an `input` and an `output`, `graph.add(it)`, then
`graph.connect(synth, effect); graph.connect(effect, graph.output)`.

## Layout
```
index.html          the one page; loads the css and js below (script order matters)
css/style.css
js/
  main.js           builds the graph, connects the input modes and the scope
  audio/            the audio engine: audio-node (node contract), graph (context + nodes + connections),
                    synth-node (the whole synth as one node), and what's inside it: oscillator, camera-source,
                    filter, filter-envelope, amplitude-envelope, adsr (shared), voice, voice-manager
  input/            ways to play: keyboard, and camera mode = pose-tracker (camera + body/hands),
                    gesture-map (anchor points -> wave + pitch), camera-mode (switch + wiring)
  ui/               knob widget, oscilloscope
build.js            optional: `node build.js` writes dist/webSynth.html, a single-file copy
dist/               generated output (don't edit)
```
Each file adds itself to one global object, `WS`, so the page also works when opened straight from disk.
