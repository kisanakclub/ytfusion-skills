// Per-source rig data is validated by render.py before being passed as numeric data.
// Use the original image's full pixel coordinates, before any output resize.
#include <fstream>
struct EyeCurve {
    struct Point {
        float x, top, base;
    };
    vector<Point> lids;
    C skin, ink;
    float width;
    C occlude(C c, float x, float y) const {
        if (actor.close < .001f || x <= lids.front().x || x >= lids.back().x)
            return c;
        size_t i = 1;
        while (i < lids.size() - 1 && x > lids[i].x)
            i++;
        const auto &l = lids[i - 1], &r = lids[i];
        float u = (x - l.x) / (r.x - l.x), top = mix(l.top, r.top, u),
              base = mix(l.base, r.base, u);
        float end = mix(top, base, actor.close);
        if (y < top - 2.6f * width || y > base + width * 2.1f)
            return c;
        float taper = smooth(0, width * 1.5f, min(x - lids.front().x, lids.back().x - x));
        float a = taper * smooth(0, .2f, actor.close);
        float coverage =
            smooth(top - 2.6f * width, top - width * .9f, y) * smooth(end + 1.12f * width, end, y);
        auto shade = skin * (1 - .17f * bell((y - end + width) / (2 * width)));
        c = mix(c, shade, coverage * a);
        return mix(c, ink, a * smooth(width + .85f, width - .7f, fabsf(y - end)));
    }
};
struct Region {
    float x, y, rx, ry, dx, dy;
    void apply(float &X, float &Y, float amount) const {
        float k = smooth(1, .29f, sq((X - x) / rx) + sq((Y - y) / ry)) * amount;
        X -= dx * k;
        Y -= dy * k;
    }
};
vector<EyeCurve> eyes;
vector<Region> breaths, nods;
bool loadRig(const string &file) {
    if (file == "-")
        return true;
    ifstream in(file);
    int count = 0;
    for (auto group : {&breaths, &nods}) {
        if (!(in >> count) || count < 0 || count > 32)
            return false;
        group->resize(count);
        for (auto &r : *group)
            in >> r.x >> r.y >> r.rx >> r.ry >> r.dx >> r.dy;
    }
    if (!(in >> count) || count < 0 || count > 12)
        return false;
    eyes.resize(count);
    for (auto &e : eyes) {
        int n = 0;
        if (!(in >> n) || n < 3 || n > 128)
            return false;
        e.lids.resize(n);
        for (auto &l : e.lids)
            in >> l.x >> l.top >> l.base;
        in >> e.skin.r >> e.skin.g >> e.skin.b >> e.ink.r >> e.ink.g >> e.ink.b >> e.width;
    }
    return bool(in);
}
C sampleSubject(float x, float y) {
    float X = 2 * x, Y = 2 * y;
    for (auto &r : breaths)
        r.apply(X, Y, actor.inhale);
    for (auto &r : nods)
        r.apply(X, Y, actor.nod);
    C c = sample(src, X * .5f, Y * .5f);
    if (actor.close > .001f)
        for (auto &e : eyes)
            c = e.occlude(c, X, Y);
    return c;
}
