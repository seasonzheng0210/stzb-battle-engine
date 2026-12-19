#!/bin/bash
# 方案 B 串行链：把「磐阵善守」让给斩龙刀，第 3 队改上「魏智法刀」
# 依据：法刀独立最优 69.2（不用击势）> 魏智 62.5；斩龙刀拿回磐阵善守 53.6（现在被菜刀占着只有 46.1）
set -u
cd /c/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/stzb-battle-sim
BOX="C:/Users/Administrator/Desktop/浮生丨赢麻了/_box3.json"
OUT="C:/Users/Administrator/Desktop/浮生丨赢麻了"

skills_of () {  # $1 = json, 取第一个带 layered 的候选的 6 格战法
  node -e "
const j=require('$1');
const c=j.candidates.find(x=>x.layered)||j.candidates[0];
console.log(c.slots.flatMap(s=>s.skills).join(','));
"
}

echo "=== [1/5] 菜刀 · 不用磐阵善守 ==="
npx tsx scripts/plan_caidao.mts "$BOX" 100 --top=6 --reserve=磐阵善守 --out="$OUT/_alt_caidao.json" > "$OUT/_alt1_caidao.log" 2>&1
RES=$(skills_of "$OUT/_alt_caidao.json"); echo "菜刀：$RES"

echo "=== [2/5] 肉步 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=肉步 --top=6 --reserve="$RES" --out="$OUT/_alt_roubu.json" > "$OUT/_alt2_roubu.log" 2>&1
R2=$(skills_of "$OUT/_alt_roubu.json"); echo "肉步：$R2"
RES="$RES,$R2"

echo "=== [3/5] 法刀（魏智法刀线） ==="
npx tsx scripts/plan_fadao.mts "$BOX" 100 --top=6 --reserve="$RES" --out="$OUT/_alt_fadao.json" > "$OUT/_alt3_fadao.log" 2>&1
R3=$(skills_of "$OUT/_alt_fadao.json"); echo "法刀：$R3"
RES="$RES,$R3"

echo "=== [4/5] 斩龙刀 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=斩龙刀 --top=6 --reserve="$RES" --out="$OUT/_alt_zhanlong.json" > "$OUT/_alt4_zhanlong.log" 2>&1
R4=$(skills_of "$OUT/_alt_zhanlong.json"); echo "斩龙刀：$R4"
RES="$RES,$R4"

echo "=== [5/5] 太监队 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=太监队 --top=6 --reserve="$RES" --out="$OUT/_alt_taijian.json" > "$OUT/_alt5_taijian.log" 2>&1
R5=$(skills_of "$OUT/_alt_taijian.json"); echo "太监队：$R5"

echo "=== 方案 B 完成 ==="
echo "$RES,$R5" | tr ',' '\n' | sort | uniq -d | sed 's/^/⚠ 重复战法：/'
