#!/bin/bash
set -e
cd "$(dirname "$0")"
clang++ -std=c++17 -O3 -fobjc-arc -framework Cocoa -framework Metal -framework MetalKit -framework QuartzCore -framework AVFoundation -framework CoreVideo -framework CoreMedia flight.mm -o Flight
