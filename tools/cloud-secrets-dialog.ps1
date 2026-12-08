# 回声岛公开版服务器 · 老板自己把钥匙放进 Cloudflare 的小窗口（cloud/README.md「配置和秘密」）：
#   DASHSCOPE_API_KEY  阿里云百炼的钥匙（默认从本机那份钥匙文件里读 DASHSCOPE_API_KEY= 那一行，也可以直接粘贴）
#   RESEND_API_KEY     发登录验证码邮件用的 Resend 钥匙（粘贴）
#   APPLE_SIGNIN_KEY   「通过 Apple 登录」的钥匙文件（开发者后台 Keys 里下载的 AuthKey_XXXXXXXXXX.p8，选文件；删号时撤销 Apple 登录要用）
#   REVIEW_LOGIN       App Store 审核员的演示账号：一个邮箱 + 一个 6 位数字的码（送审前放，过审后删：npx wrangler secret delete REVIEW_LOGIN）
#   GEMINI_API_KEY     谷歌 Gemini 的钥匙（2026-12-08 老板：「发海外，用 Gemini 吧」；Google AI Studio → API keys，要绑了结算的项目；粘贴）
#                      勾上「同时存一份到本机」会另外写 D:\Claude\tools\echo-relay\gemini-key.env（只有一行 GEMINI_API_KEY=…），
#                      Claude 在本机实测（cloud/scripts/live-gemini.mjs）用它；那个文件夹本来就放着阿里云的钥匙文件，不进仓库
# 钥匙从文件 / 输入框直接交给 wrangler，不打印、不落盘，只告诉你放好了哪几把。哪一栏空着就跳过哪一把。
# 运行：pwsh -NoProfile -STA -File tools/cloud-secrets-dialog.ps1   （要 PowerShell 7 的 pwsh；wrangler 已经登录）
param([string]$KeyFile = "D:\Claude\tools\echo-relay\game-key.env", [string]$CloudDir = (Join-Path $PSScriptRoot "..\cloud"), [string]$GmKeyFile = "D:\Claude\tools\echo-relay\gemini-key.env")
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$form = New-Object System.Windows.Forms.Form
$form.Text = "回声岛服务器 · 钥匙"
$form.ClientSize = New-Object System.Drawing.Size(560, 740)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.TopMost = $true
$form.Font = New-Object System.Drawing.Font("Microsoft YaHei UI", 10)

function Add-Label($text, $y, $h = 24) {
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $text
  $l.Location = New-Object System.Drawing.Point(20, $y)
  $l.Size = New-Object System.Drawing.Size(520, $h)
  $form.Controls.Add($l)
}
function Add-Box($y, $secret = $false, $x = 20, $w = 520) {
  $b = New-Object System.Windows.Forms.TextBox
  $b.Location = New-Object System.Drawing.Point($x, $y)
  $b.Size = New-Object System.Drawing.Size($w, 28)
  if ($secret) { $b.UseSystemPasswordChar = $true }
  $form.Controls.Add($b)
  return $b
}

Add-Label "① 阿里云百炼钥匙：从这个文件里读（现在家里用的那把）" 14
$file = Add-Box 40
if (Test-Path $KeyFile) { $file.Text = $KeyFile }
Add-Label "   或者直接粘贴一把（粘贴了就用粘贴的；显示成圆点）" 74
$dsPaste = Add-Box 100 $true

Add-Label "② Resend 钥匙（发登录验证码邮件）：resend.com → API Keys → 新建一把，粘贴在这里" 146 44
$resend = Add-Box 192 $true

Add-Label "③「通过 Apple 登录」的钥匙文件（AuthKey_XXXXXXXXXX.p8，苹果只让下载一次）：" 236
$p8 = Add-Box 262 $false 20 410
$pick = New-Object System.Windows.Forms.Button
$pick.Text = "选文件…"
$pick.Location = New-Object System.Drawing.Point(440, 260)
$pick.Size = New-Object System.Drawing.Size(100, 32)
$form.Controls.Add($pick)
$pick.Add_Click({
  $dlg = New-Object System.Windows.Forms.OpenFileDialog
  $dlg.Filter = "Apple 钥匙 (*.p8)|*.p8|所有文件 (*.*)|*.*"
  if ($dlg.ShowDialog($form) -eq [System.Windows.Forms.DialogResult]::OK) { $p8.Text = $dlg.FileName }
})

