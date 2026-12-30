#!/usr/bin/env python3
"""
Uni+ 圓•宇宙 V1.1 Cantonese & English Voice Production Pipeline.

Zero external pip dependencies — pure Python 3.12 stdlib + native OS shared
libraries via ctypes:
  - libsoxr.so.0     (high-quality resampling to 48 kHz)
  - libmp3lame.so.0  (CBR 48 kHz / 128 kbps / Mono MP3 encoding)
  - libmpg123.so.0   (post-encode MP3 decoding to verify output quality & LUFS)

Modes:
  --dry-run       Audit all 8 tracks in scripts/voice_manifest.json (zero raw
                  math symbols, Cantonese clause length <= 18), execute a
                  synthetic 2s 1 kHz -12 dBFS -> -20.5 LUFS mastering/MP3
                  round-trip self-test, and build a preview review page
                  (makes ZERO paid MiniMax API calls).
  --test-voices   Synthesize S0 across tour_zh & tour_en.
  --all           Synthesize all 8 tracks (skips cached matches unless --force).
  --track <id|scene>  Filter by track ID (e.g. tour_zh_00_s0) or scene (s0).
  --only <track>  Filter by track group: tour_zh or tour_en.
  --takes <N>     Synthesize N takes per track (non-cue tracks).
  --force         Re-synthesize even if text/voice SHA-256 matches manifest.
  --review-html   Regenerate Human Ear listening review page without TTS calls.
"""

from __future__ import annotations

import argparse
from array import array
import ctypes
from ctypes import byref, c_char_p, c_double, c_float, c_int, c_long, c_short, c_size_t, c_ubyte, c_uint, c_void_p
from datetime import datetime, timezone
import hashlib
import html
import json
import math
import os
from pathlib import Path
import re
import shutil
import struct
import sys
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
VOICE_MANIFEST_PATH = ROOT / "scripts" / "voice_manifest.json"
AUDIO_DIR = ROOT / "audio"
AUDIO_MANIFEST_PATH = AUDIO_DIR / "manifest.json"

SCRATCH_BASE = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/feb9a46f-2b38-4f5c-8239-3c681b2f3ec3/scratch"
)
SMOKE_DIR = SCRATCH_BASE / "circle-voice-smoke"
REVIEW_DIR = ROOT

TARGET_SR = 48000
TARGET_KBPS = 128
TARGET_CHANNELS = 1
TARGET_LUFS = -20.5
LUFS_TOLERANCE = 0.7  # [-21.2, -19.8]
# Apply slight headroom under -1.5 dBFS so lossy MP3 frame quantization stays <= -1.5 dBFS
PEAK_CEILING_DBFS = -1.8
PEAK_VERIFY_DBFS = -1.5
PEAK_CEILING_LINEAR = 10.0 ** (PEAK_CEILING_DBFS / 20.0)
SOFT_KNEE_START = 0.74

FORBIDDEN_TTS_CHARS = set("★✓✗⚠·—–→⇒|∠⊥△≠≈°φθ²⁻¹*≥≤³ˣ₁₂′×−Δ∞±$/_<>+=[") | {"]"}
BANNED_DOC_STRINGS = [
    "dedup_ban_placeholder",
    "扣分",
    "中伏",
    "垂直",
    "直角",
]
CLAUSE_SPLIT_RE = re.compile(r"[。，、！？：；]+")

MPEG1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
MPEG1_SAMPLERATES = [44100, 48000, 32000, 0]

# ITU-R BS.1770-4 K-Weighting biquad coefficients at 48000 Hz
K_STAGE1_B = (1.53512485958697, -2.69169618940638, 1.19839281085285)
K_STAGE1_A = (1.0, -1.69065929318241, 0.73248077421585)
K_STAGE2_B = (1.0, -2.0, 1.0)
K_STAGE2_A = (1.0, -1.99004745483398, 0.99007225036621)


class NativeAudioLibs:
    """Lazy-loaded ctypes bindings for libsoxr, libmp3lame, and libmpg123."""

    def __init__(self) -> None:
        self.soxr = self._load("libsoxr.so.0")
        self.lame = self._load("libmp3lame.so.0")
        self.mpg123 = self._load("libmpg123.so.0")
        self._bind_signatures()

    @staticmethod
    def _load(name: str) -> ctypes.CDLL:
        try:
            return ctypes.CDLL(name)
        except OSError as exc:
            raise RuntimeError(f"Failed to load required native library {name}: {exc}") from exc

    def _bind_signatures(self) -> None:
        self.soxr.soxr_oneshot.argtypes = [
            c_double,
            c_double,
            c_uint,
            c_void_p,
            c_size_t,
            ctypes.POINTER(c_size_t),
            c_void_p,
            c_size_t,
            ctypes.POINTER(c_size_t),
            c_void_p,
            c_void_p,
            c_void_p,
        ]
        self.soxr.soxr_oneshot.restype = c_char_p

        self.lame.lame_init.argtypes = []
        self.lame.lame_init.restype = c_void_p
        for fn in (
            "lame_set_in_samplerate",
            "lame_set_out_samplerate",
            "lame_set_num_channels",
            "lame_set_mode",
            "lame_set_brate",
            "lame_set_VBR",
            "lame_set_quality",
            "lame_set_bWriteVbrTag",
        ):
            f = getattr(self.lame, fn)
            f.argtypes = [c_void_p, c_int]
            f.restype = c_int
        self.lame.lame_set_scale.argtypes = [c_void_p, c_float]
        self.lame.lame_set_scale.restype = c_int
        self.lame.lame_init_params.argtypes = [c_void_p]
        self.lame.lame_init_params.restype = c_int
        self.lame.lame_encode_buffer.argtypes = [
            c_void_p,
            ctypes.POINTER(c_short),
            ctypes.POINTER(c_short),
            c_int,
            ctypes.POINTER(c_ubyte),
            c_int,
        ]
        self.lame.lame_encode_buffer.restype = c_int
        self.lame.lame_encode_flush.argtypes = [c_void_p, ctypes.POINTER(c_ubyte), c_int]
        self.lame.lame_encode_flush.restype = c_int
        self.lame.lame_close.argtypes = [c_void_p]
        self.lame.lame_close.restype = c_int

        self.mpg123.mpg123_init.argtypes = []
        self.mpg123.mpg123_init.restype = c_int
        self.mpg123.mpg123_new.argtypes = [c_char_p, ctypes.POINTER(c_int)]
        self.mpg123.mpg123_new.restype = c_void_p
        self.mpg123.mpg123_format_none.argtypes = [c_void_p]
        self.mpg123.mpg123_format_none.restype = c_int
        self.mpg123.mpg123_format.argtypes = [c_void_p, c_long, c_int, c_int]
        self.mpg123.mpg123_format.restype = c_int
        self.mpg123.mpg123_open.argtypes = [c_void_p, c_char_p]
        self.mpg123.mpg123_open.restype = c_int
        self.mpg123.mpg123_getformat.argtypes = [
            c_void_p,
            ctypes.POINTER(c_long),
            ctypes.POINTER(c_int),
            ctypes.POINTER(c_int),
        ]
        self.mpg123.mpg123_getformat.restype = c_int
        self.mpg123.mpg123_read.argtypes = [c_void_p, ctypes.POINTER(c_ubyte), c_size_t, ctypes.POINTER(c_size_t)]
        self.mpg123.mpg123_read.restype = c_int
        self.mpg123.mpg123_close.argtypes = [c_void_p]
        self.mpg123.mpg123_close.restype = c_int
        self.mpg123.mpg123_delete.argtypes = [c_void_p]
        self.mpg123.mpg123_delete.restype = None

        rc = self.mpg123.mpg123_init()
        if rc != 0:
            raise RuntimeError(f"mpg123_init failed with code {rc}")


_LIBS: NativeAudioLibs | None = None


