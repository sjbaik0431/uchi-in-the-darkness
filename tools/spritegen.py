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
    """포즈 dict -> 관절 좌표 dict"""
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
    tipl = 21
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
    d.arc(box, a0, a0 + 200, fill=C("#5A3A22"), width=3)
    t1 = pt(hand, ang - 100, r)
    t2 = pt(hand, ang + 100, r)
    d.line([t1, t2], fill=C("#E4DCC8"), width=1)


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


WEAPONS = {
    "sword": draw_sword, "bow": draw_bow, "staff": draw_staff,
    "bellstaff": draw_bellstaff, "talisman": draw_talisman, "dual": draw_dual,
    "none": lambda *a, **k: None,
}


# ---------------------------------------------------------------- 캐릭터 렌더
def draw_char(cfg, p, magi_only=False):
    """포즈 p로 캐릭터 1프레임 렌더. magi_only=True면 마기 문양 오버레이만."""
    img = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    j = skeleton(p)

    robe = cfg["robe"]
    robe_b = shade(robe, 0.62)          # 뒤쪽 부위 = 어둡게
    skin = cfg.get("skin", C("#E8C9A0"))
    skin_b = shade(skin, 0.7)
    hair = cfg.get("hair", C("#16121A"))

    if magi_only:
        # 마기 문양 오버레이: 왼팔(뒤쪽 팔) → 목 → 얼굴
        a, b, c = j["shoulder"], j["elbow_b"], j["hand_b"]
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

    # 1) 뒤쪽 팔 · 뒤쪽 다리
    limb(d, j["shoulder"], j["elbow_b"], j["hand_b"], 4, shade(robe, 0.5))
    limb(d, j["pelvis"], j["knee_b"], j["foot_b"], 5, robe_b)
    d.ellipse([j["foot_b"][0] - 3, j["foot_b"][1] - 2,
               j["foot_b"][0] + 3, j["foot_b"][1] + 2], fill=shade(C("#2A2018"), 0.8))

    # 2) 앞쪽 다리
    limb(d, j["pelvis"], j["knee_f"], j["foot_f"], 5, cfg.get("pants", shade(robe, 0.85)))
    d.ellipse([j["foot_f"][0] - 3, j["foot_f"][1] - 2,
               j["foot_f"][0] + 3, j["foot_f"][1] + 2],
              fill=cfg.get("boot", C("#6A5238")), outline=OUTLINE)

    # 3) 도포/치마 — 다리 위를 덮는다
    hem = cfg.get("hem", 8)
    if hem > 0:
        lean = j["lean"]
        hipL = pt(j["pelvis"], lean - 90, 4)
        hipR = pt(j["pelvis"], lean + 90, 4)
        w = cfg.get("hemw", 3)
        drift = -math.sin(math.radians(lean)) * 2.5   # 달릴 때 옷자락이 뒤로 날린다
        botL = (hipL[0] - w + drift, j["pelvis"][1] + hem)
        botR = (hipR[0] + w * 0.6 + drift, j["pelvis"][1] + hem)
        sk = cfg.get("robe_skirt", robe)   # 치마 색이 따로면 사용 (장금)
        poly(d, [hipL, hipR, botR, botL], sk)
        d.line([botL, botR], fill=shade(sk, 0.65), width=1)
        d.line([(hipR[0], hipR[1]), botR], fill=shade(sk, 1.2), width=1)

    # 4) 몸통
    seg(d, j["pelvis"], j["neck"], 8, robe)
    d.line([j["pelvis"], j["neck"]], fill=shade(robe, 1.22), width=2)  # 하이라이트
    if cfg.get("sash"):  # 허리띠
        lean = j["lean"]
        s0 = pt(j["pelvis"], lean - 90, 5)
        s1 = pt(j["pelvis"], lean + 90, 5)
        d.line([s0, s1], fill=cfg["sash"], width=3)
    if cfg.get("vest"):  # 조끼/장옷
        mid = ((j["pelvis"][0] + j["neck"][0]) / 2, (j["pelvis"][1] + j["neck"][1]) / 2)
        seg(d, mid, j["neck"], 8, cfg["vest"])

    # 5) 머리
    h = j["head"]
    r = HEAD_R
    d.ellipse([h[0] - r, h[1] - r, h[0] + r, h[1] + r], fill=skin, outline=OUTLINE)
    # 머리카락 (뒤통수 + 앞머리)
    d.ellipse([h[0] - r - 1, h[1] - r - 1, h[0] + r - 2, h[1] + 1], fill=hair)
    d.line([(h[0] - 1, h[1] - r + 1), (h[0] + r - 1, h[1] - r + 3)], fill=hair, width=2)
    if cfg.get("topknot"):  # 상투
        tk = (h[0] - 1, h[1] - r - 2)
        d.ellipse([tk[0] - 2, tk[1] - 2, tk[0] + 2, tk[1] + 2], fill=hair, outline=OUTLINE)
    if cfg.get("ponytail"):
        d.line([(h[0] - 3, h[1] - 3), (h[0] - 7, h[1] + 4)], fill=hair, width=3)
    # 눈
    ec = cfg.get("eye", C("#241C20"))
    d.point([(h[0] + 2, h[1] - 0.5)], fill=ec)
    d.point([(h[0] + 3, h[1] - 0.5)], fill=ec)
    if cfg.get("eyeglow"):
        d.ellipse([h[0] + 1, h[1] - 2, h[0] + 4, h[1] + 1], fill=ec)
    if cfg.get("mask"):  # 얼굴 아래 절반 복면
        d.rectangle([h[0] - r, h[1] + 0.5, h[0] + r, h[1] + r], fill=cfg["mask"])
    if cfg.get("mark"):  # 이마 인장 (장금)
        d.point([(h[0] + 1, h[1] - 3)], fill=cfg["mark"])

    # 6) 갓 / 두건
    hat = cfg.get("hat")
    if hat == "gat":  # 마교 — 저승사자 갓
        c = hat_c = cfg.get("hatc", C("#141018"))
        d.ellipse([h[0] - 11, h[1] - 8, h[0] + 11, h[1] - 3], fill=hat_c, outline=OUTLINE)
        d.ellipse([h[0] - 5, h[1] - 13, h[0] + 5, h[1] - 5], fill=hat_c, outline=OUTLINE)
        d.line([(h[0] - 11, h[1] - 6), (h[0] + 11, h[1] - 6)], fill=shade(hat_c, 1.5), width=1)
    elif hat == "beonggeoji":  # 길동 — 벙거지
        c = cfg.get("hatc", C("#8A6A42"))
        d.ellipse([h[0] - 8, h[1] - 7, h[0] + 8, h[1] - 3], fill=c, outline=OUTLINE)
        d.ellipse([h[0] - 5, h[1] - 11, h[0] + 5, h[1] - 4], fill=c, outline=OUTLINE)

    # 7) 소품 — 목에 건 부적 (우치)
    if cfg.get("charm"):
        n = j["neck"]
        d.rectangle([n[0] - 1, n[1] + 2, n[0] + 1, n[1] + 6], fill=C("#E8DCA8"), outline=C("#A03030"))

    # 8) 앞쪽 팔 + 무기 (소매는 몸통보다 한 톤 밝게 — 실루엣 분리)
    limb(d, j["shoulder"], j["elbow_f"], j["hand_f"], 4, cfg.get("sleeve", shade(robe, 1.18)))
    d.ellipse([j["hand_f"][0] - 2, j["hand_f"][1] - 2,
               j["hand_f"][0] + 2, j["hand_f"][1] + 2], fill=skin)
    WEAPONS[cfg.get("weapon", "none")](d, j["hand_f"], j["armang_f"], cfg)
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

