void init3() {
}
void shot3(float u) {
    float t = u * tau, drift = tau * timebase.slow(), wave4 = timebase.angle(4, 1),
          wave7 = timebase.angle(7, 2), wave9 = timebase.angle(9, 4);
    float sway = sin(timebase.angle(3) + .35f), breathe = actor.inhale;
    float tilt = .0125f * sway + .0035f * cosf(t * 5),
          bx = 6 * sinf(drift) + 1.17f * sinf(t * 2 + .51f),
          by = 2.1f * cosf(wave4) + .62f * sinf(7 * t);
    float wind = sinf(t * 2 + .21f + .83f * sin(drift)) * .29 + .81f;
    float zoom = .982f + .012f * cosf(drift);
    draw([&](float x, float y) {
        x = 428 + (x - 428) * zoom;
        y = 204 + (y - 204) * zoom;
        float horizon = 282, scale = smooth(271, 407, y);
        float ship = smooth(264, 315, x) * smooth(710, 650, x) * smooth(0, 51, y);
        float rotY = tilt * (x - 486) + by;
        float X = x + ship * (bx - tilt * (y - 285)), Y = y + ship * rotY;
        if (y < 310) {
            // Fold propagation along the loose trailing fabric, layered over a rolling hull.
            float hand = smooth(529, 540, X) + smooth(12, 20, fabsf(Y - (.238f * (X - 486) + 188)));
            float tail = smooth(486, 604, X) * smooth(249, 206, Y) * smooth(59, 144, Y) * sat(hand);
            if (tail > 0) {
                float k = (X - 478) * .051f + .018f * Y;
                float flap = sin(4 * t - k) + .39f * sinf(7 * t - 1.36f * k + Y * .028f) +
                             .6f * cosf(2 * t - k * .42f);
                Y += wind * tail * flap * 6.2f;
                X += tail * 3.85f * cosf(4 * t - k + .73f);
            }
            float head = smooth(385, 408, X) * smooth(497, 462, X) * smooth(176, 114, Y);
            Y += head * .75f * breathe;
            X += head * actor.nod * .94f;
            C c = sample(src, X, Y);
            if (y < 280) {
                float highlight = tail * 8 * sinf(4 * t - (X - 478) * .06f - Y * .02f);
                float glow = bell((x - 435) / 122) * bell((y - 147) / 135);
                return c + warm(highlight + (6.5f + 4.6f * cosf(2 * t)) * glow);
            }
        }
        // Waves travel along three different directions and accelerate towards camera.
        float v = y - horizon, dist = 15 * logf(1 + v * .029f);
        float p = dist * 2.13f + .025f * x - wave4 + 1.7f * sinf(.014f * x + 2 * t + dist * .39f);
        float q = dist * 4.28f - .050f * x - wave7 + .70f * sinf(dist + .033f * x + 3 * t);
        float r = dist * 7.81f + .033f * x - wave9 + .62f * sinf(dist * 2 - x * .045f + 2 * t);
        float wave = sin(p) + .45f * sinf(q) + .29f * cosf(r);
        float ramp = smooth(281, 312, y), behind = 1 - ship * smooth(307, 296, Y);
        float rx = X + (5.f + scale * 11) * wave * ramp + .45f * sinf(r);
        float ry = y + rotY * ship * (1 - .83f * ramp) +
                   behind * (.13f + 1.22f * ramp + 2.45f * scale) *
                       (.74f * cosf(p) + .38f * sinf(q) - .26f * sinf(r));
        C ca = sample(src, X, Y), cb = sample(src, rx, ry);
        float glint = powf(sat((.77f * cosf(q) + .94f * cosf(p) + .41f * sin(r)) * .477f), 5);
        float sun = .08f + .92f * bell((x - 372) / 136) + .20f * bell((x - 640) / 93);
        C water = cb * (1 + .065f * wave) + warm(sun * glint * 101);
        return mix(ca, water, behind);
    });
    // Flying in a loose staggered formation, with independent banking and flap timing.
    for (int i = 0; i < 6; i++) {
        float progress = frac(timebase.slow() - .084f) / min(.90f, 1.17f / timebase.span);
        if (progress >= 1)
            continue;
        float cx = -96 + progress * 996 - abs(i - 2) * 27,
              cy = 100 - 89 * sinf(pi * progress) + 4 * sinf(t + i * .7f) + 5 * i;
        float k = progress * 11 + .45f * i, angle = (i * .5f - 1) * .08f + .24f * cosf(k);
        float s = 4.7f + 5.2f * sinf(progress * pi) + .75f * cosf(i * 1.55f);
        if (cx < -18 || cx > 752)
            continue;
        float amp = .16f + .68f * sq(cosf(3 * t + .8f * i)),
              phase = timebase.angle(17) + i * 2.f + sinf(t * 2 + i);
        float a = .73f;
        C pigment = mix(C{56, 76, 78}, C{113, 79, 55}, smooth(84, 398, cx));
        V center = {cx, cy + .64f * sinf(phase)};
        line(center + V{-2, .4}, center + V{1.6f, -.3f}, .57, pigment, a);
        for (int j : {-1, 1}) {
            V last = center;
            for (int n = 1; n <= 9; n++) {
                float q = n / 9.f, lift = .22f * sinf(q * .94f * pi) +
                                          (.81f * amp * sinf(phase - q * .82f) + .18f) * q -
                                          .13f * sq(q);
                V next = center + rot({j * s * q * (1 - .21f * fabsf(lift)), -s * lift},
                                      cosf(angle), sinf(angle));
                line(last, next, .12f + .54f * (1 - q * q), pigment, a);
                last = next;
            }
        }
    }
    Rand rng{51479};
    for (int i = 0; i < 190; i++) {
        float x = rng.f(-8, 737), y = rng.f(294, 394), p = rng.f(0, 6.28),
              a = powf(sat(sinf(t * (2 + i % 5) + p)), 7);
        float size = rng.f(.5f, 1.74f),
              R = y > 310 ? 1 : 1 - smooth(328, 363, x) * smooth(646, 609, x);
        float sun = .12f + bell((x - 335) / 106) + .38f * bell((x - 649) / 95);
        a *= R * sun;
        x += cosf(p + t * 2) * 6;
        y += .91f * sinf(p + t * 3);
        halo(x, y, 9 * size, 3 * size, {81, 43, 12}, a);
        halo(x, y, 4 * size, .69f * size, {255, 209, 133}, a);
    }
    halo(470 + 3 * sinf(t), 120, 79, 80, {38, 19, 5}, .47f + .20f * cosf(t * 3));
    halo(355 - bx, 299 - by, 55, 28, {72, 42, 17}, .59f + .23f * sinf(4 * t));
}
