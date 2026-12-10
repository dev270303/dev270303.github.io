# Beam

**Live:** https://dev270303.github.io/beam/

Send files between your own devices by scanning a QR code. No app, no account, no upload.

- Files travel device to device over a WebRTC data channel (PeerJS is used only to introduce the two devices).
- Large files are streamed in 64 KB chunks with back-pressure, and arrive byte-for-byte identical.
- Works both ways, several files at once, plus links and notes. Drag and drop or paste to send.
- Room codes are three words like `tiger-mango-42`, so they can be typed when a camera isn't handy.

`lib/peerjs.min.js` (MIT) and `lib/qrcode.js` (MIT, Kazuhiko Arase) are vendored copies.
