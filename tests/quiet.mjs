// Install before navigation. Keep the Web Audio graph testable, with no route to speakers.
// This also protects WebKit, where Chromium's --mute-audio flag is unavailable.
export async function quietPage(browser, options) {
  const page = await browser.newPage(options)
  await page.addInitScript(() => {
    if (!window.AudioNode) return
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (destination, ...rest) {
      if (destination === this.context.destination) return destination
      return connect.call(this, destination, ...rest)
    }
  })
  return page
}
