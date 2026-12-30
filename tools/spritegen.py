# -*- coding: utf-8 -*-
"""
우치 인 더 다크니스 — 파라메트릭 캐릭터 스프라이트 생성기
================================================================
부위별(골격) 파라메트릭 방식으로 픽셀아트 스프라이트시트를 생성한다.

  - 셀 48x48 px, 캐릭터 높이 약 40px
  - 캐릭터별 팔레트/의상/무기 설정만 바꾸면 전체 애니메이션이 자동 생성됨
  - 출력: assets/sprites/<name>.png  +  assets/sprites/manifest.json

실행:  python tools/spritegen.py
"""

import os, json, math

from PIL import Image, ImageDraw

CELL = 48
COLS = 8
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "sprites")

# ---------------------------------------------------------------- 팔레트
# 아군(정): 흰색·쪽빛·흙빛·먹색  /  마교(마): 흑색·자주 #6B2D5C·요녹 #3FBFA0
OUTLINE = (26, 20, 24, 255)
MAGI_PURPLE = (107, 45, 92, 255)
MAGI_GREEN = (63, 191, 160, 255)


def C(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def shade(c, f):
    """f<1 어둡게, f>1 밝게"""
    return (
        max(0, min(255, int(c[0] * f))),
        max(0, min(255, int(c[1] * f))),
        max(0, min(255, int(c[2] * f))),
        c[3],
    )


def P_(**kw):
    return kw


# ---------------------------------------------------------------- 골격 정의
# 각도 규약: 0 = 아래 방향, 양수 = 앞(오른쪽) 방향으로 회전
L_TORSO, L_THIGH, L_SHIN, L_UARM, L_FARM, L_NECK = 10.0, 8.5, 8.5, 6.5, 6.5, 3.0
PELVIS = (23.0, 28.0)
HEAD_R = 6.4  # 픽셀아트 가독성을 위해 머리를 크게 잡는다


def pt(o, ang, ln, up=False):
    r = math.radians(ang)
    if up:
        return (o[0] + math.sin(r) * ln, o[1] - math.cos(r) * ln)
    return (o[0] + math.sin(r) * ln, o[1] + math.cos(r) * ln)


def skeleton(p):
    """포즈 dict -> 관절 좌표 dict.  p['yaw'] (도): 0=옆모습, 90=정면(몸 돌리는 중)"""
    d = (p.get("dx", 0.0), p.get("dy", 0.0))
    pelvis = (PELVIS[0] + d[0], PELVIS[1] + d[1])
    lean = p.get("lean", 0.0)
    neck = pt(pelvis, lean, L_TORSO, up=True)
    head = pt(neck, lean + p.get("head", 0.0), L_NECK, up=True)
    sh = pt(pelvis, lean, L_TORSO - 1.5, up=True)

    j = {"pelvis": pelvis, "neck": neck, "head": head, "shoulder": sh, "lean": lean}
    for side, hp, kn in (("b", "hipB", "kneeB"), ("f", "hipF", "kneeF")):
        knee = pt(pelvis, p.get(hp, 0.0), L_THIGH)
        foot = pt(knee, p.get(hp, 0.0) + p.get(kn, 0.0), L_SHIN)
        j["knee_" + side], j["foot_" + side] = knee, foot
    for side, so, eo in (("b", "shoB", "elbB"), ("f", "shoF", "elbF")):
        elb = pt(sh, p.get(so, 0.0), L_UARM)
        hand = pt(elb, p.get(so, 0.0) + p.get(eo, 0.0), L_FARM)
        j["elbow_" + side], j["hand_" + side] = elb, hand
        j["armang_" + side] = p.get(so, 0.0) + p.get(eo, 0.0)
    j["sh_b"] = j["sh_f"] = sh
    j["pel_b"] = j["pel_f"] = pelvis

    yaw = p.get("yaw", 0.0)
    if yaw:
        r = math.radians(yaw)
        cs, sn = math.cos(r), math.sin(r)
        px = pelvis[0]

        def sq(q, off=0.0):          # x 를 몸 중심 쪽으로 눌러 주고, 좌우로 벌려 준다
            return (px + (q[0] - px) * cs + off * sn, q[1])

        for k in ("neck", "head", "shoulder"):
            j[k] = sq(j[k])
        for side, sg in (("b", -1), ("f", 1)):
            j["knee_" + side] = sq(j["knee_" + side], sg * 2.6)
            j["foot_" + side] = sq(j["foot_" + side], sg * 3.0)
            j["elbow_" + side] = sq(j["elbow_" + side], sg * 6.5)
            j["hand_" + side] = sq(j["hand_" + side], sg * 7.5)
            j["sh_" + side] = sq(sh, sg * 4.4)
            j["pel_" + side] = sq(pelvis, sg * 2.2)
    return j


# ---------------------------------------------------------------- 드로잉 헬퍼
def seg(d, a, b, w, col, oc=OUTLINE):
    d.line([a, b], fill=oc, width=w + 2)
    d.line([a, b], fill=col, width=w)


def joint(d, p, r, col):
    d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=col)


def limb(d, a, b, c, w, col, oc=OUTLINE):
    seg(d, a, b, w, col, oc)
    seg(d, b, c, max(2, w - 1), col, oc)
    joint(d, b, w / 2.0, col)


def poly(d, pts, col, oc=OUTLINE):
    d.polygon(pts, fill=col, outline=oc)


# ---------------------------------------------------------------- 무기
def draw_sword(d, hand, ang, cfg, star=True):
    """사인검 — 곧은 검신 + 별자리 음각"""
    tipl = cfg.get("bladelen", 21)
    tip = pt(hand, ang, tipl)
    guard_a = pt(hand, ang + 90, 4)
    guard_b = pt(hand, ang - 90, 4)
    grip = pt(hand, ang + 180, 5)
    seg(d, hand, grip, 3, C("#3A2A22"))          # 손잡이
    seg(d, guard_a, guard_b, 3, C("#8A6A32"))    # 코등이
    seg(d, hand, tip, 4, cfg.get("blade", C("#C9D2DC")))
    # 검신 중앙선
    d.line([hand, tip], fill=shade(cfg.get("blade", C("#C9D2DC")), 1.25), width=1)
    if star:  # 28수 별자리 음각
        for t in (0.35, 0.52, 0.68, 0.84):
            s = (hand[0] + (tip[0] - hand[0]) * t, hand[1] + (tip[1] - hand[1]) * t)
            d.point([s], fill=C("#F2E7B0"))


def draw_dual(d, hand, ang, cfg):
    draw_sword(d, hand, ang, cfg, star=False)


def draw_bow(d, hand, ang, cfg):
    """활 — 하대(下臺) 곡선"""
    r = 8
    cx, cy = pt(hand, ang, 4)   # 몸통을 가리지 않도록 손 앞쪽으로 밀어낸다
    a0 = ang - 100
    box = [cx - r, cy - r, cx + r, cy + r]
    d.arc(box, a0, a0 + 200, fill=cfg.get("bowc", C("#5A3A22")), width=3)
    t1 = pt(hand, ang - 100, r)
    t2 = pt(hand, ang + 100, r)
    d.line([t1, t2], fill=C("#E4DCC8"), width=1)
    tip = cfg.get("bowtip")
    if tip:   # 붉은 줌통과 활고자
        d.point([t1], fill=tip)
        d.point([t2], fill=tip)


def draw_staff(d, hand, ang, cfg):
    """흑철 지팡이 — 마교 간부용"""
    top = pt(hand, ang, 20)
    bot = pt(hand, ang + 180, 9)
    seg(d, bot, top, 3, C("#241E28"))
    d.ellipse([top[0] - 3, top[1] - 3, top[0] + 3, top[1] + 3],
              fill=cfg.get("orb", MAGI_GREEN), outline=OUTLINE)


def draw_bellstaff(d, hand, ang, cfg):
    """방울 지팡이 — 설란"""
    top = pt(hand, ang, 19)
    bot = pt(hand, ang + 180, 8)
    seg(d, bot, top, 3, C("#3A2E22"))
    ring = pt(hand, ang, 21)
    d.ellipse([ring[0] - 4, ring[1] - 4, ring[0] + 4, ring[1] + 4],
              outline=C("#C9A227"), width=2)
    for k in (-1, 1):
        b = pt(ring, ang + 90 * k, 5)
        d.ellipse([b[0] - 2, b[1] - 2, b[0] + 2, b[1] + 2], fill=C("#C9A227"), outline=OUTLINE)


def draw_talisman(d, hand, ang, cfg):
    """부적 — 장금"""
    for k, off in enumerate((0, 5, 10)):
        p = pt(hand, ang, 4 + off)
        d.rectangle([p[0] - 2, p[1] - 3, p[0] + 2, p[1] + 3],
                    fill=C("#E8DCA8"), outline=C("#A03030"))


def draw_spear(d, hand, ang, cfg):
    """창 — 긴 자루 + 잎새 모양 창날 + 붉은 술"""
    tip = pt(hand, ang, 29)
    butt = pt(hand, ang + 180, 9)
    pole = cfg.get("pole", C("#6A3A22"))
    d.line([butt, tip], fill=OUTLINE, width=3)
    d.line([butt, tip], fill=pole, width=2)
    b0 = pt(hand, ang, 23)
    d.polygon([b0, pt(b0, ang + 90, 2.3), tip, pt(b0, ang - 90, 2.3)], fill=cfg.get("blade", C("#C9D2DC")), outline=OUTLINE)
    d.line([b0, (b0[0] - 0.5, b0[1] + 5)], fill=cfg.get("tassel", C("#C8202A")), width=2)


def draw_glaive(d, hand, ang, cfg):
    """언월도 — 자루 끝에 휘어진 큰 칼날"""
    tip = pt(hand, ang, 28)
    butt = pt(hand, ang + 180, 8)
    d.line([butt, tip], fill=OUTLINE, width=3)
    d.line([butt, tip], fill=cfg.get("pole", C("#3A2A44")), width=2)
    a0, a1 = pt(hand, ang, 15), pt(hand, ang, 27)
    bl = cfg.get("blade", C("#C9D2DC"))
    d.polygon([a0, pt(a0, ang + 80, 5.5), pt(pt(hand, ang, 21), ang + 75, 6.5),
               pt(a1, ang + 60, 3), tip, a1], fill=bl, outline=OUTLINE)
    d.line([a0, (a0[0] - 0.5, a0[1] + 5)], fill=cfg.get("tassel", C("#C8202A")), width=2)


WEAPONS = {
    "spear": draw_spear, "glaive": draw_glaive,
    "sword": draw_sword, "bow": draw_bow, "staff": draw_staff,
    "bellstaff": draw_bellstaff, "talisman": draw_talisman, "dual": draw_dual,
    "none": lambda *a, **k: None,
}


