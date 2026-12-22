// Example core: multiplies the audio by a gain, one sample at a time.
// The gain glides to its new value (about 5 ms) so turning the knob doesn't click.
#pragma once
#include "audio_processor.h"

class GainProcessor : public AudioProcessor {
public:
    enum Param { kGain = 0, kParamCount };

    void prepare(float sampleRate, int channels) override {
        channels_ = channels > kMaxChannels ? kMaxChannels : channels;
        smooth_ = 1.0f / (0.005f * sampleRate + 1.0f);   // one-pole smoother, time constant ~5 ms
        current_ = target_;
    }

    void setParam(int index, float value) override {
        if (index == kGain) target_ = value;             // linear gain: 1.0 = unchanged
    }

    int paramCount() const override { return kParamCount; }

    void process(const float* const* in, float* const* out, int frames) override {
        for (int n = 0; n < frames; ++n) {
            current_ += (target_ - current_) * smooth_;  // one smoothing step per sample
            for (int c = 0; c < channels_; ++c)
                out[c][n] = in[c][n] * current_;
        }
    }

private:
    int channels_ = 2;
    float target_ = 1.0f;
    float current_ = 1.0f;
    float smooth_ = 0.01f;
};
