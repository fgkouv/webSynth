#pragma once

#include <array>

// Modal plate/membrane voice. No heap allocation: safe to re-trigger on the audio thread.
class MembraneModel
{
public:
    struct Params
    {
        double sampleRate = 44100.0;
        int midiNote = 60;
        float velocity = 1.0f;      // [0, 1] -> strike force
        float stiffness01 = 0.0f;   // [0, 1] -> overtones: membrane (0) to stiff plate (1)
        float damping01 = 0.1f;     // [0, 1] -> sigma0
        float thickness = 0.05f;    // [0.05, 0.1] m, thicker rings longer
        int materialId = 1;         // 1 = Bright metallic, 2 = Dark woody
        int maxGridModes = 24;      // clamped to kMaxGrid
    };

    // Computes all coefficients and restarts the voice. Call on note-on.
    void noteOn (const Params& params) noexcept;

    // Restarts the current note without recomputing coefficients.
    void reset() noexcept;

    // ADDS up to numSamples of this voice into output.
    // Returns the number of samples produced (less than numSamples once finished).
    int renderBlock (float* output, int numSamples) noexcept;

    bool isFinished() const noexcept { return sampleIndex >= durationSamples; }

private:
    static constexpr int kMaxGrid = 24;
    static constexpr int kLanes = 8;            // resonators processed together
    static constexpr int kCapacity = 304;       // >= 24 * 25 / 2, multiple of kLanes
    static constexpr int kBlock = 64;           // internal processing block
    static constexpr double kPeakLevel = 0.5;   // ceiling of one voice at full velocity

    using Bank = std::array<double, kCapacity>;

    void processChunk (int first, const double* exc, double* mix, int num) noexcept;

    // The same once the strike pulse is over: the force is zero, so it is a pure decay and the force term is skipped.
    void processChunkFree (int first, double* mix, int num) noexcept;

    alignas (32) Bank coeffCur {}, coeffPrev {}, coeffForce {}, state1 {}, state2 {};

    int numResonators = 0;                      // always a multiple of kLanes
    int durationSamples = 0;
    int strikeSamples = 0;
    int sampleIndex = 0;

    double sampleRate = 44100.0;
    double strikeForce = 1.0;
    double outputGain = 0.0;
    double envelope = 1.0;
    double envelopeStep = 1.0;
};
