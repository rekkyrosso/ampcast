// https://www.shadertoy.com/view/sXtSDS
// ============================================================
//   赛博朋克 × 高科技 × 深空 × Bloom
//   基于原频谱环 Shadertoy 着色器升级
//
//   ★ 核心原则：周边所有元素与主频谱环共用同一个角坐标真源 sector()
//     —— 原代码的角坐标是  acos(dot(uv, o) / (|uv| |o|))
//        即「从画面原点起算、以 o 的方向为基准」的无符号夹角。
//        所以整张频谱图会随 o 的轨道方向整体旋转。
//        周边的刻度环 / 第二频谱环 全部复用同一 rad、同一 i2，
//        因此转动与频谱计算与主环严格一致，绝不各转各的。
//
//   渲染管线：
//     deepSpace()   深空：银河尘带 / 双色星云 / 三层视差星尘 / 能量雾（不参与旋转，属背景）
//     sector()      ★角坐标真源：rad, 扇区中心角 t, 最近邻扇区 i2, 角步长 crad
//     band()        主频谱环几何（3 点邻域平均）
//     innerSpec()   第二频谱环：同一 i2、同一 cd，向内生长
//     frostLens()   磨砂透镜：扩散散射 + 乳白雾面 + 磨砂颗粒 + 边缘折射
//     neonTube()    霓虹管着色：管芯过曝 + 管体 + 解析光晕
//     hud()         刻度落在扇区边界上 = 真正的频率刻度，随频谱一起转
//     proxy()       极简自发光场，供 bloom 多点采样
//     bloom/streak  黄金角圆盘 bloom + 变形镜头横向拉丝
//     mainImage     合成 → ACES → 色差 → 扫描线 → 颗粒 → 暗角
//
//   ★ 全部旋钮见下方 DEFINE 区
// ============================================================

// ============================ DEFINE ============================
#define BLOOM_TAPS   10        // bloom 圆盘采样数
#define BLOOM_PX     42.0      // bloom 半径（像素）
#define BLOOM_GAIN   0.90

#define STREAK_TAPS  7         // 横向拉丝采样数
#define STREAK_PX    110.0     // 拉丝长度（像素）
#define STREAK_GAIN  0.32      // 置 0 关闭

#define CA           0.0038    // 环形 RGB 色差（0 = 关闭，省 6 次取样）
#define INNER_GAMMA  1.45     // 内环柱长响应曲线 γ（>1 抬低段、压高段；1.0 = 线性）
#define INNER_MIN    0.008    // 静默时最小柱长
#define INNER_MAX    0.046    // 满量程柱长（只有理论最大值才到得了）

#define TONEMAP      0        // 0 = 指数(保饱和，默认)  1 = ACES(电影感但天生褪色)
#define NEON_SAT     0.90     // 霓虹色相环饱和度
#define NEON_VAL     1.00     // 霓虹色相环明度
#define NEON_HUE_BASE 0.46    // 起始色相（0.46≈青）
#define NEON_HUE_SPAN 0.40    // 色相跨度（0.40 → 青→蓝→紫→品红→粉，赛博区间）
#define SAT          1.35     // 色调映射【前】提饱和（线性空间）
#define SAT2         1.25     // 色调映射【后】再提一次（补偿映射的褪色）
#define CONTRAST     0.30     // S 曲线对比
#define SHADOW_TINT  0.030    // 暗部冷色（蓝青），0 = 关闭
#define LENS_R       0.508    // 磨砂镜片半径（贴合主环内沿）
#define LENS_DIFF    1.00     // 扩散散射强度（0 = 纯透明玻璃）
#define LENS_VEIL    1.00     // 乳白半透底强度（0 = 无雾面）
#define LENS_GRAIN   1.00     // 磨砂颗粒强度（0 = 光洁玻璃）
#define LENS_RIM     1.00     // 边缘折射高光强度
#define EXPOSURE     1.15
#define RAYS         128.0     // 频谱分段数（与原代码一致）
// ================================================================

const lowp float PI = 3.1415926535;

