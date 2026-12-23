# Câmeras da casa

| Câmera | Onde | Como chega no Home Assistant | Entidade |
|---|---|---|---|
| Webcam do notebook | Sala (interna) | go2rtc no Windows → `rtsp://192.168.100.1:8554/sala` (Generic Camera) | `camera.sala` |
| iCSee | Entrada | a fazer: RTSP 554 / ONVIF 8899 pelo IP da câmera | — |
| iCSee | Fundo | a fazer | — |

## Webcam da sala

O Home Assistant roda numa VM do Hyper-V e não enxerga a webcam do Windows. O [go2rtc](https://github.com/AlexxIT/go2rtc) roda no Windows, lê a webcam com o ffmpeg e entrega um fluxo RTSP.

- Instalação: `casa/webcam/instalar-webcam.bat` (pede administrador). Copia para `C:\Coelho\webcam`, cria a configuração, a tarefa "Coelho webcam" (ao entrar no Windows, escondida) e as regras de firewall.
- Segurança: a porta 8554 só aceita o Home Assistant (192.168.100.6). Uma regra de bloqueio para o go2rtc vale mesmo se alguém clicar em "Permitir" no aviso do Windows. A tela do go2rtc (1984) só abre no próprio notebook.
- Privacidade: a webcam só liga quando alguém abre a imagem. Nada é gravado e nada vai para o painel na internet.
- A tampa do notebook precisa ficar aberta e virada para a sala.
- A webcam integrada não aceitou 1280x720 a 15 fps; ficou no formato padrão dela.

## Regras combinadas
- Vídeo ao vivo só dentro de casa (Home Assistant). Para fora, só a foto do alerta pelo Telegram.
- Câmera interna: alerta e gravação apenas quando a casa estiver vazia.
