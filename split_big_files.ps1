# Делит большие файлы игр (больше 95 МБ) на части по 90 МБ — GitHub не принимает файлы больше 100 МБ.
# Игра на сайте сама скачивает части и склеивает их (это умеет index.html игры).
$ErrorActionPreference = 'Stop'
$limit = 95MB
$chunk = 90MB
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Get-ChildItem -Path (Join-Path $root 'games') -Recurse -File -Include *.unityweb, *.data | ForEach-Object {
    $f = $_.FullName
    $dir = $_.DirectoryName
    $name = $_.Name
    # убрать старые части этого файла (от прошлой сборки)
    Get-ChildItem -Path $dir -File -Filter "$name.part*" -ErrorAction SilentlyContinue | Remove-Item -Force
    Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $dir "$name.parts")
    if ($_.Length -le $limit) { return }
    Write-Host "Делю на части: $name ($([math]::Round($_.Length / 1MB)) МБ)"
    $in = [System.IO.File]::OpenRead($f)
    $buf = New-Object byte[] $chunk
    $n = 0
    try {
        while (($read = $in.Read($buf, 0, $chunk)) -gt 0) {
            $n++
            $out = [System.IO.File]::Create((Join-Path $dir "$name.part$n"))
            $out.Write($buf, 0, $read)
            $out.Close()
        }
    } finally { $in.Close() }
    Set-Content -Path (Join-Path $dir "$name.parts") -Value $n -NoNewline -Encoding ASCII
    Remove-Item -Force $f
    Write-Host "  готово: $n части"
}
