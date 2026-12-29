#include "PhysicalModel.h"

#include <algorithm>
#include <cmath>

namespace
{
    constexpr double kPi = 3.141592653589793238462643383279502884;
    constexpr double kStrikeX = 0.2;            // fraction of the side length
    constexpr double kStrikeY = 0.7;            // fraction of the side length
    constexpr double kStrikeSeconds = 0.005;
}

void MembraneModel::noteOn (const Params& p) noexcept
{
    sampleRate = p.sampleRate > 0.0 ? p.sampleRate : 44100.0;

    const double dt        = 1.0 / sampleRate;
    const double note      = std::clamp (static_cast<double> (p.midiNote), 0.0, 127.0);
    const double f0        = 440.0 * std::pow (2.0, (note - 69.0) / 12.0);
    const double stiffness = std::clamp (static_cast<double> (p.stiffness01), 0.0, 1.0);
    const double sigma0    = p.damping01;

    // Thicker (heavier) objects lose energy more slowly. Wood damps overtones harder.
    const double massScale = 0.05 / std::clamp (static_cast<double> (p.thickness), 0.05, 0.1);
    const double hfLoss    = (p.materialId == 1 ? 0.3 : 6.0) * (0.1 + sigma0);

    // Short enough that the strike always excites the fundamental.
    strikeSamples = std::max (4, static_cast<int> (std::min (kStrikeSeconds, 0.5 / f0) * sampleRate));

    const int grid = std::clamp (p.maxGridModes, 1, kMaxGrid);

    // Modes with equal m^2 + n^2 share a frequency and, with the strike and pickup at
    // the same point, collapse into one resonator.
    std::array<double, kMaxGrid> sx {}, sy {};
    for (int i = 0; i < grid; ++i)
    {
        sx[i] = std::sin (kPi * (i + 1) * kStrikeX);
        sy[i] = std::sin (kPi * (i + 1) * kStrikeY);
    }

    std::array<double, 2 * kMaxGrid * kMaxGrid + 1> gain {};
    for (int m = 1; m <= grid; ++m)
        for (int n = 1; n <= grid; ++n)
        {
            const double shape = sx[m - 1] * sy[n - 1];
            gain[m * m + n * n] += shape * shape;
        }

    double peakBound = 0.0;    // worst-case output of a full-velocity strike
    int count = 0;

    for (int key = 2; key <= 2 * grid * grid; ++key)
    {
        if (gain[key] < 1.0e-20)    // no such mode, or strike point sits on a node
            continue;

        // Stiff membrane, with tension and bending stiffness solved so that the
        // (1,1) mode is exactly f0. ratio is 1 for that mode (key == 2).
        const double ratio = 0.5 * key;
        const double freq  = f0 * std::sqrt ((1.0 - stiffness) * ratio + stiffness * ratio * ratio);

        if (freq >= 0.45 * sampleRate)    // frequencies only rise with key
            break;

        // Exact resonator: no pitch warping, stable at any frequency.
        const double theta = 2.0 * kPi * freq * dt;
        const double r     = std::exp (-(sigma0 + hfLoss * (key - 2)) * massScale * dt);

        coeffCur[count]   = 2.0 * r * std::cos (theta);
        coeffPrev[count]  = -r * r;
        coeffForce[count] = dt * dt * gain[key];

        // Bound this resonator's swing: by the pulse area for slow modes, and by
        // twice the static deflection for modes much faster than the strike.
        const double half = std::sin (0.5 * theta);
        peakBound += coeffForce[count] * std::min (0.5 * strikeSamples / std::sin (theta),
                                                   0.5 / (half * half));
        ++count;
    }

    // Pad with silent resonators up to a whole chunk.
    for (; count % kLanes != 0; ++count)
        coeffCur[count] = coeffPrev[count] = coeffForce[count] = 0.0;

    numResonators   = count;
    durationSamples = static_cast<int> (sampleRate);    // 1 s tail
    strikeForce     = std::clamp (static_cast<double> (p.velocity), 0.0, 1.0);
    outputGain      = peakBound > 0.0 ? kPeakLevel / peakBound : 0.0;
    envelopeStep    = std::exp (-(5.0 + 5.0 * sigma0) * dt);

    reset();
}

