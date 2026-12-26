#!/bin/bash
# 每 4 分钟看一次指定包，最多等 1 小时。查询和送测都带同一个包号，免得后传的包被送测。
set -o pipefail
R=dqq12125-glitch/private-note-
BUILD="$1"; PRE="$2"
cd "$(dirname "$0")/../.." || exit 1
[[ "$BUILD" =~ ^[0-9]+$ && -n "$PRE" ]] || { echo "用法：tf-await.sh <包号> <标签前缀>"; exit 2; }
run_of() {
  local tag="$1" w=""
  for i in $(seq 1 30); do
    w=$(gh run list --repo $R --workflow ios-testers.yml --limit 10 --json databaseId,headBranch --jq ".[] | select(.headBranch==\"$tag\") | .databaseId" | head -1) || return 1
    [ -n "$w" ] && break
    sleep 8
  done
  echo "$w"
}
# 日志里脚本自己打印的那几行（去掉任务名、步骤名、时间；加密的公开链接那一行不要）
lines_of() {
  gh run view "$1" --repo $R --log 2>/dev/null | grep -a "	Run	" | sed 's/^[^	]*	[^	]*	[^ ]* //' | grep -a -v "SEALED\|##\[\|^\x1b\|^shell:\|ASC_\|^env:\|node ios/scripts" | grep -a -v '^[[:space:]]*$'
}
start_tag() {
  git tag "$1" 2>/dev/null && git push -q origin "$1" 2>/dev/null || { echo "创建或推送 $1 失败"; exit 1; }
}
watch_run() {
  local result
  gh run watch "$1" --repo $R --exit-status --interval "$2" > /dev/null 2>&1 || { echo "$3 任务失败"; exit 1; }
  result=$(gh run view "$1" --repo $R --json conclusion --jq .conclusion) || exit 1
  echo "$3：$result"
  [ "$result" = success ] || exit 1
}
for n in $(seq 1 15); do
  tag="asc-status-build-$BUILD-$PRE-$n"
  start_tag "$tag"
  id=$(run_of "$tag") || exit 1
  [ -z "$id" ] && { echo "没找到 $tag 的任务"; exit 1; }
  watch_run "$id" 15 asc-status
  out=$(lines_of "$id") || exit 1
  best=$(echo "$out" | awk -v m="$BUILD" '$1=="-" && "v"$2=="v"m && $4=="VALID" && $5!="已过期" {print $2; exit}')
  echo "$(date +%H:%M)  $(echo "$out" | awk '$1=="-" && $2 ~ /^[0-9]+$/ {printf "%s %s；", $2, $4}' | cut -c1-200)"
  if [ -n "$best" ]; then
    echo "苹果处理完了：$best"
    wt="asc-wait-build-$BUILD-$PRE"
    start_tag "$wt"
    wid=$(run_of "$wt") || exit 1
    [ -z "$wid" ] && { echo "没找到 $wt 的任务"; exit 1; }
    watch_run "$wid" 30 asc-wait
    lines_of "$wid" | tail -16
    exit $?
  fi
  sleep 240
done
echo "等了 1 小时，苹果的列表里还没有包号为 $BUILD 的 VALID 包"
exit 1
