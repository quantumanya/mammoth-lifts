# Mammoth lift board

A full-screen TV board showing which Mammoth Mountain lifts are open, with a live webcam and an hourly wind and snow forecast.

Live: https://mammoth-lifts-nine.vercel.app

## Working on it

Everything is in `index.html`: plain HTML, CSS and JavaScript, with no build step. Open the file in a browser to run it.

- Work on a branch and open a pull request. Whatever lands on `main` goes live through Vercel, as long as the commit's author has access to the Vercel team.
- Check the layout at 1920x1080 with few and many lifts open, and with the lift feed failing. The board is shown on a TV from an iPad.

## Keep in mind

- Lift data comes from Mammoth's website feed, which isn't an official public API. Don't request it more than once a minute.
- Don't use the `/feed/v3.json` endpoint. It needs Mammoth's own access token.
- Never show an unknown lift status as open, or old data as current.
