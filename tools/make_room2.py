#!/usr/bin/env python3
"""
Builds the PLACEHOLDER clips for Room 2 (the Security Scan) and the Desmond
monitor scene, from the locked canon art. Same approach as make_placeholders.py:
the hero is cut out of hero_back_v2 and placed with the horizon rule, so he is
always the same pixels.

  python3 tools/make_room2.py art/canon .

Writes, at 1280x720 / 30 fps:
  clips/scan_intro.mp4        he walks to the far door, the scan bar comes down
  clips/scan_success.mp4      the bar reaches the floor and switches off
  clips/scan_death_side.mp4   he steps sideways into the bar (mirror it for right)
  clips/scan_death_jump.mp4   he hops up into the bar
  clips/desmond_monitor.mp4   push-in on Desmond's monitor

Replace any of these with real clips later. Keep the names and the timing in
scenes.json (see the README) or update decisionAt / window / caption times.
Needs Python 3, Pillow, numpy and ffmpeg.
"""
import glob, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, ROOT = sys.argv[1], sys.argv[2]
CLIPS = os.path.join(ROOT, "clips")
os.makedirs(CLIPS, exist_ok=True)

W, H, FPS = 1280, 720, 30
FULL_W, FULL_H = 2576, 1438
# Virtual camera: the corridor is drawn at ZOOM x the frame width and cropped,
# so he is about as big on screen as in the Room 1 clips.
ZOOM = 2.0
F = W * ZOOM / FULL_W
CW, CH = int(FULL_W * F), int(FULL_H * F)


def find(key):
    hits = glob.glob(os.path.join(SRC, f"*{key}*"))
    if not hits:
        sys.exit(f"missing image containing '{key}' in {SRC}")
    return hits[0]


corridor_full = Image.open(find("lobby_lasers_off")).convert("RGB")
react_full = Image.open(find("hero_reaction")).convert("RGB")
hero_full = Image.open(find("hero_back")).convert("RGB")
desmond_full = Image.open(find("desmond_monitor")).convert("RGB")

# ---------------------------------------------------------------- hero cutout
arr = np.asarray(hero_full).astype(int)
bg = arr[5:20, 5:20].reshape(-1, 3).mean(axis=0)
diff = np.abs(arr - bg).max(axis=2)
mask = (diff > 20).astype(np.uint8) * 255
mask_img = Image.fromarray(mask).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
hero_rgba = hero_full.convert("RGBA")
hero_rgba.putalpha(mask_img)
bbox = hero_rgba.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
hero_cut = hero_rgba.crop(bbox)
HERO_AR = hero_cut.width / hero_cut.height

# ------------------------------------------------------------- scene geometry
VP_X, VP_Y = 1288, 712
CHEST = 0.65
FAR_FLOOR_Y = 820
EDGE = 1.5
CX = VP_X + 4
HINGE_FEET = 1000      # where Room 1 left him
SCAN_FEET = 930        # where he stops for the scan, a few steps from the far door


def hero_height(feet_y):
    return (feet_y - VP_Y) / CHEST


def floor_edges(y):
    return (1095 - EDGE * (y - FAR_FLOOR_Y), 1482 + EDGE * (y - FAR_FLOOR_Y))


def wall_height(y):
    return 264 * (y - VP_Y) / (FAR_FLOOR_Y - VP_Y)


CEIL = SCAN_FEET - wall_height(SCAN_FEET)        # ceiling line at the scan spot
HEAD = SCAN_FEET - hero_height(SCAN_FEET)        # top of his hair at the scan spot
DEPTH = hero_height(SCAN_FEET) / hero_height(HINGE_FEET)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def flash(base, amount, color=(255, 250, 240)):
    if amount <= 0:
        return base
    return Image.blend(base, Image.new("RGB", base.size, color), min(1.0, amount))


