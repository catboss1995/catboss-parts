"""把「No Money, No Commission!」的分層圖切成動畫零件（需要 Pillow）。
做法和 Live2D 的素材準備一樣：每個會動的部位各自一張圖，被前面零件蓋住的地方先往內補畫。
用法：python scripts/nomoney-layers.py 圖層資料夾 舊版原圖.jpg
圖層資料夾放整張畫布大小（5245×3202）的透明 PNG，檔名是 .clip 裡的圖層編號。座標都是 1600×977。"""
import json, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, old = sys.argv[1], sys.argv[2]
W, H = 1600, 977
OUT = 'assets/art/nomoney-'
small = lambda im: im.convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')
load = lambda i: small(Image.open(f'{src}/{i}.png').convert('RGBA'))

def poly(pts, soft=0):
    m = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in pts], fill=255)
    m = m.resize((W, H), Image.BOX)
    return m.filter(ImageFilter.GaussianBlur(soft)) if soft else m

def spread(im):
    """把顏色補進透明的地方，越靠近邊界越像旁邊的顏色；回傳不透明圖"""
    pre = im.convert('RGBa'); mean = im.convert('RGBa').resize((1, 1), Image.BOX).convert('RGBA'); mean.putalpha(255)
    acc = mean.resize((W, H))
    for r in (120, 60, 30, 15, 7, 3):
        lv = pre.filter(ImageFilter.GaussianBlur(r)).convert('RGBA')
        lv.putalpha(lv.getchannel('A').point(lambda v: min(255, max(0, v - 4) * 9))); acc.alpha_composite(lv)
    acc.alpha_composite(im); return acc

def under(im, front, n):
    """零件往前方零件底下延伸 n 像素"""
    a = im.getchannel('A')
    grow = a.filter(ImageFilter.GaussianBlur(n / 2)).point(lambda v: min(255, max(0, v - 6) * 14))
    # 兩個零件相接的那一條邊補滿，不留半透明細線；其他外緣照前方零件的形狀
    seam = ImageChops.multiply(front.point(lambda v: min(255, v * 12)), a.filter(ImageFilter.MaxFilter(5)))
    out = spread(im); out.putalpha(ImageChops.lighter(a, ImageChops.multiply(grow, ImageChops.lighter(front, seam)))); return out

L = {'white': load(95), 'blue': load(91), 'bear': load(93), 'crow': load(84), 'front': load(81)}
text = small(Image.alpha_composite(Image.open(f'{src}/36.png').convert('RGBA'), Image.open(f'{src}/35.png').convert('RGBA')))
sg = Image.open(old).convert('L').crop((0, 1150, 141, 1221))  # 簽名在 .clip 裡是向量圖層，從舊版原圖取；只取 CatBoss
a = ImageChops.subtract(sg, sg.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(6))).point(lambda v: min(200, max(0, v - 10) * 4))
sign = Image.new('RGBA', sg.size, (222, 214, 220, 255)); sign.putalpha(a)
sign = sign.resize((round(141 * .8), round(71 * .8)), Image.LANCZOS); text.alpha_composite(sign, (0, H - sign.height)); L['text'] = text

def drop(layer, box, bad):
    """把 box 範圍內符合 bad(r, g, b) 的筆觸擦掉"""
    c = L[layer].crop(box); c.putdata([(r, g, b, 0) if a and bad(r, g, b) else (r, g, b, a) for r, g, b, a in c.get_flattened_data()])
    al = c.getchannel('A'); c.putalpha(ImageChops.darker(al, al.filter(ImageFilter.MinFilter(3)))); L[layer].paste(c, box[:2])
