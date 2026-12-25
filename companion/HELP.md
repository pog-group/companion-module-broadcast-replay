## Broadcast Replay

Controls Broadcast Replay (channels A and B, Rewind, IN / OUT, clips, playlists, outputs and recording) from Companion.

This is the module for Broadcast Replay **0.16.3**, on Companion **5.1 or newer**. Each version of Broadcast Replay has a version of the module with the same number: take the one of your app. An app older than 0.13.0 is refused, with a message on the connection.

### Connecting

1. In Broadcast Replay open **Settings › API**, switch the API on, and note the port (default `7420`) and the token.
2. Here, enter the IP address or name of that computer (`127.0.0.1` when Companion runs on the same one), the port and the token.

The status turns green when the link is up. A wrong token shows as an authentication failure. Commands and the state (timecode, IN / OUT, selected clip, outputs, REC…) share one WebSocket, so buttons and variables follow what happens in the app within a fraction of a second. While the link is down, feedbacks are off and variables are empty. The full API is described in Broadcast Replay under **Settings › API documentation**.

### Channels A and B

The operator controls both channels as one (A|B), or A or B alone. Every action on a channel has a **Channel** selector: the controlled one (default), A, B, or both. In A|B the two are one, whatever is chosen. Buttons made with an older version act on the controlled channel.

- **Replay: Control A|B, A or B** switches what is controlled. Back to A|B, B shows what A shows at once: a playlist on B ends without asking.
- **Output: Send Channel A or B** sets what an output sends (or swaps it), as a cut.
- While a playlist plays on a channel, Rewind actions are ignored there until it stops.

### Actions

Each action has a selector, in the style of vMix's Replay functions:

- **Replay: Mark Functions**: Mark In, Mark Out, Cancel, Mark In live, Mark In-Out (+ duration in ms: the duration before the Rewind position), Mark In-Out live (the last duration of live), Mark In-Out future (from the Rewind position to the duration later; the Out is set when that time has passed).
- **Replay: Change Speed**: set 0-200 %, or change by percent points.
- **Replay: Move Selected Event In/Out**: Move In Point / Move Out Point, a value and a unit (frames or milliseconds). **Replay: Set Selected Event In/Out here** sets the point to the picture Rewind shows.
- **Replay: Select Event** (previous / next) cues a clip and shows its In in Rewind. Not the same as **Playlist: Playback Control** › Next / Previous event, which steps the playlist on air.
- **Replay: Select Camera**, **Transport** (play / pause, live, step frames, jump ms), **Event Functions**, **Quick Event**.
- **Replay: Tag Event**: puts a tag on the event made last, or on the selected one once another has been selected, or takes it off. By its number in the project’s list (Settings › Project › Clip tags) or by its name; a new name joins the list. The feedback **The clip has the tag** lights the button when that same event has it.
- **Playlist: Play Events**: all playlists, the selected event only, or the selected event and everything below it.
- **Playlist: Playback Control**: play, pause / resume, stop (quit playing, back to where Rewind was), next / previous event.
- **Playlist: End of Playlist**: Loop, Hold, Exit, or cycle through them (the feedback and the `end_action` variable show the current one).
- **Output: Start / Stop Stream** (SRT, RTMP, UDP, Decklink or a file) and **Recording**.

Buttons made with the 0.1.x actions are converted to these automatically. Preset buttons made before 0.4.0 do not light up: drag them from the presets again.

### Presets

Control A|B / A / B, buttons for A and for B alone, what each output sends. Rewind transport, speed 25 / 50 / 75 / 100 %, cameras, marks (In, Out, Cancel, In live, In-Out, In-Out live, In-Out future), the event list, Set In / Out here, Move In / Out by ±1 / 5 / 10 frames or ±100 ms, quick events, tags 1-9 (with their names), Play all / selected / from selected, playback control, Loop / Hold / Exit, streams and REC.

### Variables

`timecode`, `camera`, `rewind_state`, `speed`, `in_timecode`, `out_timecode`, `clip_name`, `clip_index`, `clip_count`, `clip_camera`, `clip_in`, `clip_out`, `clip_duration`, `clip_audio_camera`, `clip_tags`, `target_playlist`, `output_mode`, `end_action`, `output_clip`, `output_clips`, `output_speed`, `output_clip_remaining`, `tally`: of the controlled channel. The same with `a_` or `b_` in front (`a_timecode`, `b_clip_name`…) are channel A's and B's.

`mode` (A|B, A or B), `recording`, `output_1_state` … `output_4_state`, `output_1_source` … `output_4_source`, `tag_1` … `tag_9` (the names of the project’s clip tags).

An imported clip has no camera: `clip_camera` and `tally` are empty then.
