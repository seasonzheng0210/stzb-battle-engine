#!/usr/bin/env bash
# 循环赛白板口径分片重跑（2026-12-13）—— 只跑 base，满红已单独跑完
# ---------------------------------------------------------------------------
# 背景：`gt-167`（残缺队）在分片跑完后才加 `engineNote`，比赛池从 954 变 953，
#       此前跑的白板分片全部作废（池子不一致）。本脚本只补跑缺失的白板分片。
#
# 用法：bash scripts/_run_cross_base.sh [并发数] [每片行数]
set -uo pipefail
cd "$(dirname "$0")/.."

JOBS="${1:-14}"
CHUNK="${2:-50}"
TSX=node_modules/tsx/dist/cli.mjs

POOL=$(npx tsx scripts/_pool_size.mts 2>/dev/null | tail -1)
if ! [ "$POOL" -gt 0 ] 2>/dev/null; then
  echo "✗ 池子规模计算失败（拿到 '$POOL'）"; exit 1
fi
echo "比赛池：$POOL 支"

: > /tmp/shard_base_jobs.txt
i=0
while [ "$i" -lt "$POOL" ]; do
  i1=$((i + CHUNK)); [ "$i1" -gt "$POOL" ] && i1=$POOL
  # 只补跑缺失的、或池子不对的
  NEED=1
  if [ -f "_out_cbg/shard_${i}.json" ]; then
    if npx tsx -e "import fs from 'node:fs';const d=JSON.parse(fs.readFileSync('_out_cbg/shard_${i}.json','utf8'));process.exit(d.pool===$POOL?0:1)" 2>/dev/null; then
      NEED=0
    fi
  fi
  if [ "$NEED" = "1" ]; then
    cat > /tmp/shard_base_job_${i}.sh <<EOF
#!/usr/bin/env bash
cd "$(pwd)"
env -i \\
  PATH="\$PATH" HOME="\${HOME:-/tmp}" TMPDIR="\${TMPDIR:-/tmp}" SYSTEMROOT="\${SYSTEMROOT:-}" \\
  SHARD_I0=$i SHARD_I1=$i1 RUNS=20 LEVEL=45 REDNESS=0 \\
  SHARD_OUT="_out_cbg/shard_${i}.json" \\
  node "$TSX" scripts/score_cross400.mts > "/tmp/shard_${i}.log" 2>&1
EOF
    chmod +x /tmp/shard_base_job_${i}.sh
    echo "/tmp/shard_base_job_${i}.sh" >> /tmp/shard_base_jobs.txt
  fi
  i=$((i + CHUNK))
done

N=$(wc -l < /tmp/shard_base_jobs.txt)
echo "待重跑分片：$N 片，并发 $JOBS"
[ "$N" -eq 0 ] && { echo "全部齐了"; exit 0; }

running=0
done_cnt=0
while read -r job; do
  [ -z "$job" ] && continue
  bash "$job" &
  running=$((running + 1))
  done_cnt=$((done_cnt + 1))
  if [ "$running" -ge "$JOBS" ]; then
    wait -n 2>/dev/null || wait
    running=$((running - 1))
  fi
  echo "  已派发 $done_cnt/$N"
done < /tmp/shard_base_jobs.txt
wait
echo "重跑完成（$N 片）"
