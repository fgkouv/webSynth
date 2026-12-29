// The PercussionSynth core: a polyphonic instrument built around MembraneModel (the physical model).
//
//   - 16 voices, each a MembraneModel. A note takes a free voice, or steals the next one round-robin.
//   - The sound parameters are read when a note starts (they shape that note); Volume is read every block.
//   - The model is mono. Its sound is added to every output channel.
//   - The node has an audio input: it is passed through, and the drum is added on top,
//     so the synth in front of it keeps sounding.
//
// All the sound design lives in physical_model/PhysicalModel.h / .cpp.
// To change the instrument, edit those and run cpp/build.sh.
#pragma once
#include "audio_processor.h"
#include "PhysicalModel.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <new>

class PercussionProcessor : public AudioProcessor {
public:
    // The order here must match the list of controls in js/audio/percussion-node.js.
    enum Param { kStiffness = 0, kDamping, kThickness, kMaterial, kVolume, kParamCount };

    static const int kMaxPolyphony = 16;

    void prepare(float sampleRate, int channels) override {
        sampleRate_ = sampleRate > 0.0f ? sampleRate : 44100.0f;
        channels_   = std::min(std::max(channels, 1), kMaxChannels);
        if (voices_ == nullptr) {                        // build the voices once, here (see voiceStorage())
            voices_ = voiceStorage();
            for (int i = 0; i < kMaxPolyphony; ++i)
                new (&voices_[i]) Voice();
        }
        allNotesOff();                                   // start with every voice free
    }

    void setParam(int index, float value) override {
        switch (index) {
            case kStiffness: stiffness_ = value; break;  // 0..1
            case kDamping:   damping_   = value; break;  // 0..1
            case kThickness: thickness_ = value; break;  // 0.05..0.1 (metres)
            case kMaterial:  material_  = value; break;  // choice index: 0 = Bright metallic, 1 = Dark woody
            case kVolume:    volume_    = value; break;  // 0..100
            default: break;
        }
    }

    int paramCount() const override { return kParamCount; }

    void noteOn(int midiNote, float velocity) override {
        if (voices_ == nullptr) return;
        Voice& voice = voices_[allocateVoiceSlot()];

        MembraneModel::Params p;
        p.sampleRate  = sampleRate_;
        p.midiNote    = midiNote;
        p.velocity    = std::min(1.0f, std::max(0.05f, velocity));    // drives the strike force
        p.stiffness01 = stiffness_;
        p.damping01   = damping_;
        p.thickness   = thickness_;
        p.materialId  = static_cast<int>(std::lround(material_)) + 1;

        voice.model.noteOn(p);
        voice.midiNote = midiNote;
        voice.active   = true;
    }

    void noteOff(int midiNote) override {
        for (int i = 0; voices_ != nullptr && i < kMaxPolyphony; ++i)
            if (voices_[i].active && voices_[i].midiNote == midiNote)
                voices_[i].midiNote = -1;                // let the tail decay naturally
    }

    void allNotesOff() override {
        for (int i = 0; voices_ != nullptr && i < kMaxPolyphony; ++i) { voices_[i].active = false; voices_[i].midiNote = -1; }
    }

    void process(const float* const* in, float* const* out, int frames) override {
        if (frames > kMaxFrames) frames = kMaxFrames;
        const float masterGain = volume_ / 100.0f;

        std::fill_n(mono_.begin(), frames, 0.0f);

        // Render every active voice over the block.
        std::array<float, 256> scratch;
        for (int vi = 0; voices_ != nullptr && vi < kMaxPolyphony; ++vi) {
            Voice& v = voices_[vi];
            if (!v.active)
                continue;

            for (int pos = 0; pos < frames && v.active;) {
                const int num = std::min(frames - pos, static_cast<int>(scratch.size()));
                std::fill_n(scratch.begin(), num, 0.0f);

                const int produced = v.model.renderBlock(scratch.data(), num);
                for (int i = 0; i < produced; ++i)
                    mono_[pos + i] += scratch[i] * masterGain;
                pos += num;

                if (v.model.isFinished())
                    v.active = false;
            }
        }

        // The incoming audio passes through; the (mono) drum is added to every channel.
        for (int n = 0; n < frames; ++n) {
            const float drum = mono_[n];
            for (int c = 0; c < channels_; ++c)
                out[c][n] = in[c][n] + drum;
        }
    }

private:
    struct Voice {
        MembraneModel model;
        bool active = false;
        int midiNote = -1;
    };

    int allocateVoiceSlot() {
        for (int i = 0; i < kMaxPolyphony; ++i)
            if (!voices_[i].active)
                return i;

        const int slot = voiceCursor_;                   // all busy: steal the next one, round-robin
        voiceCursor_ = (voiceCursor_ + 1) % kMaxPolyphony;
        return slot;
    }

    // The voices' memory is reserved here, as zeroed static memory, and the voices are constructed in prepare().
    // (As plain members they would have to be stored, pre-filled, inside the .wasm file: about 200 KB.)
    static Voice* voiceStorage() {
        alignas(32) static unsigned char storage[sizeof(Voice) * kMaxPolyphony];
        return reinterpret_cast<Voice*>(storage);
    }

    Voice* voices_ = nullptr;
    std::array<float, kMaxFrames> mono_ {};
    int voiceCursor_ = 0;

    int channels_ = 2;
    float sampleRate_ = 44100.0f;

    // defaults
    float stiffness_ = 0.0f;
    float damping_   = 0.1f;
    float thickness_ = 0.05f;
    float material_  = 0.0f;
    float volume_    = 50.0f;
};
