<#
  Coelho, a central da casa: webcam do notebook como câmera da sala.
  - Copia go2rtc e ffmpeg para C:\Coelho\webcam
  - A câmera vira o fluxo rtsp://<este notebook>:8554/sala
  - Só o Home Assistant (192.168.100.6) consegue acessar (regra no firewall do Windows)
  - A tela de controle do go2rtc fica só neste notebook (127.0.0.1:1984)
  - Liga sozinho quando você entra no Windows, escondido
  - A webcam só acende quando alguém abre a imagem (não grava nada sozinho)
#>
$ErrorActionPreference = 'Stop'
$origem = Split-Path -Parent $MyInvocation.MyCommand.Path
$destino = 'C:\Coelho\webcam'
$log = Join-Path $origem 'resultado.txt'
$HA = '192.168.100.6'
Start-Transcript -Path $log -Force | Out-Null

New-Item -ItemType Directory -Force -Path $destino | Out-Null
Get-Process go2rtc -ErrorAction SilentlyContinue | Stop-Process -Force
Copy-Item (Join-Path $origem 'go2rtc.exe') $destino -Force
Copy-Item (Join-Path $origem 'ffmpeg.exe') $destino -Force

Write-Host "`n== Câmeras encontradas =="
$ErrorActionPreference = 'Continue'
$lista = (& "$destino\ffmpeg.exe" -hide_banner -list_devices true -f dshow -i dummy 2>&1 | ForEach-Object { "$_" }) -join "`n"
$ErrorActionPreference = 'Stop'
Write-Host $lista
$nomes = [regex]::Matches($lista, '"([^"]+)" \(video\)') | ForEach-Object { $_.Groups[1].Value }
if (-not $nomes) { Write-Host "[PAROU] Nenhuma webcam encontrada."; Stop-Transcript | Out-Null; exit 1 }
$cam = ($nomes | Where-Object { $_ -cnotmatch '\bIR\b' } | Select-Object -First 1)
if (-not $cam) { $cam = $nomes[0] }
$idx = [array]::IndexOf(@($nomes), $cam)
Write-Host "Usando: $cam (número $idx)"

@"
api:
  listen: "127.0.0.1:1984"
rtsp:
  listen: ":8554"
webrtc:
  listen: ""
ffmpeg:
  bin: "$($destino.Replace('\','/'))/ffmpeg.exe"
streams:
  sala: "ffmpeg:device?video=$idx#video=h264"
log:
  format: text
"@ | Set-Content -Encoding UTF8 "$destino\go2rtc.yaml"

# Inicia escondido
@"
Set s = CreateObject("WScript.Shell")
s.CurrentDirectory = "$destino"
s.Run """$destino\go2rtc.exe"" -c ""$destino\go2rtc.yaml""", 0, False
"@ | Set-Content -Encoding ASCII "$destino\iniciar.vbs"

# Firewall: só o Home Assistant entra na porta 8554
Get-NetFirewallRule -DisplayName 'Coelho webcam*' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName 'Coelho webcam (só Home Assistant)' -Direction Inbound -Protocol TCP -LocalPort 8554 -RemoteAddress $HA -Action Allow -Profile Any | Out-Null
# Bloqueio vale mesmo se alguém clicar em "Permitir" no aviso do Windows: todo mundo menos o Home Assistant
New-NetFirewallRule -DisplayName 'Coelho webcam (bloqueia o resto)' -Direction Inbound -Program "$destino\go2rtc.exe" -Action Block -Profile Any -RemoteAddress @('0.0.0.0-192.168.100.5', '192.168.100.7-255.255.255.255', '::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff') | Out-Null
Write-Host "[OK] Firewall: porta 8554 liberada só para $HA"

# Liga sozinho ao entrar no Windows
$acao = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$destino\iniciar.vbs`""
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$cfg = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Seconds 0) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'Coelho webcam' -Action $acao -Trigger $gatilho -Settings $cfg -Force | Out-Null
Write-Host "[OK] Liga sozinho ao entrar no Windows"

Start-Process wscript.exe -ArgumentList "`"$destino\iniciar.vbs`""
Start-Sleep -Seconds 3
if (Get-Process go2rtc -ErrorAction SilentlyContinue) { Write-Host "[OK] go2rtc rodando" } else { Write-Host "[AVISO] go2rtc não ficou rodando" }

Write-Host "`n== Endereço deste notebook =="
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168.*' -and $_.InterfaceAlias -notmatch 'vEthernet' } | ForEach-Object { Write-Host "$($_.InterfaceAlias): $($_.IPAddress)" }
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168.*' } | ForEach-Object { Write-Host "todas: $($_.InterfaceAlias) $($_.IPAddress)" }
Write-Host "`nPronto. Pode fechar esta janela."
Stop-Transcript | Out-Null
