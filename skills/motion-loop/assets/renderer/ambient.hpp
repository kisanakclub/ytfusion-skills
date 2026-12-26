// A conservative scene for new images. Replace this function in a working copy
// for subject-specific layers, keeping phase, sampling and encoding contracts.
string effect = "dust";
float fx = .5f, fy = .5f, intensity = 1;
void init6() {
}
void shot6(float) {
    float w = W * .5f, h = H * .5f, unit = min(w, h) / 408.f;
    float d = tau * timebase.slow(), move = timebase.angle(1.5f, .7f),
          flow = timebase.angle(3, -1.f);
    float zoom = timebase.seamless ? .016f - .012f * cosf(d) : .026f * timebase.phase;
    float scale = 1.f - intensity * zoom;
    float left = fx * (1 - scale) * w, top = fy * (1 - scale) * h;
    float offsetX = .16f * (1 - scale) * w * min(fx, 1 - fx) * sinf(move);
    float offsetY = .18f * (1 - scale) * h * min(fy, 1 - fy) * cosf(move);
    draw([&](float x, float y) {
        return sampleSubject(x * scale + left + offsetX, y * scale + top + offsetY);
    });
    if (effect == "none")
        return;
    Rand gen{29347};
    bool snow = effect == "snow", petal = effect == "petals", embers = effect == "embers";
    int count = roundf((petal ? 64 : snow ? 152 : 106) * intensity);
    for (int i = 0; i < count; i++) {
        float p = gen.u() * tau, z = gen.f(.25f, 1);
        float age = frac(timebase.turns((1 + i % 4) * .48f, p) + gen.u());
        float a = smooth(0, .15f, age) * smooth(1, .77f, age) * (.51f + .35f * z);
        float x = gen.f(-.14, 1.14) * w +
                  unit * (17 * cosf(p + move) + (age - .5f) * (petal ? -148 : 61));
        float y = (snow || petal) ? h * (1.23f * age - .11f)
                                  : h * (gen.f(0, 1) + (.5f - age) * (embers ? .9f : .22f));
        y += unit * 8 * sinf(flow + p);
        float radius = unit * (.36f + z * z * 1.43f);
        if (petal)
            leaf(x, y, unit * (1 + 6 * z * z), sin(p + flow), p + flow * 2, {248, 161, 142}, a,
                 .23f);
        else if (snow)
            halo(x, y, 1.43f * radius, 1.54f * radius, {224, 238, 250}, a, false, .91f);
        else {
            C light = embers ? C{220, 91, 22} : C{161, 136, 87};
            halo(x, y, 4 * radius, 4 * radius, light, a * .16f);
            halo(x, y, radius, radius, light, a);
        }
    }
}
