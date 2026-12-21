---
family: Moth
family_slug: moth
type: stt
family_summary: Two Italian + English code-switching speech-to-text models built on Whisper encoders and CTC heads: Moth-20 (moth-stt 0.8.1) at 19.7 MB and MOTH-50 at 49.2 MB. Both run on CPU and in a browser tab, keeping audio local.
name: Moth-20
slug: moth
parameters_exact: 11,575,169
panel_note: Held-out S3: 24.96 WER / 51.27 ETA. Rare-term ETA: 46.9%.
tagline: Italian speech, English terms, one small package
summary: Moth is a CTC speech-to-text model for the way Italians actually talk: Italian sentences with English words and phrases inside them. It is built on a Whisper-tiny encoder, ships as a 19.7 MB package, and transcribes in the browser through ONNX Runtime Web.
backbone: Whisper-tiny encoder + 2 blocks
parameters: 11.6M
checkpoint: moth-stt-0.8.1
licence: Apache-2.0
status: Published 2026-11-12
repo: https://github.com/semantique-team/moth-stt
weights: https://huggingface.co/semantique-team/moth-stt
demo: https://semantique-team-moth-demo.static.hf.space
card: https://huggingface.co/semantique-team/moth-stt
paper: https://github.com/semantique-team/moth-stt/blob/main/paper/main.pdf
paper_source: https://github.com/semantique-team/moth-stt/blob/main/paper/main.tex
paper_title: "Moth-20: A 19.7 MB Italian–English Code-Switching Speech Recognizer Built on a Pretrained Whisper-Tiny Encoder"
paper_author: Tancredi Bosi, Semantique
paper_date: November 2026
experiments: 41
rejected_experiments: 12
training_hours: 437.7
spliced_hours: 110
recorded_minutes: 50.2
wer_t600: 24.08
eta_t600: 55.23
wer_s1: 20.98
wer_s2: 26.32
wer_s3: 24.96
eta_s3: 51.27
wer_fleurs_it: 20.16
wer_fleurs_en: 49.81
rare_eta: 46.9
package: 19.7 MB
decoding: beam 12 · LM 0.55
browser_wer: 24.80
browser_eta: 54.36
browser_cost: 0.72
int8_cost: 0.16
voice_spread: 5.34
voice_eta_spread: 12.02
seed_spread: 0.46
order: 10
---

The package contains the whole model runtime: an 11.9 MB int8 ONNX graph, a
5.4 MB trigram language model, a 2.3 MB Silero VAD, the vocabulary and the mel
filterbank. No PyTorch, no Python, no server. The browser path is ONNX Runtime
Web over WASM, and the audio never leaves the tab.

It is record-then-transcribe, not streaming. It writes lowercase text without
punctuation and spells numbers out. Pure English is not the use case; the model
is for Italian speech with English terms embedded in it.
