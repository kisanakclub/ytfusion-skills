#include <cmath>
#include <algorithm>
#include <cstdint>
#include <vector>
#include <cstdio>
#include <string>
#include <random>
#include <cstdlib>
#ifdef __APPLE__
#include <dispatch/dispatch.h>
#endif
using namespace std;
constexpr float tau = 6.28318530718f, pi = tau * .5f;
int W = 1456, H = 816, N = W * H;
// One timeline per clip. Keep independent rhythms and a slow modulation over the full take.
// In seamless mode each oscillator makes a whole number of turns at the nearest useful tempo.
struct Timeline {
    bool seamless = true;
    float span = 2; // 10 s at 1x = one nominal turn
    float phase = 0;
    float rate(float frequency) const {
        float f = frequency * span;
        return seamless ? max(1.f, roundf(f)) : f;
    }
    float turns(float frequency = 1.f, float offset = 0) const {
        float f = rate(frequency);
        float drift = min(.12f, f * .065f) * (sinf(tau * phase + offset) - sinf(offset));
        return f * phase + (seamless ? drift : 0);
    }
    float angle(float frequency = 1.f, float offset = 0) const {
        return tau * turns(frequency, offset);
    }
    float slow() const { return seamless ? phase : phase * span * .5f; }
};
Timeline timebase;
float sat(float x) {
    return clamp(x, 0.f, 1.f);
}
float sq(float x) {
    return x * x;
}
float smooth(float a, float b, float x) {
    float t = sat((x - a) / (b - a));
    return t * t * (3 - 2 * t);
}
#include "performance.hpp"
float frac(float s) {
    return s - floorf(s);
}
float wrap(float s, float r) {
    return frac(s / r) * r;
}
float bell(float x) {
    return expf(-sq(x));
}
struct V {
    float x, y;
    V operator+(V a) const { return {x + a.x, y + a.y}; }
    V operator-(V a) const { return {x - a.x, y - a.y}; }
    V operator*(float f) const { return {x * f, y * f}; }
};
V rot(V a, float c, float s) {
    return {a.x * c - a.y * s, a.x * s + a.y * c};
}
V e(float angle) {
    return {cosf(angle), sinf(angle)};
}
float dot(V a, V b) {
    return a.x * b.x + a.y * b.y;
}
struct C {
    float r = 0, g = 0, b = 0;
    C operator+(C a) const { return {r + a.r, g + a.g, b + a.b}; }
    C operator-(C a) const { return {r - a.r, g - a.g, b - a.b}; }
    C operator*(float f) const { return {r * f, g * f, b * f}; }
    C operator*(C a) const { return {r * a.r, g * a.g, b * a.b}; }
};
template <class T> T mix(T a, T b, float x) {
    return a + (b - a) * x;
}
C warm(float b) {
    return C{1, .61f, .23f} * b;
}
using Img = vector<C>;
using Mask = vector<float>;
Img src, back, frame;
Mask matte;
struct Rand {
    unsigned n;
    float u() {
        n = n * 1664525u + 1013904223u;
        return (n >> 8) * (1.f / 16777216.f);
    }
    float f(float a, float b) { return a + u() * (b - a); }
};
template <class F> void parallel(F f) {
#ifdef __APPLE__
    dispatch_apply_f(5, dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), &f, [](void *p, size_t i) {
        auto &f = *(F *)p;
        for (int j = H * int(i) / 5; j < H * int(i + 1) / 5; j++)
            f(j);
    });
#else
    for (int j = 0; j < H; j++)
        f(j);