# ---------------------------------------------------------------- 보조 그리기
def lerp2(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def draw_hwando(d, hand, ang, cfg):
    """환도(칼집에 든 검) — 검은 칼집 · 금 장식 · 검은 감긴 손잡이"""
    gold = C("#C9A55A")
    tip = pt(hand, ang, 23)
    grip = pt(hand, ang + 180, 6)
    seg(d, hand, grip, 3, C("#1A1820"))                       # 손잡이
    for t in (0.35, 0.7):
        q = lerp2(hand, grip, t)
        d.point([q], fill=C("#5A5664"))
    d.point([pt(hand, ang + 180, 7)], fill=gold)              # 목걸이(칼자루 끝)
    seg(d, pt(hand, ang + 90, 4), pt(hand, ang - 90, 4), 3, gold)   # 코등이
    seg(d, hand, tip, 4, C("#1C1A20"))                        # 칼집
    d.line([hand, tip], fill=C("#46404E"), width=1)
    for t in (0.40, 0.72):                                    # 금 띠쇠
        q = lerp2(hand, tip, t)
        d.line([pt(q, ang + 90, 2), pt(q, ang - 90, 2)], fill=gold, width=1)
    d.point([tip], fill=gold)                                  # 칼끝 장식


def draw_plume(d, h, lean, cs):
    """전립 꿩깃 — 뒤로 휘날리는 갈색 줄무늬 깃, 끝은 청록"""
    def Q(a, ln):
        q = pt(h, lean + a, ln, up=True)
        return (h[0] + (q[0] - h[0]) * cs, q[1])
    pts = [Q(-10, 10.5), Q(-46, 14.5), Q(-78, 17.5), Q(-98, 19.5)]
    gold, dark, teal = C("#C79A44"), C("#5A3A20"), C("#2F8F86")
    d.line(pts[:3], fill=gold, width=2)
    d.line(pts[2:], fill=teal, width=2)
    for a, b in zip(pts, pts[1:]):
        n = int(math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)
        for k in range(1, n + 1):
            q = lerp2(a, b, k / (n + 1.0))
            d.point([q], fill=dark)


def draw_falcon(d, c, open_):
    """길동 어깨 위의 매 (80% 크기)"""
    x, y = c
    k = 0.8
    def Q(dx, dy):
        return (x + dx * k, y + dy * k)
    BR, DK, LT, YL = C("#9A7A58"), C("#4B3626"), C("#E4D4B4"), C("#F0C030")
    d.polygon([Q(-3, 1), Q(-10, 5), Q(-9, 8), Q(-2, 4)], fill=DK, outline=OUTLINE)
    d.ellipse([Q(-4, -2)[0], Q(-4, -2)[1], Q(3, 5)[0], Q(3, 5)[1]], fill=BR, outline=OUTLINE)
    d.ellipse([Q(-1, 1)[0], Q(-1, 1)[1], Q(3, 5)[0], Q(3, 5)[1]], fill=LT)
    if open_:   # 날개를 펼친다
        d.polygon([Q(-1, -1), Q(-4, -9), Q(-11, -11), Q(-15, -6), Q(-11, -3), Q(-6, 0)], fill=BR, outline=OUTLINE)
        d.line([Q(-4, -7), Q(-12, -8)], fill=DK, width=1)
        d.line([Q(-5, -4), Q(-13, -5)], fill=DK, width=1)
    else:       # 접은 날개
        d.ellipse([Q(-6, -1)[0], Q(-6, -1)[1], Q(1, 4)[0], Q(1, 4)[1]], fill=DK)
        d.line([Q(-5, 1), Q(-1, 2)], fill=BR, width=1)
    d.ellipse([Q(1, -6)[0], Q(1, -6)[1], Q(6, -1)[0], Q(6, -1)[1]], fill=BR, outline=OUTLINE)
    d.line([Q(2, -2), Q(5, -2)], fill=LT, width=1)
    d.point([Q(4, -4)], fill=C("#141018"))
    d.polygon([Q(6, -5), Q(9, -3), Q(6, -2)], fill=YL, outline=OUTLINE)


def arm(d, a, b, c, w, col, cfg, back=False):
    """소매 + (있다면) 팔뚝 색 · 완갑 · 문양"""
    k = 0.62 if back else 1.0
    fa = cfg.get("forearm")
    fcol = shade(fa, k) if fa else col
    seg(d, a, b, w, col)
    seg(d, b, c, max(2, w - 1), fcol)
    joint(d, b, w / 2.0, col)
    br = cfg.get("bracer")
    if br:
        s0, s1 = lerp2(b, c, 0.28), lerp2(b, c, 0.86)
        d.line([s0, s1], fill=shade(br[0], k), width=3)
        d.line([s0, s1], fill=shade(br[1], k), width=1)
    emb = cfg.get("emblem")
    if emb:
        q = lerp2(a, b, 0.5)
        d.ellipse([q[0] - 1.4, q[1] - 1.4, q[0] + 1.4, q[1] + 1.4], fill=shade(emb, k))



# ---------------------------------------------------------------- 활 쏘기 자세 (사진 참고)
# 앞팔을 쭉 뻗어 활을 쥐고, 뒤팔로 시위를 뺨까지 당겨 화살이 수평이 되는 옆모습.
BOW_ANIMS = ("atk1", "atk2", "atk3", "cast")


def bow_override(anim, f):
    """프레임 진행도 f(0..1) -> (몸 포즈, 당김 정도 0..1, 발사 여부, 조준각(라디안, 위쪽이 음수))"""
    rel = f >= 0.72
    draw = 0.1 if rel else 0.2 + 0.8 * min(1.0, f / 0.7)
    aim = -0.62 if anim == "atk3" else 0.0          # 3타(화살비)는 하늘을 향해
    pose = dict(lean=-3 - 2 * draw, hipB=-17 - 3 * draw, kneeB=5, hipF=17 + 3 * draw, kneeF=3,
                head=2, dx=-0.6 * draw, dy=0.0)
    if rel:
        pose.update(lean=-7, dx=-1.4)
    return pose, draw, rel, aim


def bow_arms(j, draw, rel, aim):
    """관절 좌표를 활 당기기 자세로 덮어쓴다 — 팔 길이보다 자세 모양을 우선한다."""
    sh, hd = j["shoulder"], j["head"]
    a = aim + (1 - draw) * 0.30
    dr = (math.cos(a), math.sin(a))
    reach = 8.0 + 8.5 * draw
    hf = (sh[0] + dr[0] * reach, sh[1] + dr[1] * reach - 0.4)
    ef = ((sh[0] + hf[0]) / 2, (sh[1] + hf[1]) / 2 + 0.8)
    cheek = (hd[0] + 1.6 - (3.4 if rel else 0), hd[1] + 5.0 + (1.0 if rel else 0) + 1.4 * math.sin(aim))
    rest = (hf[0] - 1.5, hf[1] + 0.5)
    hb = (lerp(rest[0], cheek[0], draw), lerp(rest[1], cheek[1], draw))
    eb = (lerp(sh[0] + 2.0, sh[0] - 5.2, draw), lerp(sh[1] + 4.2, sh[1] + 3.6 + 2.2 * math.sin(aim), draw))
    if rel:
        eb = (sh[0] - 6.8, sh[1] + 1.2)
    j["hand_f"], j["elbow_f"] = hf, ef
    j["hand_b"], j["elbow_b"] = hb, eb
    j["armang_f"] = 90 + math.degrees(a)
    j["bow"] = (hf, hb, dr, draw, rel)


def draw_bow_drawn(d, bow, cfg, shaft=C("#EADCB0")):
    """수직으로 쥔 활: 줌통은 앞으로, 활고자는 사수 쪽으로 휜다. 시위는 뒤 손에 걸린다."""
    hf, hb, dr, draw, rel = bow
    perp = (-dr[1], dr[0])
    L = 11.5
    bc = cfg.get("bowc", C("#5A3A22"))
    pts = []
    for i in range(-8, 9):
        t = i / 8.0
        k = 5.2 + 1.6 * draw
        pts.append((hf[0] + dr[0] * (2.0 - k * t * t) + perp[0] * L * t,
                    hf[1] + dr[1] * (2.0 - k * t * t) + perp[1] * L * t))
    t1, t2 = pts[0], pts[-1]
    string = C("#E4DCC8")
    if rel:
        d.line([t1, t2], fill=string, width=1)
    else:
        d.line([t1, hb, t2], fill=string, width=1)
        tipx = (hf[0] + dr[0] * 9.0, hf[1] + dr[1] * 9.0)
        d.line([hb, tipx], fill=shaft, width=1)
        d.point([tipx], fill=C("#FFFFFF"))
        d.point([hb], fill=C("#8A6A42"))
    d.line(pts, fill=OUTLINE, width=4)
    d.line(pts, fill=bc, width=2)
    hl = shade(bc, 2.6)                      # 활 등의 윤기 — 검은 팔뚝과 겹쳐도 구분되게
    d.line(pts[2:8], fill=hl, width=1)
    d.line(pts[10:15], fill=hl, width=1)
    tip = cfg.get("bowtip")
    if tip:
        d.point([t1, t2], fill=tip)
    g = (hf[0] + dr[0] * 2.0, hf[1] + dr[1] * 2.0)
    d.ellipse([g[0] - 1.6, g[1] - 1.6, g[0] + 1.6, g[1] + 1.6], fill=C("#C9A55A"), outline=OUTLINE)



# ---------------------------------------------------------------- 검 휘두르기 (롱소드 14가지 자세 참고)
# 양손으로 쥔 검, 넓게 벌린 다리, 몸 전체로 베는 동작. 자세 이름은 사진 속 가드 명칭을 따른다.
SWORD_ANIMS = ("atk1", "atk2", "atk3")
# (진행도, 검 각도(0=아래·90=앞·180=위, 음수/270=뒤), 손 위치(어깨 기준 x,y), 몸 기울기, 앞무릎 굽힘, 몸 낮춤)
SWORD_KEYS = {
    # 뒤 오른쪽 가드(어깨 뒤로 젖힌 검) → 머리 위를 지나 → 중단 가드로 내려 베기 → 하단 마무리
    "atk1": [(0.00, 250, (1.5, -5.5), -8, 5, 1.0),
             (0.25, 168, (3.5, -9.0), 0, 6, 0.5),
             (0.50, 104, (10.0, -1.0), 14, 10, 0.0),
             (0.75, 70, (10.0, 3.0), 18, 12, 0.5),
             (1.00, 66, (10.0, 3.5), 16, 11, 0.5)],
    # 낮은 왼쪽 가드에서 올려 베기: 아래 뒤 → 앞 → 위
    "atk2": [(0.00, -48, (2.0, 5.0), 4, 8, 1.5),
             (0.25, 4, (6.5, 5.5), 10, 10, 1.0),
             (0.50, 82, (11.0, 0.0), 16, 11, 0.0),
             (0.75, 128, (9.5, -6.0), 10, 8, 0.0),
             (1.00, 134, (9.0, -6.5), 8, 7, 0.0)],
    # 높은 가드 → 크게 젖혀 → 온몸으로 내려치기 → 낮은 가드
    "atk3": [(0.00, 178, (2.0, -9.5), -6, 5, 1.5),
             (0.17, 232, (1.0, -8.0), -12, 4, 2.0),
             (0.33, 258, (0.0, -6.0), -14, 4, 2.0),
             (0.50, 140, (6.0, -8.5), 2, 8, 1.0),
             (0.67, 82, (12.0, 1.0), 22, 13, 0.0),
             (0.83, 48, (10.5, 5.0), 24, 14, 0.5),
             (1.00, 46, (10.5, 5.5), 22, 13, 0.5)],
}


def _ease(u):
    return u * u * (3 - 2 * u)


def sword_override(anim, f):
    """프레임 진행도 f(0..1) -> (몸 포즈, 검 각도, 손 위치)"""
    ks = SWORD_KEYS[anim]
    a, b = ks[0], ks[-1]
    for k0, k1 in zip(ks, ks[1:]):
        if k0[0] <= f <= k1[0]:
            a, b = k0, k1
            break
    u = _ease(min(1.0, max(0.0, (f - a[0]) / max(1e-6, b[0] - a[0]))))
    th = lerp(a[1], b[1], u)
    g = (lerp(a[2][0], b[2][0], u), lerp(a[2][1], b[2][1], u))
    lean = lerp(a[3], b[3], u)
    kf = lerp(a[4], b[4], u)
    low = lerp(a[5], b[5], u)
    pose = dict(lean=lean * 0.6, hipB=-20 - 0.3 * abs(lean), kneeB=6 + low * 2, hipF=19 + 0.3 * abs(lean), kneeF=kf,
                head=-1, dx=0.3 * lean * 0.1, dy=low)
    return pose, th, g


def sword_arms(j, th, g):
    """양손 모두 검 손잡이에 — 앞손은 코등이 쪽, 뒤손은 자루 끝 쪽"""
    sh = j["shoulder"]
    hf = (sh[0] + g[0], sh[1] + g[1])
    r = math.radians(th)
    dirv = (math.sin(r), math.cos(r))
    hb = (hf[0] - dirv[0] * 3.4, hf[1] - dirv[1] * 3.4)
    j["hand_f"], j["hand_b"] = hf, hb
    j["elbow_f"] = ((sh[0] + hf[0]) / 2 + 0.6, (sh[1] + hf[1]) / 2 + 2.2)
    j["elbow_b"] = ((sh[0] + hb[0]) / 2 - 1.2, (sh[1] + hb[1]) / 2 + 2.6)
    j["armang_f"] = th


# ---------------------------------------------------------------- 공중 공격 (참고 그림 2장)
# 우치: 뒤손의 검을 머리 뒤 위로 치켜들고 앞손바닥을 내뻗는다. 뒤 무릎은 높이 접고 앞다리는 길게 뻗는다 → 온몸으로 내려벤다.
# 길동: 같은 하체(뒤 무릎을 바싹 접고 앞다리를 뻗음)에 활을 뺨까지 당겨 쏜다.
AIR_N = 6
AIR_CELL, AIR_PAD = 72, 12           # 치켜든 검 끝이 잘리지 않게 48 칸보다 넓은 전용 칸을 쓴다
#  몸 포즈,  검 쥔 손(어깨 기준),  검 각도,  앞손(어깨 기준),  검이 몸 앞에 보이는가
AIR_SWORD = [
    (P_(lean=4, hipB=-58, kneeB=112, hipF=12, kneeF=26, head=0, dy=0), (-8.0, -3.0), 196, (7.0, 1.0), False),
    (P_(lean=9, hipB=-80, kneeB=120, hipF=27, kneeF=1, head=-3, dy=-1), (-9.5, -11.5), 126, (11.5, 1.5), False),
    (P_(lean=6, hipB=-84, kneeB=122, hipF=30, kneeF=-2, head=-3, dy=-1), (-10.5, -12.5), 134, (12.5, 0.5), False),
    (P_(lean=22, hipB=-66, kneeB=96, hipF=32, kneeF=2, head=-4, dy=0), (10.0, -3.0), 92, (4.0, 5.0), True),
    (P_(lean=28, hipB=-52, kneeB=80, hipF=26, kneeF=10, head=-6, dy=0), (9.0, 6.0), 38, (-2.0, 6.5), True),
    (P_(lean=22, hipB=-42, kneeB=66, hipF=20, kneeF=18, head=-4, dy=0), (6.5, 8.0), 14, (0.0, 7.0), True),
]
#  몸 포즈,  당김 0..1,  발사 여부,  조준각(위쪽이 음수)
AIR_BOW = [
    (P_(lean=2, hipB=-40, kneeB=112, hipF=16, kneeF=22, head=0, dy=0), 0.30, False, -0.05),
    (P_(lean=-2, hipB=-54, kneeB=142, hipF=34, kneeF=1, head=1, dy=-1), 0.80, False, -0.12),
    (P_(lean=-4, hipB=-56, kneeB=148, hipF=38, kneeF=-2, head=2, dy=-1), 1.00, False, -0.14),
    (P_(lean=-9, hipB=-56, kneeB=146, hipF=38, kneeF=-2, head=1, dy=-1, dx=-1), 0.95, True, -0.14),
    (P_(lean=-6, hipB=-50, kneeB=128, hipF=34, kneeF=4, head=1, dy=0), 0.85, True, -0.10),
    (P_(lean=0, hipB=-38, kneeB=96, hipF=24, kneeF=14, head=0, dy=0), 0.55, True, 0.0),
]


def air_sword_arms(j, hs, hp):
    sh = j["shoulder"]
    hb, hf = (sh[0] + hs[0], sh[1] + hs[1]), (sh[0] + hp[0], sh[1] + hp[1])
    j["hand_b"], j["hand_f"] = hb, hf
    j["elbow_b"] = ((sh[0] + hb[0]) / 2 - 0.8, (sh[1] + hb[1]) / 2 + 1.6)
    j["elbow_f"] = ((sh[0] + hf[0]) / 2, (sh[1] + hf[1]) / 2 + 1.0)


def draw_palm(d, h, skin):
    """앞으로 활짝 편 손바닥"""
    d.ellipse([h[0] - 2.4, h[1] - 2.4, h[0] + 2.4, h[1] + 2.4], fill=skin, outline=OUTLINE)
    for a in (-62, -28, 4, 38):
        q0, q1 = (h[0] + 2 * math.cos(math.radians(a)), h[1] + 2 * math.sin(math.radians(a))), \
                 (h[0] + 5 * math.cos(math.radians(a)), h[1] + 5 * math.sin(math.radians(a)))
        d.line([q0, q1], fill=OUTLINE, width=2)
        d.line([q0, q1], fill=skin, width=1)


# ---------------------------------------------------------------- 캐릭터 렌더
def draw_char(cfg, p, magi_only=False, anim=None):
    """포즈 p로 캐릭터 1프레임 렌더. magi_only=True면 마기 문양 오버레이만."""
    img = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bowmode = (cfg.get("weapon") == "bow" and anim in BOW_ANIMS and not magi_only)
    if bowmode:
        p, _dw, _rel, _aim = bow_override(anim, p.get("_f", 0.0))
    swmode = (cfg.get("weapon") == "sword" and anim in SWORD_ANIMS)
    if swmode:
        p, _th, _g = sword_override(anim, p.get("_f", 0.0))
    airsw = None
    if anim == "air":
        if cfg.get("weapon") == "bow":
            p, _dw, _rel, _aim = AIR_BOW[p["_i"]]
            bowmode = not magi_only
        else:
            airsw = AIR_SWORD[p["_i"]]
            p = airsw[0]
    j = skeleton(p)
    if airsw:
        air_sword_arms(j, airsw[1], airsw[3])
    if bowmode:
        bow_arms(j, _dw, _rel, _aim)
    if swmode:
        sword_arms(j, _th, _g)
    yw = math.radians(p.get("yaw", 0.0))
    cs, sn = math.cos(yw), math.sin(yw)      # cs=1 옆모습 · cs=0 정면

    robe = cfg["robe"]
    robe_b = shade(robe, 0.62)          # 뒤쪽 부위 = 어둡게
    skin = cfg.get("skin", C("#E8C9A0"))
    skin_b = shade(skin, 0.7)
    hair = cfg.get("hair", C("#16121A"))

    if magi_only:
        # 마기 문양 오버레이: 왼팔(뒤쪽 팔) → 목 → 얼굴
        a, b, c = j["sh_b"], j["elbow_b"], j["hand_b"]
        d.line([a, b], fill=MAGI_PURPLE, width=2)
        d.line([b, c], fill=MAGI_PURPLE, width=2)
        for t in (0.3, 0.6, 0.9):
            q = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
            d.point([q], fill=MAGI_GREEN)
        d.line([j["neck"], (j["neck"][0], j["neck"][1] - 4)], fill=MAGI_PURPLE, width=2)
        h = j["head"]
        d.line([(h[0] - 1, h[1] - 3), (h[0] + 2, h[1] + 1)], fill=MAGI_PURPLE, width=1)
        d.ellipse([h[0] + 1, h[1] - 2, h[0] + 3, h[1]], fill=C("#FF4A4A"))
        return img

    sleeve = cfg.get("sleeve", shade(robe, 1.18))
    sleeve_b = cfg.get("sleeve_b", shade(robe, 0.5))
    lean = j["lean"]
    h = j["head"]
    r = HEAD_R
    boot = cfg.get("boot")

    if cfg.get("quiver"):   # 동개(화살통) — 등 뒤, 화살 깃이 어깨 위로 보인다
        qa = pt(j["pelvis"], lean - 85, 6); qa = (qa[0], qa[1] - 2)
        qb = pt(j["neck"], lean - 100, 7); qb = (qb[0], qb[1] + 1)
        seg(d, qa, qb, 4, C("#1E1A20"))
        d.line([qa, qb], fill=C("#46404E"), width=1)
        d.point([lerp2(qa, qb, 0.45)], fill=C("#E8E0D0"))
        for dx, dy in ((-1, -4), (1, -5), (3, -4)):
            d.line([qb, (qb[0] + dx, qb[1] + dy)], fill=C("#8A6A42"), width=1)
            d.point([(qb[0] + dx, qb[1] + dy)], fill=C("#F0E8D0"))

    if anim == "air":                   # 뒤로 휘날리는 옷자락 — 다리보다 먼저(뒤에) 그린다
        q, sk = j["pelvis"], cfg.get("robe_skirt", robe)
        poly(d, [(q[0] - 3, q[1] - 2), (q[0] + 4, q[1] - 1), (q[0] + 2, q[1] + 8), (q[0] - 6, q[1] + 12),
                 (q[0] - 13, q[1] + 11), (q[0] - 9, q[1] + 6)], shade(sk, 0.72))
        d.line([(q[0] - 12, q[1] + 11), (q[0] - 6, q[1] + 12), (q[0] + 1, q[1] + 8)], fill=cfg.get("hem_trim", cfg.get("edge", shade(sk, 1.3))), width=1)

    # 1) 뒤쪽 팔 · 뒤쪽 다리
    if airsw and not airsw[4]:          # 치켜든 검 — 머리 뒤로 지나간다
        draw_sword(d, j["hand_b"], airsw[2], cfg)
        arm(d, j["sh_b"], j["elbow_b"], j["hand_b"], 4, sleeve, cfg)
        d.ellipse([j["hand_b"][0] - 2, j["hand_b"][1] - 2, j["hand_b"][0] + 2, j["hand_b"][1] + 2], fill=skin)
    if not (bowmode or swmode or airsw):
        arm(d, j["sh_b"], j["elbow_b"], j["hand_b"], 4, sleeve_b, cfg, back=True)
    limb(d, j["pel_b"], j["knee_b"], j["foot_b"], 5, cfg.get("pants_b", robe_b) if anim != "air" else shade(cfg["air_pants"], 0.72))
    d.ellipse([j["foot_b"][0] - 3, j["foot_b"][1] - 2,
               j["foot_b"][0] + 3, j["foot_b"][1] + 2],
              fill=shade(boot, 0.85) if boot else shade(C("#2A2018"), 0.8))

    # 2) 앞쪽 다리
    limb(d, j["pel_f"], j["knee_f"], j["foot_f"], 5, cfg.get("pants", shade(robe, 0.85)) if anim != "air" else cfg["air_pants"])
    d.ellipse([j["foot_f"][0] - 3, j["foot_f"][1] - 2,
               j["foot_f"][0] + 3, j["foot_f"][1] + 2],
              fill=boot or C("#6A5238"), outline=OUTLINE)

    # 3) 도포/치마 — 다리 위를 덮는다
    hem = cfg.get("hem", 8) if anim != "air" else 4        # 공중에서는 앞자락이 들려 다리가 드러난다
    if hem > 0:
        wd = 4 + 2.4 * sn
        hipL = pt(j["pelvis"], lean - 90, wd)
        hipR = pt(j["pelvis"], lean + 90, wd)
        w = cfg.get("hemw", 3)
        drift = -math.sin(math.radians(lean)) * 2.5   # 달릴 때 옷자락이 뒤로 날린다
        botL = (hipL[0] - w + drift, j["pelvis"][1] + hem)
        botR = (hipR[0] + w * 0.6 + drift, j["pelvis"][1] + hem)
        sk = cfg.get("robe_skirt", robe)   # 치마 색이 따로면 사용 (장금)
        poly(d, [hipL, hipR, botR, botL], sk)
        if cfg.get("pleats"):              # 주름
            n = 4
            for k in range(1, n):
                t = k / float(n)
                top = lerp2(hipL, hipR, t)
                bot = lerp2(botL, botR, t)
                d.line([(top[0], top[1] + 2), bot], fill=shade(sk, 0.80 if k % 2 else 1.14), width=1)
        d.line([botL, botR], fill=shade(sk, 0.65), width=1)
        edge = cfg.get("edge")
        if edge:                            # 옆으로 늘어진 붉은 천
            d.line([(hipR[0], hipR[1] + 1), (botR[0], botR[1] - 1)], fill=edge, width=2)
        else:
            d.line([(hipR[0], hipR[1]), botR], fill=shade(sk, 1.2), width=1)
        ht = cfg.get("hem_trim")
        if ht:                              # 밑단 안감(붉은 속바지/무늬)
            d.line([(botL[0] + 1, botL[1] - 1), (botR[0] - 1, botR[1] - 1)], fill=ht, width=2)
        hm = cfg.get("hem_motif")
        if hm:                              # 밑단 은은한 문양
            for t in (0.2, 0.5, 0.8):
                q = lerp2(botL, botR, t)
                d.point([(q[0], q[1] - 3)], fill=hm)
                d.point([(q[0] + 1, q[1] - 2)], fill=hm)

        if cfg.get("studs"):               # 갑옷의 금징
            for row in (0.3, 0.62):
                for t in (0.2, 0.4, 0.6, 0.8):
                    q = lerp2(lerp2(hipL, botL, row), lerp2(hipR, botR, row), t)
                    d.point([q], fill=cfg["studs"])
        fr = cfg.get("fur")
        if fr:                             # 털 장식 밑단
            d.line([(botL[0], botL[1] - 1), (botR[0], botR[1] - 1)], fill=fr, width=2)
            for k in range(0, 14, 2):
                q = lerp2(botL, botR, k / 14.0)
                d.point([(q[0], q[1] + 0.5)], fill=shade(fr, 0.8))

    # 4) 몸통
    tw = 8 + int(round(3 * sn))
    seg(d, j["pelvis"], j["neck"], tw, robe)
    d.line([j["pelvis"], j["neck"]], fill=shade(robe, 1.22), width=2)  # 하이라이트
    if cfg.get("sash2"):  # 화려한 허리띠 (바탕 · 금테 · 꽃무늬)
        base, gold, flower = cfg["sash2"]
        hw = 5 + 1.5 * sn
        s0 = pt(j["pelvis"], lean - 90, hw)
        s1 = pt(j["pelvis"], lean + 90, hw)
        for dy, col, wd_ in ((-2, gold, 1), (0, base, 3), (2, gold, 1)):
            d.line([(s0[0], s0[1] + dy), (s1[0], s1[1] + dy)], fill=col, width=wd_)
        for t in (0.22, 0.5, 0.78):
            q = lerp2(s0, s1, t)
            d.point([q], fill=flower)
        if cfg.get("buckle"):
            q = lerp2(s0, s1, 0.5 + 0.28 * cs)
            d.ellipse([q[0] - 1, q[1] - 1.5, q[0] + 1, q[1] + 1.5], fill=cfg["buckle"], outline=OUTLINE)
    elif cfg.get("sash"):  # 허리띠
        s0 = pt(j["pelvis"], lean - 90, 5)
        s1 = pt(j["pelvis"], lean + 90, 5)
        d.line([s0, s1], fill=cfg["sash"], width=3)
    if cfg.get("vest"):  # 조끼/장옷
        mid = ((j["pelvis"][0] + j["neck"][0]) / 2, (j["pelvis"][1] + j["neck"][1]) / 2)
        seg(d, mid, j["neck"], 8, cfg["vest"])
    if cfg.get("collar"):  # 흰 깃 + 선(V자)
        wc, tc = cfg["collar"]
        n = j["neck"]
        lx0, lx1 = -1 * cs - 3 * sn, 2 * cs
        rx0, rx1 = 1 * cs + 3 * sn, 4 * cs
        d.line([(n[0] + rx0, n[1] - 1), (n[0] + rx1, n[1] + 6)], fill=tc, width=1)
        d.line([(n[0] + lx0, n[1] - 1), (n[0] + lx1, n[1] + 6)], fill=wc, width=2)

    if cfg.get("studs"):
        for t in (0.25, 0.5, 0.75):
            c0 = lerp2(j["pelvis"], j["neck"], t)
            d.point([pt(c0, lean + 90, 2.2)], fill=cfg["studs"])
            d.point([pt(c0, lean - 90, 2.2)], fill=cfg["studs"])
    if cfg.get("talismans"):          # 허리에 늘어뜨린 부적 띠
        for k in (0, 1):
            x0 = j["pelvis"][0] + 2 * cs + k * 2.6 - 1
            d.rectangle([x0, j["pelvis"][1] + 1, x0 + 1.4, j["pelvis"][1] + 8], fill=C("#F2ECDC"), outline=C("#B02A3A"))
    bds = cfg.get("beads")
    if bds:                           # 구슬 목걸이
        n = j["neck"]
        for k, dy in enumerate((0, 2, 4, 5, 4, 2)):
            bx = n[0] + cs * (-1 + 1.2 * k) + sn * (-3 + 1.2 * k)
            d.point([(bx, n[1] + 1 + dy)], fill=bds[k % len(bds)])
    if cfg.get("fur_collar"):         # 털 깃
        n = j["neck"]
        d.ellipse([n[0] - 4, n[1] - 1, n[0] + 4, n[1] + 3], fill=cfg["fur_collar"], outline=OUTLINE)
        for k in (-2, 0, 2):
            d.point([(n[0] + k, n[1] + 1)], fill=shade(cfg["fur_collar"], 0.8))

    # 5) 머리
    hx = h[0]
    if cfg.get("hood"):               # 털 두른 두건(호항)
        d.ellipse([hx - r - 3, h[1] - r - 3, hx + r + 2, h[1] + r + 3], fill=cfg["hood"],
                  outline=cfg.get("fur", C("#E8D8B0")), width=2)
    d.ellipse([hx - r, h[1] - r, hx + r, h[1] + r], fill=skin, outline=OUTLINE)
    # 머리카락 (뒤통수 + 앞머리)
    if not cfg.get("hood"):
        d.ellipse([hx - r - 1, h[1] - r - 1, hx + r - 2 + 3 * (1 - cs), h[1] + cfg.get("hairb", 1)], fill=hair)
        d.line([(hx - 1 - (1 - cs) * (r - 2), h[1] - r + 1), (hx + r - 1, h[1] - r + 3)], fill=hair, width=2)
    else:
        d.line([(hx + 1, h[1] - r + 1), (hx + r - 1, h[1] - r + 2)], fill=cfg["hood"], width=2)
    tk = (hx - 1 * cs, h[1] - r - 2)
    if cfg.get("topknot"):  # 상투
        d.ellipse([tk[0] - 2, tk[1] - 2, tk[0] + 2, tk[1] + 2], fill=hair, outline=OUTLINE)
    if cfg.get("ribbon"):   # 상투 끈 — 뒤로 휘날린다
        q0 = (tk[0] - 1, tk[1])
        q1 = pt(q0, lean - 62, 5, up=True)
        q2 = pt(q0, lean - 88, 10, up=True)
        q3 = pt(q0, lean - 112, 13, up=True)
        pts = [q0] + [(q0[0] + (q[0] - q0[0]) * cs, q[1]) for q in (q1, q2, q3)]
        d.line(pts, fill=cfg["ribbon"], width=2)
        d.point([pts[-1]], fill=shade(cfg["ribbon"], 1.6))
    if cfg.get("ponytail"):
        d.line([(hx - 3 * cs, h[1] - 3), (hx - 7 * cs, h[1] + 4)], fill=hair, width=3)
    # 눈
    ec = cfg.get("eye", C("#241C20"))
    e1x, e2x = hx + 2 * cs - 2 * sn, hx + 3 * cs + 2 * sn
    d.point([(e1x, h[1] - 0.5)], fill=ec)
    d.point([(e2x, h[1] - 0.5)], fill=ec)
    if cfg.get("eye_hi"):   # 눈 아래 반사광(밝은 눈동자 강조)
        d.point([(e2x, h[1] + 0.5)], fill=shade(ec, 1.35))
    if cfg.get("eyeglow"):
        d.ellipse([min(e1x, e2x) - 1, h[1] - 2, max(e1x, e2x) + 1, h[1] + 1], fill=ec)
    if cfg.get("mask"):  # 얼굴 아래 절반 복면
        d.rectangle([hx - r, h[1] + 0.5, hx + r, h[1] + r], fill=cfg["mask"])
    if cfg.get("mark"):  # 이마 인장 (장금)
        d.point([(hx + 1 * cs, h[1] - 3)], fill=cfg["mark"])

    bd = cfg.get("beard")
    if bd:
        bcol, bln = bd
        bx = hx + 3 * cs
        by = h[1] + r - 2
        d.polygon([(bx - 2.5, by), (bx + 2.5, by), (bx + 2, by + bln), (bx - 1, by + bln - 1)], fill=bcol)

    # 6) 갓 / 두건
    hat = cfg.get("hat")
    if hat == "gat":  # 마교 — 저승사자 갓
        hat_c = cfg.get("hatc", C("#141018"))
        d.ellipse([hx - 11, h[1] - 8, hx + 11, h[1] - 3], fill=hat_c, outline=OUTLINE)
        d.ellipse([hx - 5, h[1] - 13, hx + 5, h[1] - 5], fill=hat_c, outline=OUTLINE)
        d.line([(hx - 11, h[1] - 6), (hx + 11, h[1] - 6)], fill=shade(hat_c, 1.5), width=1)
    elif hat == "beonggeoji":  # 길동 — 벙거지
        c = cfg.get("hatc", C("#8A6A42"))
        d.ellipse([hx - 8, h[1] - 7, hx + 8, h[1] - 3], fill=c, outline=OUTLINE)
        d.ellipse([hx - 5, h[1] - 11, hx + 5, h[1] - 4], fill=c, outline=OUTLINE)
    elif hat == "jeonlip":  # 우치 — 검은 전립 + 꿩깃 + 붉은 갓끈
        blk = C("#17151B")
        draw_plume(d, h, lean, cs)
        # 갓끈 · 구슬 (턱 아래로)
        st0, st1 = (hx - 5 * cs - 3 * sn, h[1] - 4), (hx - 3.5 * cs - 2 * sn, h[1] + r - 1)
        for t in (0.0, 0.34, 0.68, 1.0):                      # 구슬 갓끈(점선)
            d.point([lerp2(st0, st1, t)], fill=C("#C0363E") if t < 0.9 else C("#E04A50"))
        # 챙
        d.ellipse([hx - 11, h[1] - 8, hx + 11, h[1] - 3], fill=blk, outline=OUTLINE)
        d.line([(hx - 9, h[1] - 6), (hx + 9, h[1] - 6)], fill=C("#3A3640"), width=1)
        # 몸통
        d.ellipse([hx - 6, h[1] - 12, hx + 6, h[1] - 5], fill=blk, outline=OUTLINE)
        # 붉은/먹 줄무늬 띠
        for k, x0 in enumerate(range(-5, 6, 2)):
            col = C("#B03A3A") if k % 2 == 0 else C("#241E2A")
            d.rectangle([hx + x0, h[1] - 7, hx + x0 + 1, h[1] - 6], fill=col)
        # 흰 장식
        bx = hx + 4 * cs
        d.rectangle([bx - 1, h[1] - 10, bx, h[1] - 9], fill=C("#F2EEE6"))
        # 자줏빛 술
        tx = hx - 9 * cs - 1 * sn
        d.line([(tx, h[1] - 4), (tx - 1, h[1] + 1)], fill=C("#8A2C7A"), width=2)
        d.point([(tx - 1, h[1] + 2)], fill=C("#C040A8"))

    elif hat == "jeonlip2":  # 군졸 전립 — 꿩깃 두 개가 V자로 선다
        blk = cfg.get("hatc", C("#1E1A20"))
        fc, fd = cfg.get("feather", (C("#C8782A"), C("#3A2418")))
        for dx, tx in ((-2, -5), (1, 3)):
            b0 = (hx + dx * cs, h[1] - 10)
            t0 = (hx + tx * cs - 1 * sn, h[1] - 14)
            d.line([b0, t0], fill=fc, width=2)
            d.point([lerp2(b0, t0, 0.5)], fill=fd)
        d.ellipse([hx - 11, h[1] - 8, hx + 11, h[1] - 3], fill=blk, outline=OUTLINE)
        d.line([(hx - 9, h[1] - 6), (hx + 9, h[1] - 6)], fill=shade(blk, 2.0), width=1)
        d.ellipse([hx - 6, h[1] - 12, hx + 6, h[1] - 5], fill=blk, outline=OUTLINE)
        d.point([(hx, h[1] - 12)], fill=cfg.get("knob", C("#C8202A")))
        d.line([(hx - 5, h[1] - 7), (hx + 5, h[1] - 7)], fill=cfg.get("band", C("#8A2A2A")), width=1)
        d.point([(hx - 5 * cs - 1, h[1] - 3), (hx - 5 * cs - 1, h[1] - 2)], fill=C("#8A2C7A"))
    elif hat in ("helmet", "horned"):  # 투구 — 꼭대기 장식, 귀·목 가리개
        hc = cfg.get("helmc", C("#2A2A34"))
        d.polygon([(hx - r - 2, h[1] - 2), (hx - r - 2, h[1] + r + 1), (hx - r + 4, h[1] + r), (hx - r + 3, h[1] - 2)],
                  fill=shade(hc, 0.8), outline=OUTLINE)
        if hat == "horned":
            hn = cfg.get("horn", C("#E8E0D0"))
            d.line([(hx - 4, h[1] - r - 2), (hx - 8, h[1] - r - 6), (hx - 9, h[1] - r - 9)], fill=hn, width=2)
            d.line([(hx + 3, h[1] - r - 2), (hx + 6, h[1] - r - 6), (hx + 5, h[1] - r - 9)], fill=hn, width=2)
        d.ellipse([hx - r - 1, h[1] - r - 4, hx + r + 1, h[1] + 0.5], fill=hc, outline=OUTLINE)
        d.line([(hx - r, h[1] - 1), (hx + r, h[1] - 1)], fill=cfg.get("helmband", C("#C9A55A")), width=1)
        d.point([(hx - 3, h[1] - r - 1), (hx + 3, h[1] - r - 1)], fill=cfg.get("helmband", C("#C9A55A")))
        if hat == "helmet":
            sp = cfg.get("spike", C("#C9A55A"))
            d.polygon([(hx - 1.5, h[1] - r - 4), (hx + 1.5, h[1] - r - 4), (hx, h[1] - r - 8)], fill=sp, outline=OUTLINE)
            pl = cfg.get("plume")
            if pl:
                d.line([(hx, h[1] - r - 6), (hx - 5, h[1] - r - 4), (hx - 8, h[1] - r + 1)], fill=pl, width=2)
    elif hat == "tall":  # 높은 관 — 장로
        hc = cfg.get("hatc", C("#2A1E10"))
        d.ellipse([hx - 9, h[1] - r - 1, hx + 9, h[1] - r + 3], fill=hc, outline=OUTLINE)
        d.rectangle([hx - 4.5, h[1] - r - 8, hx + 4.5, h[1] - r + 1], fill=hc, outline=OUTLINE)
        d.line([(hx - 4, h[1] - r - 3), (hx + 4, h[1] - r - 3)], fill=cfg.get("helmband", C("#E0B838")), width=1)
        d.point([(hx, h[1] - r - 6)], fill=cfg.get("helmband", C("#E0B838")))

    # 7) 소품 — 목에 건 부적 (우치)
    if cfg.get("charm"):
        n = j["neck"]
        d.rectangle([n[0] - 1, n[1] + 2, n[0] + 1, n[1] + 6], fill=C("#E8DCA8"), outline=C("#A03030"))

    # 7.5) 매 (길동)
    if cfg.get("falcon"):
        opened = anim in cfg.get("falcon_open", ())
        draw_falcon(d, (hx - 11 * cs - 1.5 * sn, h[1] + 5.5 - (2 if opened else 0)), opened)

    if swmode:    # 양손 쥠 — 뒤손(자루 끝)도 몸 앞쪽에 보이게
        arm(d, j["sh_b"], j["elbow_b"], j["hand_b"], 4, sleeve, cfg)
        d.ellipse([j["hand_b"][0] - 1.8, j["hand_b"][1] - 1.8, j["hand_b"][0] + 1.8, j["hand_b"][1] + 1.8], fill=skin)
    if bowmode:   # 시위를 당기는 팔 — 얼굴 앞쪽(손이 뺨에 닿는다)
        arm(d, j["sh_b"], j["elbow_b"], j["hand_b"], 4, sleeve, cfg)
        d.ellipse([j["hand_b"][0] - 1.6, j["hand_b"][1] - 1.6, j["hand_b"][0] + 1.6, j["hand_b"][1] + 1.6], fill=skin)

    if airsw:
        arm(d, j["sh_f"], j["elbow_f"], j["hand_f"], 4, sleeve, cfg)
        if airsw[4]:                    # 내려베는 순간부터는 검이 몸 앞으로 나온다
            d.ellipse([j["hand_f"][0] - 2, j["hand_f"][1] - 2, j["hand_f"][0] + 2, j["hand_f"][1] + 2], fill=skin)
            arm(d, j["sh_b"], j["elbow_b"], j["hand_b"], 4, sleeve, cfg)
            draw_sword(d, j["hand_b"], airsw[2], cfg)
            d.ellipse([j["hand_b"][0] - 2, j["hand_b"][1] - 2, j["hand_b"][0] + 2, j["hand_b"][1] + 2], fill=skin)
        else:
            draw_palm(d, j["hand_f"], skin)
        return img

    # 8) 앞쪽 팔 + 무기 (소매는 몸통보다 한 톤 밝게 — 실루엣 분리)
    arm(d, j["sh_f"], j["elbow_f"], j["hand_f"], 4, sleeve, cfg)
    d.ellipse([j["hand_f"][0] - 2, j["hand_f"][1] - 2,
               j["hand_f"][0] + 2, j["hand_f"][1] + 2], fill=skin)
    pad = cfg.get("pad")
    if pad:
        sp_ = j["sh_f"]
        d.ellipse([sp_[0] - 3.5, sp_[1] - 3, sp_[0] + 3.5, sp_[1] + 2.5], fill=pad, outline=OUTLINE)
        d.polygon([(sp_[0] - 1, sp_[1] - 3), (sp_[0] + 1, sp_[1] - 3), (sp_[0], sp_[1] - 6)], fill=shade(pad, 1.6), outline=OUTLINE)
    wp = cfg.get("weapon", "none")
    if wp == "sword" and cfg.get("sheathed") and anim not in cfg.get("drawn_in", ()):
        draw_hwando(d, j["hand_f"], j["armang_f"], cfg)
    elif bowmode:
        draw_bow_drawn(d, j["bow"], cfg)
    else:
        WEAPONS[wp](d, j["hand_f"], j["armang_f"], cfg)
    return img


def draw_yomul(cfg, p):
    """요물 — 비인간형. 떠다니는 먹덩어리 + 탈"""
    img = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = 24 + p.get("dx", 0), 26 + p.get("dy", 0)
    w = 11 + p.get("puff", 0)
    hgt = 10 + p.get("puff", 0) * 0.5
    d.ellipse([cx - w, cy - hgt, cx + w, cy + hgt], fill=cfg["robe"], outline=OUTLINE)
    d.ellipse([cx - w + 3, cy - hgt + 2, cx + w - 6, cy], fill=shade(cfg["robe"], 1.4))
    # 아래로 흘러내리는 먹물 자락
    for k in (-6, 0, 6):
        d.line([(cx + k, cy + hgt - 2), (cx + k + p.get("tail", 0), cy + hgt + 8)],
               fill=shade(cfg["robe"], 0.7), width=3)
    # 탈
    d.ellipse([cx - 5, cy - 5, cx + 5, cy + 4], fill=C("#E8E0D2"), outline=OUTLINE)
    d.point([(cx - 2, cy - 1)], fill=C("#A02020"))
    d.point([(cx + 2, cy - 1)], fill=C("#A02020"))
    d.arc([cx - 3, cy, cx + 3, cy + 3], 0, 180, fill=OUTLINE)
    return img


# ---------------------------------------------------------------- 애니메이션
def lerp(a, b, t):
    return a + (b - a) * t


def bake(keys, n):
    """키프레임 리스트 [(t, pose), ...] -> n개 프레임 보간"""
    out = []
    for i in range(n):
        t = i / max(1, n)
        k0, k1 = keys[0], keys[-1]
        for a, b in zip(keys, keys[1:]):
            if a[0] <= t <= b[0]:
                k0, k1 = a, b
                break
        span = max(1e-6, k1[0] - k0[0])
        u = (t - k0[0]) / span
        u = u * u * (3 - 2 * u)  # smoothstep
        pose = {}
        for k in set(list(k0[1].keys()) + list(k1[1].keys())):
            pose[k] = lerp(k0[1].get(k, 0.0), k1[1].get(k, 0.0), u)
        out.append(pose)
    return out


def P(**kw):
    return kw


# 각 애니메이션: (프레임수, 키프레임)
ANIMS = {
    "idle": (4, [
        (0.0, P(lean=3, hipB=-4, kneeB=6, hipF=4, kneeF=3, shoB=6, elbB=16, shoF=-6, elbF=22, dy=0)),
        (0.5, P(lean=4, hipB=-4, kneeB=7, hipF=4, kneeF=4, shoB=8, elbB=18, shoF=-5, elbF=24, dy=1)),
        (1.0, P(lean=3, hipB=-4, kneeB=6, hipF=4, kneeF=3, shoB=6, elbB=16, shoF=-6, elbF=22, dy=0)),
    ]),
    "walk": (6, [
        (0.0, P(lean=6, hipB=-20, kneeB=14, hipF=20, kneeF=4, shoB=18, elbB=14, shoF=-18, elbF=18, dy=0)),
        (0.25, P(lean=6, hipB=0, kneeB=26, hipF=4, kneeF=2, shoB=4, elbB=16, shoF=-4, elbF=20, dy=-1)),
        (0.5, P(lean=6, hipB=20, kneeB=4, hipF=-20, kneeF=14, shoB=-18, elbB=18, shoF=18, elbF=14, dy=0)),
        (0.75, P(lean=6, hipB=4, kneeB=2, hipF=0, kneeF=26, shoB=-4, elbB=20, shoF=4, elbF=16, dy=-1)),
        (1.0, P(lean=6, hipB=-20, kneeB=14, hipF=20, kneeF=4, shoB=18, elbB=14, shoF=-18, elbF=18, dy=0)),
    ]),
    "run": (6, [
        (0.0, P(lean=16, hipB=-34, kneeB=30, hipF=34, kneeF=6, shoB=42, elbB=30, shoF=-40, elbF=44, dy=0)),
        (0.25, P(lean=18, hipB=-6, kneeB=54, hipF=10, kneeF=2, shoB=10, elbB=40, shoF=-10, elbF=48, dy=-3)),
        (0.5, P(lean=16, hipB=34, kneeB=6, hipF=-34, kneeF=30, shoB=-40, elbB=44, shoF=42, elbF=30, dy=0)),
        (0.75, P(lean=18, hipB=10, kneeB=2, hipF=-6, kneeF=54, shoB=-10, elbB=48, shoF=10, elbF=40, dy=-3)),
        (1.0, P(lean=16, hipB=-34, kneeB=30, hipF=34, kneeF=6, shoB=42, elbB=30, shoF=-40, elbF=44, dy=0)),
    ]),
    "jump": (2, [
        (0.0, P(lean=10, hipB=-24, kneeB=44, hipF=16, kneeF=30, shoB=-30, elbB=20, shoF=-40, elbF=16, dy=-2)),
        (1.0, P(lean=6, hipB=-16, kneeB=20, hipF=10, kneeF=14, shoB=-46, elbB=14, shoF=-52, elbF=12, dy=-3)),
    ]),
    "fall": (2, [
        (0.0, P(lean=-4, hipB=-14, kneeB=18, hipF=22, kneeF=10, shoB=-60, elbB=26, shoF=-64, elbF=20, dy=-1)),
        (1.0, P(lean=-6, hipB=-18, kneeB=24, hipF=26, kneeF=8, shoB=-66, elbB=30, shoF=-70, elbF=24, dy=-1)),
    ]),
    # 3연참 — 약 / 약 / 강
    "atk1": (4, [
        (0.0, P(lean=-8, hipB=-14, kneeB=10, hipF=14, kneeF=4, shoB=-20, elbB=20, shoF=-96, elbF=40, dy=0)),
        (0.35, P(lean=14, hipB=-20, kneeB=12, hipF=22, kneeF=4, shoB=-10, elbB=16, shoF=30, elbF=6, dy=0)),
        (1.0, P(lean=10, hipB=-16, kneeB=10, hipF=18, kneeF=4, shoB=-6, elbB=18, shoF=52, elbF=10, dy=0)),
    ]),
    "atk2": (4, [
        (0.0, P(lean=12, hipB=-10, kneeB=8, hipF=12, kneeF=4, shoB=10, elbB=20, shoF=70, elbF=30, dy=0)),
        (0.4, P(lean=-6, hipB=-18, kneeB=10, hipF=20, kneeF=4, shoB=-14, elbB=18, shoF=-60, elbF=20, dy=0)),
        (1.0, P(lean=6, hipB=-14, kneeB=10, hipF=16, kneeF=4, shoB=-8, elbB=18, shoF=-20, elbF=14, dy=0)),
    ]),
    "atk3": (6, [
        (0.0, P(lean=-16, hipB=-8, kneeB=8, hipF=10, kneeF=4, shoB=-40, elbB=30, shoF=-120, elbF=60, dy=0)),
        (0.3, P(lean=-20, hipB=-10, kneeB=8, hipF=12, kneeF=4, shoB=-46, elbB=34, shoF=-140, elbF=70, dy=-2)),
        (0.55, P(lean=22, hipB=-28, kneeB=14, hipF=30, kneeF=4, shoB=-4, elbB=14, shoF=60, elbF=4, dy=0)),
        (1.0, P(lean=16, hipB=-24, kneeB=12, hipF=26, kneeF=4, shoB=0, elbB=16, shoF=76, elbF=8, dy=0)),
    ]),
    "dash": (4, [
        (0.0, P(lean=26, hipB=-30, kneeB=20, hipF=26, kneeF=16, shoB=-30, elbB=24, shoF=-36, elbF=20, dy=-1)),
        (0.5, P(lean=32, hipB=-38, kneeB=10, hipF=34, kneeF=8, shoB=-40, elbB=20, shoF=-46, elbF=16, dy=-2)),
        (1.0, P(lean=24, hipB=-26, kneeB=18, hipF=22, kneeF=14, shoB=-28, elbB=24, shoF=-34, elbF=20, dy=-1)),
    ]),
    "guard": (2, [
        (0.0, P(lean=-6, hipB=-12, kneeB=14, hipF=14, kneeF=8, shoB=-30, elbB=40, shoF=-40, elbF=76, dy=0)),
        (1.0, P(lean=-8, hipB=-14, kneeB=16, hipF=16, kneeF=8, shoB=-32, elbB=42, shoF=-44, elbF=80, dy=1)),
    ]),
    "hurt": (2, [
        (0.0, P(lean=-18, head=-10, hipB=-16, kneeB=16, hipF=10, kneeF=10, shoB=-50, elbB=20, shoF=-56, elbF=24, dx=-2)),
        (1.0, P(lean=-24, head=-14, hipB=-20, kneeB=20, hipF=8, kneeF=14, shoB=-58, elbB=24, shoF=-64, elbF=28, dx=-3)),
    ]),
    "death": (6, [
        (0.0, P(lean=-20, head=-12, hipB=-14, kneeB=16, hipF=10, kneeF=12, shoB=-50, elbB=20, shoF=-54, elbF=24, dy=0)),
        (0.4, P(lean=-46, head=-24, hipB=-4, kneeB=52, hipF=6, kneeF=48, shoB=-64, elbB=30, shoF=-68, elbF=34, dy=6)),
        (1.0, P(lean=-84, head=-30, hipB=10, kneeB=76, hipF=14, kneeF=72, shoB=-80, elbB=10, shoF=-84, elbF=14, dy=13)),
    ]),
    "wire": (3, [
        (0.0, P(lean=-14, hipB=-10, kneeB=26, hipF=14, kneeF=20, shoB=-140, elbB=16, shoF=-150, elbF=12, dy=-2)),
        (0.5, P(lean=-18, hipB=-14, kneeB=34, hipF=18, kneeF=26, shoB=-152, elbB=12, shoF=-160, elbF=8, dy=-3)),
        (1.0, P(lean=-14, hipB=-10, kneeB=26, hipF=14, kneeF=20, shoB=-140, elbB=16, shoF=-150, elbF=12, dy=-2)),
    ]),
    "cast": (4, [
        (0.0, P(lean=-4, hipB=-8, kneeB=8, hipF=10, kneeF=4, shoB=-20, elbB=30, shoF=-40, elbF=30, dy=0)),
        (0.5, P(lean=-10, hipB=-10, kneeB=8, hipF=12, kneeF=4, shoB=-40, elbB=20, shoF=-120, elbF=20, dy=-2)),
        (1.0, P(lean=-4, hipB=-8, kneeB=8, hipF=10, kneeF=4, shoB=-20, elbB=30, shoF=-40, elbF=30, dy=0)),
    ]),
}

def _turn_keys():
    """좌우 몸 돌리기 — 옆모습 → 정면 5단계(게임에서는 갔다가 반대쪽으로 되돌아 9프레임으로 재생)"""
    ys = (16, 36, 56, 76, 90)
    keys = []
    for i, y in enumerate(ys):
        keys.append((i / 5.0, P(lean=3.0 * (1 - y / 90.0), hipB=-4 + 3 * y / 90.0, kneeB=6, hipF=4 - 3 * y / 90.0, kneeF=3,
                                shoB=6, elbB=16, shoF=-6, elbF=22, dy=0.4 * math.sin(math.radians(y)), yaw=y)))
    keys.append((1.0, keys[-1][1]))
    return keys


ANIMS["turn"] = (5, _turn_keys())

ANIM_ORDER = ["idle", "walk", "run", "jump", "fall", "atk1", "atk2", "atk3",
              "dash", "guard", "hurt", "death", "wire", "cast", "turn"]


# ---------------------------------------------------------------- 캐릭터 설정
CHARS = {
    # ── 우치: 검은 전립(꿩깃) · 남색 쾌자 · 붉은 소매+검은 완갑 · 금꽃 허리띠 · 환도
    "uchi": dict(robe=C("#232B45"), sleeve=C("#B23A3E"), sleeve_b=C("#7A2830"),
                 pants=C("#9A2E36"), pants_b=C("#6A1E26"), boot=C("#17151B"),
                 skin=C("#EAD2B4"), hair=C("#2A2020"), eye=C("#1A1418"), hairb=-2, eye_hi=True,
                 sash2=(C("#2A2430"), C("#C9A55A"), C("#E0763A")),
                 collar=(C("#F2EEE6"), C("#B03A3A")),
                 bracer=(C("#17151B"), C("#B03A3E")), emblem=C("#17151B"),
                 weapon="sword", hat="jeonlip", charm=True, sheathed=True,
                 drawn_in=("atk1", "atk2", "atk3", "guard"),
                 hem=12, hemw=4, pleats=True, hem_trim=C("#9A2E36"), edge=C("#A83038"),
                 blade=C("#CDD6E0")),
    # ── 길동: 푸른 도포 · 흰 깃 · 검은 팔뚝 · 상투+휘날리는 끈 · 푸른 눈 · 활 · 어깨의 매
    "gildong": dict(robe=C("#2C58B0"), sleeve=C("#3A68C4"), sleeve_b=C("#1E3E80"),
                    forearm=C("#1B1E2E"), pants=C("#22232F"), pants_b=C("#15161E"),
                    boot=C("#15161E"), skin=C("#EBD3B6"), hair=C("#14141C"),
                    eye=C("#5CB0F0"), eye_hi=True, hairb=0, topknot=True, ribbon=C("#33407A"),
                    sash2=(C("#1E2A4A"), C("#B89A52"), C("#5A78B8")), buckle=C("#C9A55A"),
                    collar=(C("#F2EEE6"), C("#F2EEE6")),
                    weapon="bow", bowc=C("#24201E"), bowtip=C("#B02A2A"),
                    falcon=True, falcon_open=("jump", "fall", "dash", "atk1", "atk2", "atk3", "wire"),
                    hem=13, hemw=5, pleats=True, hem_motif=C("#4A74C4")),
    # ── 장금: 흰 저고리 + 남색 치마. 이마 인장. 부적술사
    "janggeum": dict(robe=C("#F2EDE4"), sleeve=C("#FFFFFF"), pants=C("#2C3E6B"),
                     skin=C("#F0D2AE"), hair=C("#1A1418"), weapon="talisman",
                     ponytail=True, mark=C("#C03040"), sash=C("#2C3E6B"),
                     robe_skirt=C("#2C3E6B"), hem=14, hemw=6),
    # ── 장금(혼령): 반투명 백색 잔영
    "janggeum_spirit": dict(robe=C("#C6DCEC"), sleeve=C("#DCEEF8"), pants=C("#9FC0D8"),
                            skin=C("#DCEEF8"), hair=C("#8FB4CC"), weapon="talisman",
                            ponytail=True, hem=14, hemw=6, eye=C("#5F98B8")),
    # ── 최무영: 전신 흑색, 갓, 복면, 요녹 눈. 그림자를 부린다
    "mooyoung": dict(robe=C("#1C1A26"), sleeve=C("#2A2636"), pants=C("#100E16"),
                     skin=C("#C8C2C6"), hair=C("#0A0810"), weapon="staff",
                     hat="gat", hatc=C("#141018"), mask=C("#100E16"),
                     eye=MAGI_GREEN, eyeglow=True, sash=C("#3A3448"),
                     hem=12, hemw=6, orb=MAGI_GREEN),
    # ── 설란: 흰 무복 + 자주 장옷. 놋쇠 방울. 눈동자에 부적 문양
    "seolran": dict(robe=C("#EDE7E0"), sleeve=C("#FBF6EF"), pants=C("#C8BFB4"),
                    skin=C("#F2D8B8"), hair=C("#1E1620"), weapon="bellstaff",
                    vest=MAGI_PURPLE, sash=C("#C9A227"), ponytail=True,
                    eye=MAGI_PURPLE, eyeglow=True, hem=14, hemw=7),
    # ── 김수일: 우치와 대칭. 백지 + 자주 문양. 갓 없음(맨얼굴). 쌍검
    "suil": dict(robe=C("#E6E0D6"), sleeve=C("#F4EFE6"), pants=C("#B8B0A2"),
                 skin=C("#E8C9A0"), hair=C("#1A1418"), sash=MAGI_PURPLE,
                 vest=C("#C9B6C6"), weapon="dual", topknot=True,
                 hem=9, hemw=4, blade=C("#C0B0CE"), eye=C("#8A3A6A")),
    # ══ 적 — 계급·무기·복식마다 색과 생김새가 다르다 (참고: 조선 수문군 복식·구군복·털 갑옷·전립 꿩깃) ══
    # 잡병(진홍): 붉은 비단 철릭 + 검은 전립(꿩깃 V) + 구슬 목걸이 + 칼
    "mob_sword": dict(robe=C("#C81E2A"), sleeve=C("#E03A40"), sleeve_b=C("#861018"), forearm=C("#F2E8D2"),
                      pants=C("#22181C"), pants_b=C("#140E10"), boot=C("#17151B"),
                      skin=C("#D8B890"), hair=C("#1A1418"), hat="jeonlip2", hatc=C("#1E1A20"),
                      feather=(C("#D08A30"), C("#3A2418")), beads=[C("#F0B020"), C("#E04A30"), C("#F0D080")],
                      sash=C("#18141A"), beard=(C("#1A1418"), 3), weapon="sword", blade=C("#B8C2CC"),
                      hem=12, hemw=5, pleats=True),
    # 무사(주황): 금징 박힌 털 두른 갑옷 + 투구 + 검은 장갑 + 큰 칼
    "mob_sword_dark": dict(robe=C("#E2701A"), sleeve=C("#F28C32"), sleeve_b=C("#9A4A10"), forearm=C("#1A1618"),
                           pants=C("#2A2024"), pants_b=C("#140E10"), boot=C("#17151B"),
                           skin=C("#D0AE88"), hair=C("#1A1418"), hat="helmet", helmc=C("#2E2E3A"),
                           spike=C("#E0B848"), helmband=C("#E0B848"), plume=C("#C8202A"),
                           studs=C("#F4CC58"), fur=C("#EBDDB8"), fur_collar=C("#EBDDB8"),
                           sash=C("#3A2A1A"), beard=(C("#1A1418"), 3), weapon="sword",
                           blade=C("#D0D8E2"), bladelen=24, hem=12, hemw=5),
    # 궁수(연두): 녹색 쾌자 + 벙거지 + 등 뒤 동개(화살통) + 흰 끝 활
    "mob_bow": dict(robe=C("#46B428"), sleeve=C("#66D23C"), sleeve_b=C("#2A7814"), forearm=C("#EEE8D2"),
                    pants=C("#26361C"), pants_b=C("#16220F"), boot=C("#17151B"),
                    skin=C("#D8BC98"), hair=C("#1A1418"), hat="beonggeoji", hatc=C("#2A5A1C"),
                    quiver=True, sash=C("#2A2018"), weapon="bow", bowc=C("#3A2A1A"), bowtip=C("#F0ECD8"),
                    hem=7, hemw=3),
    # 술사(자홍): 자홍 도포 + 먹갓 + 복면 + 허리에 부적 띠 + 자홍 구슬 지팡이
    "mob_mage": dict(robe=C("#C02AA8"), sleeve=C("#E04CC8"), sleeve_b=C("#78186A"),
                     pants=C("#3A1A3A"), pants_b=C("#240F24"), skin=C("#D6C2B4"), hair=C("#160F1A"),
                     weapon="staff", hat="gat", hatc=C("#241028"), mask=C("#1A0E1E"),
                     eye=C("#FF60E0"), eyeglow=True, talismans=True, sash=C("#F0E0F0"),
                     hem=12, hemw=6, pleats=True, orb=C("#FF40E0")),
    # 방패병(청록): 청록 비단 + 전립 + 오색 구슬 + 창 (호랑이 방패는 게임에서 따로 그린다)
    "mob_shield": dict(robe=C("#10B496"), sleeve=C("#2CD0B0"), sleeve_b=C("#0A7A68"), forearm=C("#F2F0E4"),
                       pants=C("#1A2A28"), pants_b=C("#0E1A18"), boot=C("#17151B"),
                       skin=C("#D8B890"), hair=C("#1A1418"), hat="jeonlip2", hatc=C("#22201E"),
                       feather=(C("#B0702A"), C("#2A1A12")),
                       beads=[C("#E04A30"), C("#F0C020"), C("#3AB840"), C("#F0F0F0")],
                       sash=C("#1A1618"), beard=(C("#1A1418"), 3), weapon="spear", blade=C("#C9D2DC"),
                       hem=13, hemw=5, pleats=True),
    # 호법(보라): 털 두건 + 뾰족한 어깨갑 + 자색 갑옷 + 언월도
    "mob_hobeop": dict(robe=C("#6A2AC0"), sleeve=C("#8A4AE0"), sleeve_b=C("#46187E"), forearm=C("#1E1230"),
                       pants=C("#241838"), pants_b=C("#140C22"), boot=C("#17151B"),
                       skin=C("#CDBAD8"), hood=C("#5A22A8"), fur=C("#D8C8F0"), pad=C("#2A1A44"),
                       studs=C("#D8B0FF"), mask=C("#1A0E2A"), eye=C("#E0A0FF"), eyeglow=True,
                       sash=C("#241838"), weapon="glaive", blade=C("#C8C0E0"), pole=C("#2A1A44"),
                       tassel=C("#B02AE0"), hem=12, hemw=5),
    # 장로(황금): 높은 관 + 흰 수염 + 금빛 비단 + 화려한 허리띠 + 금검
    "mob_elder": dict(robe=C("#E0A818"), sleeve=C("#F4CC3C"), sleeve_b=C("#A07810"), forearm=C("#7A4A10"),
                      pants=C("#5A3A10"), pants_b=C("#3A2408"), boot=C("#17151B"),
                      skin=C("#D8B890"), hair=C("#E8E8E8"), hat="tall", hatc=C("#2A1E10"), helmband=C("#F4CC3C"),
                      beard=(C("#F0F0F0"), 6), sash2=(C("#7A4A10"), C("#FFE080"), C("#C02A2A")),
                      studs=C("#FFF0A0"), fur_collar=C("#FFF4D0"), weapon="sword", blade=C("#F0D878"),
                      bladelen=23, hem=13, hemw=6, pleats=True, hem_trim=C("#C02A2A")),
    # 신궁(주홍): 붉은 털 갑옷 + 붉은 술 투구 + 동개 + 금빛 활
    "mob_bow_elite": dict(robe=C("#F04A14"), sleeve=C("#FF6A30"), sleeve_b=C("#A02A08"), forearm=C("#1A1618"),
                          pants=C("#2A2024"), pants_b=C("#140E10"), boot=C("#17151B"),
                          skin=C("#D0AE88"), hair=C("#1A1418"), hat="helmet", helmc=C("#2A2A34"),
                          spike=C("#E0B848"), helmband=C("#E0B848"), plume=C("#E02020"),
                          studs=C("#F4CC58"), fur=C("#EBDDB8"), fur_collar=C("#EBDDB8"), quiver=True,
                          sash=C("#3A2A1A"), weapon="bow", bowc=C("#2A1A14"), bowtip=C("#F0C050"),
                          hem=11, hemw=4),
    # 빙술사(하늘): 하늘빛 비단 + 흰 서리갓 + 흰 털 깃·밑단 + 얼음 지팡이
    "mob_frost": dict(robe=C("#22B0E8"), sleeve=C("#58D0FF"), sleeve_b=C("#1478A8"),
                      pants=C("#1A6A8A"), pants_b=C("#104A60"), skin=C("#DCEAF0"), hair=C("#DDF2FF"),
                      weapon="staff", hat="gat", hatc=C("#E4F6FF"), mask=C("#BEE6F6"),
                      eye=C("#10C8FF"), eyeglow=True, fur=C("#F4FCFF"), fur_collar=C("#F4FCFF"),
                      studs=C("#BFEFFF"), sash=C("#EAF8FF"), hem=12, hemw=6, pleats=True, orb=C("#80F0FF")),
    # 빙갑병(흰): 서리 갑옷 + 얼음 투구 + 뾰족 어깨갑 + 푸른 칼
    "mob_ice_guard": dict(robe=C("#DCEEFA"), sleeve=C("#F0F8FF"), sleeve_b=C("#98B8D0"), forearm=C("#7A98B0"),
                          pants=C("#8AA8C0"), pants_b=C("#5E7890"), boot=C("#5A7890"),
                          skin=C("#D8E4EC"), hair=C("#CFE6F6"), hat="helmet", helmc=C("#9CB8D0"),
                          spike=C("#E8F8FF"), helmband=C("#7CC8F0"), plume=C("#7CC8F0"),
                          pad=C("#B8D0E4"), studs=C("#7CC8F0"), fur=C("#FFFFFF"), fur_collar=C("#FFFFFF"),
                          sash=C("#5A7890"), weapon="sword", blade=C("#BFEFFF"), bladelen=22,
                          hem=11, hemw=5, pleats=True, hem_trim=C("#7CC8F0")),
    # 염라장로(진분홍): 뿔 투구 + 검붉은 갑옷 + 가시 어깨갑 + 검붉은 큰 칼
    "mob_hell": dict(robe=C("#C80C66"), sleeve=C("#E83A8C"), sleeve_b=C("#7A0640"), forearm=C("#1E1018"),
                     pants=C("#2A1020"), pants_b=C("#16080F"), boot=C("#17151B"),
                     skin=C("#C8A8A0"), hair=C("#1A1418"), hat="horned", helmc=C("#1E1018"), horn=C("#E8E0D0"),
                     helmband=C("#E8B040"), pad=C("#1E1018"), studs=C("#F0C050"), fur_collar=C("#2A1A22"),
                     eye=C("#FFE040"), eyeglow=True, beard=(C("#701030"), 4),
                     sash2=(C("#1E1018"), C("#E8B040"), C("#FF3060")), weapon="sword", blade=C("#E04A60"),
                     bladelen=26, hem=13, hemw=6, pleats=True, edge=C("#1E1018")),
}

for _n in ("mob_sword", "mob_sword_dark", "mob_bow", "mob_mage", "mob_shield", "mob_hobeop", "mob_elder",
           "mob_bow_elite", "mob_frost", "mob_ice_guard", "mob_hell"):
    CHARS[_n].setdefault("hairb", -2)      # 눈이 살색 위에 보이도록

YOMUL = dict(robe=C("#241E30"))


# ---------------------------------------------------------------- 시트 출력
def build_sheet(render_fn):
    """render_fn(anim, pose) -> Image. 애니메이션 행렬 시트를 만든다."""
    rows = len(ANIM_ORDER)
    sheet = Image.new("RGBA", (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    meta = {}
    for r, name in enumerate(ANIM_ORDER):
        n, keys = ANIMS[name]
        frames = bake(keys, n)
        for i, pose in enumerate(frames):
            pose["_f"] = i / float(n)
            sheet.paste(render_fn(name, pose), (i * CELL, r * CELL))
        meta[name] = {"row": r, "frames": n}
    return sheet, meta


def build_air(name, magi=False):
    """공중 공격 전용 시트 — 72px 칸 한 줄"""
    global CELL, PELVIS, L_THIGH, L_SHIN
    keep = (CELL, PELVIS)
    legs = (L_THIGH, L_SHIN)
    L_THIGH, L_SHIN = 11.0, 11.0       # 뻗는 다리를 조금 과장한다
    CHARS[name]["air_pants"] = C("#565C92") if name == "uchi" else C("#5A6E9C")
    CELL, PELVIS = AIR_CELL, (keep[1][0] + AIR_PAD, keep[1][1] + AIR_PAD)
    try:
        sheet = Image.new("RGBA", (AIR_N * CELL, CELL), (0, 0, 0, 0))
        for i in range(AIR_N):
            sheet.paste(draw_char(CHARS[name], {"_i": i}, magi_only=magi, anim="air"), (i * CELL, 0))
    finally:
        CELL, PELVIS = keep
        L_THIGH, L_SHIN = legs
    return sheet


def main():
    os.makedirs(OUT, exist_ok=True)
    build_air("uchi").save(os.path.join(OUT, "uchi_air.png"))
    build_air("uchi", True).save(os.path.join(OUT, "uchi_air_magi.png"))
    build_air("gildong").save(os.path.join(OUT, "gildong_air.png"))
    manifest = {"cell": CELL, "cols": COLS, "anims": {}, "chars": {}}

    for name, cfg in CHARS.items():
        sheet, meta = build_sheet(lambda a, p, c=cfg: draw_char(c, p, anim=a))
        sheet.save(os.path.join(OUT, name + ".png"))
        manifest["chars"][name] = {"sheet": name + ".png"}
        manifest["anims"] = meta
        print("  생성:", name + ".png")

    # 우치 마기 문양 오버레이 (게임 내에서 알파를 조절해 합성)
    sheet, _ = build_sheet(lambda a, p: draw_char(CHARS["uchi"], p, magi_only=True, anim=a))
    sheet.save(os.path.join(OUT, "uchi_magi.png"))
    manifest["chars"]["uchi"]["magi"] = "uchi_magi.png"
    print("  생성: uchi_magi.png")

    # 요물 (비인간형)
    sheet, _ = build_sheet(lambda a, p: draw_yomul(YOMUL, {
        "dx": p.get("dx", 0) * 0.5,
        "dy": p.get("dy", 0) - 2,
        "puff": abs(p.get("lean", 0)) * 0.06,
        "tail": p.get("lean", 0) * 0.12,
    }))
    sheet.save(os.path.join(OUT, "yomul.png"))
    manifest["chars"]["yomul"] = {"sheet": "yomul.png"}
    print("  생성: yomul.png")

    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    make_design_sheet()
    print("\n완료 →", OUT)


def make_design_sheet():
    """캐릭터 디자인 시트 (6인 + 잡몹) — 검토용 4배 확대 이미지"""
    order = ["uchi", "janggeum", "gildong", "mooyoung", "seolran", "suil",
             "mob_sword", "mob_bow", "mob_mage", "janggeum_spirit"]
    labels = ["UCHI", "JANGGEUM", "GILDONG", "MOOYOUNG", "SEOLRAN", "SUIL",
              "MOB-SWORD", "MOB-BOW", "MOB-MAGE", "SPIRIT"]
    S = 4
    per = CELL * S
    cols = 5
    rows = (len(order) + 1 + cols - 1) // cols
    img = Image.new("RGBA", (cols * per, rows * (per + 14)), C("#1A1620"))
    d = ImageDraw.Draw(img)
    idle = bake(ANIMS["idle"][1], ANIMS["idle"][0])[0]

    items = [(n, l, draw_char(CHARS[n], idle)) for n, l in zip(order, labels)]
    items.append(("yomul", "YOMUL", draw_yomul(YOMUL, {"puff": 0})))

    for i, (n, l, frame) in enumerate(items):
        x, y = (i % cols) * per, (i // cols) * (per + 14)
        img.paste(frame.resize((per, per), Image.NEAREST), (x, y), frame.resize((per, per), Image.NEAREST))
        d.text((x + 4, y + per + 2), l, fill=C("#C9B896"))
        d.rectangle([x, y, x + per - 1, y + per - 1], outline=C("#3A3040"))

    img.save(os.path.join(OUT, "_design_sheet.png"))
    print("  생성: _design_sheet.png (검토용)")


if __name__ == "__main__":
    main()
