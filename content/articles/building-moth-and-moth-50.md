---
title: Building Moth and MOTH-50
subtitle: Two sub-50 MB code-switching speech models, and what actually moved the numbers.
summary: The development log of Moth 0.8.1 (19.7 MB) and MOTH-50 (49.2 MB): how we built two Italian-English code-switching CTC recognizers for CPU and the browser, the 900/960 leakage audit, the negative results, and where small models still fail.
date: 2026-12-21
eyebrow: Notes from the lab
---

Italian technical speech is rarely monolingual. People say *"ho spostato il meeting a domani"*,
*"mandami il feedback sul deploy"*, *"facciamo un quick sync dopo la call"*. General-purpose
recognizers handle that well when they are allowed to be hundreds of megabytes or gigabytes
large, but compact multilingual models often pick one language for the whole 30-second window —
the exact granularity at which the switch happens.

We built two open-source, encoder-only CTC models for that setting and kept every required
runtime asset strictly local, running on CPU and inside a browser tab through ONNX Runtime Web:

- **Moth 0.8.1** (`moth-stt`, under 25 MB, shipped inside a 20 MB ceiling at **19.7 MB**) —
  [github.com/semantique-team/moth-stt](https://github.com/semantique-team/moth-stt) ·
  [weights](https://huggingface.co/semantique-team/moth-stt) ·
  [live demo](https://semantique-team-moth-demo.static.hf.space)
- **MOTH-50** (`0.9.8-e023-r1`, under 50 MB at **49.2 MB**) —
  [github.com/semantique-team/moth-50](https://github.com/semantique-team/moth-50) ·
  [weights](https://huggingface.co/semantique-team/moth-50) ·
  [live demo](https://semantique-team-moth-50-demo.static.hf.space)
- the recorded Italian–English dataset behind both —
  [semantique-team/moth-cs](https://huggingface.co/datasets/semantique-team/moth-cs)

This post is the development log across both models: the shared architecture and seven-file
package contract, what the extra 30 MB buys, how a 900/960-sentence leakage audit changed the
language model, and the negative results that closed both lines.

## One architecture, two byte budgets

![Moth architecture: 16 kHz audio converted to 80-bin log-mel features, passed through pretrained Whisper encoder blocks plus extra transformer blocks and a linear CTC head over 1,025 tokens, decoded with prefix beam search and a trigram language model, guarded by Silero VAD](/img/moth-architecture.svg)

Both models keep the acoustic half of Whisper, drop the autoregressive decoder and the language
token, add pre-layer-norm transformer blocks, and project each 50 Hz frame through a linear CTC
head onto one shared vocabulary: **blank plus a 1,024-piece Italian and English SentencePiece
BPE** (1,025 tokens total). Because there is no language token to commit to at the start of a
clip, every frame can emit Italian or English subwords freely.

Both ship with the same **seven-file package contract** and the same frozen prefix-beam decoder
(`beam 12`, `top_k 10`, `lm_weight 0.55`, `token_bonus 2.7`). Setting `lm_weight` and
`token_bonus` properly is not optional: Moth's decode recalibration (`E-022`, weights unchanged)
recovered **6.85 WER points on T-600** (`32.77% → 25.92%`, CI `[−7.94, −5.72]`) and
**8.77 points on T-S3** (`35.43% → 26.66%`, CI `[−11.13, −6.50]`) by stopping the beam from
under-emitting.

| Component | Moth 0.8.1 (`moth-stt`) | MOTH-50 (`0.9.8-e023-r1`) |
| --- | --- | --- |
| Backbone + extra blocks | Whisper-tiny (4 blocks, width 384) + 2 blocks | Whisper-base (6 blocks, width 512) + 6 blocks |
| Acoustic parameters | 11,575,169 (11.6 M) | 39,259,649 (39.3 M) |
| `model.int8.onnx` | 11,910,677 B (11.9 MB) | 40,039,997 B (40.0 MB) |
| `lm_bpe3.bin` (trigram LM) | 5,381,992 B (5.4 MB) | 7,787,184 B (7.8 MB) |
| `silero_vad.onnx` | 2,327,524 B (2.3 MB) | 1,289,603 B (1.3 MB) |
| `mel_filters.bin` + `vocab.json` | 64,320 B + 17,193 B | 64,320 B + 17,193 B |
| `config.json` + `NOTICE` | 1,323 B + 3,260 B | 1,359 B + 4,441 B |
| **Total required assets** | **19,706,289 B (19.7 MB)** | **49,204,097 B (49.2 MB)** |
| Remaining budget | 293,711 B (20 MB ceiling) | 795,903 B (50 MB ceiling) |

Those byte totals count every required model asset, config and attribution notice. They exclude
ONNX Runtime Web/WASM, web page assets and Python dependencies. Both output lowercase text
without punctuation and spell numbers out in Italian; neither is a streaming model.

## Data, splicing and one laptop

Both models rely on open, permissively licensed human-transcribed speech plus a small
code-switching corpus recorded specifically for the project (`semantique-team/moth-cs`,
CC-BY-4.0). No commercial-API output and no voice cloning were used for labels, transcripts or
language-model text.

| Source | Clips | Hours | Licence |
| --- | --- | --- | --- |
| Common Voice IT 27 (clean + noisy halves) | 113,118 | 167.79 | CC0 (+ MUSAN CC-BY-4.0) |
| MLS Italian train | 40,953 | 169.89 | CC-BY-4.0 |
| LibriSpeech train-clean-100 | 28,370 | 100.00 | CC-BY-4.0 |
| Spliced IT+EN utterances | — (0.8.1) / 20,623 (MOTH-50) | 110.00 | Derived from the above |
| Recorded gold (`moth-cs`, ×50 repeat) | 1,263 (0.8.1) / 1,413 (MOTH-50) | 50.2 min / 0.96 h | CC-BY-4.0 |

Two choices do most of the work in the mixture. First, **utterance-level splicing** concatenates
an Italian clip and an English clip into one sequence (110 hours of switch exposure) without
inventing synthetic audio. Second, half of Common Voice Italian is mixed once with MUSAN noise
and room tone at fixed SNRs so the noisy exposure stays deterministic across epochs. The small
recorded gold set (from speakers S1 and S2) is oversampled **×50** inside each epoch, bringing
total exposure to 589.55 h for Moth 0.8.1 and 595.7 h for MOTH-50.

MOTH-50's winning run (`E-023 R1 seed 0`: 40,000 optimizer steps, ≈2.97 epochs, encoder LR
`3e-5`, head LR `3e-4`, EMA `0.9998`, bf16) trained entirely on **one Apple M5 Pro laptop with
16 GB of unified memory** — **15.78 hours** for seed 0 (15.80 h for seed 1), peak memory
9.82 GB, zero non-finite steps. Per-block activation checkpointing made that fit on the laptop
(in the 200-step `E-002` memory probe it cut peak memory from 13.368 GB to 3.680 GB). Random
initialization is not viable at this budget: an early scratch probe still sat at 99% dev WER
after 4,000 steps.

## Held-out results: what the extra 30 MB buys

![Moth 0.8.1 word error rate across the mixed T-600 read (all speakers and S1, S2, S3 splits) and monolingual FLEURS-IT and FLEURS-EN benchmarks](/img/charts/07-moth-wer.png)

All product numbers below use the published INT8 ONNX packages and the frozen decoder (`beam 12`,
`top_k 10`, `lm_weight 0.55`, `token_bonus 2.7`). **WER** is normalized word error rate (lower is
better); **ETA** is English-term accuracy — the share of annotated English-origin words
reproduced exactly (higher is better).

| Evaluation set | n | Moth 0.8.1 (WER / ETA) | MOTH-50 (WER / ETA) | Notes |
| --- | --- | --- | --- | --- |
| dev-macro (MLS-IT + LS-EN dev) | 3,939 | — | 14.33% / — | IT 19.50% / EN 9.15% |
| S1-dev (held-out S1 takes) | 960 | — | 13.38% / 75.15% | S1 voice, never trained on |
| R-S1-cal (calibration cues) | 400 | — | 12.85% / 75.50% | S1 voice, ranking set |
| **T-600 (S1+S2+S3, read)** | **600** | **24.08% / 55.23%** | **12.30% / 78.14%** | Declared repeated read |
| T-600, S1 (training speaker) | 200 | 20.98% / 63.28% | 10.06% / 81.19% | |
| T-600, S2 (training speaker) | 200 | 26.32% / 51.56% | 13.47% / 77.62% | |
| T-600, S3 (never trained) | 200 | 24.96% / 51.27% | 13.37% / 75.77% | Repeatedly evaluated |
| FLEURS-IT test (filtered) | 697 | 20.16% / — | 11.83% / — | Report-only, read once |
| FLEURS-EN test (filtered) | 525 | 49.81% / — | 28.20% / — | Report-only, read once |
| CS-FLEURS-READ IT–EN | 176 | — | 34.81% / — | 95% CI 32.89–36.81, 1 speaker, CC-BY-NC |

On the repeated T-600 read, moving from Moth 0.8.1 (19.7 MB) to MOTH-50 (49.2 MB) cuts WER
nearly in half (**24.08% → 12.30%**) and lifts ETA by almost 23 points (**55.23% → 78.14%**).
Within the MOTH-50 line itself, the final `E-023 R1` checkpoint with the clean `E-034c` LM also
cleared the pre-declared T-600 guard over the earlier `E-005 + E-034c` release (`0.9.6-e034c`:
13.7041% / 76.1266%), a **−1.4048 pp WER** gain [−2.3455, −0.4276] and a **+2.0134 pp ETA** tie
[−0.1921, +4.1837]. (Adoption also required a documented post-hoc amendment to protocol clause
2b, `D26`, because `switch` and `control_en` on `R-S1-cal` dipped −2.43 and −1.83 pp against
`E-005`.)

The speaker and category breakdowns show where the remaining risk lives. On MOTH-50's T-600
read, S3 (no training audio) scores **13.37% / 75.77%**, within 0.1 pp WER of S2 and 3.3 pp
behind S1 — evidence that the extra blocks did not simply memorize the two training voices. By
category, however, accuracy drops sharply as English spans get longer:

- `italianized` verbs (*deployato*, *loggare*): **3.75% WER / 96.25% ETA**
- `brand` names: **7.36% WER / 87.25% ETA**
- `acronym`: **10.98% WER / 85.00% ETA**
- `switch` (mid-sentence code-switches): **16.01% WER / 79.27% ETA**
- `phrase` (multi-word English phrases): **18.86% WER / 60.28% ETA**

## Next to models 14 to 80 times larger

To put the numbers in context rather than a leaderboard, we scored three general-purpose models
on the exact same manifests, normalizer and ETA definition. The comparison is deliberately
unmatched in pretraining data, parameters and compute:

| System | Artifact size | T-600 WER | T-600 ETA | FLEURS-IT | FLEURS-EN | CS-FLEURS |
| --- | --- | --- | --- | --- | --- | --- |
| Moth 0.8.1 | 19.7 MB | 24.08% | 55.23% | 20.16% | 49.81% | — |
| **MOTH-50** | **49.2 MB** | **12.30%** | **78.14%** | **11.83%** | **28.20%** | **34.81%** |
| Whisper large-v3-turbo (forced `it`) | 1.62 GB | 10.15% | 80.54% | — | — | 9.99% |
| Whisper large-v3-turbo (auto) | 1.62 GB | 11.96% | 84.76% | 2.30% | 4.35% | 10.06% |
| Parakeet-TDT-0.6B-v3 | 0.67 GB | 12.24% | 81.88% | 3.70% | 5.85% | 12.73% |
| Canary-1B-v2 (forced `it`) | 3.92 GB | 17.95% | 56.47% | 2.23% | — | 14.56% |

Two patterns stand out. On scripted mixed T-600, MOTH-50 ties both Parakeet (−0.06 pp WER
[−1.88, +1.89]) and Whisper large-v3-turbo auto (−0.34 pp [−2.46, +1.78]) on WER, though Whisper
auto leads on ETA (+6.62 pp [+2.91, +10.13]). Meanwhile forced-Italian Canary-1B-v2 performs
worse than MOTH-50 on both metrics (+5.65 pp WER, −21.67 pp ETA) because it translates
English-only clips into Italian (100.69% WER on `control_en`).

On every **external** set, however, the gap is wide and unambiguous: Whisper auto reaches 2.30%
/ 4.35% / 10.06% on FLEURS-IT, FLEURS-EN and CS-FLEURS — 20 to 25 pp ahead on mixed external
speech. T-600 comes from the same recording programme as the gold training data, so the T-600
tie measures in-domain fit as much as general competence. If you need general multilingual
accuracy and have a gigabyte to spare, use a larger model.

## Rare terms, noise and the 0.8.1 decode-only fix

![Rare English-term progression across Moth 0.7.0, 0.8.0 and 0.8.1: aligned ETA rising from 22.2% to 46.9% and utterances with rare terms present rising from 8/47 to 24/47](/img/charts/08-moth-rare-terms.png)

In the `moth-stt` line, the last release (**0.8.1**, published 2026-11-12 and frozen on
2026-11-16) shipped **without changing a single acoustic weight**. Its `model.int8.onnx` is
byte-identical to 0.8.0. Instead, experiment `E-031` rebuilt the 5.4 MB trigram LM from a frozen
training-side corpus keeping all bigrams (trigrams still count ≥2) and repeating the 143
term-containing sentences ×3.

On the 47 rare-bearing utterances (81 aligned span tokens: 47 targets plus 34 co-occurring
terms), aligned ETA jumped from **28.4% → 46.9%** (23/81 → 38/81, +18.5 pp [+9.6, +31.0]), rare
presence rose from **11/47 → 24/47**, and rare-subset WER fell from **35.9% → 28.2%**. T-600
improved from 24.71% / 54.17% to **24.08% / 55.23%** with both confidence intervals excluding
zero, while T-S3 and FLEURS stayed statistical ties. That gain had a trade-off: natural-term
presence landed at **432/817** against a gate of ≥431, confirming that rare-term recall was
bought partly from common-term margin.

![Moth 0.8.1 WER across a controlled signal-to-noise curve on 100 S3 clips: 20.0% clean, 21.2% at 30 dB, 24.3% at 20 dB, 27.7% at 15 dB, 33.8% at 10 dB and 40.4% at 5 dB](/img/charts/09-moth-noise.png)

Noise robustness was re-checked with the exact same `fp32` `E-028` checkpoint, 100 S3 clips,
pool and seed, changing only the LM. Every condition from clean (20.03%) down to 5 dB SNR
(40.41%) tied the 0.8.0 LM; the descriptive mean across 5–30 dB moved from 30.05% to 29.47%.
Absolute WER still climbs fast below 15 dB — silence and steady noise are handled by Silero
VAD, not by the acoustic model becoming noise-immune.

## The 900/960 leak and what broke along the way

The single most important methodological catch across both repositories happened during
MOTH-50's language-model audit. Early in the project, the frozen `E-031` LM corpus included
`text/pool.jsonl` — the sentence pool from which `S1-dev` had been drawn. A four-gram overlap
check found **900 of 960 `S1-dev` cues as exact sentences inside the LM corpus** (a 61.16%
four-gram overlap, versus 9.75% on T-600). Every pre-`E-034c` `S1-dev` figure was therefore
optimistic by roughly 2 pp. We rebuilt the LM cleanly (`E-034c`), withdrew the earlier `E-034 B`
and `E-011` `S1-dev` figures as product evidence, and added `R-S1-cal` as a frozen ranking set.
A second, smaller erratum followed in packaging: `0.9.7-e023-r1`'s `NOTICE` mistakenly credited
Moth 0.8.1's LM; `0.9.8-e023-r1` fixed the notice with byte-identical runtime assets (`D37`).

Both model lines ended not because we ran out of ideas, but because pre-registered gates
rejected the remaining ones:

- **More data and bigger vocabularies (`moth-stt`)**: adding 200 h of English (`E-012`) improved
  FLEURS-EN by 5.4 points but made T-600 **5.16 points worse**; expanding BPE to 4,096 (`E-013`)
  hurt Italian (+1.9 WER) without lifting ETA; unpruned/larger LMs (`E-023`, `E-034`) saved
  ~0.6–0.65 pp on dev but blew past the 20 MB ceiling at **26.63 MB** and **26.4 MB**.
- **Regularization, QAT and single-seed traps (`moth-stt`)**: intermediate CTC (`E-033`) gave
  +0.0249 pp (noise), quantization-aware training (`E-029`) failed product gates, and a
  conservative distillation fine-tune (`E-036`) emitted the single token `"x"` on all 120 silence
  clips at seed 0. A four-seed follow-up (`E-040`) showed that the silence collapse was a seed
  draw (four of eight replicates were clean), while the rare-term shortfall was real.
- **Decoder tuning and longer schedules (`moth-50`)**: a 20-point dev-macro grid (`E-009`)
  preferred LM 0.45 / bonus 2.0 by 0.06 pp but regressed `S1-dev` (+0.58 pp WER, −1.12 pp ETA);
  `E-011` won dev-macro outright but lost `S1-dev` ETA by −2.20 pp and was dropped.
- **Four final negative or tied arms (`moth-50`)**: ×3 term weighting in the LM (`E-024`) gave
  byte-identical hypotheses on `R-S1-cal`; 3,521 leak-clean LLM-written LM sentences (`E-025`)
  tied `R-S1-cal`; a realistic ~500-term glossary (`E-026`) raised `R-S1-cal` ETA by +5.30 pp
  but failed the single `S1-dev` veto (+0.1315 pp WER [+0.0283, +0.2597]); and a TTS fine-tune
  with 19,276 clips / 20.8 h across four permissive voices (`E-027`) tied the control on
  `R-S1-cal` and lost dev-macro (+0.150 pp), triggering the stop rule that closed the line
  (`D36`).

We also evaluated Whisper large-v3-turbo, Parakeet-TDT-0.6B-v3 and Canary-1B-v2 as
pseudo-label teachers (`E-018`). None met the bar of WER ≤7%, ETA ≥85% and Italianized ETA
≥72.3% on the gold set, so no mixed audio was pseudo-labelled.

## Running in a browser tab

Both packages run entirely client-side through ONNX Runtime Web (WASM). On load, the page
verifies every file's SHA-256 hash against `config.json`, runs a 16 kHz Silero VAD once per
recording (up to 30 seconds per pass), computes Whisper's 80-bin log-mel features in JavaScript,
and executes the same prefix-beam + trigram-LM decoder.

Measured costs on Apple Silicon (Chrome/WASM):

- **Moth 0.8.1**: passes 4/4 Chromium acceptance configurations. Median throughput on the
  0.8.1 acceptance fixture is **46.69×** (isolated, auto), **46.23×** (4 threads, isolated),
  **25.10×** (1 thread, isolated) and **24.83×** (non-isolated auto). On the 3,939-clip dev set
  with the same `E-028` checkpoint and `0.8.1` LM (`E-037`), INT8 quantization costs
  **+0.1574 pp WER** (`22.8596% → 23.0170%`, CI `[+0.0539, +0.2664]`; an fp32 package would be
  54.16 MB). JS and Python decoders match exactly on identical logits, while the full Chromium
  path on T-600 (`E-041`) scores **24.7993% / 54.3624%** vs **24.0826% / 55.2253%** in Python
  (**+0.7167 pp WER**, CI `[0.0000, +1.4723]`; 151/600 hypotheses differ, and held-out voice S3
  pays +1.53 pp WER and −2.82 pp ETA).
- **MOTH-50**: exact transcript on the smoke clip at **28.48× real time** (4 threads, isolated,
  SIMD, 79.7 ms load). Without cross-origin isolation (the public static Space condition),
  1-thread throughput is **10.93× / 19.74× / 21.17×** at 5 / 10 / 20 s. On `S1-dev`, browser WER
  is **13.7180%** against 13.3820% in Python (**+0.34 pp [−0.13, +0.79]**, a tie), with residual
  differences coming from VAD segmentation rather than resampling. INT8 costs **+0.0641 pp** on
  dev-macro (`14.3274%` vs `14.2633%`, CI includes zero; `+0.2910 pp` WER / `0.0` ETA on
  `R-S1-cal`). One practical gotcha: macOS App Nap throttles a background tab down to
  **~4.0× real time** (`browser-run-0.9.8.json`; reported as ~4.8× in the preprint).

## Where both models still fail

Every claim in both repositories stops at the same evidence boundary:

1. **Scripted, read speech from known voices.** Training and the S1/S2/S3 evaluation sets are
   read cues, not spontaneous conversation. S3 was never trained on, but it shares S1's
   recording setup and has been evaluated repeatedly.
2. **One external mixed speaker.** `CS-FLEURS-READ` (176 utterances, CC-BY-NC-4.0, test-only,
   transcripts not redistributed) comes from a single speaker. It is a sanity check, not a
   speaker range.
3. **Pure English is weak.** 49.81% WER on FLEURS-EN for Moth 0.8.1 and 28.20% for MOTH-50.
   These are Italian–English code-switching models, not bilingual recognizers.
4. **Formatting and noise limits.** Output is always lowercase and unpunctuated, numbers are
   spelled out in Italian, recordings are capped at 30 seconds, there is no user glossary or
   keyterm injection, and Silero VAD stops silence and steady noise — not music, which can
   still hallucinate words.
5. **Small seed coverage.** Moth 0.8.1 ships a single seed per configuration; MOTH-50 ran two
   seeds for `E-023 R1` (differing by 0.06 pp dev-macro and 0.82 pp `S1-dev`), selecting seed 0
   on `R-S1-cal` pooled ETA before the T-600 guard.

Both repositories are frozen archives of what we could build and verify under strict byte
budgets on one laptop. If you want to try them locally — with no audio leaving your browser —
both static demos and full model cards are live below.

## Sources

- [github.com/semantique-team/moth-stt](https://github.com/semantique-team/moth-stt) — Moth
  0.8.1 source, experiment log and [preprint PDF](https://github.com/semantique-team/moth-stt/blob/main/paper/main.pdf)
- [github.com/semantique-team/moth-50](https://github.com/semantique-team/moth-50) — MOTH-50
  source, [`MODEL_CARD.md`](https://github.com/semantique-team/moth-50/blob/main/MODEL_CARD.md),
  [`v0.9.8-e023-r1` release](https://github.com/semantique-team/moth-50/releases/tag/v0.9.8-e023-r1)
  and [preprint PDF](https://github.com/semantique-team/moth-50/blob/main/paper/main.pdf)
- [huggingface.co/semantique-team/moth-stt](https://huggingface.co/semantique-team/moth-stt) and
  [live demo](https://semantique-team-moth-demo.static.hf.space) — Moth 0.8.1 weights and browser app
- [huggingface.co/semantique-team/moth-50](https://huggingface.co/semantique-team/moth-50) and
  [live demo](https://semantique-team-moth-50-demo.static.hf.space) — MOTH-50 weights and browser app
- [huggingface.co/datasets/semantique-team/moth-cs](https://huggingface.co/datasets/semantique-team/moth-cs) —
  recorded Italian–English code-switching dataset (CC-BY-4.0)
- [Moth models page](/models/moth/) — interactive specs, benchmarks and package comparison on
  this site
- [OpenAI Whisper](https://github.com/openai/whisper) (MIT) and
  [Silero VAD v5](https://github.com/snakers4/silero-vad) (MIT) — pretrained encoder initializations
  and voice-activity guard