def get_libs() -> NativeAudioLibs:
    global _LIBS
    if _LIBS is None:
        _LIBS = NativeAudioLibs()
    return _LIBS


def parse_wav_bytes(wav_bytes: bytes) -> tuple[list[float], int]:
    if len(wav_bytes) < 44 or wav_bytes[0:4] != b"RIFF" or wav_bytes[8:12] != b"WAVE":
        raise ValueError("Invalid RIFF/WAVE header")

    pos = 12
    audio_fmt = None
    channels = None
    sample_rate = None
    bits_per_sample = None
    data_chunk = None

    while pos + 8 <= len(wav_bytes):
        chunk_id = wav_bytes[pos : pos + 4]
        chunk_size = struct.unpack_from("<I", wav_bytes, pos + 4)[0]
        payload_start = pos + 8
        payload_end = min(len(wav_bytes), payload_start + chunk_size)
        payload = wav_bytes[payload_start:payload_end]

        if chunk_id == b"fmt " and len(payload) >= 16:
            audio_fmt, channels, sample_rate, _, _, bits_per_sample = struct.unpack_from("<HHIIHH", payload, 0)
            if audio_fmt == 0xFFFE and len(payload) >= 40:
                audio_fmt = struct.unpack_from("<H", payload, 24)[0]
        elif chunk_id == b"data":
            data_chunk = payload

        pos = payload_start + chunk_size + (chunk_size & 1)

    if data_chunk is None or audio_fmt is None or not channels or not sample_rate or not bits_per_sample:
        raise ValueError("WAV missing fmt or data chunk")

    if audio_fmt == 1 and bits_per_sample == 16:
        arr = array("h")
        usable = len(data_chunk) - (len(data_chunk) % 2)
        arr.frombytes(data_chunk[:usable])
        if sys.byteorder != "little":
            arr.byteswap()
        interleaved = [s / 32768.0 for s in arr]
    elif audio_fmt == 1 and bits_per_sample == 24:
        interleaved = []
        for i in range(0, len(data_chunk) - 2, 3):
            b0, b1, b2 = data_chunk[i], data_chunk[i + 1], data_chunk[i + 2]
            val = b0 | (b1 << 8) | (b2 << 16)
            if val & 0x800000:
                val -= 0x1000000
            interleaved.append(val / 8388608.0)
    elif audio_fmt == 1 and bits_per_sample == 32:
        arr = array("i")
        usable = len(data_chunk) - (len(data_chunk) % 4)
        arr.frombytes(data_chunk[:usable])
        if sys.byteorder != "little":
            arr.byteswap()
        interleaved = [s / 2147483648.0 for s in arr]
    elif audio_fmt == 3 and bits_per_sample == 32:
        arr = array("f")
        usable = len(data_chunk) - (len(data_chunk) % 4)
        arr.frombytes(data_chunk[:usable])
        if sys.byteorder != "little":
            arr.byteswap()
        interleaved = [float(s) for s in arr]
    else:
        raise ValueError(f"Unsupported WAV format={audio_fmt} bits={bits_per_sample}")

    if channels == 1:
        mono = interleaved
    else:
        n_frames = len(interleaved) // channels
        inv_ch = 1.0 / channels
        mono = [
            sum(interleaved[f * channels + c] for c in range(channels)) * inv_ch
            for f in range(n_frames)
        ]

    return mono, sample_rate


def resample_to_48k(samples: list[float], in_rate: int) -> list[float]:
    if in_rate == TARGET_SR or not samples:
        return list(samples)
    libs = get_libs()
    n_in = len(samples)
    in_arr = (c_float * n_in)(*samples)
    out_cap = int(math.ceil(n_in * (TARGET_SR / float(in_rate)))) + 256
    out_arr = (c_float * out_cap)()
    idone = c_size_t(0)
    odone = c_size_t(0)
    err = libs.soxr.soxr_oneshot(
        c_double(float(in_rate)),
        c_double(float(TARGET_SR)),
        c_uint(1),
        in_arr,
        c_size_t(n_in),
        byref(idone),
        out_arr,
        c_size_t(out_cap),
        byref(odone),
        None,
        None,
        None,
    )
    if err is not None:
        raise RuntimeError(f"soxr_oneshot failed: {err.decode('utf-8', 'replace')}")
    return [float(out_arr[i]) for i in range(odone.value)]


def _apply_biquad(samples: list[float], b: tuple[float, float, float], a: tuple[float, float, float]) -> list[float]:
    b0, b1, b2 = b
    _, a1, a2 = a
    x1 = 0.0
    x2 = 0.0
    y1 = 0.0
    y2 = 0.0
    out = [0.0] * len(samples)
    for idx, x0 in enumerate(samples):
        y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        out[idx] = y0
        x2 = x1
        x1 = x0
        y2 = y1
        y1 = y0
    return out


def measure_lufs_48k(samples: list[float]) -> float:
    if not samples:
        return -70.0
    s1 = _apply_biquad(samples, K_STAGE1_B, K_STAGE1_A)
    k_weighted = _apply_biquad(s1, K_STAGE2_B, K_STAGE2_A)

    win = int(0.400 * TARGET_SR)
    hop = int(0.100 * TARGET_SR)

    if len(k_weighted) < win:
        z = sum(y * y for y in k_weighted) / max(1, len(k_weighted))
        return -70.0 if z <= 1e-12 else (-0.691 + 10.0 * math.log10(z))

    sq = [y * y for y in k_weighted]
    prefix = [0.0] * (len(sq) + 1)
    acc = 0.0
    for i, val in enumerate(sq):
        acc += val
        prefix[i + 1] = acc

    block_powers: list[float] = []
    inv_win = 1.0 / win
    for start in range(0, len(sq) - win + 1, hop):
        z_j = (prefix[start + win] - prefix[start]) * inv_win
        if z_j > 1e-12:
            l_j = -0.691 + 10.0 * math.log10(z_j)
            if l_j > -70.0:
                block_powers.append(z_j)

    if not block_powers:
        return -70.0

    gamma_a_mean = sum(block_powers) / len(block_powers)
    gamma_r = -0.691 + 10.0 * math.log10(gamma_a_mean) - 10.0
    rel_threshold_z = 10.0 ** ((gamma_r + 0.691) / 10.0)
    gated = [z for z in block_powers if z > rel_threshold_z]
    if not gated:
        return -0.691 + 10.0 * math.log10(gamma_a_mean)
    mean_gated = sum(gated) / len(gated)
    return -0.691 + 10.0 * math.log10(mean_gated)


def _soft_limit_peaks(samples: list[float]) -> list[float]:
    peak = max((abs(x) for x in samples), default=0.0)
    if peak <= PEAK_CEILING_LINEAR:
        return samples
    headroom = PEAK_CEILING_LINEAR - SOFT_KNEE_START
    limited: list[float] = []
    for x in samples:
        ax = abs(x)
        if ax <= SOFT_KNEE_START:
            limited.append(x)
        else:
            excess = ax - SOFT_KNEE_START
            compressed = SOFT_KNEE_START + headroom * math.tanh(excess / headroom)
            limited.append(compressed if x >= 0 else -compressed)
    return limited


