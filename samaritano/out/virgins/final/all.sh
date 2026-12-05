#!/bin/bash
cd /home/user/H/samaritano
out/virgins/final/chunk.sh partA 0-1699
out/virgins/final/chunk.sh partB 1700-3399
out/virgins/final/chunk.sh partC 3400-5099
out/virgins/final/chunk.sh partD 5100-6672
echo ALLDONE > out/virgins/final/all.done
