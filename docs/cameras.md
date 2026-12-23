# Câmeras da casa

| Câmera | Onde | Como chega no Home Assistant | Entidade |
|---|---|---|---|
| Webcam do notebook | Sala (interna) | go2rtc no Windows → `rtsp://192.168.100.1:8554/sala` (Generic Camera) | `camera.sala` |
| iCSee (192.168.15.9) | Entrada | go2rtc (protocolo DVRIP, porta 34567) → `rtsp://192.168.100.1:8554/entrada` | `camera.entrada` |
| Intelbras Allo (192.168.15.14) | Portão (videoporteiro) | Sem vídeo local: recusa 554, 80, 8000 e 34567; só app/nuvem. A campainha chega pela notificação do app no celular | `input_boolean.campainha_tocou` |
| iCSee (192.168.15.13) | Fundo | go2rtc (DVRIP) → `rtsp://192.168.100.1:8554/fundo` | `camera.fundo` |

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

## Câmeras iCSee
- Achadas com `casa/webcam/procurar-cameras.bat` (varre 192.168.15.x nas portas 34567, 554, 8899 e 80). Só a 34567 (DVRIP, protocolo próprio da Xiongmai/iCSee) estava aberta: RTSP e ONVIF desligados.
- O go2rtc lê o DVRIP direto e entrega RTSP para o Home Assistant, com o mesmo firewall da webcam.
- **Pendente:** as câmeras estavam sem senha (admin vazio). Depois de definir a senha no app iCSee, a senha vai no endereço do go2rtc (digitada pelo morador, nunca pelo Claude).

## Detecção de movimento (Coelho vigia)
- `ffmpeg_motion` no Home Assistant, um sensor por câmera (`binary_sensor.movimento_entrada`, `_fundo`, `_sala`). As iCSee usam o subfluxo (mais leve).
- Os sensores ficam parados e só rodam com `input_boolean.casa_vazia` ligado (automações `coelho_vigia_liga` e `coelho_vigia_desliga`). Assim a webcam da sala só acende com a casa vazia e o notebook não gasta processamento à toa.
- Configuração em `casa/home-assistant/coelho-vigia.yaml`. Editor de arquivos (File editor) instalado no Home Assistant para isso.

### Ajustes depois do primeiro teste (23/12)
- O detector do fundo caiu 10 s depois de ligar o modo: a câmera parou de responder (`i/o timeout` no go2rtc), provavelmente Wi-Fi fraco. O `ffmpeg_motion` não volta sozinho, então entrou a automação `coelho_vigia_religa`.
- Entrada e fundo passaram de `changes: 10` para `changes: 6` (mais sensíveis): a pessoa ocupa pouco do quadro nas câmeras externas.
- Segundo teste: o fundo ficou ligado e recebendo vídeo (640x360, H.264), mas não disparou, e a sala também não. O `ffmpeg_motion` mede a mudança da imagem inteira (filtro de cena do ffmpeg); uma pessoa que ocupa pouco do quadro muda só 1–3%. Ficou `changes: 2` nas externas e `3` na sala.
- Nos testes de 23/12 cada câmera iCSee derrubou a conexão uma vez, poucos segundos depois de abrir (`i/o timeout` no go2rtc), com o sinal bom no app. A religação automática resolveu (entrada voltou em 30 s e detectou). O tempo caiu para 10 s.

## Campainha (Intelbras Allo)
- A Allo não entrega vídeo na rede local (testado em 23/12 pelo go2rtc: RTSP, ONVIF e DVRIP recusados). Funciona só pelo app Intelbras Allo.
- Caminho: o app do Home Assistant no celular do André lê as notificações (sensor "Last notification"). Notificação de um app da Intelbras → automação `coelho_campainha`: liga `input_boolean.campainha_tocou` por 20 s e a Alexa avisa "Tem alguém no portão".
- O vigia trata a campainha sempre (com ou sem modo ligado): foto da câmera da entrada, descrição do Claude e visita combinada, para os dois moradores.
- Depende do celular do André ligado e com o app Allo recebendo a chamada.

## Fotos no momento certo (23/12)
| Caminho | Tempo da foto |
|---|---|
| Home Assistant → RTSP H.264 (antes) | 6–8 s |
| Home Assistant → canal MJPEG do go2rtc (`*_foto`) | ~2,2 s |
| API do go2rtc direto | ~1 s (não usado: exigiria abrir a API de controle) |

O vigia tira 3 fotos com 0,5 s entre o fim de uma e o início da outra e manda as três ao Claude, que devolve a melhor.