red = lambda r, g, b: r > 70 and r > g * 1.9 and r > b * 1.9
drop('white', (1290, 340, 1400, 520), red)                                             # 藍狼的紅髮
drop('white', (1165, 540, 1275, 650), lambda r, g, b: r > g + 14 and r > b + 10)        # 手旁邊的紅點
drop('white', (1284, 520, 1312, 642), lambda r, g, b: b > r - 4 or red(r, g, b))                        # 藍狼臉的邊
drop('bear', (1040, 440, 1230, 570), lambda r, g, b: r > g + 45 and b > g + 45)         # 紫色草稿線
drop('blue', (1300, 420, 1373, 512), lambda r, g, b: not red(r, g, b) and b < r + 14)   # 灰色筆觸
drop('blue', (1262, 500, 1300, 552), lambda r, g, b: not red(r, g, b) and b < r + 14)

ENVELOPE = [(959, 624), (975, 600), (1005, 580), (1040, 559), (1049, 557), (1110, 575), (1170, 591), (1215, 606), (1234, 618), (1222, 645), (1207, 680), (1184, 706), (1140, 695), (1100, 682), (1050, 662), (1005, 646), (960, 629)]
messy = ImageChops.multiply(poly([(985, 640), (1222, 640), (1222, 775), (985, 775)]), ImageChops.invert(poly(ENVELOPE)))  # 手指周圍的草稿筆觸
messy = ImageChops.lighter(messy, poly([(1207, 566), (1222, 578), (1275, 632), (1262, 636), (1216, 590)]))  # 拇指旁的細條
L['bear'].putalpha(ImageChops.multiply(L['bear'].getchannel('A'), ImageChops.invert(messy)))

ALL = [(-5, -5), (W + 5, -5), (W + 5, H + 5), (-5, H + 5)]
rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
# 嘴前面那塊衣領完稿沒有，拿掉並補上後面的陰影
tab = poly([(431, 390), (453, 358), (500, 372), (545, 427), (528, 421), (508, 413), (486, 406), (464, 399), (441, 391)], .6)
neck = Image.new('RGBA', (W, 1)); mix = lambda t: tuple(round(p + (q - p) * t) for p, q in zip((44, 41, 52), (17, 15, 18))) + (255,)
neck.putdata([mix(min(1, max(0, (x - 428) / 50))) for x in range(W)]); L['crow'].paste(neck.resize((W, H)), mask=tab)  # 脖子的灰漸進到陰影
chin = [(405, 335), (455, 345), (500, 360), (560, 372), (545, 383), (510, 381), (487, 379), (462, 370), (440, 365), (405, 362)]
skin = L['crow'].copy(); skin.putalpha(ImageChops.multiply(ImageChops.multiply(skin.getchannel('A'), poly(chin)), ImageChops.invert(tab.filter(ImageFilter.MaxFilter(7)))))
L['crow'].paste(spread(skin), mask=ImageChops.multiply(tab.filter(ImageFilter.MaxFilter(3)), poly(chin, 1)))  # 下喙的下緣

