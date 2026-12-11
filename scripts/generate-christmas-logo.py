#!/usr/bin/env python3
"""Génère le logo Afrique Business avec chapeau de Père Noël + icônes PWA.

Le chapeau est dessiné en vectoriel (PIL, supersampling x4) : cône rouge
ombragé incliné, bordure blanche duveteuse, pompon. Position calée sur la
tête de l'éléphant doré (tête centrée ~x=512, sommet ~y=265 sur 1024).
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-originals", "logo-original.jpg")
IMG_DIR = os.path.join(ROOT, "src", "assets", "images")
PUBLIC = os.path.join(ROOT, "public")
SS = 4  # supersampling


def draw_hat(size=1024):
    """Retourne un calque RGBA `size`x`size` contenant uniquement le chapeau."""
    S = size * SS
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # Géométrie (coordonnées dans l'espace 1024, multipliées par SS via k)
    k = S / 1024.0
    cx = 512 * k            # centre de la tête
    brim_y = 266 * k        # ligne de la bordure blanche (sur le front)
    brim_rx = 182 * k       # demi-largeur de la bordure
    brim_ry = 44 * k        # demi-hauteur de la bordure
    tip_x, tip_y = 745 * k, 78 * k   # pointe du chapeau (inclinée à droite)

    # --- Cône rouge : forme courbe du bord gauche vers la pointe puis retour ---
    # Bord gauche du cône, courbe de Bézier approximée par points
    def bezier(p0, p1, p2, n=40):
        pts = []
        for i in range(n + 1):
            t = i / n
            x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
            y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
            pts.append((x, y))
        return pts

    left_base = (cx - brim_rx * 0.92, brim_y - brim_ry * 0.25)
    right_base = (cx + brim_rx * 0.92, brim_y - brim_ry * 0.25)
    left_curve = bezier(left_base, (cx - 60 * k, 60 * k), (tip_x, tip_y))
    right_curve = bezier((tip_x, tip_y), (cx + 215 * k, 150 * k), right_base)
    cone = left_curve + right_curve

    # Dégradé horizontal rouge (foncé -> clair -> foncé) masqué par le cône
    grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    x0, x1 = int(cx - brim_rx), int(tip_x + 40 * k)
    stops = [(0.0, (122, 12, 24)), (0.35, (196, 30, 42)), (0.55, (226, 54, 62)),
             (0.8, (178, 24, 36)), (1.0, (110, 10, 20))]
    for x in range(x0, x1):
        t = (x - x0) / max(1, (x1 - x0))
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                f = (t - t0) / (t1 - t0)
                col = tuple(int(c0[i] + (c1[i] - c0[i]) * f) for i in range(3))
                break
        gd.line([(x, 0), (x, S)], fill=col + (255,))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).polygon(cone, fill=255)
    layer.alpha_composite(Image.composite(grad, Image.new("RGBA", (S, S), (0, 0, 0, 0)), mask))

    # Reflet doux sur le cône
    shine = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shine)
    sd.ellipse([cx - 150 * k, 95 * k, cx + 30 * k, 300 * k], fill=(255, 255, 255, 70))
    shine = shine.filter(ImageFilter.GaussianBlur(28 * k))
    shine.putalpha(Image.composite(shine.split()[3], Image.new("L", (S, S), 0), mask))
    layer.alpha_composite(shine)

    # Ombre portée sous la bordure (sur le front de l'éléphant)
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        [cx - brim_rx, brim_y - brim_ry * 0.55, cx + brim_rx, brim_y + brim_ry * 1.05],
        fill=(0, 0, 0, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14 * k))

    # --- Bordure blanche duveteuse : ellipse + cercles de fourrure ---
    fur = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fur)
    fd.ellipse([cx - brim_rx, brim_y - brim_ry, cx + brim_rx, brim_y + brim_ry],
               fill=(248, 249, 252, 255))
    # touffes le long du bord
    for i in range(46):
        ang = math.pi * i / 45.0  # demi-ellipse inférieure + côtés
        ex = cx + brim_rx * math.cos(math.pi - ang)
        ey = brim_y + brim_ry * math.sin(ang) * 0.92
        r = (26 + 10 * math.sin(i * 2.7)) * k
        fd.ellipse([ex - r, ey - r, ex + r, ey + r], fill=(248, 249, 252, 255))
    for i in range(30):
        ang = math.pi * i / 29.0
        ex = cx + brim_rx * 0.97 * math.cos(math.pi - ang)
        ey = brim_y - brim_ry * math.sin(ang) * 0.85
        r = (20 + 8 * math.cos(i * 3.1)) * k
        fd.ellipse([ex - r, ey - r, ex + r, ey + r], fill=(244, 246, 250, 255))
    # léger ombrage bas de la fourrure
    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(shade).ellipse(
        [cx - brim_rx, brim_y + brim_ry * 0.15, cx + brim_rx, brim_y + brim_ry * 1.25],
        fill=(176, 188, 205, 90))
    shade = shade.filter(ImageFilter.GaussianBlur(16 * k))
    fur.alpha_composite(Image.composite(shade, Image.new("RGBA", (S, S), (0, 0, 0, 0)),
                                        fur.split()[3]))

    # --- Pompon blanc à la pointe ---
    pom = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pom)
    pr = 58 * k
    pd.ellipse([tip_x - pr, tip_y - pr, tip_x + pr, tip_y + pr], fill=(248, 249, 252, 255))
    for i in range(26):
        ang = 2 * math.pi * i / 26.0
        ex, ey = tip_x + pr * 0.92 * math.cos(ang), tip_y + pr * 0.92 * math.sin(ang)
        r = (20 + 7 * math.sin(i * 2.3)) * k
        pd.ellipse([ex - r, ey - r, ex + r, ey + r], fill=(248, 249, 252, 255))
    pshade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(pshade).ellipse(
        [tip_x - pr, tip_y + pr * 0.25, tip_x + pr, tip_y + pr * 1.3], fill=(176, 188, 205, 80))
    pshade = pshade.filter(ImageFilter.GaussianBlur(12 * k))
    pom.alpha_composite(Image.composite(pshade, Image.new("RGBA", (S, S), (0, 0, 0, 0)),
                                        pom.split()[3]))

    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.alpha_composite(shadow)
    out.alpha_composite(layer)
    out.alpha_composite(fur)
    out.alpha_composite(pom)
    return out.resize((size, size), Image.LANCZOS)


def main():
    base = Image.open(SRC).convert("RGB").resize((1024, 1024), Image.LANCZOS)

    # Logo normal optimisé (512px, bien plus léger que l'original 577 Ko)
    normal = base.resize((512, 512), Image.LANCZOS)
    normal.save(os.path.join(IMG_DIR, "logo_afrique_business.jpg"), quality=88, optimize=True)

    # Logo Noël 1024 + version app 512
    christmas = base.convert("RGBA")
    christmas.alpha_composite(draw_hat(1024))
    christmas_rgb = christmas.convert("RGB")
    christmas_rgb.save(os.path.join(IMG_DIR, "logo_afrique_business_noel.jpg"),
                       quality=90, optimize=True)
    christmas_rgb.resize((512, 512), Image.LANCZOS).save(
        os.path.join(IMG_DIR, "logo_afrique_business_noel_512.jpg"), quality=88, optimize=True)

    # Icônes PWA / Apple / favicon (version Noël, fond noir du logo)
    def icon(img, size, pad_ratio=0.0):
        canvas = Image.new("RGB", (size, size), (0, 0, 0))
        inner = int(size * (1 - 2 * pad_ratio))
        canvas.paste(img.resize((inner, inner), Image.LANCZOS),
                     ((size - inner) // 2, (size - inner) // 2))
        return canvas

    icon(christmas_rgb, 512).save(os.path.join(PUBLIC, "pwa-512x512.png"), optimize=True)
    icon(christmas_rgb, 192).save(os.path.join(PUBLIC, "pwa-192x192.png"), optimize=True)
    # Maskable : zone de sécurité ~20% de marge
    icon(christmas_rgb, 512, pad_ratio=0.10).save(
        os.path.join(PUBLIC, "pwa-maskable-512x512.png"), optimize=True)
    icon(christmas_rgb, 180).save(os.path.join(PUBLIC, "apple-touch-icon.png"), optimize=True)
    icon(christmas_rgb, 64).save(os.path.join(PUBLIC, "favicon-64.png"), optimize=True)

    for f in ["src/assets/images/logo_afrique_business.jpg",
              "src/assets/images/logo_afrique_business_noel.jpg",
              "src/assets/images/logo_afrique_business_noel_512.jpg",
              "public/pwa-512x512.png", "public/pwa-192x192.png",
              "public/pwa-maskable-512x512.png", "public/apple-touch-icon.png",
              "public/favicon-64.png"]:
        p = os.path.join(ROOT, f)
        print(f, os.path.getsize(p) // 1024, "Ko")


if __name__ == "__main__":
    main()
