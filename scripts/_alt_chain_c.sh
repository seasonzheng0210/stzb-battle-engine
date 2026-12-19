#!/bin/bash
# 方案 C：把【三术奇谋 + 众谋不懈】让给魏智法刀（69.2），肉步降级
# 菜刀沿用方案 B 里那套（不用磐阵善守 → 磐阵腾给法刀）
set -u
cd /c/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/stzb-battle-sim
BOX="C:/Users/Administrator/Desktop/浮生丨赢麻了/_box3.json"
OUT="C:/Users/Administrator/Desktop/浮生丨赢麻了"

# 只取「未被预留」的候选（blocked=true 的是对照，不能当定稿）
skills_of () {
  node -e "
const j=require('$1');
const c=(j.candidates||[]).find(x=>x.layered && !x.blocked);
if(!c){ console.log('NO_VALID'); process.exit(3); }
console.log(c.slots.flatMap(s=>s.skills).join(','));
"
}

RES="长兵方阵,疾击其后,击势,温酒斩将,知己知彼,一夫当关"
echo "① 菜刀沿用方案 B：$RES"

echo "=== [1/4] 肉步 · 交出众谋+三术 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=肉步 --top=6 --reserve="$RES,三术奇谋,众谋不懈" --out="$OUT/_alt2b_roubu.json" > "$OUT/_alt2b_roubu.log" 2>&1
R2=$(skills_of "$OUT/_alt2b_roubu.json") || { echo "肉步无合法候选"; exit 1; }
echo "肉步：$R2"

echo "=== [2/4] 法刀（应能拿到 众谋+三术+磐阵） ==="
npx tsx scripts/plan_fadao.mts "$BOX" 100 --top=6 --reserve="$RES,$R2" --out="$OUT/_alt3b_fadao.json" > "$OUT/_alt3b_fadao.log" 2>&1
R3=$(skills_of "$OUT/_alt3b_fadao.json") || { echo "法刀无合法候选"; exit 1; }
echo "法刀：$R3"

echo "=== [3/4] 斩龙刀 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=斩龙刀 --top=6 --reserve="$RES,$R2,$R3" --out="$OUT/_alt4b_zhanlong.json" > "$OUT/_alt4b_zhanlong.log" 2>&1
R4=$(skills_of "$OUT/_alt4b_zhanlong.json") || { echo "斩龙刀无合法候选"; exit 1; }
echo "斩龙刀：$R4"

echo "=== [4/4] 太监队 ==="
npx tsx scripts/plan_system.mts "$BOX" --system=太监队 --top=6 --reserve="$RES,$R2,$R3,$R4" --out="$OUT/_alt5b_taijian.json" > "$OUT/_alt5b_taijian.log" 2>&1
R5=$(skills_of "$OUT/_alt5b_taijian.json") || { echo "太监队无合法候选"; exit 1; }
echo "太监队：$R5"

echo "=== 方案 C 完成 ==="
echo "$RES,$R2,$R3,$R4,$R5" | tr ',' '\n' | sort | uniq -d | sed 's/^/⚠ 重复战法：/'