PARTS = [  # 由後往前：名稱、圖層、輪廓、柔邊、往前方零件底下延伸多少
    ('whiteBody', 'white', ALL, 0, 34),
    ('whiteHead', 'white', [(1345, -5), (1605, -5), (1605, 206), (1560, 216), (1500, 227), (1440, 242), (1420, 249), (1375, 249), (1355, 237), (1342, 224), (1326, 217), (1316, 190), (1340, 152), (1338, 118), (1312, 128), (1312, 108), (1341, 70)], 0, 20),
    ('blueHead', 'blue', [(1260, 200), (1605, 200), (1605, 700), (1580, 705), (1540, 718), (1512, 736), (1500, 725), (1470, 662), (1260, 660)], 0, 40),
    ('blueEar', 'blue', [(1378, 262), (1396, 262), (1414, 290), (1434, 345), (1446, 365), (1462, 392), (1455, 415), (1425, 420), (1402, 410), (1398, 380), (1386, 350), (1379, 300)], 5, 14),
    ('blueBangs', 'blue', [(1312, 414), (1340, 388), (1372, 372), (1391, 366), (1393, 400), (1396, 430), (1380, 440), (1370, 456), (1350, 487), (1340, 490), (1344, 456), (1322, 466), (1320, 420)], 0, 14),
    ('blueBody', 'blue', [(1160, 690), (1420, 690), (1460, 770), (1512, 735), (1540, 718), (1580, 705), (1605, 699), (1605, 985), (1000, 985), (1000, 690)], 0, 20),
    ('bearBody', 'bear', ALL, 0, 60),
    ('scarf', 'bear', [(862, 62), (885, 52), (912, 50), (938, 85), (944, 102), (935, 140), (922, 180), (915, 215), (912, 250), (909, 280), (893, 276), (868, 260), (848, 246), (830, 230), (811, 210), (822, 190), (835, 150), (850, 105), (856, 80)], 1.5, 10),
    ('card1', 'bear', [(972, 192), (1010, 193), (1050, 203), (1086, 211), (1078, 240), (1068, 280), (1058, 312), (1030, 318), (1003, 332), (1000, 290), (995, 240)], 0, 34),
    ('card2', 'bear', [(1086, 211), (1130, 221), (1173, 248), (1150, 280), (1125, 310), (1118, 331), (1090, 325), (1058, 312), (1068, 280), (1078, 240)], 0, 34),
    ('card3', 'bear', [(1174, 250), (1195, 284), (1215, 318), (1208, 337), (1165, 362), (1140, 352), (1118, 331), (1125, 310), (1150, 280)], 0, 34),
    ('bearHand', 'bear', [(997, 335), (1010, 325), (1030, 317), (1050, 315), (1085, 322), (1118, 334), (1150, 352), (1172, 357), (1174, 368), (1152, 379), (1120, 373), (1112, 376), (1123, 400), (1123, 425), (1108, 450), (1085, 474), (1065, 469), (1050, 451), (1020, 453), (979, 465), (979, 440), (985, 400), (990, 365)], 0, 20),
    ('giveHand', 'bear', [(1072, 570), (1095, 553), (1130, 542), (1165, 539), (1201, 552), (1216, 584), (1262, 640), (1262, 652), (1235, 647), (1180, 702), (1192, 722), (1165, 742), (1118, 758), (1095, 750), (1075, 720), (1060, 710), (1033, 706), (1028, 692), (1008, 676), (1003, 648), (1040, 600)], 0, 70),
    ('envelope', 'bear', ENVELOPE, 0, 10),
    ('cardOld', 'white', [(1186, 415), (1225, 425), (1290, 465), (1300, 540), (1262, 548), (1190, 525), (1160, 490)], 0, 0),  # 卡片外圍的黑色筆觸，不用
    ('card', 'white', [(1196, 429), (1278, 474), (1256, 533), (1170, 487)], 0, 0),
    ('paw', 'white', [(1240, 455), (1272, 436), (1285, 425), (1300, 417), (1318, 420), (1326, 440), (1325, 465), (1340, 470), (1376, 458), (1368, 504), (1310, 514), (1290, 520), (1286, 535), (1275, 546), (1258, 536), (1254, 524), (1265, 510), (1250, 509), (1236, 499), (1245, 488), (1274, 474), (1262, 462)], 0, 14),
    ('halo', 'crow', rect(100, -5, 720, 447), 0, 60),
    ('hairBack', 'crow', [(163, 244), (200, 237), (230, 224), (244, 212), (260, 211), (310, 207), (355, 198), (367, 205), (367, 215), (350, 232), (320, 252), (305, 270), (300, 300), (305, 340), (130, 342), (132, 330), (150, 300), (119, 307), (120, 300), (160, 270), (200, 259), (200, 254), (163, 250)], 0, 30),
    ('coinTop', 'crow', [(175, 45), (184, 32), (200, 28), (220, 32), (234, 44), (233, 68), (222, 75), (232, 90), (250, 104), (262, 106), (292, 97), (292, 112), (245, 113), (220, 94), (208, 75), (190, 69), (177, 60)], 0, 14),
    ('pomLeft', 'crow', [(66, 105), (100, 95), (133, 95), (150, 120), (190, 136), (206, 134), (213, 147), (190, 159), (176, 163), (158, 180), (130, 170), (88, 160), (76, 135)], 0, 50),
    ('coinLeft', 'crow', [(130, 96), (145, 82), (165, 77), (190, 81), (203, 92), (207, 105), (206, 114), (242, 113), (270, 109), (302, 97), (302, 124), (240, 135), (206, 139), (185, 138), (160, 134), (140, 123), (130, 110)], 0, 14),
    ('pomRight', 'crow', [(620, 60), (640, 65), (660, 77), (676, 89), (680, 98), (662, 109), (646, 121), (631, 140), (618, 126), (595, 119), (572, 105), (600, 94)], 0, 40),
    ('coinRight', 'crow', [(566, 64), (580, 53), (600, 50), (620, 55), (630, 68), (629, 84), (615, 96), (602, 99), (596, 107), (555, 109), (545, 98), (575, 92), (567, 80)], 0, 14),
    ('old', 'crow', [(446, 322), (470, 318), (500, 336), (560, 368), (552, 372), (500, 357.5), (455, 341.5), (446, 336)], 0, 0),  # 原本畫好的嘴裡，改用下面分開的口腔和舌頭
    ('jaw', 'crow', [(405, 330), (440, 338), (455, 343), (480, 352), (500, 358), (520, 362), (540, 366), (553, 370), (568, 375), (586, 379), (565, 383), (530, 382), (487, 380), (462, 370), (440, 365), (405, 362)], 0, 34),
    ('head', 'crow', [(316, -5), (527, -5), (546, 60), (556, 90), (585, 118), (613, 134), (629, 165), (650, 200), (655, 300), (648, 330), (630, 360), (627, 401), (612, 397), (598, 384), (585, 379), (568, 374), (548, 367), (530, 360), (518, 353), (505, 345), (494, 338), (487, 336), (480, 338), (474, 341), (468, 331), (465, 325), (456, 325), (450, 332), (448, 339), (438, 341), (430, 350), (424, 364), (405, 364), (405, 395), (330, 395), (326, 345), (303, 337), (297, 300), (304, 270), (318, 250), (340, 238), (352, 228), (364, 212), (355, 200), (310, 207), (257, 212), (242, 206), (243, 190), (261, 180), (260, 138), (285, 125), (287, 105), (299, 75), (317, 45)], 0, 40),
    ('armFar', 'crow', [(560, 440), (600, 440), (668, 461), (700, 465), (725, 469), (750, 476), (768, 486), (782, 500), (801, 517), (821, 540), (843, 572), (848, 600), (853, 620), (857, 639), (885, 639), (905, 647), (920, 657), (937, 674), (920, 671), (905, 672), (893, 680), (880, 689), (858, 692), (848, 700), (800, 675), (785, 660), (783, 655), (755, 645), (738, 626), (726, 612), (722, 601), (712, 603), (690, 598), (656, 585), (640, 576), (560, 560)], 0, 40),
    ('armNear', 'crow', [(470, 600), (600, 597), (660, 607), (690, 613), (700, 609), (716, 612), (731, 616), (736, 628), (746, 641), (770, 647), (784, 656), (800, 670), (850, 700), (870, 690), (890, 692), (915, 705), (950, 714), (970, 730), (958, 742), (925, 746), (912, 763), (895, 769), (850, 769), (800, 758), (770, 746), (738, 731), (730, 735), (700, 734), (660, 729), (620, 713), (600, 704), (560, 691), (490, 676), (470, 650)], 0, 40),
    ('crowBody', 'crow', [(-5, 470), (55, 395), (85, 368), (100, 358), (138, 337), (170, 325), (200, 316), (240, 310), (280, 310), (303, 321), (303, 338), (326, 345), (332, 325), (360, 329), (402, 342), (408, 350), (407, 376), (404, 381), (440, 389), (464, 398), (486, 405), (508, 412), (529, 420), (560, 433), (585, 435), (600, 444), (630, 443), (660, 456), (664, 462), (655, 480), (640, 505), (620, 528), (600, 550), (588, 565), (602, 567), (616, 572), (630, 585), (632, 597), (600, 598), (560, 606), (520, 628), (497, 650), (494, 673), (470, 664), (440, 680), (405, 700), (370, 716), (330, 723), (290, 716), (270, 724), (212, 752), (210, 790), (240, 800), (300, 805), (400, 815), (700, 985), (-5, 985)], 0, 30),
    ('braid', 'crow', [(300, 337), (314, 337), (323, 345), (322, 356), (314, 375), (309, 414), (279, 406), (280, 380), (292, 352)], 0, 0),
    ('table', 'front', [(150, 690), (1035, 690), (1035, 985), (150, 985)], 0, 0),
    ('sign', 'text', ALL, 0, 0),
    ('word1', 'text', rect(120, 780, 343, 985), 0, 0),
    ('word2', 'text', rect(343, 780, 838, 985), 0, 0),
    ('word3', 'text', rect(838, 780, 1036, 985), 0, 0),
    ('word4', 'text', rect(1036, 780, 1540, 985), 0, 0),
]

