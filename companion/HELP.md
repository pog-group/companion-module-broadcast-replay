## Broadcast Replay

Controls Broadcast Replay (Rewind, IN / OUT, clips, Output, outputs and recording) from Companion.

This is the module for Broadcast Replay **0.12.2**, on Companion **5.1 or newer**. Each version of Broadcast Replay has a version of the module with the same number: take the one of your app. This one says so on the connection when the app is newer.

### Connecting

1. In Broadcast Replay open **Settings › API**, switch the API on, and note the port (default `7420`) and the token.
2. Here, enter the IP address or name of that computer (`127.0.0.1` when Companion runs on the same one), the port and the token.

The status turns green when the link is up. A wrong token shows as an authentication failure. Commands and the state (timecode, IN / OUT, selected clip, outputs, REC…) share one WebSocket, so buttons and variables follow what happens in the app within a fraction of a second. While the link is down, feedbacks are off and variables are empty. The full API is described in Broadcast Replay under **Settings › API documentation**.

### Actions

Each action has a selector, in the style of vMix's Replay functions:

- **Replay: Mark Functions**: Mark In, Mark Out, Cancel, Mark In live, Mark In-Out (+ duration in ms: the duration before the Rewind position), Mark In-Out live (the last duration of live), Mark In-Out future (from the Rewind position to the duration later; the Out is set when that time has passed).
- **Replay: Change Speed**: set 0-200 %, or change by percent points.
- **Replay: Move Selected Event In/Out**: Move In Point / Move Out Point, a value and a unit (frames or milliseconds). **Replay: Set Selected Event In/Out here** sets the point to the picture Rewind shows.
- **Replay: Select Event** (previous / next) cues a clip and shows its In in Rewind. Not the same as **Output: Playback Control** › Next / Previous event, which steps Output.
- **Replay: Select Camera**, **Transport** (play / pause, live, step frames, jump ms), **Event Functions**, **Quick Event**.
- **Output: Play Events**: all playlists, the selected event only, or the selected event and everything below it.
- **Output: Playback Control**: play, pause / resume, stop (quit playing, Output mirrors Rewind again), next / previous event.
- **Output: End of Playlist**: Loop, Hold, Exit, or cycle through them (the feedback and the `end_action` variable show the current one).
- **Output: Start / Stop Stream** and **Recording**.

Buttons made with the 0.1.x actions are converted to these automatically. Preset buttons made before 0.4.0 do not light up: drag them from the presets again.

### Presets

Rewind transport, speed 25 / 50 / 75 / 100 %, cameras, marks (In, Out, Cancel, In live, In-Out, In-Out live, In-Out future), the event list, Set In / Out here, Move In / Out by ±1 / 5 / 10 frames or ±100 ms, quick events, Play all / selected / from selected, playback control, Loop / Hold / Exit, streams and REC.

### Variables

`timecode`, `camera`, `rewind_state`, `speed`, `recording`, `in_timecode`, `out_timecode`, `clip_name`, `clip_index`, `clip_count`, `clip_camera`, `clip_in`, `clip_out`, `clip_duration`, `target_playlist`, `output_mode`, `end_action`, `output_clip`, `output_clips`, `output_speed`, `output_clip_remaining`, `tally`, `output_1_state` … `output_4_state`.
