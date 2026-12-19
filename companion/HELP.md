## Broadcast Replay

Controls Broadcast Replay (Rewind, IN / OUT, clips, Output, outputs and recording) from Companion.

### Connecting

1. In Broadcast Replay open **Settings › API**, switch the API on, and note the port (default `7420`) and the token.
2. Here, enter the IP address of that computer (`127.0.0.1` when Companion runs on the same one), the port and the token.

The status turns green when the link is up. A wrong token shows as an authentication failure. Commands go over HTTP; the state (timecode, IN / OUT, selected clip, outputs, REC…) is pushed over a WebSocket, so buttons and variables follow what happens in the app within a fraction of a second. The full API is described in Broadcast Replay under **Settings › API documentation**.

### Selecting a clip, adjusting and moving its points

- **Clip list: select previous / next clip** cues (not the same as **Output: previous / next clip**, which steps Output) a clip of the playlist and shows its IN in Rewind.
- **Adjust IN / OUT** sets the selected clip's IN (or OUT) to where Rewind is now.
- **Move IN / OUT** moves the selected clip's point by ± frames or milliseconds. Every press puts Rewind back on the point, so you can press again while playing. With the target "Auto", a pending IN / OUT (marked but not yet a clip) is moved instead when there is one.

### Presets

Rewind transport, speed 25 / 50 / 75 / 100 %, cameras, IN / OUT, the clip list, Adjust, Move IN / OUT by ±1 / 5 / 10 frames or ±100 ms, clip the last 3 / 5 / 10 / 15 s of live or of the current position, quick clips, Output, start / stop of each output, and REC.

### Variables

`timecode`, `camera`, `rewind_state`, `speed`, `recording`, `in_timecode`, `out_timecode`, `clip_name`, `clip_index`, `clip_count`, `clip_camera`, `clip_in`, `clip_out`, `clip_duration`, `target_playlist`, `output_mode`, `output_clip`, `output_clips`, `output_speed`, `output_clip_remaining`, `output_1_state` … `output_4_state`.
