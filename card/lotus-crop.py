# Crops the car views out of YOUR OWN Lotus app screenshots (Controls, Car status, Battery level, Climate)
# and smears out the overlaid texts, giving the four pictures the card uses. The crop boxes fit a
# 2156 px wide screenshot (Honor Magic V2, unfolded); adjust them for your phone.
# The app's renders belong to Lotus, which is why this repository ships no car pictures.
# Decupează vederile mașinii din capturile aplicației Lotus și șterge textele suprapuse.
# Utilizare: python -I lotus-crop.py <dosar-capturi> <dosar-iesire>
import sys, os
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
K = 2156 / 900.0  # coordonatele de mai jos sunt luate de pe varianta mică (900 px lățime)


def box(b):
    return tuple(int(round(v * K)) for v in b)


def smear(img, b, mode='h'):
    """Umple dreptunghiul b interpolând între marginile lui (orizontal sau vertical)."""
    x0, y0, x1, y1 = box(b)
    px = img.load()
    W, H = img.size
    x0, x1 = max(1, x0), min(W - 2, x1)
    y0, y1 = max(1, y0), min(H - 2, y1)
    if mode == 'h':
        for y in range(y0, y1):
            a, c = px[x0 - 1, y], px[x1 + 1, y]
            for x in range(x0, x1 + 1):
                t = (x - x0 + 1) / (x1 - x0 + 2)
                px[x, y] = tuple(int(a[i] * (1 - t) + c[i] * t) for i in range(3))
    elif mode == 'r':  # copiază doar marginea din dreapta
        for y in range(y0, y1):
            c = px[x1 + 1, y]
            for x in range(x0, x1 + 1):
                px[x, y] = c
    else:
        for x in range(x0, x1):
            a, c = px[x, y0 - 1], px[x, y1 + 1]
            for y in range(y0, y1 + 1):
                t = (y - y0 + 1) / (y1 - y0 + 2)
                px[x, y] = tuple(int(a[i] * (1 - t) + c[i] * t) for i in range(3))
    # netezește ușor zona
    reg = img.crop((x0 - 2, y0 - 2, x1 + 3, y1 + 3)).filter(ImageFilter.GaussianBlur(2))
    img.paste(reg, (x0 - 2, y0 - 2))


def save(img, b, name, w, q=86):
    c = img.crop(box(b))
    h = int(c.height * w / c.width)
    c = c.resize((w, h), Image.LANCZOS)
    c.save(os.path.join(out, name), quality=q, optimize=True)
    print(name, c.size, os.path.getsize(os.path.join(out, name)))


# 1. vederea principală (trei sferturi)
im = Image.open(os.path.join(src, '01-start.png')).convert('RGB')
smear(im, (14, 136, 192, 160), 'r')          # „Updated on …”
smear(im, (14, 86, 170, 126), 'r')           # numarul de inmatriculare
smear(im, (716, 86, 884, 124), 'h')          # iconitele din dreapta
save(im, (0, 40, 900, 432), 'eletre-fata.jpg', 1400)

# 2. vederea de sus (starea mașinii)
im = Image.open(os.path.join(src, '02-car-status.png')).convert('RGB')
smear(im, (432, 555, 468, 600), 'v')         # lacătul de pe plafon
save(im, (285, 160, 620, 900), 'eletre-sus.jpg', 520)

# 3. vederea laterală (baterie)
im = Image.open(os.path.join(src, '03-baterie.png')).convert('RGB')
smear(im, (372, 122, 530, 192), 'h')         # „323 km”
save(im, (0, 194, 900, 437), 'eletre-lateral.jpg', 1400)

# 4. interiorul (climatizare)
im = Image.open(os.path.join(src, '04-climat.png')).convert('RGB')
for b in ((94, 122, 167, 195), (249, 122, 322, 195), (577, 122, 650, 195), (731, 122, 804, 195)):
    smear(im, b, 'h')
save(im, (0, 98, 900, 690), 'eletre-interior.jpg', 1100)
