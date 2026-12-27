# Adom Choir studio checks

The frontend uses the existing VITE_STREAMING_ENABLED flag and VITE_STREAM_SOCKET_URL fallback. No new environment variables are required. Keep all provider secrets on the server.

## What was checked

- Run node --test tests/*.test.mjs for the frontend suite. The production tests cover track ordering, screen priority, scene defaults and statistics formatting.
- Run npm run build and eslint src/components/streaming.
- Edge with synthetic media devices verified that both preview tracks disabled, re-enabled and ended on stop.
- In a disconnected LiveKit room, choosing Sermon selected the speaker view. Caption editing and the countdown control were exercised. The preview and rehearsal monitor fit widths of 360, 768 and 1280 pixels.

## How to rehearse

Open Live in the admin workspace. Expand Video and sound settings, select preferred capture quality and test the devices. Verify the reported resolution, microphone level and input selection. Stop the preview before leaving the device. Joining a room starts with camera and microphone off. Turn on tracks deliberately. Use headphones when testing sound.

The participant order, spotlight, volume and scene controls only affect this browser. The six scenes keep separate captions during the session. For a shared presentation, explicitly select the intended window using the browser share chooser. Stop sharing in the browser when finished.

## Release checks still required

1. Test physical cameras, microphone and screen capture on desktop and mobile, including denied permissions, unplugged devices, output switching, hold to talk, interruption and reconnection.
2. Verify admission and server-enforced restrictions before relying on private or ticketed access. The current server grants publishing to signed-in users. The muted join default only controls initial local capture.
3. Verify guest waiting, admission, rejection and removal with separate accounts. Producer and co-host permissions, transfer, remote media restrictions and privileged action logs require server work.
4. Use multiple authorized viewers to check presence, replies, emoji, reconnection, reporting, moderation and audience submissions. The client does not provide a separate moderated submissions queue or polls.
5. Validate the server compositor separately from the monitor. Confirm the intended scenes, screen and overlays in a private recording and a second viewer. Check consent, recording status, playback permissions and storage cleanup.
6. Complete the twenty acceptance steps in the brief with private participants before public launch. No live acceptance pass is claimed.