# 只往指定零件底下延伸的：{零件: (其他零件底下延伸多少, {前方零件: 多少})}
ONLY = {
    'armFar': (10, {'crowBody': 40}), 'armNear': (10, {'crowBody': 40}),
    'blueHead': (0, {'blueBody': 40, 'blueEar': 40, 'blueBangs': 24}), 'blueBangs': (0, {}),
    'bearBody': (12, {'scarf': 60, 'card1': 60, 'card2': 60, 'card3': 60, 'bearHand': 60, 'giveHand': 8}),
    'jaw': (0, {'head': 34}), 'paw': (0, {}), 'giveHand': (0, {}),
}

# 1. 切件：前面的零件先拿，剩下的筆觸併回背景
taken = {k: Image.new('L', (W, H)) for k in L}
cut = {}
for name, layer, pts, soft, _ in reversed(PARTS):
    shape = poly(pts, soft)
    if name.startswith('pom'): shape = shape.filter(ImageFilter.MaxFilter(17))  # 毛球邊緣的碎毛一起帶走
    m = ImageChops.multiply(shape, ImageChops.invert(taken[layer]))
    taken[layer] = ImageChops.lighter(taken[layer], shape)
    im = L[layer].copy(); im.putalpha(ImageChops.multiply(im.getchannel('A'), m)); cut[name] = im
