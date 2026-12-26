// Performance cues are timed in real seconds. Wind speed does not speed up eyelids.
struct Performance {
    float seconds = 20, strength = 1, interval = 4.6f, breathPeriod = 4.8f;
    bool blink = false, breath = true;
    float close = 0, inhale = 0, nod = 0;
    void step() {
        const float p = timebase.phase;
        float n =
            timebase.seamless ? max(1.f, roundf(seconds / breathPeriod)) : seconds / breathPeriod;
        float phase = tau * n * p + .19f * sinf(tau * p);
        float wave = sinf(phase - .61f) - .16f * sinf(2 * phase + .32f);
        inhale = breath ? wave * (strength > 0 ? strength : 1) : 0;
        nod = strength * (.48f * sinf(phase - .8f) + .52f * sinf(tau * p + .3f));
        close = 0;
        if (!blink || seconds < .5f)
            return;
        // Vary spacing deterministically. Fast descent, brief contact, relaxed opening.
        int events = max(1, int(roundf(seconds / interval)));
        int nearest = int(p * events);
        for (int k = max(0, nearest - 1); k < min(events, nearest + 2); ++k) {
            float offset = .45f + .119f * sinf(2.71f * k + .12f) + .04f * cosf(1.34f * k);
            float center = clamp((k + offset) * seconds / events, .14f, seconds - .21f);
            float dt = p * seconds - center;
            float a = smooth(-.093f, -.005f, dt) * smooth(.182f, .031f, dt);
            close = max(close, a);
        }
    }
};
Performance actor;
