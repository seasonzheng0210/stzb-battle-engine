#!/bin/bash
# 新两层口径下的一致性刷新（后台批处理）
# ① 击势归谁：把击势从菜刀拿走，看菜刀掉多少（法刀物理线的代价）
# ② 各体系单独重跑（体系报告页要用「各自最优解」，不是串行降级版）
set -u
cd /c/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/stzb-battle-sim
BOX="C:/Users/Administrator/Desktop/浮生丨赢麻了/_box3.json"
OUT="C:/Users/Administrator/Desktop/浮生丨赢麻了"

echo "=== [1/6] 菜刀 · 拿掉击势（对照实验）==="
npx tsx scripts/plan_caidao.mts "$BOX" 100 --top=6 --reserve=击势 --out="$OUT/_abl_caidao_nojishi.json" > "$OUT/_abl_caidao_nojishi.log" 2>&1
echo "exit=$?"

echo "=== [2/6] 肉步 单独 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=肉步 --top=6 --out="$OUT/_box3_肉步.json" > "$OUT/_sys_roubu.log" 2>&1
echo "exit=$?"

echo "=== [3/6] 魏智 单独 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=魏智 --top=6 --out="$OUT/_box3_魏智.json" > "$OUT/_sys_weizhi.log" 2>&1
echo "exit=$?"

echo "=== [4/6] 斩龙刀 单独 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=斩龙刀 --top=6 --out="$OUT/_box3_斩龙刀.json" > "$OUT/_sys_zhanlong.log" 2>&1
echo "exit=$?"

echo "=== [5/6] 太监队 单独 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=太监队 --top=6 --out="$OUT/_box3_太监队.json" > "$OUT/_sys_taijian.log" 2>&1
echo "exit=$?"

echo "=== [6/6] 法刀 单独 ==="
npx tsx scripts/plan_fadao.mts "$BOX" 100 --top=6 > "$OUT/_sys_fadao.log" 2>&1
echo "exit=$?"

echo "=== 全部完成 ==="
