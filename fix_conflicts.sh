#!/bin/bash
files=$(git grep -l "<<<<<<< HEAD")
for file in $files; do
    echo "Fixing $file"
    sed -i '/<<<<<<< HEAD/,/>>>>>>>/d' "$file"
    sed -i '/=======/d' "$file"
done
