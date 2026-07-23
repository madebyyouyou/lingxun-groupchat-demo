# 启动群聊分支后端（Windows PowerShell）
#
#   .\start.ps1              mock 模式：不调用任何大模型，零配置、开箱即玩
#   .\start.ps1 -Mode claude 真实模型：为每条发言 spawn 一个 CLI 子进程，走本机登录态
#   .\start.ps1 -Port 9000   换端口

param(
  [ValidateSet('mock','claude')] [string]$Mode = 'mock',
  [int]$Port = 8787
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Startup failed: node was not found. Please install Node.js 18 or newer.' -ForegroundColor Red
  exit 1
}

$env:XZ_MODE = $Mode
$env:PORT = "$Port"

Write-Host "Starting backend: MODE=$Mode PORT=$Port" -ForegroundColor Cyan
if ($Mode -eq 'claude') {
  Write-Host 'Claude mode requires this terminal to be logged in already. Run the CLI and /login in a normal terminal first.' -ForegroundColor DarkYellow
}

node server.mjs
