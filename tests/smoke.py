#!/usr/bin/env python3
"""冒烟测试（纯标准库）：引用完整性、脚本顺序、JS 语法与体积预算。

用法：python3 tests/smoke.py
全部通过时退出码为 0，任一项失败为 1。
"""

import base64
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
失败 = []


def 检查(条件, 说明):
    print(("通过" if 条件 else "失败") + "：" + 说明)
    if not 条件:
        失败.append(说明)


def webp_高度(数据):
    """从 WebP 头解析高度；无法解析时返回 None。"""
    if len(数据) < 30 or 数据[:4] != b"RIFF" or 数据[8:12] != b"WEBP":
        return None
    类型 = 数据[12:16]
    if 类型 == b"VP8X":
        return 1 + int.from_bytes(数据[27:30], "little")
    if 类型 == b"VP8L":
        位 = int.from_bytes(数据[21:25], "little")
        return ((位 >> 14) & 0x3FFF) + 1
    if 类型 == b"VP8 ":
        return int.from_bytes(数据[28:30], "little") & 0x3FFF
    return None


def main():
    v4 = (ROOT / "v4.html").read_text(encoding="utf-8")
    index = (ROOT / "index.html").read_text(encoding="utf-8")

    # 1. v4.html 引用的本地脚本都存在、都带 defer、顺序关键点正确
    脚本 = re.findall(r'<script([^>]*)src="([^"]+)"', v4)
    本地 = [(属性, 地址.split("?")[0]) for 属性, 地址 in 脚本
            if not 地址.startswith(("http://", "https://", "data:"))]
    检查(len(本地) >= 20, f"v4.html 本地脚本数量 {len(本地)} >= 20")
    for 属性, 路径 in 本地:
        检查((ROOT / 路径).is_file(), f"脚本存在：{路径}")
        检查("defer" in 属性, f"脚本带 defer：{路径}")
    顺序 = [路径 for _, 路径 in 本地]
    检查(顺序[0] == "vendor/three.min.js", "Three.js 第一个加载")
    检查(顺序[-1] == "src/core/Boot.js", "引导脚本最后一个加载")
    检查(顺序.index("src/buildings/BossArt.js") < 顺序.index("src/world/Forest.js"),
         "立绘数据在森林模块之前加载")
    检查("data:application/javascript;base64" not in v4,
         "v4.html 不再内嵌 base64 脚本")

    # 2. 入口页的描述、分享标签与图标
    for 标记, 说明 in [
        ('name="description"', "index.html 有 meta description"),
        ('property="og:title"', "index.html 有 Open Graph 标题"),
        ('rel="icon" href="data:image/svg+xml', "index.html 有 SVG 图标"),
    ]:
        检查(标记 in index, 说明)

    # 3. 立绘：17 个键齐全、是合法 WebP、高度不超 512
    boss = (ROOT / "src/buildings/BossArt.js").read_text(encoding="utf-8")
    立绘 = re.findall(r"(\w+):\s*'data:image/webp;base64,([^']+)'", boss)
    检查(len(立绘) == 17, f"立绘数量 {len(立绘)} == 17")
    for 键名, 编码 in 立绘:
        try:
            数据 = base64.b64decode(编码, validate=True)
        except Exception:
            检查(False, f"立绘 {键名} base64 合法")
            continue
        高度 = webp_高度(数据)
        检查(高度 is not None and 高度 <= 512,
             f"立绘 {键名} 是 WebP 且高度 {高度} <= 512")

    # 4. 体积预算（字节），防止首屏悄悄膨胀
    预算 = {
        "v4.html": 64 * 1024,
        "index.html": 8 * 1024,
        "vendor/three.min.js": 900 * 1024,
        "src/buildings/BossArt.js": 1050 * 1024,
    }
    for 路径, 上限 in 预算.items():
        大小 = (ROOT / 路径).stat().st_size
        检查(大小 <= 上限, f"体积 {路径} {大小} <= {上限}")

    # 5. JS 语法检查（有 node 时）
    node = shutil.which("node")
    if node:
        文件 = sorted(ROOT.glob("src/**/*.js")) + [ROOT / "vendor/three.min.js"]
        for 路径 in 文件:
            结果 = subprocess.run([node, "--check", str(路径)],
                                  capture_output=True, text=True)
            检查(结果.returncode == 0,
                 f"语法正确：{路径.relative_to(ROOT)}")
    else:
        print("跳过：环境里没有 node，不做 JS 语法检查")

    print()
    if 失败:
        print(f"冒烟测试失败，共 {len(失败)} 项")
        return 1
    print("冒烟测试全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