Add-Label "④ 审核员的演示账号（送审前才放）：左边邮箱，右边自己定的 6 位数字（别用 123456 这种）" 306 44
$rvMail = Add-Box 352 $false 20 330
$rvCode = Add-Box 352 $false 360 180
$rvCode.MaxLength = 6

Add-Label "⑤ 谷歌 Gemini 钥匙（回声岛专用的那个项目，不要用收银系统的）：粘贴在这里" 396
$gmPaste = Add-Box 422 $true
$gmLocal = New-Object System.Windows.Forms.CheckBox
$gmLocal.Text = "同时存一份到本机（$GmKeyFile，Claude 实测用）"
$gmLocal.Location = New-Object System.Drawing.Point(20, 456)
$gmLocal.Size = New-Object System.Drawing.Size(520, 26)
$gmLocal.Checked = $true
$form.Controls.Add($gmLocal)

$ok = New-Object System.Windows.Forms.Button
$ok.Text = "放进 Cloudflare"
$ok.Location = New-Object System.Drawing.Point(370, 492)
$ok.Size = New-Object System.Drawing.Size(170, 42)
$form.Controls.Add($ok)
$form.AcceptButton = $ok

$state = New-Object System.Windows.Forms.Label
$state.Location = New-Object System.Drawing.Point(20, 546)
$state.Size = New-Object System.Drawing.Size(520, 170)
$form.Controls.Add($state)

function Put-Secret($name, $value) {
  Push-Location $CloudDir
  try { $value | & npx wrangler secret put $name *> $null; return $LASTEXITCODE -eq 0 } finally { Pop-Location }
}

