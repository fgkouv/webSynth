// The interface every C++ audio core implements. The JavaScript side (js/audio/wasm-node.js) knows
// nothing about gain, filters, etc.: it hands audio to whichever AudioProcessor is compiled in.
#pragma once

class AudioProcessor {
public:
    static const int kMaxChannels = 2;
    static const int kMaxFrames = 1024;   // the browser delivers 128 frames at a time

    // Called once, before any audio. channels is how many channels process() will be given.
    virtual void prepare(float sampleRate, int channels) = 0;

    // A control changed (from a knob, say). index is the parameter's position, value its new value.
    virtual void setParam(int index, float value) = 0;
    virtual int paramCount() const = 0;

    // Planar audio: in[c][n] and out[c][n] are sample n of channel c. Called once per block of audio.
    // Do the work one sample at a time.
    virtual void process(const float* const* in, float* const* out, int frames) = 0;

    // Note events, for cores that play notes (an instrument). Effects can ignore them.
    // velocity is 0..1. They arrive between blocks of audio.
    virtual void noteOn(int midiNote, float velocity)  { (void) midiNote; (void) velocity; }
    virtual void noteOff(int midiNote)                 { (void) midiNote; }
    virtual void allNotesOff()                         {}
};
