const menu = document.querySelector('#menu')
const navigation = document.querySelector('#navigation')
function showMenu(open) {
  navigation.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
}
menu.addEventListener('click', () => showMenu(!navigation.classList.contains('open')))
navigation.addEventListener('click', event => { if (event.target.closest('a')) showMenu(false) })
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    showMenu(false)
    menu.focus()
  }
})

const form = document.querySelector('#message-form')
form?.addEventListener('submit', async event => {
  event.preventDefault()
  const endpoint = form.dataset.endpoint.trim()
  if (!endpoint) return
  const status = form.querySelector('[role=status]')
  const button = form.querySelector('button')
  if (button.disabled) return
  button.disabled = true
  status.textContent = '正在发送…'
  try {
    const data = Object.fromEntries(new FormData(form))
    const response = await fetch(endpoint, {
      method:'POST', credentials:'omit', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
      signal:AbortSignal.timeout(15000),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || '发送失败，请稍后再试。')
    form.reset()
    status.textContent = '留言已送达，谢谢你。'
  } catch (error) {
    status.textContent = error.name === 'Error' ? error.message : '发送失败，已保留你填写的内容。'
  } finally {
    button.disabled = false
  }
})

if (form?.dataset.endpoint.trim()) {
  form.querySelector('button').disabled = false
  form.querySelector('[role=status]').textContent = ''
}

function setupExhibition() {
  const exhibition = document.querySelector('[data-exhibition]')
  const frames = [...(exhibition?.querySelectorAll('[data-frame]') || [])]
  if (!frames.length) return
  const controls = exhibition.querySelector('.exhibition-controls')
  const dialog = exhibition.querySelector('dialog')
  const viewport = dialog.querySelector('.photo-viewport')
  const zoom = dialog.querySelector('[data-zoom]')
  const status = dialog.querySelector('[role=status]')
  let pending
  let current = Math.max(0, frames.findIndex(frame => '#' + frame.id === location.hash))
  function show(index, update = true) {
    current = (index + frames.length) % frames.length
    frames.forEach((frame, i) => { frame.hidden = i !== current })
    controls.querySelector('[role=status]').textContent = (current + 1) + ' / ' + frames.length
    if (update) history.replaceState(null, '', '#' + frames[current].id)
    if (dialog.open) fillDialog()
  }
  function setZoom(active, point) {
    const image = viewport.querySelector('img')
    const rect = image?.getBoundingClientRect()
    viewport.classList.toggle('zoomed',active)
    zoom.setAttribute('aria-pressed',String(active))
    if (active && image) {
      // Center the detail the visitor tapped, or the middle for keyboard users.
      const x = point ? (point.clientX - rect.left) / rect.width : .5
      const y = point ? (point.clientY - rect.top) / rect.height : .5
      viewport.scrollLeft = x * image.clientWidth - viewport.clientWidth / 2
      viewport.scrollTop = y * image.clientHeight - viewport.clientHeight / 2
    }
  }
  function clearDialog() {
    if (pending) {
      pending.onload = pending.onerror = null
      pending.removeAttribute('src')
      pending = null
    }
    viewport.replaceChildren()
    status.textContent = ''
    zoom.disabled = true
    setZoom(false)
  }
  function fillDialog() {
    clearDialog()
    const link = frames[current].querySelector('a')
    const preview = link.querySelector('img')
    const image = new Image()
    image.alt = preview.alt
    if (preview.crossOrigin) image.crossOrigin = preview.crossOrigin
    if (preview.currentSrc && preview.currentSrc !== link.href && preview.naturalWidth) {
      const placeholder = new Image()
      if (preview.crossOrigin) placeholder.crossOrigin = preview.crossOrigin
      placeholder.alt = preview.alt
      placeholder.src = preview.currentSrc
      viewport.append(placeholder)
    }
    status.textContent = '正在加载大图…'
    pending = image
    image.onload = () => {
      pending = null
      viewport.replaceChildren(image)
      status.textContent = ''
      zoom.disabled = false
    }
    image.onerror = () => {
      pending = null
      status.textContent = viewport.firstChild ? '大图加载失败，当前显示预览图' : '大图加载失败'
    }
    image.src = link.href
  }
  zoom.onclick = () => setZoom(!viewport.classList.contains('zoomed'))
  viewport.onclick = event => {
    if (!zoom.disabled && event.target.matches('img')) setZoom(!viewport.classList.contains('zoomed'), event)
  }
  controls.hidden = frames.length < 2
  controls.querySelector('[data-previous]').onclick = () => show(current - 1)
  controls.querySelector('[data-next]').onclick = () => show(current + 1)
  for (const frame of frames) frame.querySelector('a').onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    fillDialog()
    dialog.showModal()
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  dialog.onclose = () => { if (!dialog.open) clearDialog() }
  document.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    show(current + (event.key === 'ArrowLeft' ? -1 : 1))
  })
  let start
  exhibition.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || viewport.classList.contains('zoomed')) { start = undefined; return }
    const {clientX,clientY} = event.touches[0]
    start = [clientX,clientY]
  }, {passive:true})
  exhibition.addEventListener('touchend', event => {
    if (!start) return
    const {clientX,clientY} = event.changedTouches[0]
    const delta = clientX - start[0]
    if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(clientY - start[1])) show(current + (delta < 0 ? 1 : -1))
    start = undefined
  }, {passive:true})
  show(current, false)
}
setupExhibition()