dark = cut['halo'].convert('RGB').convert('L').point(lambda v: 255 if v < 46 else 0).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
cut['halo'].putalpha(ImageChops.multiply(cut['halo'].getchannel('A'), dark))  # 頭後面只留黑色陰影，去掉飾品邊緣的碎筆觸
bg = load(82)
for k in ('blue', 'crow', 'front'):
    im = L[k].copy(); im.putalpha(ImageChops.multiply(im.getchannel('A'), ImageChops.invert(taken[k]))); bg.alpha_composite(im)
zone = poly([(478, 672), (560, 640), (640, 570), (850, 575), (1010, 600), (1030, 700), (930, 790), (800, 790), (640, 735)])  # 手底下的桌面：沒畫到的地方照四周桌布的顏色補
base = Image.new('RGBA', (W, H)); base.paste((40, 86, 48, 255), mask=zone); base.alpha_composite(bg)
hole = Image.new('L', (W, H)); hole.putdata([255 if z and (abs(r - 40) + abs(g - 86) + abs(b - 48) < 16 or g < r + 12 or g < 62) else 0 for (r, g, b, _), z in zip(base.get_flattened_data(), zone.get_flattened_data())])
hole = ImageChops.multiply(hole.filter(ImageFilter.MaxFilter(13)), zone)
cloth = base.copy(); green = Image.new('L', (W, H)); green.putdata([255 if g > r + 12 and g > b + 12 and g > 66 else 0 for r, g, b, _ in base.get_flattened_data()])
cloth.putalpha(ImageChops.multiply(ImageChops.multiply(green, ImageChops.invert(hole)).filter(ImageFilter.MinFilter(3)), poly([(440, 660), (640, 560), (1060, 590), (1060, 720), (930, 850), (700, 830), (440, 740)])))
cloth = spread(cloth); smooth = cloth.filter(ImageFilter.GaussianBlur(14))
grain = Image.effect_noise((W, H), 70).filter(ImageFilter.GaussianBlur(.8)); smooth = Image.blend(smooth, Image.merge('RGBA', [grain] * 3 + [Image.new('L', (W, H), 255)]), .07)
base.paste(smooth, mask=hole.filter(ImageFilter.GaussianBlur(4)))
box = (1230, 470, 1330, 680); c = base.crop(box); c.putdata([(r, g, b, 0 if b > r - 4 or red(r, g, b) else a) for r, g, b, a in c.get_flattened_data()])  # 藍狼臉旁沾到的筆觸
c.putalpha(c.getchannel('A').filter(ImageFilter.MinFilter(7))); base.paste(c, box[:2])
spread(base).convert('RGB').save(OUT + 'bg.webp', quality=82, method=6)

