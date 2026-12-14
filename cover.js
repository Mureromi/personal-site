(() => {
  const slides = window.mureromiSlides
  let cover = document.querySelector('#cover')
  const mobile = matchMedia(cover.parentElement.querySelector('source').media)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const engine = window.glassEngine?.()
  const views = []
  let current = 0
  let requested = 0
  let transition = 0

  function refreshGlass() {
    if (!engine) return
    for (const view of views) {
      view.visible = !!view.canvas.parentElement.offsetWidth
      view.repaint = view.dirty = true
    }
    engine.wake()
  }

  async function showCover(offset) {
    const sequence = ++transition
    requested = (requested + offset + slides.length) % slides.length
    const index = requested
    const slide = slides[index]
    // Decode and display the same responsive image, including its CORS mode.
    const picture = document.createElement('picture')
    const source = document.createElement('source')
    source.media = mobile.media
    source.srcset = slide.mobile
    const replacement = new Image()
    if (cover.crossOrigin) replacement.crossOrigin = cover.crossOrigin
    replacement.alt = slide.alt
    replacement.style.setProperty('--cut', slide.cut + '%')
    picture.append(source,replacement)
    replacement.src = slide.full
    try { await replacement.decode() } catch { if (sequence === transition) requested = current; return }
    if (sequence !== transition) return
    const previous = cover.parentElement
    cover.removeAttribute('id')
    previous.setAttribute('aria-hidden', 'true')
    replacement.id = 'cover'
    previous.before(picture)
    if (reducedMotion.matches) previous.remove()
    else cover.animate([{opacity:.84},{opacity:0}],{duration:480,fill:'forwards'}).onfinish = () => previous.remove()
    current = index
    cover = replacement
    cover.addEventListener('load', refreshGlass)
    refreshGlass()
    document.querySelector('#caption').textContent = slide.caption
    document.querySelector('#cover-index').textContent =
      String(index + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0')
  }
  document.querySelector('#prev')?.addEventListener('click', () => showCover(-1))
  document.querySelector('#next')?.addEventListener('click', () => showCover(1))
  if (!engine) return

  for (const host of document.querySelectorAll('.glass')) {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    host.append(canvas)
    const view = {
      canvas,ctx:canvas.getContext('2d'),dirty:true,visible:true,
      step:() => false,
      lens() {
        const rect = host.getBoundingClientRect()
        const {width:w,height:h} = rect
        if (!w || !h || !cover.naturalWidth || !cover.complete || (mobile.matches && host.matches('nav'))) return null
        const bg = cover.getBoundingClientRect()
        const scale = Math.max(bg.width / cover.naturalWidth, bg.height / cover.naturalHeight)
        const iw = cover.naturalWidth * scale, ih = cover.naturalHeight * scale
        const x = bg.left - rect.left + (bg.width - iw) * (mobile.matches ? slides[current].cut / 100 : .5)
        const y = bg.top - rect.top + (bg.height - ih) / 2
        return {
          left:0,top:0,width:w,height:h,unit:h/120,cx:w/2,cy:h/2,hx:w/2,hy:h/2,radius:h/2,
          bodyX:0,bevel:25,shadow:0,shadowSoftness:18,shadowOffset:0,strength:1,
          color:[.85,.92,1],surface:[.2,.28,.35],edgeClear:.2,borderAlpha:.3,
          cursorLight:true,pointerLight:true,screenX:rect.left+w/2,screenY:rect.top+h/2,
          refraction:{paint(ctx) {
            ctx.drawImage(cover,x,y,iw,ih)
            ctx.fillStyle = 'rgba(5,21,34,.48)'
            ctx.fillRect(0,0,w,h)
          },refract:40,magnify:0,dispersion:.12,blurCenter:.35,blurEdge:1.5,
          frost:.09,blur:2.5,blurMix:.58,bezel:{depth:11,bend:18,split:.06,shine:.58}},
        }
      },
      drawn() {host.classList.add('ready')},
      lost() {host.classList.remove('ready')},
    }
    views.push(view)
    engine.add(view)
    host.addEventListener('pointerdown', () => engine.light(view,{on:host,brief:true}))
  }
  cover.addEventListener('load', refreshGlass)
  window.addEventListener('resize', refreshGlass)
  document.fonts.ready.then(refreshGlass)
  refreshGlass()
})()
