"""把「No Money, No Commission!」的分層圖轉成網頁動畫用的檔案（需要 Pillow）。
用法：python scripts/nomoney-layers.py 圖層資料夾 舊版原圖.jpg
圖層資料夾放整張畫布大小（5245×3202）的透明 PNG，檔名是 .clip 裡的圖層編號，見 LAYERS。"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, old = sys.argv[1], sys.argv[2]
CW, CH, W, H, TW, TH = 5245, 3202, 1600, 977, 400, 244
K = CW / W
OUT = 'assets/art/nomoney-'
load = lambda i: Image.open(f'{src}/{i}.png').convert('RGBA')
small = lambda im: im.convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')
def poly(size, pts, blur, k=1):
    m = Image.new('L', size); ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in pts], fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur))

# 背景被人物擋住的洞：由粗到細往內補色
bg = Image.new('RGBA', (W, H))
bg.paste((40, 86, 48, 255), mask=poly((W, H), [(520, 560), (840, 588), (1020, 612), (1010, 700), (900, 790), (440, 690)], 3))  # 手底下的桌面
bg.alpha_composite(small(load(82))); bg = bg.convert('RGBa')
levels = [bg]
while min(levels[-1].size) > 2:
    levels.append(levels[-1].resize((max(1, levels[-1].width // 2), max(1, levels[-1].height // 2)), Image.BOX))
acc = levels[-1].convert('RGBA')
for lv in reversed(levels[:-1]):
    base = acc.resize(lv.size, Image.BICUBIC); base.putalpha(255); base.alpha_composite(lv.convert('RGBA')); acc = base
acc.convert('RGB').save(OUT + 'bg.webp', quality=82, method=6)
done = [acc]

LAYERS = {'blue': 91, 'white': 95, 'bear': 93, 'crow': 84, 'front': 81}
for name, i in LAYERS.items():
    im = small(load(i)); im.save(OUT + name + '.webp', quality=84, method=6); done.append(im)

# 下喙：沿嘴線切下來，左邊漸淡接回臉頰（座標是 5245×3202 畫布）
jaw = load(84)
pts = [(1430, 1100), (1520, 1130), (1600, 1155), (1700, 1182), (1800, 1208), (1900, 1248), (1916, 1254), (1840, 1256), (1740, 1250), (1665, 1240), (1640, 1214), (1600, 1196), (1500, 1190), (1420, 1194), (1360, 1186), (1320, 1160), (1355, 1112)]
m = poly((CW, CH), pts, 2)
fade = Image.new('L', (CW, 1)); fade.putdata([max(0, min(255, int((x - 1335) / 110 * 255))) for x in range(CW)])
jaw.putalpha(ImageChops.multiply(ImageChops.multiply(jaw.getchannel('A'), m), fade.resize((CW, CH))))
small(jaw).save(OUT + 'jaw.webp', quality=90, method=6)

# 手寫字 + 簽名（簽名在 .clip 裡是向量圖層，從舊版原圖取亮度當透明度）
text = load(36); text.alpha_composite(load(35)); text = small(text)
sg = Image.open(old).convert('L').crop((0, 1150, 141, 1221))  # 只取 CatBoss，不含年份
a = ImageChops.subtract(sg, sg.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(6))).point(lambda v: min(200, max(0, v - 10) * 4))
sign = Image.new('RGBA', sg.size, (222, 214, 220, 255)); sign.putalpha(a)
sign = sign.resize((round(141 * .8), round(71 * .8)), Image.LANCZOS)
text.alpha_composite(sign, (0, H - sign.height))
text.save(OUT + 'text.webp', quality=88, method=6); done.append(text)

flat = Image.new('RGBA', (W, H))
for im in done: flat.alpha_composite(im)
flat.convert('RGB').save('assets/art/no-money.webp', quality=84, method=6)  # 靜態備用圖

PARTS = [  # (多邊形, 柔邊)，1600×977 座標，順序要和 assets/nomoney.js 的 PARTS 相同
    ([(40, -40), (700, -40), (700, 160), (660, 200), (660, 405), (560, 405), (450, 372), (400, 338), (335, 345), (270, 318), (110, 330), (40, 180)], 11),  # 0 頭
    ([(650, 480), (790, 460), (870, 560), (990, 690), (990, 800), (700, 770), (620, 740), (600, 620)], 30),  # 1 雙手
    ([(55, 15), (235, 15), (240, 100), (215, 185), (55, 185)], 9),  # 2 左邊銅錢毛球
    ([(562, 40), (690, 40), (690, 145), (575, 115)], 7),  # 3 右邊銅錢毛球
    ([(278, 338), (326, 338), (326, 425), (268, 425)], 6),  # 4 辮子
    ([(975, 185), (1225, 195), (1235, 335), (1165, 385), (1115, 480), (980, 455), (980, 330)], 10),  # 5 手牌
    ([(930, 540), (1255, 540), (1255, 790), (1010, 790), (930, 640)], 12),  # 6 紅包
    ([(1150, 410), (1345, 410), (1345, 545), (1290, 575), (1150, 545)], 12),  # 7 信用卡
    ([(1270, 200), (1640, 200), (1640, 690), (1480, 700), (1270, 670)], 24),  # 8 藍狼的頭
    ([(120, 780), (343, 780), (343, 990), (120, 990)], 3),  # 9 No
    ([(343, 780), (838, 780), (838, 990), (343, 990)], 3),  # 10 Money,
    ([(838, 780), (1036, 780), (1036, 990), (838, 990)], 3),  # 11 No
    ([(1036, 780), (1540, 780), (1540, 990), (1036, 990)], 3),  # 12 Commission!
]
atlas = Image.new('L', (TW * 4, TH * 4))
for i, (p, blur) in enumerate(PARTS):
    atlas.paste(poly((W, H), p, blur).resize((TW, TH), Image.LANCZOS), ((i % 4) * TW, (i // 4) * TH))
atlas.save(OUT + 'mask.webp', quality=85, method=6)