# 2. 嘴裡：口腔與舌頭（跟著下喙動，上半部藏在上喙後面）
def paint(pts, top, bottom, y0, y1, soft):
    g = Image.new('RGBA', (1, H)); mix = lambda t: tuple(round(p + (q - p) * t) for p, q in zip(top, bottom)) + (255,)
    g.putdata([mix(min(1, max(0, (y - y0) / (y1 - y0)))) for y in range(H)]); g = g.resize((W, H))
    grain = Image.effect_noise((W, H), 26).convert('L'); g = Image.blend(g, Image.merge('RGBA', [grain, grain, grain, Image.new('L', (W, H), 255)]), .07)
    g.putalpha(poly(pts, soft)); return g
cut['mouth'] = paint([(425, 330), (438, 300), (478, 288), (525, 306), (566, 340), (590, 376), (584, 383), (553, 374), (500, 360), (455, 345)], (30, 12, 50), (92, 38, 142), 300, 356, 1)
dim = Image.new('L', (W, 1)); dim.putdata([max(0, min(255, int((x - 490) / 75 * 255))) for x in range(W)])  # 往喙尖漸暗
cut['mouth'] = Image.composite(paint(ALL, (15, 10, 22), (24, 15, 34), 300, 380, 0), cut['mouth'], dim.resize((W, H))); cut['mouth'].putalpha(poly([(425, 330), (438, 300), (478, 288), (525, 306), (566, 340), (590, 376), (584, 383), (553, 374), (500, 360), (455, 345)], .8))
cut['tongue'] = paint([(452, 350), (460, 340), (474, 335), (492, 337), (512, 345), (532, 356), (547, 367), (530, 369), (500, 364), (474, 358)], (196, 146, 226), (128, 74, 170), 335, 366, .7)
cut['tongue'].alpha_composite(paint([(466, 345), (490, 345), (525, 359), (522, 361), (490, 350), (468, 349)], (120, 66, 160), (120, 66, 160), 0, 1, .8))  # 舌溝

# 上喙邊緣沾到的亮紫色擦掉
edge = poly([(444, 320), (470, 316), (480, 330), (500, 332), (560, 362), (592, 374), (592, 390), (550, 376), (500, 350), (474, 350), (444, 344)])
hot = cut['head'].convert('RGB').convert('L').point(lambda v: 255 if v > 62 else 0).filter(ImageFilter.MaxFilter(3))
cut['head'].putalpha(ImageChops.multiply(cut['head'].getchannel('A'), ImageChops.invert(ImageChops.multiply(edge, hot))))

core = cut['jaw'].copy(); a = core.getchannel('A'); core.putalpha(ImageChops.darker(a, a.filter(ImageFilter.MinFilter(5))))  # 下喙邊緣沾到衣服的粉紅：用內側顏色蓋掉
low = Image.new('L', (W, H)); ImageDraw.Draw(low).polygon([(400, 362), (440, 360), (490, 374), (560, 379), (600, 376), (600, 395), (400, 395)], fill=255)
edge = spread(core); edge.putalpha(a); cut['jaw'].paste(edge, mask=low)

