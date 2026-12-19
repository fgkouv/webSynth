# webSynth

A browser synthesizer: 8-voice polyphony, oscillator, 24 dB lowpass filter, filter and amplitude envelopes,
a piano keyboard, and a camera mode where your arms, hands and face shape the wave and set the pitch.

## Run it
Open `index.html` in a browser. No server or install needed.
(Camera mode needs internet the first time, to download the pose and hand models.)

## Layout
```
index.html          the one page; loads the css and js below (script order matters)
css/style.css
js/
  main.js           wires everything together
  audio/            sound: oscillator, filter, filter-envelope, amplitude-envelope,
                    adsr (shared), voice, voice-manager (8-voice allocation)
  input/            ways to play: keyboard, and camera mode = pose-tracker (camera + body/hands),
                    gesture-map (anchor points -> wave + pitch), camera-mode (switch + wiring)
  ui/               knob widget, oscilloscope
build.js            optional: `node build.js` writes dist/webSynth.html, a single-file copy
dist/               generated output (don't edit)
```
Each file adds itself to one global object, `WS`, so the page also works when opened straight from disk.
