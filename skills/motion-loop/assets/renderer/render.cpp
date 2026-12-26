#include "motion.hpp"
#include "train.hpp"
#include "cherry.hpp"
#include "tide.hpp"
#include "wish.hpp"
#include "swing.hpp"
#include "rig.hpp"
#include "ambient.hpp"
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

// Stdin contains one RGB24 image. Stdout contains N raw frames without a duplicate endpoint.
int main(int argc, char **argv) {
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    if (argc != 18 || !loadRig(argv[17]))
        return 2;
    int scene = atoi(argv[1]), frames = atoi(argv[2]), fps = atoi(argv[3]);
    W = atoi(argv[4]);
    H = atoi(argv[5]);
    if (scene < 1 || scene > 6 || frames < 2 || fps < 1 || W < 2 || H < 2 || W > 16384 ||
        H > 16384 || 1LL * W * H > 36000000)
        return 3;
    if (scene != 6 && (W != 1456 || H != 816))
        return 4;
    N = W * H;
    src.resize(N);
    frame.resize(N);
    timebase.span = double(frames) * atof(argv[6]) / (10. * fps);
    timebase.seamless = string(argv[7]) == "seamless";
    effect = argv[8];
    fx = atof(argv[9]);
    fy = atof(argv[10]);
    intensity = atof(argv[11]);
    actor.seconds = frames / float(fps);
    actor.strength = atof(argv[12]);
    actor.blink = atoi(argv[13]);
    actor.interval = atof(argv[14]);
    actor.breath = atoi(argv[15]);
    actor.breathPeriod = atof(argv[16]);
    vector<unsigned char> data(N * 3);
    if (fread(data.data(), 1, N * 3, stdin) != size_t(N) * 3)
        return 5;
    for (int i = 0; i < N; i++)
        src[i] = {float(data[i * 3]), float(data[i * 3 + 1]), float(data[i * 3 + 2])};
    void (*init[])() = {init1, init2, init3, init4, init5, init6};
    void (*render[])(float) = {shot1, shot2, shot3, shot4, shot5, shot6};
    init[scene - 1]();
    for (int j = 0; j < frames; j++) {
        timebase.phase = float(j) / frames;
        actor.step();
        render[scene - 1](timebase.turns());
        parallel([&](int y) {
            for (int i = y * W; i < (y + 1) * W; i++) {
                auto c = frame[i];
                data[i * 3] = clamp(c.r + .5f, 0.f, 255.f);
                data[i * 3 + 1] = clamp(c.g + .5f, 0.f, 255.f);
                data[i * 3 + 2] = clamp(c.b + .5f, 0.f, 255.f);
            }
        });
        if (fwrite(data.data(), 1, N * 3, stdout) != size_t(N) * 3)
            return 6;
    }
}
