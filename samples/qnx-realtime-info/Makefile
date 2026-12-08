# QNX Neutrino RTOS Clock & Syspage Telemetry Sample (QNXForge)
TARGET_VARIANT ?= 12.2.0,gcc_ntox86_64
CC := qcc
CFLAGS ?= -Wall -Wextra -g -O0
OUT_DIR := build/x86_64
APP_NAME := qnx_realtime_info
TARGET_BIN := $(OUT_DIR)/$(APP_NAME)
SRCS := src/main.c

.PHONY: all clean

all: $(TARGET_BIN)

$(TARGET_BIN): $(SRCS)
	mkdir -p $(OUT_DIR)
	$(CC) -V$(TARGET_VARIANT) $(CFLAGS) -o $(TARGET_BIN) $(SRCS)

clean:
	rm -rf build
