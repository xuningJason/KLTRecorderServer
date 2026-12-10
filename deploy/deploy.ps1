param([switch]$PackageOnly, [string]$Rollback)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$frontend = Join-Path (Split-Path $repo -Parent) 'CRTRecorderFrontend'
$key = Join-Path $env:USERPROFILE '.ssh\klt_deploy'
$target = 'root@8.148.65.40'
$sshOptions = @('-p','22','-i',$key,'-o','IdentitiesOnly=yes','-o','StrictHostKeyChecking=yes')
function Run([string]$exe, [string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) { throw "$exe failed ($LASTEXITCODE)" }
}
if ($Rollback -and $Rollback -notmatch '^\d{8}-\d{6}-[a-f0-9]{8}$') { throw 'Invalid release ID' }
if ($Rollback -and $PackageOnly) { throw 'Choose one mode' }
if (-not $PackageOnly -and -not (Test-Path -LiteralPath $key)) { throw "Missing SSH key: $key" }
if ($Rollback) {
    Run 'ssh.exe' ($sshOptions + @($target,"bash /www/klt-deploy/releases/$Rollback/remote.sh rollback $Rollback"))
    exit
}
$id = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$output = Join-Path $repo ".deploy-artifacts\$id"
New-Item -ItemType Directory -Path $output -Force | Out-Null
foreach ($folder in @('controllers','models','routes','middlewares','utils')) {
    Get-ChildItem (Join-Path $repo $folder) -Filter '*.js' -Recurse | ForEach-Object { Run 'node.exe' @('--check',$_.FullName) }
}
Run 'node.exe' @('--check',(Join-Path $repo 'app.js'))
Push-Location $frontend
try { Run 'npm.cmd' @('run','build:prod') } finally { Pop-Location }
if (-not (Test-Path (Join-Path $frontend 'dist\index.html'))) { throw 'Missing frontend index.html' }
# Explicit allowlist: never upload local config, .env, dependencies or Git data.
Run 'tar.exe' @('-czf',"$output\backend.tar.gz",'-C',$repo,'app.js','package.json','controllers','models','routes','middlewares','utils')
Run 'tar.exe' @('-czf',"$output\frontend.tar.gz",'-C',"$frontend\dist",'.')
$remoteScript = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'remote.sh')).Replace("`r`n","`n")
[IO.File]::WriteAllText("$output\remote.sh",$remoteScript,(New-Object Text.UTF8Encoding($false)))
Write-Host "Release: $id ; local artifacts: $output"
if ($PackageOnly) { exit }
Run 'ssh.exe' ($sshOptions + @($target,"mkdir -p /www/klt-deploy/releases/$id && chmod 700 /www/klt-deploy /www/klt-deploy/releases /www/klt-deploy/releases/$id"))
Run 'scp.exe' @('-P','22','-i',$key,'-o','IdentitiesOnly=yes','-o','StrictHostKeyChecking=yes',"$output\backend.tar.gz","$output\frontend.tar.gz","$output\remote.sh","${target}:/www/klt-deploy/releases/$id/")
Run 'ssh.exe' ($sshOptions + @($target,"bash /www/klt-deploy/releases/$id/remote.sh deploy $id"))
Write-Host "Published $id. Rollback: deploy.bat -Rollback $id"
