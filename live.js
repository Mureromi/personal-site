;(() => {
  const {api,base,portrait} = document.currentScript.dataset
  const find = selector => document.querySelector(selector)
  const kind = location.pathname.slice(base.length).split('/')[0]
  const id = new URLSearchParams(location.search).get('id')
  const detail = (kind === 'posts' || kind === 'notes') && id && /^[a-z0-9-]{1,64}$/.test(id)
  const node = (tag, text, className) => {
    const el = document.createElement(tag)
    if (text) el.textContent = text
    if (className) el.className = className
    return el
  }
  function link(href, label, style) {
    const el = node('a',label,style)
    el.href = href
    return el
  }
  function time(value) {
    const el = node('time',value)
    el.dateTime = value
    return el
  }
  const imageUrl = (photo, variant) => api + '/api/public/photo/' + photo.asset +
    (photo.highRes && variant ? '/' + variant : '')
  function picture(photo, eager = false) {
    const wrap = node('picture')
    const source = node('source')
    source.media = '(max-width: 800px)'
    source.srcset = imageUrl(photo,'mobile')
    const image = node('img')
    image.crossOrigin = 'anonymous'
    image.alt = photo.alt
    image.loading = eager ? 'eager' : 'lazy'
    image.decoding = 'async'
    // Attach the mobile source before assigning src so only the chosen file loads.
    wrap.append(source,image)
    image.src = imageUrl(photo)
    return wrap
  }
  function markdown(html) {
    const el = node('div',null,'markdown')
    // HTML comes only from the server's restricted Markdown renderer.
    el.innerHTML = html
    return el
  }
  function list(entries, photos) {
    const ul = node('ul',null,'entries')
    for (const entry of entries) {
      const item = node('li')
      const href = base + entry.kind + '/?id=' + entry.slug
      item.append(time(entry.date))
      if (entry.title || !entry.html) {
        const title = node('h3')
        title.append(link(href, entry.title || '生活随笔'))
        item.append(title)
      }
      if (entry.html) {
        item.append(markdown(entry.html))
        const photo = photos.get(entry.photo)
        if (photo) item.append(picture(photo))
        item.append(link(href,'查看随笔 ↗','quiet-link'))
      } else if (entry.summary) item.append(node('p',entry.summary))
      ul.append(item)
    }
    return ul
  }
  function cover(slides) {
    const first = slides[0]
    if (!first) return
    const frame = find('.hero figure')
    const wrap = picture(first,true)
    const image = wrap.querySelector('img')
    image.id = 'cover'
    image.fetchPriority = 'high'
    image.style.setProperty('--cut',first.cut + '%')
    const caption = node('figcaption')
    const label = node('span',null,'cover-caption')
    label.setAttribute('aria-live','polite')
    const counter = node('span','01 / ' + String(slides.length).padStart(2,'0'))
    counter.id = 'cover-index'
    const title = node('span',first.caption)
    title.id = 'caption'
    label.append(counter,title)
    caption.append(label)
    if (slides.length > 1) {
      for (const [key,symbol,name] of [['prev','‹','上一张'],['next','›','下一张']]) {
        const button = node('button',symbol,'glass')
        button.id = key
        button.setAttribute('aria-label',name)
        caption.append(button)
      }
    }
    frame.replaceChildren(wrap,caption)
    window.mureromiSlides = slides.map(photo=>({...photo,full:imageUrl(photo),mobile:imageUrl(photo,'mobile')}))
    for (const file of ['engine.js','cover.js?v=3']) {
      const script = node('script')
      script.async = false
      script.src = base + file
      document.head.append(script)
    }
  }
  function home(entries,photos,bySlug) {
    const slides = photos.filter(p=>p.cover>0).sort((a,b)=>a.cover-b.cover || a.slug.localeCompare(b.slug))
    cover(slides)
    const featured = slides[0] || photos[0]
    if (featured) {
      const open = link(base+'album/#'+featured.slug,null,'featured')
      open.append(picture(featured),node('span','进入摄影展 ›'))
      find('#album p').replaceWith(open)
    }
    if (bySlug.has(portrait)) {
      find('#about').classList.add('has-photo')
      find('#about').append(picture(bySlug.get(portrait)))
    }
    for (const [name,selector,title] of [['posts','#blog','全部文章'],['notes','#notes','全部随笔']]) {
      const recent = entries.filter(entry=>entry.kind===name).slice(0,3)
      if (recent.length) find(selector+' p').replaceWith(list(recent,bySlug),link(base+name+'/',title+' ›','quiet-link'))
    }
  }
  function album(photos) {
    if (!photos.length) return
    const controls = find('.exhibition-controls')
    find('.exhibition p').remove()
    const selected = photos.some(p=>'#'+p.slug===location.hash) ? location.hash : '#'+photos[0].slug
    for (const photo of photos) {
      const frame = node('figure')
      frame.dataset.frame = ''
      frame.id = photo.slug
      frame.hidden = '#'+photo.slug !== selected
      const open = link(imageUrl(photo,'zoom'))
      open.setAttribute('aria-label','放大查看 '+photo.alt)
      open.append(picture(photo,!frame.hidden))
      const caption = node('figcaption')
      caption.append(node('span',photo.caption),time(photo.date))
      frame.append(open,caption)
      controls.before(frame)
    }
    setupExhibition()
  }
  function archive(entries,photos) {
    const box = find('.reading')
    const items = entries.filter(entry=>entry.kind===kind)
    if (!items.length) return
    box.querySelector('p').remove()
    if (kind === 'notes') return box.append(list(items,photos))
    for (const year of new Set(items.map(item=>item.date.slice(0,4)))) {
      const section = node('section')
      section.append(node('h2',year+' 年'),list(items.filter(item=>item.date.startsWith(year)),photos))
      box.append(section)
    }
  }
  function article(entry) {
    const box = node('article',null,'reading wrap')
    const title = entry.title || '生活随笔'
    document.title = title+' · Mureromi'
    box.append(link(base+kind+'/',kind==='posts'?'‹ 全部文章':'‹ 全部随笔','quiet-link'),node('h1',title),time(entry.date))
    if (entry.photo) box.append(picture(entry.photo,true))
    box.append(markdown(entry.html))
    find('.reading').replaceWith(box)
  }
  async function load() {
    const messages = [...document.querySelectorAll('#album > p,#blog > p,#notes > p,.reading > p,.exhibition > p')]
    const initial = messages.map(p=>p.textContent)
    messages.forEach(p=>p.textContent='正在加载…')
    if (detail) find('.reading h1').textContent = kind==='posts'?'文章':'随笔'
    let result
    try {
      const path = detail ? kind+'/'+id : 'index'
      const read = () => fetch(api+'/api/public/'+path,{credentials:'omit',signal:AbortSignal.timeout(9000)})
      const response = await read().catch(read)
      if (response.status===404 && detail) {
        messages[0].textContent = '这篇内容不存在或已撤下。'
        return
      }
      if (!response.ok) throw Error()
      result = await response.json()
    } catch {
      for (const p of messages) {
        p.textContent = '暂时无法加载，'
        p.append(link(location.href,'重新加载','quiet-link'))
        p.querySelector('a').onclick = event => {event.preventDefault(); location.reload()}
      }
      return
    }
    messages.forEach((p,i)=>p.textContent=initial[i])
    if (detail) return article(result)
    const {photos,entries} = result
    const bySlug = new Map(photos.map(p=>[p.slug,p]))
    if (kind==='album') album(photos)
    else if (kind) archive(entries,bySlug)
    else home(entries,photos,bySlug)
    const target = document.getElementById(location.hash.slice(1))
    if (target && !kind && !find('form :focus')) target.scrollIntoView()
  }
  load()
})()
