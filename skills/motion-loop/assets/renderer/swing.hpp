void init5() {
    // hand-registered silhouette, including all four suspension strands
    Poly body = {
        {174, 154}, {180, 129}, {195, 132}, {208, 151}, {208, 167}, {204, 170}, {222, 197},
        {246, 222}, {282, 206}, {311, 182}, {355, 137}, {394, 141}, {425, 131}, {430, 110},
        {448, 78},  {452, 61},  {445, 52},  {446, 34},  {454, 27},  {465, 23},  {478, 45},
        {474, 63},  {466, 76},  {452, 118}, {441, 140}, {398, 183}, {390, 196}, {398, 228},
        {395, 242}, {377, 277}, {399, 289}, {407, 268}, {421, 261}, {429, 268}, {432, 283},
        {458, 266}, {467, 255}, {483, 258}, {506, 256}, {536, 241}, {541, 243}, {523, 281},
        {484, 313}, {503, 309}, {532, 302}, {520, 320}, {531, 333}, {443, 353}, {428, 371},
        {442, 393}, {466, 409}, {462, 425}, {384, 420}, {348, 380}, {292, 389}, {267, 381},
        {272, 361}, {282, 354}, {301, 355}, {287, 325}, {296, 310}, {309, 308}, {310, 291},
        {327, 284}, {327, 270}, {309, 220}, {270, 238}, {239, 247}, {212, 216}, {189, 186}};
    Poly hair = {
        {194, 102}, {203, 89},  {213, 84},  {201, 73},  {219, 64},  {229, 65},  {236, 54},
        {220, 46},  {225, 36},  {241, 34},  {243, 25},  {267, 30},  {272, 44},  {281, 37},
        {296, 37},  {308, 18},  {316, 15},  {321, 5},   {331, 6},   {329, 24},  {341, 19},
        {346, 7},   {366, 4},   {363, 18},  {381, 19},  {387, 25},  {373, 35},  {403, 34},
        {398, 48},  {414, 28},  {421, 38},  {419, 52},  {411, 54},  {424, 71},  {435, 68},
        {431, 84},  {423, 84},  {425, 98},  {415, 107}, {425, 112}, {418, 123}, {406, 126},
        {418, 134}, {401, 152}, {389, 169}, {365, 178}, {346, 188}, {304, 184}, {287, 198},
        {279, 190}, {270, 200}, {247, 193}, {239, 186}, {245, 178}, {229, 174}, {228, 161},
        {207, 157}, {208, 147}, {217, 134}, {198, 137}, {207, 128}, {199, 124}, {214, 110}};
    Poly board = {{239, 418}, {251, 385}, {333, 366}, {397, 361}, {449, 341}, {514, 324},
                  {526, 324}, {589, 309}, {598, 328}, {571, 355}, {567, 373}, {542, 381},
                  {539, 372}, {449, 389}, {402, 398}, {358, 414}};
    Poly l1 = {{68, -10},  {77, 0},    {104, 52},  {130, 98},  {163, 166}, {189, 221},
               {221, 274}, {246, 333}, {265, 390}, {254, 390}, {235, 332}, {212, 273},
               {185, 221}, {156, 166}, {122, 98},  {98, 52}};
    Poly l2 = {{120, -1},  {130, -1},  {151, 61},  {182, 135}, {207, 180}, {229, 238}, {253, 305},
               {278, 359}, {271, 365}, {247, 308}, {221, 240}, {200, 180}, {174, 132}, {144, 62}};
    Poly r1 = {{440, -3},  {447, -3},  {460, 29},  {476, 70},  {496, 129}, {518, 185}, {540, 248},
               {561, 318}, {554, 318}, {532, 250}, {509, 185}, {488, 130}, {469, 70}};
    Poly r2 = {{463, 66},  {469, 66},  {485, 148}, {516, 255},
               {532, 326}, {526, 326}, {507, 254}, {479, 149}};
    matte = mask([&](float x, float y, C c) {
        if (x < 54 || x > 610)
            return 0.f;
        if (inside(hair, x, y) && (c.r > c.g * .995f || c.r > 222))
            return 1.f;
        if (inside(board, x, y) || inside(body, x, y) || inside(l1, x, y) || inside(l2, x, y) ||
            inside(r1, x, y) || inside(r2, x, y))
            return 1.f;
        if (x > 172 && x < 540 && c.r > c.g * 1.2f && c.r > 145 && y > 11 && y < 390 &&
            (x > 245 || y < 249) && !(x < 300 && y > 239 && y < 266) &&
            !(x > 435 && x < 482 && y < 23))
            return 1.f;
        return 0.f;
    });
    auto clean = matte;
    for (int j = 0; j < H; j++)
        for (int i = 0; i < W; i++) {
            float x = i * .5f, y = j * .5f;
            if ((x > 195 && x < 234 && y > 330 && y < 364) || (x < 135 && y < 105 && y > 55) ||
                (x < 230 && y > 229) || (x > 600 && y > 64) || (x > 240 && x < 466 && y < 125) ||
                (x > 320 && x < 560 && y > 372))
                clean[j * W + i] = 1;
        }
    back = fill(clean, 12);
    blur(back, 11, 3);
    blur(matte, 2);
}
void shot5(float u) {
    float drift = tau * timebase.slow(), t = tau * u, T = timebase.angle(3) + .63f,
          arc = sinf(T) + .008f * sinf(3 * T);
    float swing = -arc * .058f, ss = sinf(swing), cc = cosf(swing),
          z = .964f - .028f * cosf(T) - .006f * sinf(drift), bx = 2.3f * sinf(drift);
    float glint = .48f + .085f * cosf(drift) + .30f * cosf(T - .7f) + .17f * cosf(5 * t);
    draw([&](float x, float y) {
        float X = 364 + (x - 364) * .962f + bx + 6 * arc, Y = 204 + (y - 204) * .96f + 2 * sinf(t);
        C c = sample(back, X, Y);
        float d = X - .41f * Y + 13 * sinf(2 * t) + 7 * cosf(T);
        float shaft = bell((d - 188) / 102) + .64f * bell((d - 248) / 16) +
                      .58f * bell((d - 121) / 12) + .51f * bell((d - 348) / 30);
        return c * (.86f + .06f * sinf(t * 3 - .01f * x) + .15f * glint) +
               warm(shaft * (10 + 19 * glint) * smooth(472, -25, Y));
    });
    Rand rng{833};
    for (int i = 0; i < 62; i++) {
        float x = rng.f(50, 624) + 9 * arc, y = rng.f(0, 389) + 3 * sinf(t + i);
        float b = sq(rng.u()) * 21 + 2.2;
        halo(x, y, b, b, {44, 33, 1},
             (.1f + .24f * sq(sinf(t * 2 + i))) * bell((x - .46f * y - 198) / 257), true, .67f);
    }
    for (int i = 0; i < 27; i++) {
        float p = rng.f(0, tau), f = frac(u + rng.u() + .10f * sinf(drift + i)),
              x = rng.f(-221, 777) + 224 * f + 23 * sinf(14 * f + p);
        float y = -42 + f * 492 + 15 * cosf(p + 14 * f);
        leaf(x, y, rng.f(2, 9), p + f * 6, f * 16 + p, {229, 155, 48},
             .63f * smooth(0, .10f, f) * smooth(1, .90f, f), .6f);
    }
    parallel([&](int j) {
        float y = j * .5f;
        for (int i = 0; i < W; i++) {
            float x = i * .5f;
            // Rotate the board, body and ropes as one pendulum with a slow follow camera.
            V q = rot({(x - 330) * z + bx, (y - 134) * z}, cc, -ss);
            float X = q.x + 330 - 631 * swing, Y = q.y + 134 + 1.2f * arc * arc + 4 * arc - 8.1f;
            if (X < 50 || X > 612)
                continue;
            if (Y < 0)
                X -= Y * .42f;
            float fringe = smooth(225, 288, X) * smooth(444, 339, X) * smooth(98, 37, Y);
            float ribbon = smooth(431, 524, X) * smooth(353, 302, Y) * smooth(220, 256, Y);
            float head =
                smooth(215, 280, X) * smooth(454, 363, X) * smooth(13, 59, Y) * smooth(220, 167, Y);
            X += .76f * head * actor.nod +
                 actor.strength * fringe * 2.17f * cosf(T * 2 + .024f * x) +
                 ribbon * 1.9f * sinf(2 * T - .028f * x);
            Y += .87f * head * actor.inhale + actor.strength * fringe * sinf(2 * T + .037f * x) +
                 ribbon * 3.1f * cosf(2 * T - .032f * x);
            float a = sample(matte, X, Y);
            if (a < .001f)
                continue;
            C c = sample(src, X, Y);
            float dapple = smooth(-.85f, .77f,
                                  sinf(.038f * x - .016f * y + 2.2f * sinf(T)) +
                                      sinf(.067f * x + .013f * y + .85f * sinf(T)));
            float sun = smooth(314, 0, y) * (.24f + glint * .7f);
            c = c * (.93f + .076f * dapple + .066f * glint) + warm((1 + 10 * dapple) * sun);
            frame[j * W + i] = mix(frame[j * W + i], c, a);
        }
    });
    for (int i = 0; i < 13; i++) {
        float phase = rng.f(0, tau), q = frac(u + rng.u() + .12f * cosf(drift + i));
        float x = rng.f(-48, 1001) - q * 321 + 39 * cosf(phase + q * 14),
              y = -67 + q * 555 + 16 * sinf(q * 15 + phase);
        float a = smooth(0, .12f, q) * smooth(1, .86f, q) * .80f *
                  (1 - .97f * bell((x - 323 - arc * 40) / 104) * bell((y - 117) / 80));
        leaf(x, y, rng.f(6, 18), phase + q * 9, sinf(q * 12) * 2 + q * 12, {255, 187, 71}, a,
             i % 2 ? .32f : 1.44f);
    }
    dust(u, 154, 821, 129, -96, .79f);
    halo(261 + 36 * arc, 27, 154, 119, {56, 39, 12}, .17f + .60f * glint);
}
