#!/bin/bash
# usage: chunk.sh <name> <from-to>   (one tab at a time: concurrent tabs corrupt frames under SwiftShader)
cd /home/user/H/samaritano
npx remotion render src/index.ts Virgins out/virgins/final/$1.mp4 --frames=$2 --gl=angle --browser-executable=/opt/pw-browsers/chromium --concurrency=1 --timeout=300000 --codec=h264 --crf=18 > out/virgins/final/$1.log 2>&1
echo EXIT $? >> out/virgins/final/$1.log
