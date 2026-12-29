// The thin C interface that JavaScript calls. It owns one AudioProcessor and the audio buffers.
// Which C++ core goes in is chosen when building (see build.sh):
//     -DPROCESSOR_HEADER='"percussion_processor.h"' -DPROCESSOR=PercussionProcessor
// Nothing in the JavaScript host needs to change for a different core.
//
// Plain C++ with the standard library, compiled for WebAssembly. Everything lives in static memory.

#ifndef PROCESSOR_HEADER
#define PROCESSOR_HEADER "gain_processor.h"
#define PROCESSOR GainProcessor
#endif
#include PROCESSOR_HEADER

namespace {
    PROCESSOR g_processor;
    AudioProcessor* const g_core = &g_processor;

    float g_in [AudioProcessor::kMaxChannels][AudioProcessor::kMaxFrames];
    float g_out[AudioProcessor::kMaxChannels][AudioProcessor::kMaxFrames];
    int g_channels = 2;
}

#define EXPORT(name) __attribute__((export_name(#name)))

extern "C" {

EXPORT(wasm_create)
void wasm_create(float sampleRate, int channels) {
    g_channels = channels > AudioProcessor::kMaxChannels ? AudioProcessor::kMaxChannels : channels;
    g_core->prepare(sampleRate, g_channels);
}

EXPORT(wasm_param_count)
int wasm_param_count() { return g_core->paramCount(); }

EXPORT(wasm_set_param)
void wasm_set_param(int index, float value) { g_core->setParam(index, value); }

// Note events, for cores that play notes.
EXPORT(wasm_note_on)
void wasm_note_on(int midiNote, float velocity) { g_core->noteOn(midiNote, velocity); }

EXPORT(wasm_note_off)
void wasm_note_off(int midiNote) { g_core->noteOff(midiNote); }

EXPORT(wasm_all_notes_off)
void wasm_all_notes_off() { g_core->allNotesOff(); }

EXPORT(wasm_max_frames)
int wasm_max_frames() { return AudioProcessor::kMaxFrames; }

// JavaScript writes a block of audio into the input buffers, calls wasm_process, then reads the output buffers.
EXPORT(wasm_input_ptr)
float* wasm_input_ptr(int channel) { return g_in[channel]; }

EXPORT(wasm_output_ptr)
float* wasm_output_ptr(int channel) { return g_out[channel]; }

EXPORT(wasm_process)
void wasm_process(int frames) {
    if (frames > AudioProcessor::kMaxFrames) frames = AudioProcessor::kMaxFrames;
    const float* in [AudioProcessor::kMaxChannels];
    float*       out[AudioProcessor::kMaxChannels];
    for (int c = 0; c < g_channels; ++c) { in[c] = g_in[c]; out[c] = g_out[c]; }
    g_core->process(in, out, frames);
}

}  // extern "C"
