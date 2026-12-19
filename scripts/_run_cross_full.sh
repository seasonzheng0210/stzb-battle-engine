#!/usr/bin/env bash
# 循环赛全池分片跑（2026-12-13）—— 语料扩容后 base 存档口径不再自洽，改走全池重跑
# ---------------------------------------------------------------------------
# 背景：语料 814→975 支（可参赛 954）后，旧 base 存档 `_out_cbg/cross400.json`
#       是 797 队池的汇总战绩，无法通过「镜像补边」与新池对齐
#       （老队每队多带 14 支「在 base 里但不在新池」的 280 场，存档无逐场明细，扣不掉）。
#       → 改走全池重跑，结果彻底自洽。
#
# ⚠️ 实现注意（踩过）：本环境 `CODEBUDDY_MCP_CONFIG` 单个变量就 20KB，
#    `xargs` / `export -f` 都会触发 `environment is too large for exec`。
#    解法：不用 xargs，用 bash 自己的 `&` + `wait -n` 限流，子进程用 `env -i` 清空环境。
#
# 用法：bash scripts/_run_cross_full.sh [并发数] [每片行数]
#   例：bash scripts/_run_cross_full.sh 20 50
#
# 产出：_out_cbg/shard_<i>.json（base 口径）/ _out_cbg/shard_<i>_R5.json（满红口径）
#       之后由 `scripts/_merge_cross_shards.mts` 汇总。
set -uo pipefail
cd "$(dirname "$0")/.."

JOBS="${1:-20}"
CHUNK="${2:-50}"
TSX=node_modules/tsx/dist/cli.mjs

# 池子规模（带 engineNote 的队不参赛）
POOL=$(npx tsx scripts/_pool_size.mts 2>/dev/null | tail -1)
if ! [ "$POOL" -gt 0 ] 2>/dev/null; then
  echo "✗ 池子规模计算失败（拿到 '$POOL'）"
  exit 1
fi
echo "比赛池：$POOL 支（带 engineNote 或含非5星将的不参赛）"

rm -f _out_cbg/shard_*.json

# 生成两套口径的分片任务（每个 job 脚本自带实现，不依赖父 shell 的函数 —— 子进程看不到）
: > /tmp/shard_jobs.txt
i=0
while [ "$i" -lt "$POOL" ]; do
  i1=$((i + CHUNK)); [ "$i1" -gt "$POOL" ] && i1=$POOL
  cat > /tmp/shard_job_${i}.sh <<EOF
#!/usr/bin/env bash
cd "$(pwd)"
TSX=$TSX
run_shard () {
  local i0=\$1 i1=\$2 level=\$3 red=\$4 suffix=\$5
  env -i \\
    PATH="\$PATH" HOME="\${HOME:-/tmp}" TMPDIR="\${TMPDIR:-/tmp}" SYSTEMROOT="\${SYSTEMROOT:-}" \\
    SHARD_I0="\$i0" SHARD_I1="\$i1" RUNS=20 LEVEL="\$level" REDNESS="\$red" \\
    SHARD_OUT="_out_cbg/shard_\${i0}\${suffix}.json" SCORE_SUFFIX="\$suffix" \\
    node "\$TSX" scripts/score_cross400.mts > "/tmp/shard_\${i0}\${suffix}.log" 2>&1
}
run_shard $i $i1 45 0 ''
run_shard $i $i1 50 5 R5
EOF
  chmod +x /tmp/shard_job_${i}.sh
  echo "/tmp/shard_job_${i}.sh" >> /tmp/shard_jobs.txt
  i=$((i + CHUNK))
done

JOBS_N=$(wc -l < /tmp/shard_jobs.txt)
echo "分片数：$JOBS_N（每片 $CHUNK 行），并发 $JOBS"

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
  echo "  已派发 $done_cnt/$JOBS_N"
done < /tmp/shard_jobs.txt
wait
echo "全部分片完成（$done_cnt 片 × 2 口径）"
