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
if (frames.length) {
  const controls = exhibition.querySelector('.exhibition-controls')
  const dialog = exhibition.querySelector('dialog')
  let current = Math.max(0, frames.findIndex(frame => '#' + frame.id === location.hash))
  function show(index, update = true) {
    current = (index + frames.length) % frames.length
    frames.forEach((frame, i) => { frame.hidden = i !== current })
    controls.querySelector('[role=status]').textContent = (current + 1) + ' / ' + frames.length
    if (update) history.replaceState(null, '', '#' + frames[current].id)
    if (dialog.open) fillDialog()
  }
  function fillDialog() {
    const link = frames[current].querySelector('a')
    const image = dialog.querySelector('img')
    image.src = link.href
    image.alt = link.querySelector('img').alt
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
  dialog.querySelector('button').onclick = () => dialog.close()
  document.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    show(current + (event.key === 'ArrowLeft' ? -1 : 1))
  })
  let start
  exhibition.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) { start = undefined; return }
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
}
setupExhibition()
