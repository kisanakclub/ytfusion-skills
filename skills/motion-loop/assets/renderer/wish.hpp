void init4() {
    Poly a = {{18, 81}, {74, 41}, {107, 126}, {88, 134}, {58, 101}},
         b = {{99, 232}, {119, 143}, {157, 156}, {137, 216}, {112, 243}},
         c = {{138, 121}, {208, 128}, {190, 162}, {219, 200}, {259, 187}, {266, 227},
              {207, 247}, {207, 354}, {139, 317}, {155, 228}, {182, 203}},
         d = {{73, 333}, {144, 330}, {203, 392}, {161, 408}, {120, 392}, {90, 382}},
         f = {{342, 115}, {360, 114}, {364, 161}, {338, 147}};
    auto m = mask([&](float x, float y, C) {
        return (inside(a, x, y) || inside(b, x, y) || inside(c, x, y) || inside(d, x, y) ||
                inside(f, x, y))
                   ? 1.f
                   : 0.f;
    });
    Img clean = fill(m, 7);
    blur(m, 10, 2);
    Img soft = clean;
    blur(soft, 20, 3);
    for (int i = 0; i < N; i++)
        back.push_back(mix(clean[i], soft[i], m[i]));
}
// A seedhead is a conical array of fine backlit filaments with a heavy tapered seed hanging from
// it.
void parachute(V p, float angle, float sz, float alpha, float phase, unsigned seed) {
    V h = e(angle), v = {-h.y, h.x};
    Rand rng{seed + 18934u};
    float l = sz * 1.24f;
    V tip = p + v * l + h * (.09f * l), end = p + v * (l * 1.36f) + h * (.075f * l),
      mid = (tip + end) * .5f;
    float focus = smooth(2, 7, sz) * smooth(26, 14, sz), blur = .24f + sz * (1 - focus) * .091f;
    float light = .91f + .15f * sinf(phase * 1.38f);
    C silk = {255, 194, 90};
    halo(p.x, p.y, sz, sz * .76f, {131, 66, 14}, alpha * .55f);
    C straw = {230, 155, 61};
    V prev = p;
    for (int j = 1; j <= 6; j++) {
        float q = j / 6.f;
        V a = p + v * (q * l) + h * (sz * (.079f * q - .055f * sinf(q * pi)));
        line(prev, a, .032f * sz, straw, alpha * .85f, false, blur);
        prev = a;
    }
    line(tip, mid, sz * .051f, {136, 66, 20}, alpha, false, blur);
    line(mid, end, sz * .047f, {112, 52, 18}, alpha, false, blur);
    line(tip + h * (.03f * sz), end + h * (.03f * sz), .019f * sz, {255, 182, 65}, alpha * .84f,
         false, blur);
    for (int j = 0; j < 39; j++) {
        float angle = phase * .43f + j * 2.399f, reach = rng.f(.52f, 1.16f) * sz,
              tilt = cosf(angle);
        V f = h * tilt + v * (.24f * sinf(angle));
        V last = p;
        float shine = rng.f(.36f, .92f) * alpha * light;
        for (int k = 1; k <= 3; k++) {
            float a = float(k) / 3;
            V pos = p + f * (reach * a * .94f) - v * (reach * (.09f * a + .48f * sq(a)));
            line(last, pos, .18f + sz * .006f, silk, shine * (1.1f - .45f * a), false, blur);
            last = pos;
        }
        if (j % 3 == 0)
            halo(last.x, last.y, sz * .26f, sz * .24f, warm(53), shine);
    }
    halo(p.x, p.y, .32f * sz, .24f * sz, {156, 101, 53}, alpha * .66f);
}
void shot4(float u) {
    float drift = tau * timebase.slow(), t = u * tau,
          gust = powf(.5f + .5f * cosf(timebase.angle(2) - 2), 3.f);
    float zoom = .97f + .018f * cosf(drift), flex = 3.f + 4 * gust + 1.25f * sinf(t * 5);
    float x1 = 260 - flex, y1 = 270 + .32f * flex;
    draw([&](float x, float y) {
        float X = 376 + (x - 376) * zoom - 1.9f * sinf(drift), Y = 202 + (y - 202) * zoom;
        float flower = smooth(353, 290, Y) * smooth(353, 312, X) * smooth(169, 221, X);
        float inhale = smooth(315, 431, X) * smooth(374, 186, Y);
        float curl = smooth(562, 659, X) * smooth(277, 168, Y);
        float sun = sin(.029f * X + .012f * Y + .45f * cosf(3 * t) +
                        1.4f * sinf(.031f * y + .012f * X + 2 * t));
        X += flex * flower + inhale * (.54f * actor.nod + 1.25f * gust * actor.strength) +
             actor.strength * curl * gust *
                 (1.7f * sinf(t * 5 + .05f * Y) + .45f * sinf(t * 9 - .013f * X));
        Y += inhale * (1.2f * actor.inhale + .44f * gust * actor.strength) - .32f * flex * flower;
        C c = sample(back, X, Y);
        float rim = bell((X - 646) / 108) * bell((Y - 193) / 96);
        return c * (1 + .032f * sun) +
               warm(21 * rim * gust + flower * (2 + 3 * sinf(3 * t)) + sun * 1.8f);
    });
    // Two gusts per loop, accelerating as the seeds separate before slowing down in the air.
    Rand rng{20148};
    x1 = 376 + (x1 - 376 + 1.9f * sinf(drift)) / zoom;
    y1 = 202 + (y1 - 202) / zoom;
    for (int i = 0; i < 27; i++) {
        float start = (i % 2) * .5f + .075f + rng.f(-.079f, .207f),
              p = rng.f(0, tau) + .35f * sinf(drift + i), a = frac(u - start) / rng.f(.57f, .88f);
        float sz = rng.f(3.4f, 15.2f), dx = rng.f(307, 453),
              dy = rng.f(-284, 56) + 32 * sinf(drift + i);
        if (a >= 1)
            continue;
        float k = 1 - powf(1 - a, 1.4f), b = sin(a * pi), r = 1 - expf(-9 * a);
        float x = x1 - 13 - k * dx + r * (16 * cosf(11 * a + p) + 6 * sinf(16 * a + p));
        float y = y1 - 15 + dy * k - 45 * b + r * (sinf(p + 9 * a) * 26 + 13 * cosf(p + 5 * a));
        float angle = -.64f * (1 - k) + r * (.49f * sin(p + a * 10) + .34f * cosf(p + a * 4));
        float op = smooth(.0f, .081f, a) * smooth(.98f, .83f, a);
        if (x < -33 || y < -31 || y > 439)
            continue;
        parachute({x, y}, angle, sz * (.54f + .58f * r), op * (.65f + .35f * r), p + 3 * a, 42 * i);
    }
    for (int i = 0; i < 6; i++) {
        float q = frac(u + i * .18f), p = i * 2.4f + .28f * sinf(drift + i);
        V f = {215 - 298 * q + 26 * sinf(7 * q + p),
               385 - 332 * q + 90 * cosf(p) + 32 * sinf(p + 6 * q)};
        parachute(f, .56f * sinf(7 * q + p), rng.f(15, 22),
                  .56f * smooth(0, .17f, q) * smooth(.98f, .78f, q), p + q * 3, i * 81);
    }
    dust(u, 132, 941, -167, -93, .77f);
    halo(x1, y1, 74, 73, {40, 29, 11}, .51f + .44f * gust);
    halo(636, 237, 130, 130, {55, 30, 8}, .36f + .31f * gust);
}