def place_hero(base, cx, feet_y, height, alpha=1.0, tilt=0.0):
    hp = max(2, int(height * F))
    wp = max(2, int(hp * HERO_AR))
    sprite = hero_cut.resize((wp, hp), Image.LANCZOS)
    if tilt:
        sprite = sprite.rotate(tilt, resample=Image.BICUBIC, expand=True)
    if alpha < 1.0:
        sprite.putalpha(sprite.getchannel("A").point(lambda v: int(v * alpha)))
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    sw, shh = int(wp * 0.62), max(3, int(hp * 0.035))
    fx, fy = int(cx * F), int(feet_y * F)
    ImageDraw.Draw(sh).ellipse([fx - sw // 2, fy - shh, fx + sw // 2, fy + shh], fill=(40, 38, 36, int(95 * alpha)))
    sh = sh.filter(ImageFilter.GaussianBlur(max(1, hp * 0.012)))
    out = base.convert("RGBA")
    out.alpha_composite(sh)
    out.paste(sprite, (int(fx - sprite.width / 2), int(fy - sprite.height)), sprite)
    return out.convert("RGB")


SCAN = (120, 225, 205)     # pale teal: the scanner, so it never reads as the laser grid
ALARM = (235, 70, 58)      # the canon accent red
CLEAR = (245, 240, 220)


def emitters(base, on=1.0):
    """Two small wall-mounted scanner housings either side of the scan spot."""
    d = ImageDraw.Draw(base)
    xl, xr = floor_edges(SCAN_FEET)
    for x in (xl - 20, xr + 20):
        x0, x1 = (x - 30) * F, (x + 30) * F
        y0, y1 = (CEIL + 30) * F, (SCAN_FEET - 20) * F
        d.rectangle([x0, y0, x1, y1], fill=(125, 127, 131), outline=(70, 60, 52), width=int(2 * ZOOM))
        d.rectangle([x0 + 8 * ZOOM, y0 + 8 * ZOOM, x1 - 8 * ZOOM, y1 - 8 * ZOOM], fill=tuple(int(40 + (c - 40) * 0.6 * on) for c in SCAN))
    return base


def scan_bar(base, y, color=SCAN, strength=1.0, curtain=0.0):
    """Horizontal scan bar across the corridor at height y (full-res), at the scan spot's depth."""
    if strength <= 0.01:
        return base
    xl, xr = floor_edges(SCAN_FEET)
    xl, xr = xl - 20, xr + 20
    glow = Image.new("RGBA", base.size, (0, 0, 0, 0))
    core = Image.new("RGBA", base.size, (0, 0, 0, 0))
    gd, cd = ImageDraw.Draw(glow), ImageDraw.Draw(core)
    if curtain > 0:  # the swept part above the bar, a faint light sheet
        gd.rectangle([xl * F, CEIL * F, xr * F, y * F], fill=color + (int(38 * curtain * strength),))
    gd.line([(xl * F, y * F), (xr * F, y * F)], fill=color + (int(140 * strength),), width=int(18 * ZOOM))
    cd.line([(xl * F, y * F), (xr * F, y * F)], fill=(255, 255, 255, int(230 * strength)), width=int(3 * ZOOM))
    cd.line([(xl * F, y * F + 3 * ZOOM), (xr * F, y * F + 3 * ZOOM)], fill=color + (int(255 * strength),), width=int(3 * ZOOM))
    glow = glow.filter(ImageFilter.GaussianBlur(8 * ZOOM))
    out = base.convert("RGBA")
    out.alpha_composite(glow)
    out.alpha_composite(core)
    return out.convert("RGB")


def folder_stack(base, cx, floor_y, k, t=1.0, wobble=0.0):
    """Tall wobbly stack of manila folders, lanyard and tie on top, clipboard on the floor. k = size."""
    out = base.convert("RGBA")
    d = ImageDraw.Draw(out)
    n = 11
    fw, fh = 150 * k, 15 * k
    for i in range(int(n * min(1, t))):
        off = math.sin(i * 1.7 + wobble) * 9 * k * (i / n + 0.2)
        x0 = cx * F - fw / 2 + off
        y0 = floor_y * F - (i + 1) * fh * 1.15
        shade = 215 - (i % 3) * 12
        d.rectangle([x0, y0, x0 + fw, y0 + fh], fill=(shade, int(shade * 0.84), int(shade * 0.52)), outline=(92, 58, 40), width=2)
        d.rectangle([x0 + fw * 0.08, y0 - fh * 0.35, x0 + fw * 0.34, y0], fill=(shade - 10, int(shade * 0.8), int(shade * 0.48)), outline=(92, 58, 40), width=2)
    if t >= 1.0:
        top = floor_y * F - n * fh * 1.15 - fh * 0.2
        tx = cx * F
        d.polygon([(tx - 6 * k, top), (tx + 18 * k, top - 4 * k), (tx + 12 * k, top + 22 * k), (tx - 4 * k, top + 18 * k)], fill=(200, 50, 43), outline=(92, 40, 36))
        d.line([(tx - 30 * k, top + 12 * k), (tx - 6 * k, top + 6 * k)], fill=(70, 70, 74), width=3)
        d.rectangle([tx - 38 * k, top + 10 * k, tx - 20 * k, top + 34 * k], fill=(230, 230, 232), outline=(70, 70, 74), width=2)
        c2 = tx + 130 * k
        d.rectangle([c2, floor_y * F - 20 * k, c2 + 70 * k, floor_y * F + 4 * k], fill=(124, 82, 56), outline=(60, 40, 30), width=2)
    return out.convert("RGB")


corr = corridor_full.resize((CW, CH), Image.LANCZOS)
CAM_X = int(VP_X * F - W / 2)
CAM_Y = int(660 * F - H / 2)


def cam(fr):
    return fr.crop((CAM_X, CAM_Y, CAM_X + W, CAM_Y + H))
react = react_full.resize((W, H), Image.LANCZOS)
desmond = desmond_full.resize((W, H), Image.LANCZOS)


def room(on=1.0):
    return emitters(corr.copy(), on)


def encode(name, frames):
    path = os.path.join(CLIPS, name)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "medium",
           "-g", "15", "-movflags", "+faststart", "-an", path]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = 0
    for fr in frames:
        p.stdin.write(fr.convert("RGB").tobytes())
        n += 1
    p.stdin.close()
    p.wait()
    print(f"{name}: {n} frames, {n / FPS:.2f}s")


def seconds(s):
    return range(int(round(s * FPS)))


# Timing (keep scenes.json in step): the bar starts at BAR_T0, reaches his hair
# at about 3.4 s (decisionAt) and the floor at INTRO_LEN (end of the 2 s window).
WALK = 1.8
BAR_T0 = 2.4
INTRO_LEN = 5.4


def bar_y(t):
    return CEIL + (SCAN_FEET - CEIL) * max(0.0, min(1.0, (t - BAR_T0) / (INTRO_LEN - BAR_T0)))


def intro():
    for i in seconds(INTRO_LEN):
        t = i / FPS
        p = ease(t / WALK)
        feet = HINGE_FEET + (SCAN_FEET - HINGE_FEET) * p
        bob = abs(math.sin(t * 7.5)) * 8 * (1 - p) * (1.0 if t < WALK else 0)
        on = ease((t - WALK) / 0.4)
        if WALK < t < WALK + 0.5:  # warm-up blink
            on *= 1.0 if int(t * 16) % 2 == 0 else 0.3
        fr = room(on)
        fr = place_hero(fr, CX + math.sin(t * 3.7) * 3 * (t < WALK), feet - bob, hero_height(feet))
        if t >= BAR_T0:
            fr = scan_bar(fr, bar_y(t), curtain=1.0)
        yield cam(fr)


def success():
    dur = 2.8
    for i in seconds(dur):
        t = i / FPS
        fr = room(1.0 - 0.7 * ease((t - 1.2) / 0.6))
        sag = 1.0 + 0.012 * ease((t - 1.3) / 0.6)
        fr = place_hero(fr, CX, SCAN_FEET, hero_height(SCAN_FEET) * sag)
        if t < 0.9:  # three blinks at the floor, then it rises back into the ceiling as a pale sweep
            s = 1.0 if int(t * 7) % 2 == 0 else 0.35
            fr = scan_bar(fr, SCAN_FEET - 4, color=CLEAR, strength=s, curtain=1.0 - t)
        else:
            u = ease((t - 0.9) / 0.8)
            fr = scan_bar(fr, SCAN_FEET - 4 - (SCAN_FEET - CEIL) * u, color=CLEAR, strength=1.0 - u)
        yield flash(cam(fr), 0.3 * math.exp(-((t - 0.95) ** 2) / 0.02))


DEATH_BAR = bar_y(4.2)   # where the bar is mid-window; the death clips start from here


def death(kind):
    dur = 3.6
    side = -1 if kind == "side" else 0
    dx_end = 110 * side
    for i in seconds(dur):
        t = i / FPS
        if t < 0.95:  # the move, straight into the bar
            p = ease(t / 0.6)
            dx = dx_end * p
            lift = math.sin(min(1, t / 0.6) * math.pi) * 120 if kind == "jump" else 0
            tilt = 14 * p * (1 if side else 0)
            hit = t > 0.45
            fr = room(1.0)
            fr = place_hero(fr, CX + dx, SCAN_FEET - lift, hero_height(SCAN_FEET), tilt=tilt)
            col = ALARM if hit else SCAN
            s = (1.0 if int(t * 20) % 2 == 0 else 0.5) if hit else 1.0
            fr = scan_bar(fr, DEATH_BAR, color=col, strength=s, curtain=1.0)
            yield flash(cam(fr), 0.5 * math.exp(-((t - 0.5) ** 2) / 0.004), color=(255, 230, 220))
        elif t < 1.55:  # reaction cut-in (face overlay moment)
            shake = int(7 * math.sin(t * 90))
            fr = react.transform(react.size, Image.AFFINE, (1, 0, shake, 0, 1, 0))
            yield flash(fr, 0.25 if t < 1.1 else 0, color=(255, 225, 215))
        elif t < 1.75:  # white-out
            fr = cam(scan_bar(room(1.0), DEATH_BAR, color=ALARM))
            yield flash(fr, ease((t - 1.55) / 0.1))
        else:  # folder stack drops in where he stood; the bar sits there, red, humming
            p = (t - 1.75) / 0.9
            fr = room(1.0)
            fr = folder_stack(fr, CX + dx_end, SCAN_FEET, 1.6 * F * DEPTH, t=ease(p), wobble=t * 3)
            s = 0.8 + 0.2 * math.sin(t * 25)
            fr = scan_bar(fr, DEATH_BAR, color=ALARM, strength=s, curtain=0.4)
            yield flash(cam(fr), 0.6 * math.exp(-((t - 1.8) ** 2) / 0.03))


def scanlines(img, t):
    """Old CRT look on the monitor screen area only."""
    out = img.convert("RGBA")
    over = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    x0, y0, x1, y1 = 0.10 * W, 0.08 * H, 0.70 * W, 0.86 * H
    off = int(t * 40) % 4
    for y in range(int(y0) + off, int(y1), 4):
        d.line([(x0, y), (x1, y)], fill=(0, 0, 0, 26))
    roll = y0 + ((t * 0.35) % 1.0) * (y1 - y0)
    d.rectangle([x0, roll, x1, roll + 18], fill=(255, 255, 255, 14))
    out.alpha_composite(over)
    return out.convert("RGB")


def monitor():
    dur = 4.2
    for i in seconds(dur):
        t = i / FPS
        z = 1.0 + 0.10 * ease(t / dur)
        w, h = int(W / z), int(H / z)
        cx, cy = 0.40 * W, 0.47 * H   # push toward the screen, not the frame centre
        x0 = int(min(max(0, cx - w / 2), W - w))
        y0 = int(min(max(0, cy - h / 2), H - h))
        fr = desmond.crop((x0, y0, x0 + w, y0 + h)).resize((W, H), Image.LANCZOS)
        fr = scanlines(fr, t)
        flick = 0.06 if (int(t * 30) % 37 == 0) else 0
        yield flash(fr, 0.5 * (1 - ease(t / 0.35)) + flick, color=(230, 240, 235))


encode("scan_intro.mp4", intro())
encode("scan_success.mp4", success())
encode("scan_death_side.mp4", death("side"))
encode("scan_death_jump.mp4", death("jump"))
encode("desmond_monitor.mp4", monitor())
print("done")
