#!/bin/bash
# 等苹果把某个包处理完（列表里出现、状态 VALID）再放进 Friends：tf-await.sh <最小的包号> <标签前缀>
# 每 4 分钟推一个 asc-status-<前缀>-<n> 标签看一眼（只看状态，不改东西），最多看 15 次（1 小时）；
# 看到包号 >= 给的那个、状态 VALID 的包，就推 asc-wait-<前缀> 把最新的包放进 Friends，打印结果（「用的包：<号>」那一行要等于这次上传的包号）。
R=dqq12125-glitch/private-note-
MIN="$1"; PRE="$2"
cd "$(dirname "$0")/../.." || exit 1
[ -z "$MIN" ] || [ -z "$PRE" ] && { echo "用法：tf-await.sh <最小的包号> <标签前缀>"; exit 2; }
run_of() {
  local tag="$1" w=""
  for i in $(seq 1 30); do
    w=$(gh run list --repo $R --workflow ios-testers.yml --limit 10 --json databaseId,headBranch --jq ".[] | select(.headBranch==\"$tag\") | .databaseId" | head -1)
    [ -n "$w" ] && break
    sleep 8
  done
  echo "$w"
}
# 日志里脚本自己打印的那几行（去掉任务名、步骤名、时间；加密的公开链接那一行不要）
lines_of() {
  gh run view "$1" --repo $R --log 2>/dev/null | grep -a "	Run	" | sed 's/^[^	]*	[^	]*	[^ ]* //' | grep -a -v "SEALED\|##\[\|^\x1b\|^shell:\|ASC_\|^env:\|node ios/scripts" | grep -a -v '^[[:space:]]*$'
}
for n in $(seq 1 15); do
  tag="asc-status-$PRE-$n"
  git tag "$tag" 2>/dev/null; git push -q origin "$tag" 2>/dev/null
  id=$(run_of "$tag")
  [ -z "$id" ] && { echo "没找到 $tag 的任务"; sleep 240; continue; }
  gh run watch "$id" --repo $R --exit-status --interval 15 > /dev/null 2>&1
  out=$(lines_of "$id")
  best=$(echo "$out" | awk -v m="$MIN" '$1=="-" && $2+0>=m+0 && $4=="VALID" {print $2}' | sort -n | tail -1)
  echo "$(date +%H:%M)  $(echo "$out" | awk '$1=="-" && $2 ~ /^[0-9]+$/ {printf "%s %s；", $2, $4}' | cut -c1-200)"
  if [ -n "$best" ]; then
    echo "苹果处理完了：$best"
    wt="asc-wait-$PRE"
    git tag "$wt" 2>/dev/null; git push -q origin "$wt" 2>/dev/null
    wid=$(run_of "$wt")
    [ -z "$wid" ] && { echo "没找到 $wt 的任务"; exit 1; }
    gh run watch "$wid" --repo $R --exit-status --interval 30 > /dev/null 2>&1
    echo "asc-wait：$(gh run view "$wid" --repo $R --json conclusion --jq .conclusion)"
    lines_of "$wid" | tail -16
    exit 0
  fi
  sleep 240
done
echo "等了 1 小时，苹果的列表里还没有 >= $MIN 的 VALID 包"
exit 1