$ok.Add_Click({
  $ds = $dsPaste.Text.Trim()
  if (-not $ds -and $file.Text.Trim()) {
    $path = $file.Text.Trim()
    if (-not (Test-Path $path)) { $state.Text = "找不到钥匙文件"; return }
    $line = Get-Content $path | Where-Object { $_ -match '^\s*DASHSCOPE_API_KEY\s*=' } | Select-Object -First 1
    if ($line) {
      # 和打安卓包时读这个文件的办法一样：等号后面的内容，去掉两头的空白和引号；后面要是还跟着注释（空格 + #…）只取第一段
      $ds = ($line -replace '^\s*DASHSCOPE_API_KEY\s*=\s*', '').Trim().Trim('"').Trim("'").Trim()
      if ($ds -match '\s') { $ds = ($ds -split '\s+')[0].Trim('"').Trim("'") }
    }
    if (-not $ds) { $state.Text = "钥匙文件里没有 DASHSCOPE_API_KEY= 那一行"; return }
    $fromFile = $true
  }
  $rs = $resend.Text.Trim()
  # ③ Apple 登录的钥匙文件：整份内容交给 wrangler；Key ID 从文件名里读（它不是秘密，要告诉 Claude 写进配置）
  $pk = ""; $kid = ""
  $p8Path = $p8.Text.Trim().Trim('"')
  if ($p8Path) {
    if (-not (Test-Path $p8Path)) { $state.Text = "找不到那个 .p8 文件"; return }
    $pk = Get-Content -Raw $p8Path
    if ($pk -notmatch 'BEGIN PRIVATE KEY') { $state.Text = "这个文件不像苹果的钥匙（里面应该有 BEGIN PRIVATE KEY 那一行）"; return }
    if ([System.IO.Path]::GetFileName($p8Path) -match '^AuthKey_([A-Z0-9]{10})\.p8$') { $kid = $Matches[1] }
  }
  # ④ 审核员的演示账号：邮箱:6 位数字。码太好猜的不收
  $rv = ""
  $rm = $rvMail.Text.Trim().ToLower(); $rc = $rvCode.Text.Trim()
  if ($rm -or $rc) {
    if ($rm -notmatch '^[^\s@:]+@[a-z0-9-]+(\.[a-z0-9-]+)+$') { $state.Text = "演示账号的邮箱看着不对"; return }
    if ($rc -notmatch '^\d{6}$') { $state.Text = "演示账号的码要正好 6 位数字"; return }
    if ($rc -match '^(\d)\1{5}$' -or @('123456', '654321', '012345', '123123', '112233') -contains $rc) { $state.Text = "这个码太好猜了，换一个"; return }
    $rv = "${rm}:${rc}"
  }
  $gm = $gmPaste.Text.Trim()
  if (-not $ds -and -not $rs -and -not $pk -and -not $rv -and -not $gm) { $state.Text = "五栏都是空的"; return }
  # 只做最宽的检查（文件里的钥匙平时打安卓包一直在用，格式由阿里云定，不在这里卡死）：够长、中间没有空白。
  # 不对的时候只说「长什么样」（多长、是不是 sk- 开头、有没有奇怪的字符），不显示钥匙本身
  if ($ds -and ($ds.Length -lt 20 -or $ds -match '\s')) {
    $odd = ([regex]::Matches($ds, '[^A-Za-z0-9_.\-]')).Count
    $state.Text = "阿里云钥匙看着不对：长度 $($ds.Length)，" + $(if ($ds.StartsWith('sk-')) { "是 sk- 开头" } else { "不是 sk- 开头" }) + "，有 $odd 个不是字母数字的字符。请把这句话告诉 Claude。"
    return
  }
  if ($rs -and $rs -notmatch '^re_[A-Za-z0-9_-]{8,}$') { $state.Text = "Resend 钥匙应该是 re_ 开头的"; return }
  # Gemini 钥匙：格式由谷歌定（现在多半是 AIza 开头），这里只查够长、中间没有空白；不对时只说长什么样
  if ($gm -and ($gm.Length -lt 20 -or $gm -match '\s')) {
    $state.Text = "Gemini 钥匙看着不对：长度 $($gm.Length)，" + $(if ($gm.StartsWith('AIza')) { "是 AIza 开头" } else { "不是 AIza 开头" }) + "。请把这句话告诉 Claude。"
    return
  }
  $ok.Enabled = $false
  $state.Text = "正在放（每把十几秒）…"
  $form.Refresh()
  $done = @(); $bad = @()
  if ($ds) { if (Put-Secret "DASHSCOPE_API_KEY" $ds) { $done += "阿里云钥匙（$($ds.Length) 位" + $(if ($ds.StartsWith('sk-')) { "，sk- 开头" } else { "" }) + "）" } else { $bad += "阿里云钥匙" } }
  if ($rs) { if (Put-Secret "RESEND_API_KEY" $rs) { $done += "Resend 钥匙" } else { $bad += "Resend 钥匙" } }
  if ($pk) { if (Put-Secret "APPLE_SIGNIN_KEY" $pk) { $done += "Apple 登录的钥匙" } else { $bad += "Apple 登录的钥匙" } }
  if ($gm) { if (Put-Secret "GEMINI_API_KEY" $gm) { $done += "Gemini 钥匙（$($gm.Length) 位" + $(if ($gm.StartsWith('AIza')) { "，AIza 开头" } else { "" }) + "）" } else { $bad += "Gemini 钥匙" } }
  if ($gm -and $gmLocal.Checked) {
    try { New-Item -ItemType Directory -Force (Split-Path $GmKeyFile) | Out-Null; [System.IO.File]::WriteAllText($GmKeyFile, "GEMINI_API_KEY=$gm`n"); $done += "本机那份 Gemini 钥匙" } catch { $bad += "本机那份 Gemini 钥匙" }
  }
  if ($rv) { if (Put-Secret "REVIEW_LOGIN" $rv) { $done += "审核员的演示账号（把邮箱和码填进 App Store Connect 的审核备注；码不用告诉 Claude）" } else { $bad += "审核员的演示账号" } }
  $pk = ""; $rv = ""; $gm = ""
  $dsPaste.Text = ""; $resend.Text = ""; $p8.Text = ""; $rvCode.Text = ""; $gmPaste.Text = ""
  $msg = ""
  if ($done.Count) { $msg += "放好了：" + ($done -join "、") + "。" }
  if ($bad.Count) { $msg += " 没放上去：" + ($bad -join "、") + "，请告诉 Claude。"; $ok.Enabled = $true }
  if ($kid -and ($done -contains "Apple 登录的钥匙")) { $msg += " 这把钥匙的 Key ID 是 $kid（不是秘密），请把这 10 个字符告诉 Claude。" }
  elseif ($done -contains "Apple 登录的钥匙") { $msg += " 请把这把钥匙的 Key ID（开发者后台 Keys 那一页上的 10 个字符，不是秘密）告诉 Claude。" }
  if (-not $bad.Count) { $msg += " 可以关掉这个窗口。" }
  $state.Text = $msg
})

[void]$form.ShowDialog()