#endif
}
template <class F> void draw(F f) {
    parallel([&](int j) {
        for (int i = 0; i < W; i++)
            frame[j * W + i] = f(i * .5f, j * .5f);
    });
}
template <class T> T sample(const vector<T> &im, float x, float y) {
    x = clamp(x * 2, 0.f, W - 1.01f);
    y = clamp(y * 2, 0.f, H - 1.01f);
    int ix = x, iy = y;
    float dx = x - ix, dy = y - iy;
    const T *a = im.data() + iy * W + ix;
    return mix(mix(a[0], a[1], dx), mix(a[W], a[W + 1], dx), dy);
}
template <class T> void blur(vector<T> &im, int radius, int reps = 1) {
    vector<T> tmp(N);
    for (int j = 0; j < reps; j++) {
        auto pass = [&](vector<T> &a, vector<T> &b, int w, int h, int stride, int step) {
            float s = 1.f / (radius * 2 + 1);
            for (int i = 0; i < h; i++) {
                T *input = a.data() + step * i, *output = b.data() + step * i;
                T sum = input[0] * float(radius + 1);
                for (int k = 1; k <= radius; k++)
                    sum = sum + input[k * stride];
                for (int k = 0; k < w; k++) {
                    output[k * stride] = sum * s;
                    sum = sum + (input[min(w - 1, k + radius + 1) * stride] -
                                 input[max(0, k - radius) * stride]);
                }
            }
        };
        pass(im, tmp, W, H, 1, W);
        pass(tmp, im, H, W, W, 1);
    }
}
using Poly = vector<V>;
bool inside(const Poly &poly, float x, float y) {
    bool r = false;
    V b = poly.back();
    for (V a : poly) {
        if ((a.y > y) != (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)
            r = !r;
        b = a;
    }
    return r;
}
template <class F> Mask mask(F f) {
    Mask m(N);
    parallel([&](int y) {
        for (int x = 0; x < W; x++)
            m[y * W + x] = f(x * .5f, y * .5f, src[y * W + x]);
    });
    return m;
}
// Reconstruct the light field behind the moving layer on a multiresolution grid.
Img fill(const Mask &m, int guard = 3) {
    Mask guardband = m;
    blur(guardband, guard);
    Img result = src;
    std::vector<int> remaining;
    for (int i = 0; i < N; i++)
        if (guardband[i] > .001f)
            remaining.push_back(i);
    for (int radius : {8, 17, 36, 66, 128, 250, 355}) {
        if (remaining.empty())
            break;
        Mask k(N);
        Img sum(N);
        for (int i = 0; i < N; i++) {
            k[i] = guardband[i] < .001f ? 1 : 0;
            sum[i] = src[i] * k[i];
        }
        blur(k, radius, 2);
        blur(sum, radius, 2);
        vector<int> next;
        for (int i : remaining) {
            if (k[i] > .04f)
                result[i] = sum[i] * (1 / k[i]);
            else
                next.push_back(i);
        }
        remaining.swap(next);
    }
    Img low = result;
    blur(low, 8, 2);
    for (int i = 0; i < N; i++)
        if (guardband[i] > .002f)
            result[i] = low[i];
    return result;
}
void put(int i, C col, float a, bool add = false) {
    if (add)
        frame[i] = frame[i] + col * a;
    else
        frame[i] = mix(frame[i], col, sat(a));
}
template <class F> void box(float x0, float y0, float x1, float y1, F f) {
    int l = max(0, int(x0 * 2)), r = min(W - 1, int(x1 * 2 + 1)), t = max(0, int(y0 * 2)),
        b = min(H - 1, int(y1 * 2 + 1));
    for (int j = t; j <= b; j++)
        for (int i = l; i <= r; i++)
            f(i * .5f, j * .5f, j * W + i);
}
void halo(float x, float y, float rx, float ry, C col, float a = 1, bool add = true,
          float feather = 1) {
    if (rx < .01 || ry < .01 || a < .001)
        return;
    float ux = 1 / rx, uy = 1 / ry;
    box(x - rx, y - ry, x + rx, y + ry, [&](float xx, float yy, int i) {
        float d = sq((xx - x) * ux) + sq((yy - y) * uy);
        if (d < 1) {
            float q = sat((1 - d) / feather);
            put(i, col, a * q * q * (3 - 2 * q), add);
        }
    });
}
void line(V a, V b, float w, C col, float alpha = 1, bool add = false, float soften = .38f) {
    auto d = b - a;
    float k = 1 / (dot(d, d) + .0001f), r = soften + w;
    box(min(a.x, b.x) - r, min(a.y, b.y) - r, max(a.x, b.x) + r, max(a.y, b.y) + r,
        [&](float x, float y, int i) {
            V p = V{x, y} - a, pd = p - d * sat(dot(p, d) * k);
            float l = dot(pd, pd);
            if (l < r * r)
                put(i, col, smooth(w + soften, w - soften, sqrtf(l)) * alpha, add);
        });
}
void dust(float u, int count, int seed, float speed = 55, float drift = -90, float bright = 1) {
    Rand rng{(unsigned)seed};
    float t = u * tau;
    for (int n = 0; n < count; n++) {
        float age = frac(u + rng.u() + .11f * sinf(timebase.slow() * tau + n)), z = rng.u(),
              p = rng.f(0, tau),
              x = rng.f(-14, W * .5f + 14) + speed * (age - .5f) + sinf(p + 2 * t) * 11,
              y = rng.f(-14, H * .5f + 20) + drift * (age - .5f) + cosf(p + t) * 8;
        float a = bright * smooth(.0, .2, age) * smooth(1, .72, age) *
                  (.55f + .45f * sinf(t * 3 + p)) * (.25f + z * .75f),
              r = .38f + sq(z) * 1.45f;
        halo(x, y, r * 4, r * 4, {54, 31, 9}, a * .6);
        halo(x, y, r, r, {196, 143, 61}, a);
    }
}
// Spinning petals projected as curved leaf surfaces. Drift, vertical slip and defocus vary with
// depth.
void leaf(float x, float y, float length, float roll, float spin, C col, float a,
          float defocus = 0) {
    float c = cosf(roll), s = sinf(roll), tilt = cosf(spin), bend = sinf(spin);
    float width = .17 + .38 * fabsf(tilt), r = length * (1.35f + defocus);
    box(x - r, y - r, x + r, y + r, [&](float xx, float yy, int idx) {
        float u = ((xx - x) * c + (yy - y) * s) / length,
              v = ((yy - y) * c - (xx - x) * s) / length;
        float ridge = .19f * bend * (1 - u * u), w = (v - ridge) / width;
        float d = u * u + sq(w / (1.0f + .24f * clamp(u, -1.f, 1.f))) +
                  .16f * expf(-sq(w * 7)) * smooth(.45f, .96f, u);
        float f = .7f / (length * width) + defocus;
        if (d < 1 + f) {
            float light = .91f - .18f * w * tilt + .12f * u + .09f * bell(w * 10);
            C hue = col * light + warm(32 * sat(u + .3f));
            put(idx, hue, a * smooth(1 + f, 1 - f, d));
        }
    });
}
void flock(float u, int seed, float start, float length, float height, float scale,
           bool right = true) {
    float q = frac(u - start) / length;
    if (q >= 1)
        return;
    Rand rng{(unsigned)seed};
    for (int i = 0; i < 7; i++) {
        float x = -100 + q * 960 - i * 14.f + rng.f(-6, 6),
              y = height + i * (i % 2 ? 4.9f : -3.8f) + sinf(q * tau + i * .4f) * 6.f - 39 * q;
        if (!right)
            x = 728 - x;
        float sz = scale * rng.f(.56f, 1.25f) * (1 + .28f * sinf(q * pi)),
              t = 20 * q + rng.f(0, 6) + 2 * sinf(q * 5.f + i);
        float flap = sinf(t) * .42 + .37, tip = flap * 1.45 + .21f * cosf(t);
        C c = {42, 57, 54};
        float a = .5 * sat((.95f - q) * 8);
        for (int j : {-1, 1}) {
            V p = {x, y}, b = p + V{.51f * j, -flap} * sz, h = p + V{1.f * j, -tip + .22f} * sz;
            line(p, b, sz * .064f, c, a);
            line(b, h, sz * .037f, c, a);
        }
    }
}