void MembraneModel::reset() noexcept
{
    sampleIndex = 0;
    envelope = 1.0;
    state1.fill (0.0);
    state2.fill (0.0);
}

// Runs kLanes resonators over a whole block, keeping their state in registers.
void MembraneModel::processChunk (int first, const double* exc, double* mix, int num) noexcept
{
    double c1[kLanes], c2[kLanes], f[kLanes], y1[kLanes], y2[kLanes];

    for (int k = 0; k < kLanes; ++k)
    {
        c1[k] = coeffCur[first + k];
        c2[k] = coeffPrev[first + k];
        f[k]  = coeffForce[first + k];
        y1[k] = state1[first + k];
        y2[k] = state2[first + k];
    }

    for (int n = 0; n < num; ++n)
    {
        const double e = exc[n];
        double y[kLanes];

        for (int k = 0; k < kLanes; ++k)
        {
            y[k]  = c1[k] * y1[k] + c2[k] * y2[k] + f[k] * e;
            y2[k] = y1[k];
            y1[k] = y[k];
        }

        mix[n] += ((y[0] + y[4]) + (y[1] + y[5])) + ((y[2] + y[6]) + (y[3] + y[7]));
    }

    for (int k = 0; k < kLanes; ++k)
    {
        state1[first + k] = y1[k];
        state2[first + k] = y2[k];
    }
}

// Same as processChunk with a zero force (adding force * 0 never changes a value, so the result is identical).
void MembraneModel::processChunkFree (int first, double* mix, int num) noexcept
{
    double c1[kLanes], c2[kLanes], y1[kLanes], y2[kLanes];

    for (int k = 0; k < kLanes; ++k)
    {
        c1[k] = coeffCur[first + k];
        c2[k] = coeffPrev[first + k];
        y1[k] = state1[first + k];
        y2[k] = state2[first + k];
    }

    for (int n = 0; n < num; ++n)
    {
        double y[kLanes];

        for (int k = 0; k < kLanes; ++k)
        {
            y[k]  = c1[k] * y1[k] + c2[k] * y2[k];
            y2[k] = y1[k];
            y1[k] = y[k];
        }

        mix[n] += ((y[0] + y[4]) + (y[1] + y[5])) + ((y[2] + y[6]) + (y[3] + y[7]));
    }

    for (int k = 0; k < kLanes; ++k)
    {
        state1[first + k] = y1[k];
        state2[first + k] = y2[k];
    }
}

int MembraneModel::renderBlock (float* output, int numSamples) noexcept
{
    const int total = std::max (0, std::min (numSamples, durationSamples - sampleIndex));

    for (int done = 0; done < total;)
    {
        const int num = std::min (kBlock, total - done);
        const bool striking = sampleIndex < strikeSamples;    // is the strike pulse still running in this block?
        double exc[kBlock] {};
        double mix[kBlock] {};

        for (int n = 0; n < num && sampleIndex + n < strikeSamples; ++n)
        {
            const double phase = 2.0 * kPi * (sampleIndex + n) / strikeSamples;
            exc[n] = strikeForce * 0.5 * (1.0 - std::cos (phase));
        }

        for (int first = 0; first < numResonators; first += kLanes)
        {
            if (striking)
                processChunk (first, exc, mix, num);
            else
                processChunkFree (first, mix, num);
        }

        for (int n = 0; n < num; ++n)
        {
            output[done + n] += static_cast<float> (mix[n] * outputGain * envelope);
            envelope *= envelopeStep;
        }

        sampleIndex += num;
        done += num;
    }

    return total;
}
