// Rigid flower clusters. The canopy and wood stay registered to the source.
struct Spray {
    V pivot;
    float reach;
    Poly polygon;
    Mask alpha;
    float angle;
};
vector<Spray> blossom = {
    {{534, 141},
     37,
     {{497, 175},
      {514, 145},
      {530, 140},
      {537, 144},
      {535, 158},
      {552, 169},
      {527, 185},
      {505, 183}},
     {},
     0},
    {{598, 120},
     42,
     {{587, 127}, {599, 118}, {612, 118}, {631, 129}, {634, 159}, {617, 171}, {592, 163}},
     {},
     0},
    {{659, 74},
     54,
     {{656, 86}, {667, 70}, {691, 69}, {719, 79}, {724, 100}, {718, 114}, {677, 111}},
     {},
     0},
    {{430, 61}, 46, {{425, 57}, {434, 62}, {417, 86}, {400, 109}, {378, 98}, {393, 78}}, {}, 0},
    {{350, 28}, 52, {{323, 26}, {346, 24}, {371, 19}, {371, 40}, {352, 46}, {307, 43}}, {}, 0}};
void init2() {
    Poly clear = {{0, 48}, {149, 54}, {109, 117}, {159, 175}, {159, 324}, {0, 310}};
    Poly right = {{290, 0},   {339, 0},   {344, 57},  {401, 61},  {451, 81},  {509, 111},
                  {482, 165}, {496, 192}, {565, 158}, {600, 133}, {642, 167}, {718, 111},
                  {728, 107}, {728, 325}, {517, 328}, {472, 274}, {414, 247}, {343, 285},
                  {333, 258}, {311, 175}, {284, 161}, {294, 139}, {321, 117}, {313, 70}};
    auto flake = mask([&](float x, float y, C c) {
        return ((inside(clear, x, y) || inside(right, x, y) || (x > 210 && x < 267 && y < 24)) &&
                (c.r > c.g * .72 || c.g < 107) && (c.r > 66 || c.g < 85))
                   ? 1.f
                   : 0.f;
    });
    back = fill(flake, 4);
    // Select petals on the thin outside tips only. Keep dark lines and wood in the fixed plate.
    Mask cut(N);
    for (auto &s : blossom) {
        s.alpha = mask([&](float x, float y, C c) {
            if (!inside(s.polygon, x, y))
                return 0.f;
            return smooth(3, 12, hypotf(x - s.pivot.x, y - s.pivot.y)) * smooth(65, 117, c.r) *
                   smooth(10, 61, c.r - c.g);
        });
        blur(s.alpha, 1);
        for (int k = 0; k < N; k++)
            cut[k] = max(cut[k], s.alpha[k]);
    }
    auto repair = fill(cut, 3);
    for (int k = 0; k < N; k++)
        back[k] = mix(back[k], repair[k], cut[k]);
}
void shot2(float u) {
    float drift = timebase.slow() * tau, t = tau * u,
          gust = .66f + .27f * sinf(t * 2 - 1.5f) + .18f * cosf(t * 3);
    float inhale = actor.inhale * 1.4f;
    for (size_t j = 0; j < blossom.size(); ++j) {
        auto &s = blossom[j];
        float wind = .62f * sinf(timebase.angle(2.4f) - .006f * s.pivot.x - .15f * j) +
                     .26f * sinf(timebase.angle(4.15f, 1.2f) - .031f * s.pivot.x) +
                     .12f * sinf(drift + j);
        s.angle = (j == 2 ? -.024f : .035f) * wind * gust;
    }
    draw([&](float x, float y) {
        float X = x, Y = y;
        float high = smooth(208, 87, Y) * smooth(303, 346, X),
              low =
                  smooth(324, 218, Y) * smooth(0, 23, Y) * smooth(95, 172, X) * smooth(359, 298, X);
        float hair = smooth(195, 178, X) * smooth(125, 181, Y) * smooth(240, 217, Y);
        float ax = X + low * (.21f * inhale + .54f * actor.nod) +
                   actor.strength * hair * gust * 1.85f * sinf(3 * t - .024f * y);
        float ay = Y + .68f * low * inhale;
        C c = sample(back, ax, ay);
        if (y < 197 && x > 281) {
            for (auto &s : blossom) {
                V d = V{x, y} - s.pivot;
                if (fabsf(d.x) > s.reach + 15 || fabsf(d.y) > s.reach + 15)
                    continue;
                V p = s.pivot + rot(d, cosf(s.angle), -sinf(s.angle));
                float a = sample(s.alpha, p.x, p.y);
                if (a > 0)
                    c = mix(c, sample(src, p.x, p.y), a);
            }
        }
        float dapple =
            sin(.04f * X + .021f * Y + 1.7f * sinf(2 * t) + .72f * cosf(.032f * y + 3 * t)) +
            sinf(.086f * X - .01f * Y + .6f * sinf(.033f * x + t) + 1.2f * cosf(t));
        float lit = smooth(-.75f, 1.45f, dapple);
        c = c * (.98f + (.032f + .038f * low) * lit) + warm(4 * lit * low + 3 * gust * high);
        return c;
    });
    Rand rng{835317};
    for (int i = 0; i < 89; i++) {
        float z = rng.f(.05f, 1.f), p = rng.f(0, tau),
              age = frac(timebase.turns(.86f + .26f * z, i) + rng.u() + .034f * sinf(drift + i)),
              s = rng.f(0, 1);
        float turn = p + age * tau * rng.f(2.4f, 5.f);
        float sy = rng.f(-85, 2), sx = rng.f(0, 1130) + 53 * sinf(drift + i * .83f);
        float y = sy + age * (533 + 74 * z) + sinf(turn) * 6 + 3 * sinf(3 * t + p);
        float x =
            sx - age * (280 + 159 * z) + 23 * sinf(turn * .67f) + 12 * cosf(t * 2 + .025f * y);
        float a = smooth(0, .12, age) * smooth(.98f, .85f, age) * (.59f + .39f * z);
        float spin = turn + .37f * sinf(turn * 1.3f);
        float r = (1.15f + sq(z) * 8) * rng.f(.73f, 1.25f);
        C col = mix(C{207, 89, 92}, C{255, 204, 144}, s);
        if (x < -24 || x > 760 || y < -14 || y > 425)
            continue;
        a *= 1 - .97f * smooth(107, 151, x) * smooth(341, 295, x) * smooth(205, 147, y) *
                     smooth(11, 66, y);
        if (z < .47f)
            a *= 1 - smooth(173, 220, y) * smooth(139, 208, x) * smooth(370, 291, x);
        leaf(x, y, r, .92f * sinf(turn * .88f) - .87f + .49f * sinf(spin), spin, col, a, .08f);
    }
    for (int i = 0; i < 8; i++) {
        float age = frac(rng.u() + timebase.turns(1.32f, i)),
              phase = rng.f(0, tau) + age * 13 + .5f * sinf(drift + i);
        float x = rng.f(240, 992) - age * 421 + 49 * sinf(phase),
              y = -56 + age * 560 + 24 * cosf(phase);
        float alpha = smooth(0, .08f, age) * smooth(1, .91f, age) * .75f *
                      (1 - .85f * bell((x - 230) / 90) * bell((y - 99) / 84));
        leaf(x, y, rng.f(13, 21), -.68f + cosf(phase) * .74f, phase * 1.45f, {255, 154, 129}, alpha,
             1.45);
    }
    halo(511 + 39 * sinf(t), 27, 243, 173, {23, 13, 4}, .64f + .26f * cosf(2 * t));
    dust(u, 71, 21, -190, 135, .58f);
}