# 信用卡：整張補完，右半邊原本被手指蓋住
quad = [(1196, 430), (1277, 474), (1255, 531), (1171, 487)]
at = lambda u, v: tuple((1 - v) * ((1 - u) * quad[0][k] + u * quad[1][k]) + v * ((1 - u) * quad[3][k] + u * quad[2][k]) for k in (0, 1))
full = Image.new('RGBA', (W * 4, H * 4)); d = ImageDraw.Draw(full); q4 = lambda pts: [(x * 4, y * 4) for x, y in pts]
d.polygon(q4(quad), fill=(12, 12, 16, 255)); d.polygon(q4([at(.025, .04), at(.975, .04), at(.975, .95), at(.025, .95)]), fill=(47, 86, 134, 255))
d.polygon(q4([at(.025, .66), at(.975, .66), at(.975, .82), at(.025, .82)]), fill=(41, 58, 78, 255))
d.line(q4([at(.03, .62), at(.04, .06), at(.965, .06), at(.965, .62)]), fill=(160, 188, 228, 255), width=7, joint='curve')
full = full.resize((W, H), Image.LANCZOS)
left = Image.new('L', (W, H)); ImageDraw.Draw(left).polygon([(1160, 415), (1262, 460), (1236, 499), (1250, 512), (1238, 540), (1160, 500)], fill=255)
keep = cut['card'].copy(); keep.putalpha(ImageChops.multiply(keep.getchannel('A'), left.filter(ImageFilter.GaussianBlur(1.5)))); full.alpha_composite(keep); cut['card'] = full
c = cut['paw'].crop((1230, 410, 1300, 550)); c.putdata([(r, g, b, 0 if b > r + 18 or max(r, g, b) < 34 else a) for r, g, b, a in c.get_flattened_data()]); cut['paw'].paste(c, (1230, 410))

# 遞紅包的手：.clip 裡紅包底下沒畫完，用舊版完稿上同一隻畫完整的手
shape = poly([(1165.5, 540.2), (1127.9, 549.1), (1104.4, 568.4), (1080.9, 590.5), (1063.1, 604.6), (1047.1, 625.2), (1034.0, 644.0), (1018.9, 658.1), (1015.2, 668.5), (1020.8, 676.0), (1034.0, 675.0), (1051.8, 668.9), (1041.0, 684.4), (1034.0, 700.9), (1036.8, 712.6), (1047.1, 716.4), (1062.1, 713.1), (1085.6, 698.5), (1106.8, 682.1), (1122.7, 669.4), (1120.4, 684.4), (1111.5, 705.6), (1106.8, 722.0), (1108.7, 739.9), (1117.6, 748.3), (1127.9, 743.6), (1139.7, 726.7), (1148.1, 707.9), (1157.5, 686.8), (1169.3, 665.6), (1183.4, 644.5), (1197.9, 629.5), (1212.5, 637.4), (1228.9, 646.4), (1243.0, 647.3), (1252.9, 639.8), (1254.8, 632.3), (1246.8, 624.3), (1230.3, 611.6), (1211.5, 595.2), (1195.1, 576.4), (1185.7, 559.9), (1190.4, 545.8)]).filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: max(0, min(255, (v - 128) * 3)))
hand = Image.open(old).convert('RGB').resize((W, H), Image.LANCZOS).convert('RGBA'); env = cut['envelope'].getchannel('A')
hand.paste((40, 20, 18, 255), mask=ImageChops.offset(env, 1, 7).filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * .5)))  # 紅包落在手上的影子
hand.putalpha(shape)
cast = Image.new('RGBA', (W, H), (10, 26, 14, 255)); cast.putalpha(ImageChops.multiply(ImageChops.offset(ImageChops.lighter(shape, env), 3, 11).filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * .45)), poly([(900, 640), (1240, 660), (1240, 800), (900, 800)], 8)))
cast.alpha_composite(hand); cut['giveHand'] = cast

