#!/usr/bin/env bash
# 循环赛排名补算（2026-12-13）—— 并行跑「无排名队」的单行，对结果做镜像补边
# ---------------------------------------------------------------------------
# 背景：语料扩容后新增的队没有 rankCross，而排序唯一依据就是 rankCross
#        （`scripts/corpus_plan.mts`）。全量重跑 N×(N-1)×20 场要几小时，
#        走「镜像补边」：只跑新队各自的单行（对全部对手），老队那侧用镜像还原。
#
# ⚠️ 实现坑（踩了两次）：
#   ① 不要用 `export -f` 传函数给 xargs —— tsx/ESM 环境很大，会炸。
#   ② 不要用 `xargs -I CMD bash -c CMD` —— 同上（`environment is too large for exec`）。
#      根因：`CODEBUDDY_MCP_CONFIG` 这类单个变量就有 20KB，xargs 拼环境时超限。
#   解法：**不用 xargs**，用 bash 自己的后台 job + `wait -n` 限流，
#      且子进程用 `env -i` 清空继承的环境（只保留 PATH/HOME 等必要项）。
#
# 用法：
#   bash scripts/_run_cross_new.sh <并发数>
#   例：bash scripts/_run_cross_new.sh 10
#
# 产出：_out_cbg/row_<i>.json（白板）/ _out_cbg/row_<i>_r5.json（满红）
#       之后由 `_merge_cross_new.py` 合并写回排名。
set -uo pipefail
cd "$(dirname "$0")/.."

JOBS="${1:-8}"
TSX=node_modules/tsx/dist/cli.mjs

npx tsx scripts/_list_unranked.mts > /tmp/unranked.txt 2>/dev/null
TOTAL=$(wc -l < /tmp/unranked.txt | tr -d ' ')
echo "待补算队伍：$TOTAL 支，并发 $JOBS"

# 只保留必要环境，避免子进程继承 20KB 的 MCP 配置
run_job () {
  local i=$1
  env -i \
    PATH="$PATH" \
    HOME="${HOME:-/tmp}" \
    TMPDIR="${TMPDIR:-/tmp}" \
    SYSTEMROOT="${SYSTEMROOT:-}" \
    ONLY_I="$i" RUNS=20 LEVEL=45 REDNESS=0 SHARD_OUT="_out_cbg/row_${i}.json" \
    node "$TSX" scripts/score_cross400.mts > "/tmp/cross_${i}.log" 2>&1
  env -i \
    PATH="$PATH" \
    HOME="${HOME:-/tmp}" \
    TMPDIR="${TMPDIR:-/tmp}" \
    SYSTEMROOT="${SYSTEMROOT:-}" \
    ONLY_I="$i" RUNS=20 LEVEL=50 REDNESS=5 SHARD_OUT="_out_cbg/row_${i}_r5.json" \
    node "$TSX" scripts/score_cross400.mts > "/tmp/cross_${i}_r5.log" 2>&1
}

running=0
done_cnt=0
while read -r i; do
  [ -z "$i" ] && continue
  run_job "$i" &
  running=$((running + 1))
  done_cnt=$((done_cnt + 1))
  if [ "$running" -ge "$JOBS" ]; then
    wait -n 2>/dev/null || wait
    running=$((running - 1))
  fi
  if [ $((done_cnt % 20)) -eq 0 ]; then
    echo "  进度 $done_cnt/$TOTAL（已产出白板 $(ls _out_cbg/row_*.json 2>/dev/null | grep -vc '_r5') 份）"
  fi
done < /tmp/unranked.txt
wait
echo "全部完成（处理 $done_cnt 支）"
