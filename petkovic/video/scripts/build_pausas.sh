#!/bin/bash
# Gera os trechos de pausa (com áudio original, 4 a 6 s cada) e os trechos mudos de apoio visual.
# Origem: arquivos enviados pelo usuário em /root/.claude/uploads (não versionados).
set -e
cd "$(dirname "$0")/.."
U=/root/.claude/uploads/bdddd984-a0d7-5dca-9d31-272ab85dc3a0
FANT=$U/a793884a-545884.mp4
PILOT=$U/36a44ec1-545730.mp4
QUIZ=$U/e4facc74-1000094204.mp4
ENTR=$U/0e2b4cb7-545535.mp4
BLUR='split=2[a][b];[a]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,boxblur=20:2[bg];[b]scale=-2:720[fg];[bg][fg]overlay=(W-w)/2:0,setsar=1,fps=30'
AUD='-c:a aac -b:a 160k -ar 48000 -ac 2'
# pausas com som (roteiro: 3 a 6 s; quatro no vídeo)
# Fantasia: jogo do programa (5 s)
ffmpeg -y -loglevel error -ss 142 -t 5 -i "$FANT" -filter_complex "[0:v]$BLUR[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p $AUD public/clips/pausa_fantasia.mp4
# Bom Dia & Cia: abertura com Auê Auê (5 s)
ffmpeg -y -loglevel error -ss 0 -t 5 -i "$PILOT" -filter_complex "[0:v]$BLUR[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p $AUD public/clips/pausa_pilot.mp4
# Ligação ao vivo (4 s)
ffmpeg -y -loglevel error -ss 24 -t 4 -i "$QUIZ" -filter_complex "[0:v]$BLUR[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p $AUD public/clips/pausa_quiz.mp4
# Entrevista: trecho sobre a freada (6 s). Começa depois de "o resgate ... filho" e antes de qualquer outro assunto sensível.
ffmpeg -y -loglevel error -ss 481 -t 6 -i "$ENTR" -filter_complex "[0:v]$BLUR[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p $AUD public/clips/pausa_entrevista.mp4
# apoio visual mudo
ffmpeg -y -loglevel error -ss 20 -t 8 -i "$PILOT" -an -filter_complex "[0:v]$BLUR[v]" -map "[v]" -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p public/clips/bdc_pilot.mp4
ffmpeg -y -loglevel error -ss 457 -t 8 -i "$FANT" -an -filter_complex "[0:v]$BLUR[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p public/clips/fantasia_grupo.mp4
echo "clips ok"
