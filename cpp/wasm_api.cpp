// The thin C interface that JavaScript calls. It owns one AudioProcessor and the audio buffers.
// To run a different C++ core, change PROCESSOR below (and its #include); nothing else here, and nothing
// in the JavaScript host, needs to change.
//
// This is "freestanding" C++: no standard library, no heap, no exceptions. Everything lives in static memory.

#include "gain_processor.h"

#define PROCESSOR GainProcessor

extern "C" void __cxa_pure_virtual() { for (;;) {} }   // required by the compiler for abstract classes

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