# 手在桌面上的影子：手的形狀壓低、暈開，只落在桌面
sil = ImageChops.lighter(cut['armNear'].getchannel('A'), ImageChops.multiply(cut['armFar'].getchannel('A'), poly([(700, 560), (960, 560), (960, 720), (700, 720)], 14)))
soft = ImageChops.lighter(sil.filter(ImageFilter.GaussianBlur(20)), sil.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * .7)))
shade = Image.new('RGBA', (W, H), (8, 26, 14, 255)); shade.putalpha(ImageChops.multiply(soft, poly([(500, 650), (640, 612), (850, 600), (1010, 640), (1010, 770), (800, 840), (470, 770)], 14)))

# 3. 補畫被蓋住的地方
front = Image.new('L', (W, H)); final = {}
for name, *_, n in reversed(PARTS):
    im = cut[name]
    if name in ONLY: n = ONLY[name][0]
    out = under(im, front, n) if n else im
    if ONLY.get(name, (0, {}))[1]:
        for k, m in ONLY[name][1].items(): out.alpha_composite(under(im, cut[k].getchannel('A'), m))
    final[name] = out
    front = ImageChops.lighter(front, im.getchannel('A'))
# 藍狼臉往旁邊動時會露出的白狼衣服，整塊補滿
fill = spread(cut['whiteBody']); fill.putalpha(ImageChops.lighter(final['whiteBody'].getchannel('A'), poly([(1262, 505), (1345, 500), (1345, 655), (1300, 655), (1285, 600)], 2))); final['whiteBody'] = fill
fill = fill.copy(); fill.putalpha(ImageChops.lighter(fill.getchannel('A'), poly([(1170, 545), (1262, 540), (1290, 620), (1262, 640), (1215, 632), (1180, 600)], 3))); final['whiteBody'] = fill  # 遞紅包的手移開時露出的衣服
# 下喙的補色只留在嘴角後面
final['jaw'].putalpha(ImageChops.multiply(final['jaw'].getchannel('A'), poly([(380, 300), (430, 326), (446, 339), (500, 356), (553, 369), (592, 377), (592, 386), (480, 384), (440, 367), (380, 366)], .6)))
order = [p[0] for p in PARTS]; i = order.index('jaw')
order[i - 1:i + 1] = ['mouth', 'tongue', 'jaw']; order.remove('cardOld'); order.insert(order.index('armFar'), 'shade'); final['shade'] = shade; final['mouth'], final['tongue'] = cut['mouth'], cut['tongue']

# 4. 裝進一張貼圖
crops = {}
for name in order:
    x0, y0, x1, y1 = final[name].getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox()
    crops[name] = (max(0, x0 - 1), max(0, y0 - 1), min(W, x1 + 1), min(H, y1 + 1))
AW, PAD, pos, x, y, row = 2048, 6, {}, 0, 0, 0
for name in sorted(order, key=lambda n: crops[n][1] - crops[n][3]):
    x0, y0, x1, y1 = crops[name]; w, h = x1 - x0 + PAD, y1 - y0 + PAD
    if x + w > AW: x, y, row = 0, y + row, 0
    pos[name] = (x, y); x += w; row = max(row, h)
AH = y + row
atlas = Image.new('RGBA', (AW, AH))
for name in order: atlas.paste(final[name].crop(crops[name]), pos[name])
atlas.save(OUT + 'parts.webp', quality=86, method=6)
json.dump({'size': [AW, AH], 'parts': [[n, *crops[n], *pos[n]] for n in order]}, open(OUT + 'parts.json', 'w'), separators=(',', ':'))
print('atlas', AW, AH, len(order))
flat = Image.open(OUT + 'bg.webp').convert('RGBA')
for n in order:
    if n == 'shade': final[n].putalpha(final[n].getchannel('A').point(lambda v: int(v * .6)))
    flat.alpha_composite(final[n])
flat.convert('RGB').save('assets/art/no-money.webp', quality=84, method=6)  # 靜態備用圖
