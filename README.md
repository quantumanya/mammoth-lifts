# Mammoth lift board

A full-screen TV board showing which Mammoth Mountain lifts are open, with a live webcam and an hourly wind and snow forecast.

Live: https://mammoth-lifts-nine.vercel.app

## Working on it

Everything is in `index.html`: plain HTML, CSS and JavaScript, with no build step. Open the file in a browser to run it.

Lift wait times come from `api/waits.js`, a Vercel function. It reads the public Skilynx file that the Ikon Pass app uses and returns Mammoth's waits. That file sends no CORS headers, so the browser can't fetch it directly. When you open `index.html` as a file, the function isn't there: the board works but shows no waits.

- Work on a branch and open a pull request. Whatever lands on `main` goes live through Vercel.
- Check the layout at 1920x1080 with few and many lifts open, and with the lift feed failing. The board is shown on a TV from an iPad.

## Keep in mind

- Lift data comes from Mammoth's website feed, which isn't an official public API. Don't request it more than once a minute.
- Don't use the `/feed/v3.json` endpoint. It needs Mammoth's own access token.
- Never show an unknown lift status as open, or old data as current.
- `api/waits.js` matches lifts to Mammoth's feed through a fixed table of ids. If Mammoth adds or renames a lift, that lift shows no wait until you add it to the table.
- The Skilynx file's URL came from the Ikon app's traffic. A new app release could move it, and then no waits show.
