# Scripted demo videos

`recorder.py` holds reusable Playwright recording, on-screen caption, cursor, pacing, and Sankey hover helpers. Each video has a separate date-prefixed script, starting with `26_10_20_sankey.py`. The approach and caption style are adapted from Clémence's September 2026 demo video kit in `../2026-09-Demo_video_generation_guidance/` at the workspace root.

Run a local interface server as described in `INSTALL.md`, with Playwright Chromium and `ffmpeg` available. From the interface repository root:

```bash
EF_LIBRARY_DIR=../e-footprint-worktree poetry run python -m communications.video.26_10_05_sankey
```

`EF_LIBRARY_DIR` points to the paired library checkout containing the updated e-commerce example. In a normal sibling checkout, omit it; the default is `../e-footprint`. `EF_BASE_URL` defaults to `http://127.0.0.1:8000`, and `PW_CHROMIUM` can select a different Chromium executable.

The script imports the model and prepares the opening diagram on a setup page, then records the on-camera flow. It writes an H.264 MP4 to `output/26_10_20_sankey_impact_repartition.mp4`. The companion `output/26_10_20_sankey_thumbnail.png` puts the first Sankey diagram at the center of the LinkedIn preview; select it with LinkedIn's **Video thumbnail** upload control. The MP4 still opens on the model builder. All media under `output/`, including raw browser footage, is gitignored. Review the rendered video, thumbnail, and sampled frames after any UI or caption change.

`26_12_10_ai_bootstrap.py` needs no running server: it serves the interface from its own process on port 8765, with the AI bootstrap enabled and the provider call replaced by the real answer saved in `26_12_10_ai_bootstrap_answer.json`, returned after 5 s. Run it with `poetry run python -m communications.video.26_12_10_ai_bootstrap`; it writes `output/26_12_10_ai_bootstrap.mp4` and `output/26_12_10_ai_bootstrap_thumbnail.png`. A change to the system prompts or the answer format calls for a new real generation and a new saved answer.
