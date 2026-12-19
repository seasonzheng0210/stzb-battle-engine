#!/usr/bin/env bash
# 循环赛满红口径分片重跑（2026-12-13）—— 只跑 R5，白板已跑完
# ---------------------------------------------------------------------------
# 背景：满红分片有 14 份是在「gt-167 加 engineNote 之前」跑的（池子 953），
#       6 份是之后的（池子 954）→ 池子不一致，汇总脚本会安全报错。
#       池子必须统一，所以重跑那 14 份。
#       白板口径 20 份全是 954，已汇总写回，无需重跑。
#
# 用法：bash scripts/_run_cross_r5.sh [并发数] [每片行数]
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

# 只补跑缺失的 R5 分片
: > /tmp/shard_r5_jobs.txt
i=0
while [ "$i" -lt "$POOL" ]; do
  i1=$((i + CHUNK)); [ "$i1" -gt "$POOL" ] && i1=$POOL
  if [ ! -f "_out_cbg/shard_${i}R5.json" ]; then
    cat > /tmp/shard_r5_job_${i}.sh <<EOF
#!/usr/bin/env bash
cd "$(pwd)"
env -i \\
  PATH="\$PATH" HOME="\${HOME:-/tmp}" TMPDIR="\${TMPDIR:-/tmp}" SYSTEMROOT="\${SYSTEMROOT:-}" \\
  SHARD_I0=$i SHARD_I1=$i1 RUNS=20 LEVEL=50 REDNESS=5 \\
  SHARD_OUT="_out_cbg/shard_${i}R5.json" SCORE_SUFFIX=R5 \\
  node "$TSX" scripts/score_cross400.mts > "/tmp/shard_${i}R5.log" 2>&1
EOF
    chmod +x /tmp/shard_r5_job_${i}.sh
    echo "/tmp/shard_r5_job_${i}.sh" >> /tmp/shard_r5_jobs.txt
  fi
  i=$((i + CHUNK))
done

N=$(wc -l < /tmp/shard_r5_jobs.txt)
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
done < /tmp/shard_r5_jobs.txt
wait
echo "重跑完成（$N 片）"