def trim_silence_48k(
    samples: list[float],
    thresh: float = 0.0025,
    pad_sec: float = 0.06,
    fade_sec: float = 0.01,
) -> list[float]:
    if not samples:
        return []
    n = len(samples)
    first = None
    for i, x in enumerate(samples):
        if abs(x) >= thresh:
            first = i
            break
    if first is None:
        return list(samples)
    last = n - 1
    for i in range(n - 1, -1, -1):
        if abs(samples[i]) >= thresh:
            last = i
            break
    pad = int(TARGET_SR * pad_sec)
    s0 = max(0, first - pad)
    s1 = min(n, last + 1 + pad)
    trimmed = list(samples[s0:s1])
    fade = min(int(TARGET_SR * fade_sec), len(trimmed) // 4)
    if fade > 0:
        for i in range(fade):
            w = i / float(fade)
            trimmed[i] *= w
            trimmed[-1 - i] *= w
    return trimmed


def master_samples_48k(samples: list[float], target_lufs: float = TARGET_LUFS) -> tuple[list[float], float, float]:
    if not samples:
        raise ValueError("Cannot master empty audio buffer")

    current = list(samples)
    for _ in range(3):
        pre_lufs = measure_lufs_48k(current)
        if pre_lufs <= -69.0:
            break
        gain_db = target_lufs - pre_lufs
        gain = 10.0 ** (gain_db / 20.0)
        scaled = [x * gain for x in current]
        current = _soft_limit_peaks(scaled)

    post_lufs = measure_lufs_48k(current)
    peak = max((abs(x) for x in current), default=0.0)
    peak_dbfs = -120.0 if peak <= 1e-12 else 20.0 * math.log10(peak)
    return current, post_lufs, peak_dbfs


def encode_mp3_48k_128k_mono(samples: list[float], out_path: Path) -> None:
    libs = get_libs()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    pcm_shorts = [max(-32768, min(32767, int(round(s * 32767.0)))) for s in samples]
    n_samples = len(pcm_shorts)

    gfp = libs.lame.lame_init()
    if not gfp:
        raise RuntimeError("lame_init returned NULL")
    try:
        libs.lame.lame_set_in_samplerate(gfp, c_int(TARGET_SR))
        libs.lame.lame_set_out_samplerate(gfp, c_int(TARGET_SR))
        libs.lame.lame_set_num_channels(gfp, c_int(TARGET_CHANNELS))
        libs.lame.lame_set_mode(gfp, c_int(3))  # MONO
        libs.lame.lame_set_brate(gfp, c_int(TARGET_KBPS))
        libs.lame.lame_set_VBR(gfp, c_int(0))  # CBR
        libs.lame.lame_set_quality(gfp, c_int(2))
        libs.lame.lame_set_bWriteVbrTag(gfp, c_int(0))
        libs.lame.lame_set_scale(gfp, c_float(1.0 / 0.95))
        if libs.lame.lame_init_params(gfp) < 0:
            raise RuntimeError("lame_init_params failed")

        encoded = bytearray()
        chunk_size = 115200
        mp3buf_cap = int(1.25 * chunk_size + 8192)
        mp3buf = (c_ubyte * mp3buf_cap)()

        for start in range(0, n_samples, chunk_size):
            chunk = pcm_shorts[start : start + chunk_size]
            c_len = len(chunk)
            pcm_arr = (c_short * c_len)(*chunk)
            written = libs.lame.lame_encode_buffer(gfp, pcm_arr, pcm_arr, c_int(c_len), mp3buf, c_int(mp3buf_cap))
            if written < 0:
                raise RuntimeError(f"lame_encode_buffer error {written}")
            if written > 0:
                encoded.extend(bytes(mp3buf[:written]))

        flushed = libs.lame.lame_encode_flush(gfp, mp3buf, c_int(mp3buf_cap))
        if flushed < 0:
            raise RuntimeError(f"lame_encode_flush error {flushed}")
        if flushed > 0:
            encoded.extend(bytes(mp3buf[:flushed]))

        out_path.write_bytes(bytes(encoded))
    finally:
        libs.lame.lame_close(gfp)


def inspect_mp3_frames(mp3_bytes: bytes) -> dict:
    pos = 0
    if len(mp3_bytes) >= 10 and mp3_bytes[0:3] == b"ID3":
        tag_size = (
            ((mp3_bytes[6] & 0x7F) << 21)
            | ((mp3_bytes[7] & 0x7F) << 14)
            | ((mp3_bytes[8] & 0x7F) << 7)
            | (mp3_bytes[9] & 0x7F)
        )
        pos = 10 + tag_size

    frames = 0
    rates: set[int] = set()
    bitrates: set[int] = set()
    channels_seen: set[int] = set()

    while pos + 4 <= len(mp3_bytes):
        b0, b1, b2, b3 = mp3_bytes[pos], mp3_bytes[pos + 1], mp3_bytes[pos + 2], mp3_bytes[pos + 3]
        if b0 != 0xFF or (b1 & 0xE0) != 0xE0:
            pos += 1
            continue
        ver = (b1 >> 3) & 0x3
        layer = (b1 >> 1) & 0x3
        br_idx = (b2 >> 4) & 0xF
        sr_idx = (b2 >> 2) & 0x3
        padding = (b2 >> 1) & 0x1
        ch_mode = (b3 >> 6) & 0x3

        if ver != 3 or layer != 1:
            pos += 1
            continue
        br = MPEG1_L3_BITRATES[br_idx]
        sr = MPEG1_SAMPLERATES[sr_idx]
        if br <= 0 or sr <= 0:
            pos += 1
            continue
        frame_len = (144 * br * 1000) // sr + padding
        if pos + frame_len > len(mp3_bytes):
            break

        is_info_frame = frames == 0 and pos + 40 <= len(mp3_bytes) and mp3_bytes[pos + 36 : pos + 40] in (b"Xing", b"Info")
        if not is_info_frame:
            frames += 1
            rates.add(sr)
            bitrates.add(br)
            channels_seen.add(1 if ch_mode == 3 else 2)
        pos += frame_len

    if frames == 0:
        raise RuntimeError("No valid MPEG1 Layer III frames found in output MP3")
    duration_sec = (frames * 1152.0) / float(next(iter(rates)))
    return {
        "frames": frames,
        "sampleRate": sorted(rates)[0],
        "bitrateKbps": sorted(bitrates)[0],
        "channels": sorted(channels_seen)[0],
        "durationSec": round(duration_sec, 3),
    }


def decode_mp3_to_48k(mp3_path: Path) -> list[float]:
    libs = get_libs()
    err = c_int(0)
    mh = libs.mpg123.mpg123_new(None, byref(err))
    if not mh:
        raise RuntimeError(f"mpg123_new failed with err={err.value}")
    pcm_raw = bytearray()
    try:
        libs.mpg123.mpg123_format_none(mh)
        libs.mpg123.mpg123_format(mh, c_long(TARGET_SR), c_int(TARGET_CHANNELS), c_int(0x0D0))
        rc = libs.mpg123.mpg123_open(mh, str(mp3_path).encode("utf-8"))
        if rc != 0:
            raise RuntimeError(f"mpg123_open({mp3_path}) failed with code {rc}")

        rate = c_long(0)
        ch = c_int(0)
        enc = c_int(0)
        if libs.mpg123.mpg123_getformat(mh, byref(rate), byref(ch), byref(enc)) != 0:
            raise RuntimeError(f"mpg123_getformat failed on {mp3_path}")
        if rate.value != TARGET_SR or ch.value != TARGET_CHANNELS or enc.value != 0x0D0:
            raise RuntimeError(f"mpg123 unexpected decoded format rate={rate.value} ch={ch.value} enc={hex(enc.value)}")

        buf_bytes = 65536
        outbuf = (c_ubyte * buf_bytes)()
        done = c_size_t(0)
        while True:
            rc = libs.mpg123.mpg123_read(mh, outbuf, c_size_t(buf_bytes), byref(done))
            if done.value > 0:
                pcm_raw.extend(bytes(outbuf[: done.value]))
            if rc == 0:
                continue
            if rc == -11:
                libs.mpg123.mpg123_getformat(mh, byref(rate), byref(ch), byref(enc))
                continue
            if rc == -12:
                break
            raise RuntimeError(f"mpg123_read failed with code {rc}")
    finally:
        libs.mpg123.mpg123_close(mh)
        libs.mpg123.mpg123_delete(mh)

    arr = array("h")
    usable = len(pcm_raw) - (len(pcm_raw) % 2)
    arr.frombytes(bytes(pcm_raw[:usable]))
    if sys.byteorder != "little":
        arr.byteswap()
    return [s / 32768.0 for s in arr]


def decode_and_verify_mp3(mp3_path: Path, min_duration_sec: float = 0.8) -> dict:
    mp3_bytes = mp3_path.read_bytes()
    header_info = inspect_mp3_frames(mp3_bytes)
    if header_info["sampleRate"] != TARGET_SR:
        raise RuntimeError(f"{mp3_path.name}: MP3 header sampleRate={header_info['sampleRate']}, expected {TARGET_SR}")
    if header_info["bitrateKbps"] != TARGET_KBPS:
        raise RuntimeError(f"{mp3_path.name}: MP3 header bitrate={header_info['bitrateKbps']}, expected {TARGET_KBPS}")
    if header_info["channels"] != TARGET_CHANNELS:
        raise RuntimeError(f"{mp3_path.name}: MP3 header channels={header_info['channels']}, expected {TARGET_CHANNELS}")
    if header_info["durationSec"] < min_duration_sec:
        raise RuntimeError(f"{mp3_path.name}: duration {header_info['durationSec']}s < {min_duration_sec}s")

    decoded = decode_mp3_to_48k(mp3_path)
    post_lufs = measure_lufs_48k(decoded)
    peak = max((abs(s) for s in decoded), default=0.0)
    peak_dbfs = -120.0 if peak <= 1e-12 else 20.0 * math.log10(peak)
    if abs(post_lufs - TARGET_LUFS) > LUFS_TOLERANCE:
        raise RuntimeError(
            f"{mp3_path.name}: post-encode LUFS {post_lufs:.2f} outside [{TARGET_LUFS - LUFS_TOLERANCE:.1f}, {TARGET_LUFS + LUFS_TOLERANCE:.1f}]"
        )
    if peak_dbfs > PEAK_VERIFY_DBFS:
        raise RuntimeError(f"{mp3_path.name}: post-encode peak {peak_dbfs:.2f} dBFS exceeds {PEAK_VERIFY_DBFS} dBFS ceiling")

    sha256 = hashlib.sha256(mp3_bytes).hexdigest()
    return {
        **header_info,
        "lufs": round(post_lufs, 2),
        "peakDbfs": round(peak_dbfs, 2),
        "sizeBytes": len(mp3_bytes),
        "sha256": sha256,
    }


def load_voice_manifest() -> dict:
    if not VOICE_MANIFEST_PATH.exists():
        raise FileNotFoundError(f"Missing {VOICE_MANIFEST_PATH}")
    return json.loads(VOICE_MANIFEST_PATH.read_text(encoding="utf-8"))


def audit_manifest(manifest: dict) -> dict:
    tracks = manifest.get("tracks", [])
    if len(tracks) != 8:
        raise RuntimeError(f"Expected 8 tracks in voice_manifest.json, found {len(tracks)}")

    voices = manifest.get("voices", {})
    for group in ("tour_zh", "tour_en"):
        if group not in voices:
            raise RuntimeError(f"Missing voice profile '{group}' in voice_manifest.json")

    errors: list[str] = []
    warnings: list[str] = []
    seen_ids: set[str] = set()
    seen_outfiles: set[str] = set()
    max_zh_clause_len = 0
    total_cues = 0

    for idx, t in enumerate(tracks):
        tid = t.get("id", f"idx_{idx}")
        out_file = t.get("outFile", "")
        group = t.get("track", "")
        tts = t.get("ttsInput", "")
        cues = t.get("cues") or []

        if tid in seen_ids:
            errors.append(f"Duplicate track id: {tid}")
        seen_ids.add(tid)
        if out_file in seen_outfiles:
            errors.append(f"Duplicate outFile: {out_file}")
        seen_outfiles.add(out_file)
        if group not in voices:
            errors.append(f"{tid}: unknown track group '{group}'")
        if not tts or not tts.strip():
            errors.append(f"{tid}: empty ttsInput")
        expected_cues = 5 if t.get("sceneIdx") == 0 else 4
        if len(cues) != expected_cues:
            errors.append(f"{tid}: expected {expected_cues} cues, found {len(cues)}")

        tts_items = [(tid, tts)]
        for ci, cue in enumerate(cues):
            total_cues += 1
            ctts = cue.get("ttsInput", "")
            if not ctts or not ctts.strip():
                errors.append(f"{tid}[cue {ci}]: empty ttsInput")
            else:
                tts_items.append((f"{tid}[{cue.get('cueCode', ci)}]", ctts))

        for label, text_val in tts_items:
            bad_chars = sorted({ch for ch in text_val if ch in FORBIDDEN_TTS_CHARS})
            if bad_chars:
                errors.append(f"{label}: forbidden raw symbol(s) in ttsInput: {bad_chars}")
            if group == "tour_zh":
                clauses = [c.strip() for c in CLAUSE_SPLIT_RE.split(text_val) if c.strip()]
                for cl in clauses:
                    compact_len = len(cl.replace(" ", ""))
                    if compact_len > max_zh_clause_len:
                        max_zh_clause_len = compact_len
                    if compact_len > 18:
                        errors.append(f"{label}: Cantonese clause exceeds 18 chars ({compact_len}): '{cl}'")
                for risk_raw in ("中伏", "垂直", "直角", "切線", "切點", "切弦角", "等距", "D S E", "Uni Plus"):
                    if risk_raw in text_val:
                        errors.append(f"{label}: Cantonese ttsInput contains unguarded term '{risk_raw}'")

        for banned in BANNED_DOC_STRINGS:
            if banned in tts:
                errors.append(f"{tid}: ttsInput contains unguarded term '{banned}'")

    if errors:
        raise RuntimeError("Manifest audit failed:\n  - " + "\n  - ".join(errors))

    return {
        "trackCount": len(tracks),
        "totalCues": total_cues,
        "maxZhClauseLen": max_zh_clause_len,
        "warnings": warnings,
    }


def run_synthetic_mastering_self_test() -> dict:
    SMOKE_DIR.mkdir(parents=True, exist_ok=True)
    smoke_mp3 = SMOKE_DIR / "selftest_1khz_48k.mp3"

    in_sr = 44100
    dur = 2.0
    n = int(in_sr * dur)
    amp = 10.0 ** (-12.0 / 20.0)
    raw_44k = [amp * math.sin(2.0 * math.pi * 1000.0 * (i / float(in_sr))) for i in range(n)]

    pcm_48k = resample_to_48k(raw_44k, in_sr)
    pre_lufs = measure_lufs_48k(pcm_48k)
    mastered, mastered_lufs, mastered_peak = master_samples_48k(pcm_48k, TARGET_LUFS)
    encode_mp3_48k_128k_mono(mastered, smoke_mp3)
    verified = decode_and_verify_mp3(smoke_mp3, min_duration_sec=1.9)
    lufs_delta = abs(verified["lufs"] - TARGET_LUFS)
    if lufs_delta > 0.3:
        raise RuntimeError(f"Synthetic self-test LUFS drift {lufs_delta:.2f} LU (> 0.3 LU): got {verified['lufs']}")

    return {
        "smokeMp3": str(smoke_mp3),
        "inputSampleRate": in_sr,
        "preMasterLufs": round(pre_lufs, 2),
        "masteredLufs": round(mastered_lufs, 2),
        "masteredPeakDbfs": round(mastered_peak, 2),
        "verified": verified,
    }


def track_text_hash(track: dict, voice_cfg: dict, pron_rules: list[str], target_lufs: float, cue_gap_sec: float = 0.35) -> str:
    canonical = json.dumps(
        {
            "id": track["id"],
            "ttsInput": track["ttsInput"],
            "cues": track.get("cues") or [],
            "cueGapSec": cue_gap_sec,
            "voiceId": voice_cfg["voiceId"],
            "speed": voice_cfg["speed"],
            "languageBoost": voice_cfg["languageBoost"],
            "pronRules": pron_rules,
            "targetLufs": target_lufs,
            "sampleRate": TARGET_SR,
            "bitrateKbps": TARGET_KBPS,
            "channels": TARGET_CHANNELS,
            "peakCeiling": PEAK_CEILING_DBFS,
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class _MiniMaxFatalError(RuntimeError):
    """Non-retryable MiniMax API error (auth/param/voice validation)."""


def call_minimax_tts(api_key: str, model: str, track: dict, voice_cfg: dict, pron_rules: list[str]) -> bytes:
    api_base = os.environ.get("MINIMAX_BASE_URL", os.environ.get("MINIMAX_API_BASE", "https://api.minimax.io")).rstrip("/")
    url = api_base if api_base.endswith("/v1/t2a_v2") else f"{api_base}/v1/t2a_v2"
    payload = {
        "model": model,
        "text": track["ttsInput"],
        "stream": False,
        "output_format": "hex",
        "language_boost": voice_cfg["languageBoost"],
        "voice_setting": {
            "voice_id": voice_cfg["voiceId"],
            "speed": voice_cfg["speed"],
            "vol": 1.0,
            "pitch": 0,
        },
        "audio_setting": {
            "sample_rate": 44100,
            "bitrate": TARGET_KBPS * 1000,
            "format": "wav",
            "channel": TARGET_CHANNELS,
        },
        "pronunciation_dict": {"tone": pron_rules},
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    retryable_status_codes = {1002, 2056}
    last_err: Exception | None = None
    for attempt in range(1, 4):
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            base_resp = parsed.get("base_resp", {})
            sc = base_resp.get("status_code")
            if sc != 0:
                msg = f"MiniMax API error ({sc}): {base_resp.get('status_msg')}"
                if sc in retryable_status_codes:
                    raise RuntimeError(msg)
                raise _MiniMaxFatalError(msg)
            audio_hex = parsed.get("data", {}).get("audio", "")
            if not audio_hex:
                raise RuntimeError("MiniMax API response missing data.audio hex payload")
            return bytes.fromhex(audio_hex)
        except _MiniMaxFatalError:
            raise
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", "replace")[:300]
            last_err = RuntimeError(f"HTTP {exc.code} from MiniMax API: {err_body}")
            if exc.code not in (429, 500, 502, 503, 504):
                raise last_err from exc
        except (urllib.error.URLError, TimeoutError, RuntimeError) as exc:
            last_err = exc
        if attempt < 3:
            time.sleep(2.0 * attempt)

    raise RuntimeError(f"MiniMax synthesis failed after 3 attempts: {last_err}")


def synthesize_one_track(
    api_key: str,
    manifest: dict,
    track: dict,
    takes: int = 1,
    only_cues: set[str] | None = None,
    cue_wavs: dict[str, Path] | None = None,
    prev_rec: dict | None = None,
) -> dict:
    group = track["track"]
    voice_cfg = manifest["voices"][group]
    pron_key = "enTone" if voice_cfg["lang"] == "en" else "zhTone"
    pron_rules = manifest["pronunciationDict"][pron_key]
    cue_gap_sec = float(manifest.get("cueGapSec", 0.35))
    out_path = ROOT / track["outFile"]
    out_path.parent.mkdir(parents=True, exist_ok=True)
    SMOKE_DIR.mkdir(parents=True, exist_ok=True)
    cues = track.get("cues") or []
    cue_wavs = cue_wavs or {}

    splice_mode = bool(only_cues)
    existing_pcm_48k: list[float] | None = None
    existing_timings: dict[str, dict] = {}
    if splice_mode:
        if not cues:
            raise RuntimeError(f"{track['id']}: --only-cues requires cue-based track")
        if not out_path.exists() or not prev_rec or not prev_rec.get("cuesTiming"):
            raise RuntimeError(f"{track['id']}: --only-cues requires existing MP3 and cuesTiming in audio/manifest.json")
        existing_pcm_48k = decode_mp3_to_48k(out_path)
        for tm in prev_rec["cuesTiming"]:
            if "cueCode" in tm:
                existing_timings[tm["cueCode"]] = tm

    cues_timing: list[dict] = []
    if cues:
        gap_samples = int(TARGET_SR * cue_gap_sec)
        tail_samples = int(TARGET_SR * 0.15)
        stitched: list[float] = []
        cursor = 0
        for ci, cue in enumerate(cues):
            cue_code = cue.get("cueCode", f"c{track['sceneIdx']}-{ci + 1}")
            if splice_mode and cue_code not in only_cues:
                tm = existing_timings.get(cue_code)
                if tm is None or existing_pcm_48k is None:
                    raise RuntimeError(f"{track['id']}: missing existing timing for untouched cue '{cue_code}'")
                s0 = max(0, int(round(float(tm["tStart"]) * TARGET_SR)))
                s1 = min(len(existing_pcm_48k), int(round(float(tm["tEnd"]) * TARGET_SR)))
                cue_48k = existing_pcm_48k[s0:s1]
                print(f"  [KEEP] {cue_code} sliced [{tm['tStart']:.3f}s..{tm['tEnd']:.3f}s] from existing MP3", flush=True)
            elif cue_code in cue_wavs:
                wav_path = cue_wavs[cue_code]
                wav_bytes = wav_path.read_bytes()
                raw_samples, in_sr = parse_wav_bytes(wav_bytes)
                cue_48k = resample_to_48k(raw_samples, in_sr)
                print(f"  [WAV]  {cue_code} loaded verified take {wav_path}", flush=True)
            else:
                wav_bytes = call_minimax_tts(api_key, manifest["model"], {"ttsInput": cue["ttsInput"]}, voice_cfg, pron_rules)
                raw_samples, in_sr = parse_wav_bytes(wav_bytes)
                cue_48k = resample_to_48k(raw_samples, in_sr)
            cue_trim = trim_silence_48k(cue_48k)
            cue_master, _, _ = master_samples_48k(cue_trim, manifest["targetLufs"])
            t_start = round(cursor / float(TARGET_SR), 3)
            stitched.extend(cue_master)
            pad_after = gap_samples if ci < len(cues) - 1 else tail_samples
            stitched.extend([0.0] * pad_after)
            cursor += len(cue_master) + pad_after
            t_end = round(cursor / float(TARGET_SR), 3)
            cues_timing.append({
                "cueIdx": cue.get("cueIdx", ci),
                "cueCode": cue_code,
                "cueLabel": cue.get("cueLabel", ""),
                "subtitle": cue.get("subtitle", ""),
                "ttsInput": cue.get("ttsInput", ""),
                "riskTerms": cue.get("riskTerms", []),
                "tStart": t_start,
                "tEnd": t_end,
            })
        final_master, _, _ = master_samples_48k(stitched, manifest["targetLufs"])
        encode_mp3_48k_128k_mono(final_master, out_path)
        best_info = decode_and_verify_mp3(out_path, min_duration_sec=5.0)
        cues_timing[-1]["tEnd"] = best_info["durationSec"]
    else:
        best_info = None
        best_tmp_path: Path | None = None
        best_err = 999.0
        for take_idx in range(1, takes + 1):
            wav_bytes = call_minimax_tts(api_key, manifest["model"], track, voice_cfg, pron_rules)
            raw_samples, in_sr = parse_wav_bytes(wav_bytes)
            pcm_48k = resample_to_48k(raw_samples, in_sr)
            mastered, _, _ = master_samples_48k(pcm_48k, manifest["targetLufs"])
            if takes > 1:
                take_path = SMOKE_DIR / f"{track['id']}_take{take_idx}.mp3"
                encode_mp3_48k_128k_mono(mastered, take_path)
                info = decode_and_verify_mp3(take_path, min_duration_sec=1.0)
                lufs_err = abs(info["lufs"] - manifest["targetLufs"])
                if lufs_err < best_err:
                    best_err = lufs_err
                    best_info = info
                    best_tmp_path = take_path
            else:
                encode_mp3_48k_128k_mono(mastered, out_path)
                best_info = decode_and_verify_mp3(out_path, min_duration_sec=1.0)
        if takes > 1 and best_tmp_path is not None:
            shutil.copy2(best_tmp_path, out_path)

    assert best_info is not None
    rec = {
        "id": track["id"],
        "sceneIdx": track["sceneIdx"],
        "sceneId": track["sceneId"],
        "track": group,
        "outFile": track["outFile"],
        "title": track["title"],
        "academic": track["academic"],
        "subtitle": track["subtitle"],
        "textHash": track_text_hash(track, voice_cfg, pron_rules, manifest["targetLufs"], cue_gap_sec),
        "voiceId": voice_cfg["voiceId"],
        "speed": voice_cfg["speed"],
        "languageBoost": voice_cfg["languageBoost"],
        **best_info,
    }
    if cues_timing:
        rec["cuesTiming"] = cues_timing
    return rec


def load_existing_audio_manifest() -> dict[str, dict]:
    if not AUDIO_MANIFEST_PATH.exists():
        return {}
    try:
        data = json.loads(AUDIO_MANIFEST_PATH.read_text(encoding="utf-8"))
        return {item["id"]: item for item in data.get("tracks", []) if "id" in item}
    except Exception:
        return {}


def write_audio_manifest(manifest: dict, track_records: dict[str, dict]) -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    ordered = [track_records[t["id"]] for t in manifest["tracks"] if t["id"] in track_records]
    payload = {
        "version": manifest["version"],
        "model": manifest["model"],
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "targetLufs": manifest["targetLufs"],
        "sampleRate": manifest["sampleRate"],
        "bitrateKbps": manifest["bitrateKbps"],
        "channels": manifest["channels"],
        "voices": manifest["voices"],
        "tracks": ordered,
    }
    AUDIO_MANIFEST_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _fmt_sec(sec: float) -> str:
    m = int(sec // 60)
    s = sec - m * 60
    return f"{m}:{s:04.1f}"


def _fmt_subtitle_html(raw: str) -> str:
    esc = html.escape(raw)
    return re.sub(r"\[\[([^\]]+)\]\]", r'<mark class="kw">\1</mark>', esc)


def build_review_html(manifest: dict, dry_run_smoke: dict | None = None) -> Path:
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    existing_records = load_existing_audio_manifest()

    by_scene: dict[int, list[dict]] = {}
    for t in manifest["tracks"]:
        by_scene.setdefault(t["sceneIdx"], []).append(t)

    station_titles = {
        0: "Station 1 · 弦與圓心 (Chords & Centre)",
        1: "Station 2 · 圓心角・半圓・同弓 (Centre, Semicircle & Same Segment)",
        2: "Station 3 · 內接四邊形・共圓 (Cyclic Quad & Concyclic Lab)",
        3: "Station 4 · 切線・交錯弓形 (Tangents & Alternate Segment)",
    }

    stations_html: list[str] = []
    for scene_idx in sorted(by_scene.keys()):
        cards: list[str] = []
        for t in by_scene[scene_idx]:
            tid = t["id"]
            audio_id = f"aud_{tid}"
            vcfg = manifest["voices"][t["track"]]
            rec = existing_records.get(tid)
            src_path = ROOT / t["outFile"]
            has_audio = src_path.exists()
            badge = (
                f'<span class="badge ok">{rec["lufs"]} LUFS · Peak {rec["peakDbfs"]} dBFS · {rec["durationSec"]:.2f}s · {rec["sampleRate"]//1000}kHz/{rec["bitrateKbps"]}k</span>'
                if (has_audio and rec)
                else ('<span class="badge ok">MP3 Ready</span>' if has_audio else '<span class="badge pending">Pending Synthesis</span>')
            )
            audio_tag = (
                f'<audio id="{html.escape(audio_id)}" controls preload="metadata" src="./{html.escape(t["outFile"])}"></audio>'
                if has_audio
                else '<div class="muted">等待錄音（執行 --all 後試聽）</div>'
            )

            timings = rec.get("cuesTiming", []) if rec else []
            cue_rows = []
            for ci, cue in enumerate(t.get("cues", [])):
                tm = timings[ci] if ci < len(timings) else None
                t_start = tm["tStart"] if tm else None
                t_end = tm["tEnd"] if tm else None
                jump_btn = (
                    f'<button type="button" class="cue-jump" data-audio="{html.escape(audio_id)}" data-time="{t_start:.3f}">▶ {_fmt_sec(t_start)}–{_fmt_sec(t_end)}</button>'
                    if (has_audio and t_start is not None and t_end is not None)
                    else f'<span class="cue-code">{html.escape(cue.get("cueCode", ""))}</span>'
                )
                risks = "".join(f'<span class="pill">{html.escape(r)}</span>' for r in cue.get("riskTerms", []))
                cue_rows.append(
                    f"""
                    <tr>
                      <td class="c-time">{jump_btn}<div class="c-lbl">{html.escape(cue.get("cueCode", ""))} · {html.escape(cue.get("cueLabel", ""))}</div></td>
                      <td class="c-sub">{_fmt_subtitle_html(cue.get("subtitle", ""))}</td>
                      <td class="c-tts">{html.escape(cue.get("ttsInput", ""))}</td>
                      <td class="c-risk">{risks or "—"}</td>
                    </tr>"""
                )

            cards.append(
                f"""
                <article class="track-card" data-track="{html.escape(tid)}">
                  <div class="track-head">
                    <div>
                      <span class="role-tag {html.escape(t['track'])}">{'廣東話女聲' if t['track'] == 'tour_zh' else 'English Male'}</span>
                      <strong>{html.escape(t['title'])}</strong>
                    </div>
                    {badge}
                  </div>
                  <div class="meta-line">{html.escape(vcfg['voiceId'])} · speed {vcfg['speed']} · {html.escape(t['outFile'])}</div>
                  <div class="player-row">
                    {audio_tag}
                    <label class="signoff"><input type="checkbox" class="approve-cb" data-id="{html.escape(tid)}" /> 人耳通過</label>
                  </div>
                  <div class="tbl-wrap">
                    <table class="cue-tbl">
                      <thead>
                        <tr><th>節點 / 跳播</th><th>畫面字幕</th><th>TTS 實際送讀稿</th><th>重點檢查詞</th></tr>
                      </thead>
                      <tbody>{''.join(cue_rows)}</tbody>
                    </table>
                  </div>
                </article>
                """
            )
        stations_html.append(
            f"""
            <section class="station">
              <h2>{html.escape(station_titles.get(scene_idx, f'Station {scene_idx + 1}'))}</h2>
              <div class="grid">{''.join(cards)}</div>
            </section>
            """
        )

    smoke_banner = ""
    if dry_run_smoke:
        v = dry_run_smoke["verified"]
        smoke_banner = (
            f'<div class="smoke-banner">'
            f'<strong>DSP Self-Test Passed:</strong> 1 kHz (-12 dBFS) → 48 kHz / 128 kbps / Mono MP3 '
            f'(<strong>{v["lufs"]} LUFS</strong>, peak {v["peakDbfs"]} dBFS, {v["durationSec"]}s)'
            f'</div>'
        )

    total_tracks = len(manifest["tracks"])
    zh_cues = sum(len(t.get("cues") or []) for t in manifest["tracks"] if t.get("track") == "tour_zh")
    en_cues = sum(len(t.get("cues") or []) for t in manifest["tracks"] if t.get("track") == "tour_en")
    cues_label = f"{zh_cues} 節" if zh_cues == en_cues else f"中 {zh_cues}／英 {en_cues} 節"
    out_html = ROOT / "voice-review.html"
    out_html.write_text(
        f"""<!DOCTYPE html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Uni+ 圓•宇宙 V1.1 — 雙語語音試聽審核頁（{total_tracks} 軌）</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='11' fill='none' stroke='%23ffd58a' stroke-width='2.6'/%3E%3Ccircle cx='16' cy='16' r='2.8' fill='%238ce2b0'/%3E%3C/svg%3E">
<style>
  :root {{ color-scheme: dark; }}
  * {{ box-sizing: border-box; }}
  body {{ margin:0; padding:22px 18px 48px; font-family:"PingFang HK","Noto Sans HK","Microsoft JhengHei",system-ui,sans-serif; background:radial-gradient(circle at 18% 0%,#23190f 0%,#090806 46%),#090806; color:#f6e7cc; line-height:1.48; }}
  .wrap {{ max-width:1280px; margin:0 auto; }}
  .top-row {{ display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:14px; }}
  .brand-line {{ display:flex; align-items:center; gap:10px; }}
  .brand-line img {{ height:26px; width:auto; }}
  a.back {{ display:inline-block; color:#ffd58a; text-decoration:none; font-size:13px; font-weight:700; border:1px solid rgba(255,213,138,.4); padding:7px 14px; border-radius:9px; background:#1b150e; }}
  a.back:hover {{ background:#312412; }}
  h1 {{ margin:0 0 6px; font-size:22px; color:#fff4df; }}
  .sub {{ color:#c4b296; font-size:13px; margin-bottom:16px; }}
  .checklist {{ background:rgba(255,213,138,.08); border:1px solid rgba(255,213,138,.28); border-radius:12px; padding:12px 16px; margin-bottom:16px; font-size:12.8px; }}
  .checklist strong {{ color:#ffd58a; }}
  .toolbar {{ display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:20px; padding:11px 14px; background:#14100b; border:1px solid rgba(255,210,150,.18); border-radius:11px; }}
  button {{ background:#ffd58a; color:#14100b; border:0; border-radius:8px; padding:6px 12px; font-weight:700; font-size:12.5px; cursor:pointer; }}
  button.secondary {{ background:#1f1912; color:#f6e7cc; border:1px solid rgba(255,210,150,.22); }}
  .smoke-banner {{ background:#0e2920; border:1px solid #4ae39e; border-radius:10px; padding:10px 14px; margin-bottom:16px; font-size:13px; color:#d2fae7; }}
  .station {{ margin-bottom:26px; }}
  .station h2 {{ font-size:16px; color:#ffd58a; border-bottom:1px solid rgba(255,210,150,.22); padding-bottom:6px; margin:0 0 12px; }}
  .grid {{ display:grid; grid-template-columns:1fr; gap:14px; }}
  .track-card {{ background:#14100b; border:1px solid rgba(255,210,150,.18); border-radius:13px; padding:14px; display:flex; flex-direction:column; gap:10px; }}
  .track-head {{ display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap; }}
  .role-tag {{ display:inline-block; font-size:11px; font-weight:700; padding:2px 8px; border-radius:5px; margin-right:6px; }}
  .role-tag.tour_zh {{ background:#b8842d; color:#fff; }}
  .role-tag.tour_en {{ background:#207d57; color:#fff; }}
  .badge {{ font-size:11px; padding:3px 9px; border-radius:999px; white-space:nowrap; font-family:ui-monospace,monospace; }}
  .badge.ok {{ background:#123326; color:#8ce2b0; border:1px solid rgba(140,226,176,.42); }}
  .badge.pending {{ background:#282118; color:#b9a88c; }}
  .meta-line {{ font-size:11.5px; color:#a39379; font-family:ui-monospace,monospace; }}
  .player-row {{ display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }}
  audio {{ height:38px; flex:1; min-width:220px; }}
  .muted {{ font-size:12px; color:#9e8e74; flex:1; }}
  .signoff {{ font-size:12.5px; font-weight:700; display:flex; align-items:center; gap:6px; white-space:nowrap; cursor:pointer; color:#f6e7cc; }}
  .tbl-wrap {{ width:100%; overflow-x:auto; }}
  .cue-tbl {{ width:100%; border-collapse:collapse; font-size:12.3px; min-width:620px; }}
  .cue-tbl th {{ text-align:left; font-size:11px; color:#b9a88c; padding:6px 8px; border-bottom:1px solid rgba(255,210,150,.18); }}
  .cue-tbl td {{ vertical-align:top; padding:8px; border-bottom:1px solid rgba(255,210,150,.09); }}
  .c-time {{ width:146px; white-space:nowrap; }}
  .c-lbl {{ margin-top:4px; font-size:11px; color:#a8967c; }}
  .cue-jump {{ background:#261d12; color:#ffd58a; border:1px solid rgba(255,213,138,.4); border-radius:6px; padding:3px 8px; font-size:11px; font-family:ui-monospace,monospace; }}
  .cue-jump:hover {{ background:#3a2b17; }}
  .c-sub {{ width:34%; color:#f6e7cc; }}
  .c-tts {{ width:34%; color:#d4c4a9; }}
  .c-risk {{ width:18%; }}
  mark.kw {{ background:rgba(255,213,138,.18); color:#ffe2a6; border-radius:4px; padding:0 3px; }}
  .pill {{ display:inline-block; background:#241c12; color:#ffd58a; border:1px solid rgba(255,213,138,.28); padding:1px 6px; border-radius:4px; font-size:11px; margin:0 3px 3px 0; }}
  .foot {{ margin-top:26px; text-align:center; font-size:12px; color:#9e8e74; }}
</style>
</head>
<body>
<div class="wrap">
  <div class="top-row">
    <div class="brand-line">
      <img src="./assets/logo/Uniplus_Edu_Logo_transparent.png" alt="Uni+ Education">
      <span style="color:#b9a88c;font-size:12.5px;font-weight:700;">Stop Point 3b · 人耳試聽簽收台</span>
    </div>
    <a class="back" href="./index.html">← 返回 Uni+ 圓•宇宙</a>
  </div>
  <h1>Uni+ 圓•宇宙 V1.1 — 雙語語音試聽審核頁（{total_tracks} 軌 · {cues_label}）</h1>
  <div class="sub">粵語女聲：<code>Cantonese_ProfessionalHost（F)</code> @ 1.02× · 英文男聲：<code>English_WiseScholar</code> @ 1.00× · 母帶標準：-20.5 LUFS（Peak ≤ -1.5 dBFS · 48 kHz / 128 kbps / Mono）</div>
  <div class="checklist">
    <strong>重點耳審詞清單：</strong>① <code>誰值平分線／平行／撈亂／圓方程／聯立／DSE</code>（新增 <code>c0-5</code>）；② <code>設線／設點／設弦角</code>（確認讀 cit3）；③ <code>誰線／誰值／值角</code>（確認讀 seoi4 zik6 gok3）；④ <code>重疊形</code>（cung4 dip6）；⑤ <code>對稱</code>（deoi3 cing3）；⑥ <code>眾服</code>（zung3 fuk6）；⑦ <code>圓心 O</code> 及各單字母頂點。
  </div>
  <div class="toolbar">
    <span style="font-size:12.5px;color:#c4b296;">全域語速：</span>
    <button type="button" class="secondary" onclick="setSpeed(0.85)">0.85×</button>
    <button type="button" onclick="setSpeed(1.0)">1.0×</button>
    <button type="button" class="secondary" onclick="setSpeed(1.15)">1.15×</button>
    <span id="progressCount" style="margin-left:auto;font-size:13px;color:#ffd58a;font-weight:700;">0 / {total_tracks} 已通過</span>
    <button type="button" class="secondary" id="copyBtn" onclick="copyReport()">複製簽收 JSON</button>
  </div>
  {smoke_banner}
  {''.join(stations_html)}
  <p class="foot">© 2026 Uni+ Education 薈進教育 · HKDSE 圓的基本性質互動實驗室</p>
</div>
<script>
  const KEY = "uniplus_circle_v11_voice_review";
  let state = {{}};
  try {{ state = JSON.parse(localStorage.getItem(KEY) || "{{}}") || {{}}; }} catch (_) {{ state = {{}}; }}
  const cbs = document.querySelectorAll(".approve-cb");
  function syncCount() {{
    const done = [...cbs].filter(cb => cb.checked).length;
    document.getElementById("progressCount").textContent = done + " / " + cbs.length + " 已通過";
  }}
  cbs.forEach(cb => {{
    cb.checked = !!state[cb.dataset.id];
    cb.addEventListener("change", () => {{
      state[cb.dataset.id] = cb.checked;
      try {{ localStorage.setItem(KEY, JSON.stringify(state)); }} catch (_) {{}}
      syncCount();
    }});
  }});
  syncCount();
  function setSpeed(rate) {{
    document.querySelectorAll("audio").forEach(a => {{ a.playbackRate = rate; }});
  }}
  document.querySelectorAll(".cue-jump").forEach(btn => {{
    btn.addEventListener("click", () => {{
      const aud = document.getElementById(btn.dataset.audio);
      if (!aud) return;
      document.querySelectorAll("audio").forEach(other => {{ if (other !== aud) other.pause(); }});
      aud.currentTime = Math.max(0, Number(btn.dataset.time) || 0);
      aud.play().catch(() => {{}});
    }});
  }});
  function copyReport() {{
    const approved = [...cbs].filter(cb => cb.checked).map(cb => cb.dataset.id);
    const pending = [...cbs].filter(cb => !cb.checked).map(cb => cb.dataset.id);
    const txt = JSON.stringify({{ approved, pending }}, null, 2);
    navigator.clipboard?.writeText(txt).then(() => {{
      const b = document.getElementById("copyBtn");
      const old = b.textContent;
      b.textContent = "已複製 ✓";
      setTimeout(() => {{ b.textContent = old; }}, 1200);
    }}).catch(() => {{}});
  }}
</script>
</body>
</html>
""",
        encoding="utf-8",
    )
    return out_html


def select_tracks(manifest: dict, args: argparse.Namespace) -> list[dict]:
    tracks = manifest["tracks"]
    if args.test_voices:
        tracks = [t for t in tracks if t["sceneId"] == "s0"]
    if args.track:
        q = args.track.strip()
        tracks = [t for t in tracks if t["id"] == q or t["sceneId"] == q]
    if args.only:
        tracks = [t for t in tracks if t["track"] == args.only]
    return tracks


def main() -> int:
    parser = argparse.ArgumentParser(description="Build & master Uni+ 圓•宇宙 V1.1 voice MP3 tracks.")
    parser.add_argument("--dry-run", action="store_true", help="Audit 8-track manifest and run native DSP/MP3 self-test (no API calls)")
    parser.add_argument("--test-voices", action="store_true", help="Synthesize only Station S0 across tour_zh & tour_en")
    parser.add_argument("--all", action="store_true", help="Synthesize all 8 tracks across S0-S3")
    parser.add_argument("--track", type=str, help="Synthesize specific track id or sceneId (e.g. s0 or tour_zh_00_s0)")
    parser.add_argument("--only", choices=["tour_zh", "tour_en"], help="Filter to a single track role")
    parser.add_argument("--takes", type=int, default=1, help="Synthesize N takes per track (non-cue tracks)")
    parser.add_argument("--force", action="store_true", help="Overwrite existing MP3 even if content hash matches")
    parser.add_argument("--only-cues", type=str, default="", help="Comma-separated cue codes to replace while splicing untouched cues from existing MP3")
    parser.add_argument("--cue-wav", action="append", default=[], help="Pre-verified raw WAV override in cueCode=path form (repeatable)")
    parser.add_argument("--review-html", action="store_true", help="Regenerate standalone review HTML page")
    args = parser.parse_args()

    manifest = load_voice_manifest()

    if args.dry_run:
        audit = audit_manifest(manifest)
        smoke = run_synthetic_mastering_self_test()
        review_html = build_review_html(manifest, dry_run_smoke=smoke)
        print(
            json.dumps(
                {
                    "ok": True,
                    "mode": "dry-run",
                    "audit": audit,
                    "selfTest": smoke,
                    "reviewHtml": str(review_html),
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        return 0

    if args.review_html and not (args.all or args.test_voices or args.track):
        audit_manifest(manifest)
        review_html = build_review_html(manifest)
        print(json.dumps({"ok": True, "reviewHtml": str(review_html)}, ensure_ascii=False, indent=2))
        return 0

    if not (args.all or args.test_voices or args.track):
        parser.print_help()
        return 1

    audit_manifest(manifest)
    only_cues = {c.strip() for c in args.only_cues.split(",") if c.strip()} or None
    cue_wavs: dict[str, Path] = {}
    for item in args.cue_wav:
        if "=" not in item:
            print(f"ERROR: --cue-wav expects cueCode=path, got {item!r}", file=sys.stderr)
            return 2
        code, pstr = item.split("=", 1)
        wav_path = Path(pstr.strip())
        if not wav_path.exists():
            print(f"ERROR: --cue-wav file does not exist: {wav_path}", file=sys.stderr)
            return 2
        cue_wavs[code.strip()] = wav_path

    needs_api = not (only_cues and only_cues.issubset(cue_wavs.keys()))
    api_key = (os.environ.get("MINIMAX_TTS_API_KEY") or os.environ.get("MINIMAX_API_KEY") or "").strip()
    if needs_api and not api_key:
        print("ERROR: MINIMAX_API_KEY environment variable is required for TTS synthesis.", file=sys.stderr)
        return 2

    targets = select_tracks(manifest, args)
    if not targets:
        print("ERROR: No tracks matched the filter criteria.", file=sys.stderr)
        return 2

    records = load_existing_audio_manifest()
    synthesized = 0
    skipped = 0
    cue_gap_sec = float(manifest.get("cueGapSec", 0.35))

    for t in targets:
        vcfg = manifest["voices"][t["track"]]
        pron_key = "enTone" if vcfg["lang"] == "en" else "zhTone"
        pron_rules = manifest["pronunciationDict"][pron_key]
        h = track_text_hash(t, vcfg, pron_rules, manifest["targetLufs"], cue_gap_sec)
        out_path = ROOT / t["outFile"]
        prev = records.get(t["id"])
        if not args.force and args.takes == 1 and prev and prev.get("textHash") == h and out_path.exists():
            skipped += 1
            print(f"[SKIP] {t['id']} (hash unchanged)")
            continue
        mode_note = f"only_cues={sorted(only_cues)}" if only_cues else f"takes={args.takes}"
        print(f"[SYNTH] {t['id']} -> {t['outFile']} ({mode_note})", flush=True)
        rec = synthesize_one_track(
            api_key,
            manifest,
            t,
            takes=args.takes,
            only_cues=only_cues,
            cue_wavs=cue_wavs,
            prev_rec=prev,
        )
        records[t["id"]] = rec
        synthesized += 1
        print(
            f"  [OK] {rec['durationSec']}s | {rec['lufs']} LUFS | peak {rec['peakDbfs']} dBFS | {rec['sizeBytes']} B",
            flush=True,
        )
        write_audio_manifest(manifest, records)

    review_html = build_review_html(manifest)
    print(
        json.dumps(
            {
                "ok": True,
                "synthesized": synthesized,
                "skipped": skipped,
                "totalRecorded": len(records),
                "audioManifest": str(AUDIO_MANIFEST_PATH),
                "reviewHtml": str(review_html),
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
