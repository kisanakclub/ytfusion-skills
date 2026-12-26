// Curves in the original pixel coordinate system, from one corner of each eye to the other.
// A moving upper lid occludes the iris. Neither the pupil nor the surrounding face scales.
struct LidPoint {
    float x, top, base;
};
constexpr LidPoint nearEye[] = {{826, 212, 227},    {831, 206, 230},    {835, 203, 231},
                                {840, 200, 231.3f}, {847, 197, 231},    {853, 197, 229.5f},
                                {858, 198, 227.8f}, {865, 198, 224.2f}, {875, 200, 218},
                                {884, 201, 211.6f}, {896, 202, 203},    {900, 201, 201}};
constexpr LidPoint farEye[] = {{750, 258, 260}, {754, 254, 269}, {758, 251, 277}, {763, 249, 275},
                               {770, 249, 268}, {777, 249, 263}, {783, 252, 258}, {789, 255, 256}};
template <int K> C lid(C current, float x, float y, const LidPoint (&path)[K], bool near) {
    if (x < path[0].x || x >= path[K - 1].x)
        return current;
    int i = 1;
    while (i < K - 1 && path[i].x < x)
        ++i;
    const auto &l = path[i - 1], &r = path[i];
    float u = (x - l.x) / (r.x - l.x), top = mix(l.top, r.top, u), base = mix(l.base, r.base, u);
    float w = near ? 3.46f : 2.51f;
    float edge = smooth(path[0].x, path[0].x + 5, x) * smooth(path[K - 1].x, path[K - 1].x - 7, x);
    float end = base + edge * (near ? .76f : .72f);
    float h = mix(top + w * .44f, end, actor.close);
    float coverage = smooth(top - 6.8f, top - 2.1f, y) * smooth(h + 2.95f, h - .25f, y);
    if (y > base + 6 || y < top - 9)
        return current;
    C tint = near ? C{99, 46, 37} : mix(C{139, 59, 28}, C{255, 151, 46}, smooth(758, 788, x));
    C skin = mix(sample(src, x * .5f, (top - 8) * .5f), tint, .56f);
    skin = skin + warm(near ? 9 : 13) * smooth(top - 4, base, y);
    float amount = smooth(0, .16f, actor.close) * edge;
    C c = mix(current, skin, amount * coverage);
    w *= .31f + .69f * (near ? smooth(826, 837, x) * smooth(900, 879, x)
                             : smooth(748, 761, x) * smooth(789, 778, x));
    float lash = smooth(w + .95f, w - .9f, fabsf(y - h)) * smooth(base + 5, base + 2, y);
    if (near) {
        float lift = smooth(861, 886, x);
        float line = h - 3.6f * lift;
        lash = max(lash, .91f * lift * smooth(2.1f, .38f, fabsf(y - line)));
    }
    float shade = bell((y - h + 4) / 5.3f) + .48f * bell((y - top + 1) / 1.65f);
    c = c * (1 - .2f * shade * amount);
    return mix(c, near ? C{31, 14, 24} : C{44, 17, 19}, amount * lash);
}
C blinkPixel(C c, float X, float Y) {
    if (actor.close < .001f || X < 375 || X > 451 || Y < 90 || Y > 145)
        return c;
    return Y < 119.5f ? lid(c, X * 2, Y * 2, nearEye, true) : lid(c, X * 2, Y * 2, farEye, false);
}
Mask window;
Img travel;
void init1() {
    Poly p = {{0, 0},     {329, 0},   {372, 247}, {371, 267}, {375, 276},
              {370, 286}, {354, 294}, {350, 304}, {26, 407},  {0, 407}};
    window = mask([&](float x, float y, C) { return inside(p, x, y) ? 1.f : 0.f; });
    blur(window, 2);
}
void shot1(float u) {
    float drift = tau * timebase.slow(), t = u * tau, dx = 2.2f * sinf(drift) + .3f * sinf(15 * t),
          dy = 1.45f * sinf(3 * t) + .43f * sinf(14 * t) + .22f * sinf(31 * t);
    float shade = .20f + .055f * sinf(drift - .5f) + .12f * sinf(2 * t + .3f) + .06f * cosf(7 * t);
    float day = frac(u), flash = bell((day - .135f) / .046f) + bell((day - .472f) / .065f) +
                                 bell((day - .829f) / .036f);
    // The horizon line is tilted by the perspective of the carriage. Traverse each ground plane at
    // its own speed.
    float terrainRate[] = {0, timebase.turns(2), 0, timebase.turns(6), 0, 0, 0,
                           0, timebase.turns(16)};
    draw([&](float x, float y) {
        if (x > 391)
            return C{};
        float h = y + x * .176f;
        C sky = sample(src, x + 4 + 4 * sinf(t), y + 1.6f * sinf(t));
        if (h > 215) {
            auto land = [&](int cycles, float limit, float down) {
                float period = limit * .76f,
                      a = wrap(x - 3 + period * terrainRate[cycles], period) + 3;
                auto terrain = [&](float pos) { return sample(src, pos, h - pos * .176f + down); };
                C color = terrain(a);
                if (a < limit - period + 3)
                    color = mix(terrain(a + period), color, smooth(3, limit - period + 3, a));
                return color;
            };
            C hills = land(1, 305, 0);
            sky = mix(sky, hills, smooth(204, 248, h));
            if (h > 278) {
                auto wheat = land(3, 325, 2), fg = land(8, 300, 0);
                C ground = mix(wheat, fg, smooth(301, 345, h) * .8f);
                sky = mix(sky, ground, smooth(279, 311, h));
            }
        }
        return sky;
    });
    flock(timebase.slow(), 732, .14, min(.72f, .78f / timebase.span), 130, 4.2f, false);
    // Side-lit orchard in the middle distance.
    Rand rng{4313};
    for (int i = 0; i < 48; i++) {
        float x = wrap(rng.f(0, 1260) - 1260 * timebase.turns(1.24f), 1260) - 76, h = rng.f(12, 41),
              w = rng.f(4, 11);

        float y = 284 - x * .176f + rng.f(-5, 4);
        C c = mix(C{36, 66, 47}, C{112, 123, 57}, rng.f(.05f, .68f));
        if (x > 401 || x < -30)
            continue;
        line({x, y}, {x - .05f * h, y - h * .86f}, .85, c, .72);
        for (int k = 0; k < 22; k++) {
            float v = frac(.617f * k), p = k * 3.699f + i * .44f, r = w * (1 - v * .55f);
            halo(x + cosf(p) * r * .63f - 2 * v, y - h * (.16f + .8f * v), r * .76f, h * .15f,
                 c + warm(sinf(p) * 18 + 9), .58f, false, .77f);
        }
    }
    for (int i = 0; i < 4; i++) {
        float x = wrap(129 + 643 * i - 2572 * timebase.turns(1.08f), 2572) - 109,
              y0 = 118 - x * .176f + 18 * sinf(i * 2.f), y1 = 320 - x * .176f;
        if (x > 457 || x < -92)
            continue;
        V top = {x, y0}, base = {x + 31, y1};
        C c = {67, 71, 44};
        line(top, base, 2.6, c, .72f, false, 1.8);
        line(top + V{2, 0}, base + V{2, 0}, .6f, {203, 150, 67}, .8f, false, 1.45);
        for (float h : {9.f, 25.f}) {
            V a = top + V{h * .15f, h};
            line(a + V{-19, 3}, a + V{19, -3}, 1.7, c, .72, false, 1.3);
            for (float b : {-16.f, -8.f, 7.f, 15.f})
                line(a + V{b, -b * .16f}, a + V{b - 1, -b * .16f - 4}, 1.2, c, .65, false, 1.5);
        }
    }
    for (int j = 0; j < 2; j++)
        for (int i = 0; i < 4; i++) {
            float x = wrap(129 + 643 * i - 2572 * timebase.turns(1.08f), 2572) - 109;
            if (x > 400)
                x -= 2572;
            if (x < -680)
                continue;
            V prev;
            for (int n = 0; n <= 48; n++) {
                float a = n / 48.f, xx = x + a * 643 + 2;
                V p = {xx, 118 - xx * .176f +
                               mix(18.f * sinf(i * 2.f), 18.f * sinf(((i + 1) % 4) * 2.f), a) +
                               a * (1 - a) * 114 + 5 + j * 16};
                if (n)
                    line(prev, p, .32f, {52, 55, 47}, .5, false, .67f);
                prev = p;
            }
        }
    // Close blades and light streaks are blurred along the direction of travel.
    rng = {27};
    for (int i = 0; i < 290; i++) {
        float x = wrap(rng.f(0, 1550) - 1550 * timebase.turns(4), 1550) - 87,
              y = rng.f(325, 428) - x * .176f;
        float l = rng.f(16, 70), a = rng.f(2, 22), w = rng.f(.4f, 2.2f);
        if (x > 390)
            continue;
        C c = i % 3 == 0 ? C{133, 93, 34} : C{255, 224, 132};
        for (int j = -3; j <= 3; j++)
            line({x + j * 2, y}, {x + j * 2 + a, y - l}, w, c, .102f, false, 1.6);
    }
    halo(203, 215, 164, 125, {32, 18, 3}, .44f + .42f * cosf(t));
    travel.swap(frame);
    frame.resize(N);
    draw([&](float x, float y) {
        float X = 364 + (x - 364) * .986f + dx, Y = 204 + (y - 204) * .986f + dy;
        float body = smooth(370, 403, X) * smooth(725, 588, X) * smooth(402, 296, Y);
        float head = body * smooth(22, 74, Y) * smooth(294, 215, Y);
        float ax = X + .46f * head * actor.nod;
        float ay = Y + .73f * body * actor.inhale + .46f * head * actor.nod;
        C c = blinkPixel(sample(src, ax, ay), ax, ay);
        float m = sample(window, X, Y);
        if (m > .001f)
            c = mix(c, sample(travel, X, Y), m);
        float sky = (1 - m) * smooth(681, 380, X);
        float sun = shade + .14f * flash + .10f * sinf(t * 3 - .006f * X);
        float shadow = smooth(
            .39f, .80f, sinf(.022f * X - .011f * Y - 7 * t) + .21f * sinf(.053f * X - 12 * t));
        c = c * (1.f - .16f * sky * shadow) + warm(sky * (sun * 38.f - 4.f) + flash * 2);
        return c;
    });
    dust(u, 42, 99, -84, -26, .45f);
}