// ------------------------------ 工具 ------------------------------
highp float hash21(highp vec2 p)
{
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
}

highp float vnoise(highp vec2 p)
{
    highp vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i),               hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0,1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

highp float fbm(highp vec2 p)
{
    highp float v = 0.0, a = 0.5;
    for (int k = 0; k < 3; k++) { v += a * vnoise(p); p *= 2.07; a *= 0.5; }
    return v;
}

// 刻度：落在整数位置上（x 的整数处为刻度中线）
highp float tickAt(highp float x, highp float w)
{
    return smoothstep(w, 0.0, abs(fract(x + 0.5) - 0.5));
}

highp vec3 aces(highp vec3 x)
{
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// 色调映射。默认用指数映射：它只压亮度、不动色相与饱和度；
// ACES 天生会把亮部往白里拉，霓虹这种高饱和大面积高光在它下面会迅速褪成灰白。
highp vec3 tonemap(highp vec3 x)
{
#if TONEMAP == 1
    return aces(x);
#else
    return vec3(1.0) - exp(-x);
#endif
}

// 提饱和：l 为亮度，按比例把颜色推离灰轴
highp vec3 saturate3(highp vec3 c, highp float s)
{
    highp float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(l), c, s);
}

// 无分支 HSV → RGB
highp vec3 hsv2rgb(highp vec3 c)
{
    highp vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
    return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

// ======================= ★ 角坐标真源 ★ =======================
// 与原 sdArc 中的 rad 计算逐字一致：
//   rad = |夹角(uv, o)| ∈ [0, π]
// 注意 rad 是「从画面原点 uv 起算、以 o 方向为基准」的无符号角，
// 不是绕移动圆心的极角 —— 这正是整张频谱图随 o 轨道方向旋转的原因。
// 返回: x=rad  y=扇区中心角 t_i  z=最近邻扇区 i2  w=角步长 crad
highp vec4 sector(highp vec2 uv, highp vec2 o, highp float rays)
{
    highp vec2 p = uv + vec2(.01, 0.0);
    highp float rad = mod(abs(acos((p.x * o.x + p.y * o.y) / (length(p) * length(o)))), 2.0 * PI);
    highp float crad = 2.0 * PI / rays;
    highp float fi = floor(rad / crad);
    return vec4(rad, fi * crad, floor((rad + crad * 0.5) / crad), crad);
}

// 频段配色：色相锁定在扇区号上，随频谱图一起转（不锁屏幕）
// 频段配色：连续 HSV 色相环。
// ★ 为什么不用 RGB 线性插值 + 提饱和：那条路会把颜色推出 sRGB 色域，
//   再 clamp 掉超出部分 —— 实测约 21% 的色相域被压成完全相同的死色
//   （hue 0.80~0.93 整段输出同一个 (1,0,1)），那就是色带上的"断裂"。
//   HSV 的饱和度/明度恒定 → 永不超色域；色相环首尾相接，fract 回绕天然连续。
// 追光 sed 在本函数内部计算，所以主环 / 内环 / HUD / 磨砂镜片对同一频段永远同色。
highp vec3 palette(highp float fi, highp float rays, highp float chase)
{
    highp float sed = sin(fi / rays * 2.0 * PI + iTime * 3.0) * 0.5 + 0.5;
    highp float h = fract(NEON_HUE_BASE + fi / rays * NEON_HUE_SPAN
                          + iTime * 0.03 + chase * sed * 0.12);
    return hsv2rgb(vec3(h, NEON_SAT, NEON_VAL));
}

// ---------------------------- 深空背景 ----------------------------
// 背景本就不该跟着仪表转，只做极轻微视差
highp vec3 starLayer(highp vec2 uv, highp float scale, highp float dens, highp float amp)
{
    highp vec2 p = uv * scale;
    highp vec2 id = floor(p), f = fract(p) - 0.5;
    highp float h = hash21(id);
    if (h < dens) return vec3(0.0);

    highp vec2 o = (vec2(hash21(id + 11.3), hash21(id + 27.7)) - 0.5) * 0.75;
    highp float d = length(f - o);
    highp float mag = pow(hash21(id + 5.1), 6.0);                     // 幂律：极少数亮星
    highp float twk = 0.70 + 0.30 * sin(iTime * 2.6 + h * 61.0);
    highp float pt  = smoothstep(0.055 * (0.45 + mag), 0.0, d);
    highp float halo= exp(-d * d * 90.0) * 0.35;                      // 自带微光晕
    highp float spk = (pow(max(0.0, 1.0 - abs(f.x - o.x) * 26.0), 3.0)
                    + pow(max(0.0, 1.0 - abs(f.y - o.y) * 26.0), 3.0)) * mag;
    highp vec3 tint = mix(vec3(0.30, 0.62, 1.00), vec3(1.00, 0.58, 0.22), hash21(id + 9.7));
    return tint * (pt + halo + spk * 0.45) * (0.16 + mag * 2.6) * twk * (0.75 + amp * 0.5);
}

highp vec3 deepSpace(highp vec2 uv, highp vec2 o, highp float amp)
{
    highp vec3 col = vec3(0.0);

    // (1) 斜向银河尘带
    highp float ca = cos(-0.62), sa = sin(-0.62);
    highp vec2 g = mat2(ca, sa, -sa, ca) * uv;
    highp float gb = exp(-pow(g.y * 2.6, 2.0));
    highp float dust = fbm(g * 2.4 + vec2(iTime * 0.006, 0.0));
    col += vec3(0.045, 0.022, 0.105) * gb * (0.30 + dust);
    col += vec3(0.012, 0.052, 0.090) * gb * pow(dust, 2.0);

    // (2) 双色星云：紫红 + 青，缓慢演化（色相拉满，不做灰调）
    highp float n1 = fbm(uv * 1.9 + vec2(iTime * 0.010, -iTime * 0.008));
    highp float n2 = fbm(uv * 3.7 - vec2(iTime * 0.014,  iTime * 0.006));
    col += vec3(0.290, 0.015, 0.400) * pow(n1, 3.0) * 0.95;
    col += vec3(0.015, 0.230, 0.330) * pow(n2, 3.0) * 0.60;

    // (3) 三层视差星尘
    col += starLayer(uv - o * 0.03,  3.0, 0.900, amp);
    col += starLayer(uv - o * 0.09,  6.5, 0.930, amp);
    col += starLayer(uv - o * 0.16, 13.0, 0.955, amp);

    // (4) 圆心能量雾：被低频推着呼吸
    highp float fog = exp(-pow(length(uv - o) / 0.55, 2.0));
    col += vec3(0.090, 0.015, 0.210) * fog * (0.12 + amp * 1.15);

    return col;
}

// ---------------------------- 频谱环几何 ----------------------------
// taps>1.5 用三点邻域平均；=1.0 单点（bloom 采样用，省 2 次取样）
// 返回: x=核心覆盖度  y=扇区号 fi  z=棒外半径  w=该频段能量 cd
highp vec4 band(highp vec2 uv, highp vec2 o, highp vec4 sec,
                highp float iner, highp float outer, highp float rays,
                highp float amp, highp float taps)
{
    highp float n = length(uv - o);
    highp float crad = sec.w;
    highp float u = sec.z / rays;

    highp float cd = max(texture(iChannel0, vec2(u, 0.0)).x, 0.0) / (3.0 - u) * 6.0 + 0.2;
    if (taps > 1.5) {
        cd += max(texture(iChannel0, vec2((sec.z + 1.0) / rays, 0.0)).x, 0.0) / (3.0 - u) * 6.0 + 0.2;
        cd += max(texture(iChannel0, vec2((sec.z - 1.0) / rays, 0.0)).x, 0.0) / (3.0 - u) * 6.0 + 0.2;
        cd /= 3.0;
    }

    highp float rout = iner + (outer - iner) * cd;
    highp float d2 = smoothstep(0.0, 0.1, abs(0.5 - (sec.x - sec.y) / crad) - 0.25);  // 与原版同一 50% 占空比
    highp float d0 = smoothstep(0.0, 0.001 + pow(amp, 0.5) * 0.25, n - iner);
    highp float d  = smoothstep(0.0, 0.001 + pow(amp, 3.0) * 0.5, min(d0, rout - n)) * d2;
    return vec4(d, sec.y / crad, rout, cd);
}

// 内环柱长（γ 响应曲线），内环与磨砂镜片共用
highp float innerLen(highp float cd)
{
    return INNER_MIN + (INNER_MAX - INNER_MIN) * pow(clamp(cd / 2.6, 0.0, 1.0), INNER_GAMMA);
}

// 内环柱子覆盖率（无纹理取样，纯几何）
highp float innerCover(highp float n, highp vec4 sec, highp float cd)
{
    highp float rin = 0.500 - innerLen(cd);
    return smoothstep(0.0, 0.005, min(0.500 - n, n - rin))
         * smoothstep(0.0, 0.1, abs(0.5 - (sec.x - sec.y) / sec.w) - 0.25);
}

// ------------------------- 第二频谱环（内侧） -------------------------
// 复用同一 i2、同一 cd，只是改为向内生长，与主环形成内外对读。
// ★ 长度走响应曲线，不再线性映射。cd 的量纲是 [0.2, 2.6]（有 +0.2 地板、×6 增益），
//   而低频段常年待在 1.5 以上 —— 线性映射 + 硬 clamp 会让绝大多数柱子长期顶到上限，
//   变成"非零即满"的二值条。取 γ>1：抬低段、压高段，只有理论最大值才到 INNER_MAX。
// ★ 长度里不再乘全局 amp。amp 是整圈共用的一个数，乘上去等于把整圈一起推到顶，
//   比单柱饱和更糟。amp 只保留一点亮度贡献。
highp vec3 innerSpec(highp vec2 uv, highp vec2 o, highp vec4 sec, highp vec4 b,
                     highp float rays, highp float amp)
{
    highp float n = length(uv - o);
    highp float d = innerCover(n, sec, b.w);
    return palette(b.y, rays, 1.0) * d * (0.55 + amp * 0.50);
}

// ---------------------------- 磨砂透镜 ----------------------------
// 罩在主环内沿的一枚磨砂玻璃圆盘：
//   ① 扩散散射 —— 磨砂介质把内环柱光糊开。各向同性宽高斯就是"模糊"的解析近似，
//      所以不必真的去模糊 framebuffer，一行 exp 就够。
//   ② 乳白半透底 —— 磨砂玻璃的雾面，把后面的星与能量雾糊成一片柔光。
//   ③ 磨砂颗粒 —— 细密噪声，颗粒亮的地方透光多，形成磨砂特有的"沙点"。
//   ④ 边缘折射 —— 切口把光兜住，含轻微色散；镜片外侧再留一道光溢。
// detail=0 时跳过噪声（bloom 采样用，省 8 次哈希）。
highp vec3 frostLens(highp vec2 uv, highp vec2 o, highp float n,
                     highp vec4 sec, highp vec4 b, highp float amp, highp float detail)
{
    highp float m = smoothstep(LENS_R, LENS_R - 0.012, n);      // 镜片遮罩，内 1 外 0

    highp float frost = 0.5;
    if (detail > 0.5)
        frost = 0.6 * vnoise(uv * 42.0 + vec2(iTime * 0.05, -iTime * 0.04))
              + 0.4 * vnoise(uv * 115.0 - vec2(iTime * 0.03, iTime * 0.05));

    highp float cov = innerCover(n, sec, b.w);
    highp vec3 tint = palette(b.y, RAYS, 1.0);

    // ① 扩散散射
    highp float dd = (n - 0.480) / 0.075;
    highp float diff = exp(-dd * dd) * cov * 1.30;

    // ② 乳白半透底  ③ 磨砂颗粒
    highp vec3 veil  = vec3(0.42, 0.62, 1.00) * (0.022 + frost * 0.026) * m * LENS_VEIL;
    highp vec3 grain = vec3(0.62, 0.82, 1.00) * pow(frost, 3.0) * 0.060 * m * (0.40 + amp) * LENS_GRAIN;

    // ④ 边缘折射高光 + 边缘外溢
    highp vec3 rimc = palette(b.y, RAYS, 1.0);   // 同频段同色；旧式 fract(b.y*0.13) 会在环上绕 8 圈并硬回绕
    highp float rim  = smoothstep(0.016, 0.0, abs(n - LENS_R));
    highp float leak = smoothstep(0.050, 0.0, abs(n - LENS_R - 0.024));

    highp vec3 c = tint * diff * 0.95 * LENS_DIFF;
    c += veil + grain;
    c += rimc * rim * (0.50 + amp * 0.9) * LENS_RIM;
    c += rimc * leak * 0.32 * LENS_RIM;
    return c;
}

// ---------------------------- 霓虹管着色 ----------------------------
highp vec3 neonTube(highp vec2 uv, highp vec2 o, highp vec4 b, highp float iner,
                    highp float rays, highp float amp, highp float hot)
{
    highp float n = length(uv - o);
    highp float k = clamp((n - iner) / max(b.z - iner, 0.0001), 0.0, 1.0);
    highp float e = k - 0.42;
    highp float tube = exp(-e * e / 0.0361);      // σ≈0.19 管体
    highp float core = exp(-e * e / 0.0072);      // σ≈0.085 管芯（过曝成白）
    highp float haze = exp(-e * e / 0.3844);      // σ≈0.62 外侧光晕

    highp vec3 neon = palette(b.y, rays, 1.0);   // 追光 sed 已并入 palette 内部

    return neon * haze * b.x * (0.30 + amp * 0.35)
         + neon * tube * b.x * 1.35
         + vec3(1.00, 0.86, 0.94) * core * b.x * hot;   // 管芯过曝（带一点品红味，别烧成纯白）
}

// ----------------------------- 科技 HUD -----------------------------
// 所有角度量都取自 sec（与主环同一 rad），因此刻度严格跟着频谱转
highp vec3 hud(highp vec2 uv, highp vec2 o, highp vec4 sec,
               highp float rays, highp float amp, highp vec2 suv)
{
    highp float n = length(uv - o);
    highp float x = sec.x / sec.w;                // 以扇区为单位的角坐标
    highp float fi = sec.y / sec.w;
    highp vec3 col = vec3(0.0);

    // 内侧基准双线
    col += vec3(0.10, 0.78, 0.95) * smoothstep(0.0018, 0.0, abs(n - 0.452)) * 0.45;
    col += vec3(0.10, 0.78, 0.95) * smoothstep(0.0018, 0.0, abs(n - 0.436)) * 0.16;

    // 每扇区一根短刻度 + 每 8 扇区一根长刻度（能量越高越亮）
    highp float minor = tickAt(x, 0.10) * smoothstep(0.014, 0.0, abs(n - 0.430));
    highp float major = tickAt(x / 8.0, 0.05) * smoothstep(0.030, 0.0, abs(n - 0.428));
    highp float lit = texture(iChannel0, vec2(sec.z / rays, 0.0)).x;
    col += palette(fi, rays, 1.0) * minor * (0.18 + amp * 0.40);
    col += mix(vec3(0.55, 0.95, 1.00), vec3(1.00, 1.00, 1.00), lit) * major * (0.40 + lit * 3.0);

    // 内环脉冲（低频驱动）
    highp float pulse = exp(-pow((n - (0.150 + amp * 0.09)) / 0.020, 2.0));
    col += vec3(1.00, 0.35, 0.70) * pulse * 0.40;

    // CRT 横向亮带（屏幕坐标，与仪表无关）
    highp float bar = exp(-pow((fract(suv.y - iTime * 0.06) - 0.5) / 0.035, 2.0));
    col += vec3(0.05, 0.38, 0.48) * bar * 0.26;

    // 画面边框 + 四角括号
    highp vec2 e = min(suv, 1.0 - suv);
    highp float lw = 0.0022, bl = 0.030;
    col += vec3(0.10, 0.82, 0.95) * ((step(e.y, lw) + step(e.x, lw)) * 0.18
         + (step(e.x, bl) * step(e.y, lw * 2.4) + step(e.y, bl * 0.8) * step(e.x, lw * 2.4)) * 0.60);

    return col;
}

// ------------------------------ Bloom ------------------------------
// 场景是解析式的（不读 framebuffer），对 uv 做圆盘多点采样即得辉光
highp vec3 proxy(highp vec2 uv, highp vec2 o, highp float rays, highp float amp)
{
    highp vec4 sec = sector(uv, o, rays);
    highp float iner = 0.52 + amp * 0.1;
    highp vec4 b = band(uv, o, sec, iner, 0.6 + amp * 0.4, rays, amp, 1.0);
    highp vec3 c = neonTube(uv, o, b, iner, rays, amp, 1.20);
    c += innerSpec(uv, o, sec, b, rays, amp) * 0.8;
    c += frostLens(uv, o, length(uv - o), sec, b, amp, 0.0) * 0.55;  // 磨砂镜片也参与 bloom
    return c;
}

highp vec3 bloom(highp vec2 uv, highp vec2 o, highp float rays, highp float amp, highp float rad)
{
    highp vec3 s = vec3(0.0);
    for (int k = 0; k < BLOOM_TAPS; k++) {
        highp float t = float(k);
        highp float a = t * 2.39996323;                                // 黄金角
        highp float rr = rad * sqrt((t + 0.5) / float(BLOOM_TAPS));
        s += proxy(uv + vec2(cos(a), sin(a)) * rr, o, rays, amp);
    }
    return s / float(BLOOM_TAPS);
}

highp vec3 streak(highp vec2 uv, highp vec2 o, highp float rays, highp float amp, highp float rad)
{
    highp vec3 s = vec3(0.0);
    highp float wsum = 0.0;
    for (int k = 0; k < STREAK_TAPS; k++) {
        highp float f = (float(k) - float(STREAK_TAPS - 1) * 0.5) / float(STREAK_TAPS - 1);
        highp float w = exp(-f * f * 3.0);
        s += proxy(uv + vec2(f * rad, 0.0), o, rays, amp) * w;
        wsum += w;
    }
    return s / wsum;
}

// ----------------------------- 主函数 -----------------------------
void mainImage(out lowp vec4 fragColor, in lowp vec2 fragCoord)
{
    lowp vec2 uv = fragCoord / iResolution.xy;
    uv = (vec2(.5) - uv) / vec2(.5);
    uv.x *= (iResolution.x / iResolution.y);
    vec2 suv = fragCoord / iResolution.xy;

    // ---- 原代码：低频能量 / 列谱值，保持不变 ----
    float amp = max(texture(iChannel0, vec2(0.1, 0)).x, texture(iChannel0, vec2(0.2, 0)).x);
    amp = max(amp, texture(iChannel0, vec2(0.4, 0)).x);
    amp = max(amp, texture(iChannel0, vec2(0.05, 0)).x);
    amp = max(amp, texture(iChannel0, vec2(0.6, 0)).x);
    float lv = texture(iChannel0, vec2(fragCoord.x / iResolution.x, 0)).x;

    vec2 center = vec2(sin(iTime * 0.5) * 0.3, cos(iTime * 0.5) * 0.1);
    float iner = 0.52 + amp * 0.1;

    // ---- 角坐标只算一次，下游全部复用 ----
    highp vec4 sec = sector(uv, center, RAYS);
    highp vec4 b = band(uv, center, sec, iner, 0.6 + amp * 0.4, RAYS, amp, 3.0);

    // ---- 场景自发光场 ----
    vec3 col = deepSpace(uv, center, amp);
    col += innerSpec(uv, center, sec, b, RAYS, amp);
    col += hud(uv, center, sec, RAYS, amp, suv);
    col += frostLens(uv, center, length(uv - center), sec, b, amp, 1.0);

    // ---- 主霓虹环 + RGB 径向色差 ----
    vec3 ring = neonTube(uv, center, b, iner, RAYS, amp, 1.70);
    if (CA > 0.0) {
        vec2 uR = center + (uv - center) * (1.0 + CA);
        vec2 uB = center + (uv - center) * (1.0 - CA);
        highp vec4 bR = band(uR, center, sector(uR, center, RAYS), iner, 0.6 + amp * 0.4, RAYS, amp, 1.0);
        highp vec4 bB = band(uB, center, sector(uB, center, RAYS), iner, 0.6 + amp * 0.4, RAYS, amp, 1.0);
        ring.r = neonTube(uR, center, bR, iner, RAYS, amp, 1.70).r;
        ring.b = neonTube(uB, center, bB, iner, RAYS, amp, 1.70).b;
    }
    col += ring;

    // ---- Bloom + 变形镜头拉丝 ----
    float px2uv = 2.0 / iResolution.y;
    col += bloom(uv, center, RAYS, amp, BLOOM_PX * px2uv) * BLOOM_GAIN;
    if (STREAK_GAIN > 0.0)
        col += streak(uv, center, RAYS, amp, STREAK_PX * px2uv) * vec3(0.35, 0.72, 1.00) * STREAK_GAIN;

    // ---- 后期：饱和度 → 色调映射 → 对比 → 暗部冷色 → 再提饱和 → CRT ----
    col *= EXPOSURE;
    col = max(saturate3(col, SAT), 0.0);                      // 映射前提饱和（线性空间）
    col = tonemap(col);
    col = mix(col, col * col * (3.0 - 2.0 * col), CONTRAST);  // S 曲线对比
    highp vec3 inv = clamp(1.0 - col, 0.0, 1.0);              // 暗部冷色（避开 pow）
    col += vec3(0.30, 0.75, 1.00) * SHADOW_TINT * inv * inv * inv * inv;
    col = clamp(saturate3(col, SAT2), 0.0, 1.0);              // 映射后再提一次

    col *= 0.90 + 0.10 * sin(suv.y * iResolution.y * 3.14159265);              // 扫描线
    col += (hash21(fragCoord + fract(iTime) * 137.0) - 0.5) * 0.022;           // 颗粒
    col *= smoothstep(2.0, 0.45, length(uv));                                 // 暗角
    fragColor = vec4(col, 1.0);
}

// ---------------------------------------------------------------
//  原版 sdArc，未改动，保留作对照 / 需要时可切回
// ---------------------------------------------------------------
highp vec2 sdArc(highp vec2 p, highp vec2 o, highp float iner, highp float outer, highp float rays, highp float amp)
{
    highp vec2 c = p - o;
    highp float n = length(c);
    p = p + vec2(.01, 0);
    highp float rad = mod(abs(acos((p.x * o.x + p.y * o.y) / (length(p) * length(o)))), 2.0 * PI);
    highp float crad = 2.0 * PI / rays;
    int i = int(rad / crad);
    int i2 = int((rad + crad / 2.0) / crad);
    // smooth
    float cd = max((texture(iChannel0, vec2(float(i2) / rays, 0.0)).x / (3.0 - float(i2) / rays)), 0.0) * 6.0 + 0.2;
    cd += max((texture(iChannel0, vec2(float(i2 + 1) / rays, 0.0)).x / (3.0 - float(i2) / rays)), 0.0) * 6.0 + 0.2;
    cd += max((texture(iChannel0, vec2(float(i2 - 1) / rays, 0.0)).x / (3.0 - float(i2) / rays)), 0.0) * 6.0 + 0.2;
    cd *= 0.3333;
    highp float len = (outer-iner) * cd;
    outer = iner + len;
    highp float t = float(i) * crad;
    highp float d0 = n - iner;
    highp float d1 = outer - n;
    highp float d2 = abs(0.5 - (rad - t) / crad) - 0.25;
    d2 = smoothstep(0.0, 0.1, d2);
    d0 = smoothstep(0.0, 0.001 + pow(amp, 0.5) * 0.25, d0);
    highp float d = smoothstep(0.0, 0.001 + pow(amp, 3.0) * 0.5, min(d0, d1));
    d *= d2;
    return vec2(d, float(i));
}