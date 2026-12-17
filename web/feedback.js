// SPDX-License-Identifier: MPL-2.0
'use strict'
// Loaded by hosts that provide the feedback endpoint. No remote service is used by local copies.
document.addEventListener('DOMContentLoaded', () => {
  const endpoint = document.querySelector('script[data-feedback]')?.dataset.feedback
  if (!endpoint) return
  const sidebar = document.querySelector('.sidebar')
  const drawer = document.querySelector('.drawer')
  const footer = document.querySelector('footer')
  const icon = (name) =>
    `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24">${glyphs[name]}</svg>`
  const dialog = document.createElement('dialog')
  dialog.className = 'feedback'
  dialog.setAttribute('aria-labelledby', 'feedbackTitle')
  dialog.innerHTML = `
    <div class="feedbackHead">
      <h2 id="feedbackTitle">Send feedback</h2>
      <button class="navButton" type="button" aria-label="Close feedback">${icon('x')}</button>
    </div>
    <form method="dialog">
      <fieldset>
        <legend>What would you like to share?</legend>
        <div class="feedbackTypes">
          <label><input type="radio" name="kind" value="suggestion" checked>${icon('lightbulb')}Suggestion</label>
          <label><input type="radio" name="kind" value="bug">${icon('bug')}Bug report</label>
          <label><input type="radio" name="kind" value="model">${icon('box')}Model request</label>
        </div>
      </fieldset>
      <label>Tool<select name="tool"><option value="general">Bare Box in general</option></select></label>
      <label hidden>Model URL <span class="optional">(optional)</span>
        <input name="modelUrl" type="url" disabled maxlength="2048" autocomplete="off"
          spellcheck="false" placeholder="https://example.com/model">
        <span class="optional">Link to the model page on any site. Skip direct file downloads.</span>
      </label>
      <label><span class="messageLabel">Your suggestion</span>
        <textarea name="message" required maxlength="3000" rows="4" placeholder="What would make your next print easier?"></textarea>
      </label>
      <label>Email <span class="optional">(optional, for a reply)</span>
        <input name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com">
      </label>
      <p>Only these answers go to Bare Box. Leave out passwords and private project details.</p>
      <div role="alert" hidden></div>
      <button type="submit" class="feedbackAction">Send feedback</button>
    </form>
    <div class="feedbackThanks" hidden>
      <p>Thanks for helping improve Bare Box. Your feedback has been saved.</p>
      <button class="feedbackAction">Done</button>
    </div>`
  document.body.append(dialog)
  const form = dialog.querySelector('form')
  const { tool, message, email, kind, modelUrl } = form.elements
  const close = dialog.querySelector('.navButton')
  const send = form.querySelector('[type=submit]')
  const error = form.querySelector('[role=alert]')
  const thanks = dialog.querySelector('.feedbackThanks')
  const title = dialog.querySelector('h2')
  for (const entry of toolCatalog) tool.add(new Option(entry.name, entry.id))

  let dirty = false
  let pending = false
  let requestId
  const prompts = {
    suggestion: ['Your suggestion', 'What would make your next print easier?'],
    bug: ['What went wrong?', 'What did you do, what happened, and what did you expect?'],
    model: [
      'What should we add to the finder?',
      'Describe the model, what you’d use it for and roughly how many grams it should use.',
    ],
  }
  function describe() {
    const [label, hint] = prompts[kind.value]
    const model = kind.value === 'model'
    modelUrl.labels[0].hidden = !model
    modelUrl.disabled = !model
    const linked = model && !!modelUrl.value.trim()
    message.required = !linked
    form.querySelector('.messageLabel').textContent = linked ? 'Notes (optional)' : label
    message.placeholder = linked ? 'What makes this a useful leftover print?' : hint
  }
  function show(modelRequest = false) {
    if (drawer.open) drawer.close()
    if (modelRequest) {
      if (kind.value !== 'model' || tool.value !== 'leftover-filament') requestId = null
      kind.value = 'model'
      tool.value = 'leftover-filament'
    } else if (!dirty) {
      kind.value = 'suggestion'
      const current = sidebar.querySelector('[aria-current]')?.dataset.page
      tool.value = toolCatalog.some((item) => item.id === current) ? current : 'general'
    }
    describe()
    dialog.showModal()
  }
  const suggest = document.querySelector('#suggestModel')
  if (suggest) {
    suggest.onclick = () => show(true)
    suggest.hidden = false
  }
  for (const place of [sidebar, footer]) {
    const trigger = document.createElement('button')
    trigger.className = 'feedbackLink'
    trigger.type = 'button'
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.innerHTML = icon('message-square-more') + 'Send feedback'
    trigger.onclick = () => show()
    if (place === footer) footer.prepend(trigger)
    else place.append(trigger)
  }
  const contact = document.querySelector('[data-contact]')
  if (contact) {
    contact.hidden = false
    contact.onclick = () => show()
  }
  close.onclick = thanks.querySelector('button').onclick = () => dialog.close()
  dialog.oncancel = (event) => {
    if (pending) event.preventDefault()
  }
  dialog.onclose = () => {
    form.hidden = false
    thanks.hidden = true
    title.textContent = 'Send feedback'
    error.hidden = true
  }
  form.oninput = () => {
    requestId = null
    dirty = true
    message.setCustomValidity('')
    modelUrl.setCustomValidity('')
    error.hidden = true
    describe()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (pending) return
    const link = kind.value === 'model' && modelUrl.value.trim()
    const page = link && modelPageUrl(link)
    if (link && !page) {
      modelUrl.setCustomValidity(
        'Enter an HTTP or HTTPS model page link without login details or a direct file download.',
      )
      return modelUrl.reportValidity()
    }
    if (!page && !message.value.trim()) {
      message.setCustomValidity('Please enter a message.')
      return message.reportValidity()
    }
    // Reuse this ID after a timeout so a retry cannot file the same report twice.
    requestId ||= crypto.randomUUID()
    const body = JSON.stringify({
      id: requestId,
      kind: kind.value,
      tool: tool.value,
      message: message.value.trim(),
      email: email.value.trim(),
      ...(page && { modelUrl: page.href }),
    })
    pending = true
    close.disabled = true
    for (const field of form.elements) field.disabled = true
    error.hidden = true
    send.textContent = 'Sending…'
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        mode: 'same-origin',
        credentials: 'omit',
        referrerPolicy: 'origin',
        redirect: 'error',
        body,
        signal: controller.signal,
      })
      if (!response.ok || (await response.json()).ok !== true) {
        error.textContent =
          response.status === 429
            ? 'Too many messages. Please try again in a few minutes.'
            : response.status === 422
              ? 'Check your feedback details and try again.'
              : 'Your feedback could not be sent. Please try again.'
        error.hidden = false
        return
      }
      form.reset()
      describe()
      requestId = null
      dirty = false
      form.hidden = true
      title.textContent = 'Feedback received'
      thanks.hidden = false
      thanks.querySelector('button').focus()
    } catch {
      error.textContent = 'Delivery could not be confirmed. Check your connection and try again.'
      error.hidden = false
    } finally {
      clearTimeout(timeout)
      pending = false
      close.disabled = false
      for (const field of form.elements) field.disabled = false
      describe()
      send.textContent = 'Send feedback'
      if (!error.hidden) send.focus()
    }
  }
})