ANIM_ORDER = ["idle", "walk", "run", "jump", "fall", "atk1", "atk2", "atk3",
              "dash", "guard", "hurt", "death", "wire", "cast"]


# ---------------------------------------------------------------- 캐릭터 설정
CHARS = {
    # ── 우치: 흑청 도포, 상투, 목에 장금의 부적. 왼소매가 찢겨 마기 문양이 보인다
    "uchi": dict(robe=C("#26324E"), sleeve=C("#37456A"), pants=C("#1B2338"),
                 skin=C("#E8C9A0"), hair=C("#16121A"), sash=C("#8A3242"),
                 weapon="sword", topknot=True, charm=True,
                 hem=9, hemw=4, blade=C("#CDD6E0")),
    # ── 길동: 서민적 실루엣. 벙거지 + 활. 가장 밝고 친근한 색
    "gildong": dict(robe=C("#C9B896"), sleeve=C("#DCCDAE"), pants=C("#6B5A42"),
                    skin=C("#E0BE92"), hair=C("#241A16"), sash=C("#8A5A2E"),
                    weapon="bow", hat="beonggeoji", hatc=C("#8A6A42"),
                    vest=C("#6B4A2E"), hem=4, hemw=2),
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
    # ── 잡몹 (색 변경만으로 재활용)
    "mob_sword": dict(robe=C("#3A5A7A"), sleeve=C("#4A6E92"), pants=C("#2A4258"),
                      skin=C("#D8BC98"), hair=C("#1A1620"), weapon="sword",
                      hat="gat", hatc=C("#1E1A24"), hem=7, hemw=3,
                      blade=C("#AEB8C2")),
    "mob_sword_dark": dict(robe=C("#332A3C"), sleeve=C("#42364E"), pants=C("#221C2C"),
                           skin=C("#C0B0A8"), hair=C("#12101A"), weapon="sword",
                           hat="gat", hatc=C("#141018"), mask=C("#12101A"),
                           eye=MAGI_GREEN, hem=7, hemw=3, blade=C("#9AA4AE")),
    "mob_bow": dict(robe=C("#4A6A5A"), sleeve=C("#5C806E"), pants=C("#33503F"),
                    skin=C("#D8BC98"), hair=C("#1A1620"), weapon="bow",
                    hat="gat", hatc=C("#1E1A24"), hem=5, hemw=2),
    "mob_mage": dict(robe=C("#5A3A6A"), sleeve=C("#6E4A80"), pants=C("#412A4E"),
                     skin=C("#CDBAA8"), hair=C("#160F1A"), weapon="staff",
                     hat="gat", hatc=C("#1A1220"), mask=C("#160F1A"),
                     eye=MAGI_GREEN, hem=12, hemw=6, orb=MAGI_PURPLE),
}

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
            sheet.paste(render_fn(name, pose), (i * CELL, r * CELL))
        meta[name] = {"row": r, "frames": n}
    return sheet, meta


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {"cell": CELL, "cols": COLS, "anims": {}, "chars": {}}

    for name, cfg in CHARS.items():
        sheet, meta = build_sheet(lambda a, p, c=cfg: draw_char(c, p))
        sheet.save(os.path.join(OUT, name + ".png"))
        manifest["chars"][name] = {"sheet": name + ".png"}
        manifest["anims"] = meta
        print("  생성:", name + ".png")

    # 우치 마기 문양 오버레이 (게임 내에서 알파를 조절해 합성)
    sheet, _ = build_sheet(lambda a, p: draw_char(CHARS["uchi"], p, magi_only=True))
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
