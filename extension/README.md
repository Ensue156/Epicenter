# Optional Browser Extension Notes

The MVP launch pack is a second-screen web app, not a browser extension yet.

A browser extension can be added later to place an Epicenter button or overlay on supported video websites. This should be done carefully because every streaming platform has different rules and technical restrictions.

Recommended extension v1:

- Chrome Manifest V3 extension
- Content script detects an HTML5 `<video>` element where available
- Small Epicenter button appears on the page
- User enters a room code
- Extension sends current video time to the Epicenter room
- Extension does not copy, scrape, download, or bypass protected video

Do not build the extension as a piracy or DRM-bypass tool. Build it as a user-controlled comment/sync layer.
