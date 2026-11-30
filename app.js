(() => {
  const CONFIG = window.FWB_CONFIG || {};
  const publicKey = CONFIG.supabasePublishableKey || CONFIG.supabaseAnonKey;
  const hasRemote = Boolean(CONFIG.supabaseUrl && publicKey && window.supabase);
  const db = hasRemote ? window.supabase.createClient(CONFIG.supabaseUrl, publicKey) : null;
  const apiHeaders = () => publicKey ? { apikey: publicKey } : {};
  const KEYS = { members:'fwb-members-v1', wishes:'fwb-wishes-v1', comments:'fwb-comments-v1', reactions:'fwb-reactions-v1', memories:'fwb-memories-v1' };
  const ACCESS_SESSION_KEY='fwb-access-code-session';
  const starterMembers = [
    {id:'khanh-linh',name:'Khánh Linh',team:'Event',role:'Head Event',photo:'images/members/khanh-linh-event.png'},
    {id:'anh-thu',name:'Anh Thư',team:'Media',role:'Head Media',photo:'images/members/anh-thu-media.png'},
    {id:'ai-quynh',name:'Ái Quỳnh',team:'Event',photo:'images/members/ai-quynh-event.png'},
    {id:'bao-ngoc',name:'Bảo Ngọc',team:'Event',photo:'images/members/bao-ngoc-event.png'}
  ];
  const starterWishes = [
    {id:'w1',member_id:'khanh-linh',author:'Một người luôn cổ vũ bạn',message:'Chúc chị Linh 8/3 thật vui, luôn xinh đẹp và dẫn dắt Team Event tỏa sáng nha! Cảm ơn chị vì lúc nào cũng tiếp thêm năng lượng cho tụi em 💖',team:'Event',created_at:'2026-03-08T08:00:00Z'},
    {id:'w2',member_id:'anh-thu',author:'Bạn cùng đội bí mật',message:'Chúc Thư có một ngày 8/3 thật rực rỡ. Mong mọi điều bạn làm đều được đón nhận bằng thật nhiều yêu thương, giống như cách bạn luôn chăm chút cho team mình vậy ✨',team:'Media',created_at:'2026-03-08T08:30:00Z'}
  ];
  const normalizeMemberName=name=>String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('vi').trim();
  const directoryTeamOrder=['Event','Media','Athlete'];
  const sortMembers=list=>[...list].sort((a,b)=>{const teamRank=team=>{const index=directoryTeamOrder.indexOf(team);return index<0?directoryTeamOrder.length:index;};return teamRank(a.team)-teamRank(b.team)||Number(!/\bhead\b/i.test(a.role||''))-Number(!/\bhead\b/i.test(b.role||''))||String(a.name||'').localeCompare(String(b.name||''),'vi');});
  const read = key => { try { return JSON.parse(localStorage.getItem(KEYS[key]) || 'null'); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(KEYS[key], JSON.stringify(value));
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const fileData = file => new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
  const initial = name => escapeHtml((name || '?').trim().split(/\s+/).pop().slice(0,1).toUpperCase());
  const local = {
    members: read('members') || starterMembers,
    wishes: read('wishes') || starterWishes,
    comments: read('comments') || [], reactions: read('reactions') || {}, memories: read('memories') || []
  };
  let members=sortMembers([...starterMembers,...local.members.filter(cached=>!starterMembers.some(starter=>normalizeMemberName(starter.name)===normalizeMemberName(cached.name)))]), wishes=local.wishes, comments=local.comments, reactions=local.reactions, memories=local.memories;
  const routeParams=new URLSearchParams(location.search);
  let activeTeam='Tất cả', activeWish=null, recipientSlug=routeParams.get('to'), recipientMode=routeParams.get('view')==='recipient', returnToDirectory=routeParams.get('from')==='home';
  const $ = selector => document.querySelector(selector);
  const rememberedAccessCode=()=>{try{return sessionStorage.getItem(ACCESS_SESSION_KEY)||'';}catch{return '';}};
  const rememberAccessCode=code=>{try{sessionStorage.setItem(ACCESS_SESSION_KEY,code);}catch{}};
  const forgetAccessCode=()=>{try{sessionStorage.removeItem(ACCESS_SESSION_KEY);}catch{}};
  const memberUrl = (memberId,fromHome=false) => {const base=location.protocol==='file:'?(CONFIG.publicBaseUrl||location.href):location.href,url=new URL(base);url.search='';url.hash='';url.searchParams.set('to',memberId);if(fromHome)url.searchParams.set('from','home');url.hash='wishes';return url.href;};
  const openRecipient = (memberId,fromHome=false) => {
    const url=new URL(memberUrl(memberId,fromHome));
    history.pushState({},'',url);
    recipientSlug=memberId;recipientMode=false;returnToDirectory=fromHome;
    closeOpenModals();$('#appToast').hidden=true;
    activeTeam='Tất cả';
    render();
    $('#wishes').scrollIntoView({behavior:'smooth'});
  };
  const openHome = (section='top',view='sender') => {
    const url=new URL(location.href);url.searchParams.delete('to');url.searchParams.delete('from');url.searchParams.delete('view');if(view==='recipient')url.searchParams.set('view','recipient');url.hash=section==='top'?'':section;
    history.pushState({},'',url);
    recipientSlug=null;recipientMode=view==='recipient';returnToDirectory=false;activeTeam='Tất cả';closeOpenModals();$('#appToast').hidden=true;render();
    if(section==='top')window.scrollTo({top:0,behavior:'smooth'});else $('#'+section).scrollIntoView({behavior:'smooth'});
  };

  async function refreshRemote(){
    if(!db) return;
    const [m,w,c,r,mem]=await Promise.all([
      db.from('members').select('*').order('name'), db.from('wishes').select('*').order('created_at',{ascending:false}),
      db.from('comments').select('*').order('created_at'), db.from('reactions').select('*'), db.from('memories').select('*').order('created_at',{ascending:false})
    ]);
    if(m.error) console.warn('FWB members:',m.error.message); else if(m.data?.length){
      const starterByName=new Map(starterMembers.map(member=>[normalizeMemberName(member.name),member]));
      const remoteNames=new Set();
      const merged=m.data.map(remote=>{const starter=starterByName.get(normalizeMemberName(remote.name));remoteNames.add(normalizeMemberName(remote.name));return starter?{...starter,...remote,role:starter.role||remote.role,photo:starter.photo||remote.photo}:remote;});
      members=sortMembers([...merged,...starterMembers.filter(starter=>!remoteNames.has(normalizeMemberName(starter.name)))]);
    }
    if(w.error) console.warn('FWB wishes:',w.error.message); else if(w.data) wishes=w.data;
    if(c.error) console.warn('FWB comments:',c.error.message); else if(c.data) comments=c.data;
    if(r.error) console.warn('FWB reactions:',r.error.message); else if(r.data) reactions=Object.fromEntries(r.data.map(x=>[x.wish_id,x.count]));
    if(mem.error) console.warn('FWB memories:',mem.error.message); else if(mem.data) memories=mem.data;
    render();
  }
  const memberFor = wish => members.find(m=>m.id===wish.member_id) || {name:'Cả đội',team:wish.team||'FWB',photo:''};
  function render(){
    const recipient=members.find(m=>m.id===recipientSlug);
    const personalPage=Boolean(recipientSlug);
    const visibleWishes=personalPage?wishes.filter(w=>w.member_id===recipientSlug):recipientMode?[]:wishes;
    $('#wishCount').textContent=visibleWishes.length;
    const teams=['Tất cả',...new Set(members.map(m=>m.team).filter(Boolean))];
    $('#teamFilter').innerHTML=teams.map(t=>`<button class="filter-chip" aria-pressed="${t===activeTeam}" data-team="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('');
    const filtered=visibleWishes.filter(w=>activeTeam==='Tất cả'||(memberFor(w).team||w.team)===activeTeam);
    $('#wishGrid').innerHTML=filtered.length?filtered.map(w=>{const m=memberFor(w);const mine=recipientSlug===m.id;return `<article class="wish-card" data-wish="${escapeHtml(w.id)}"><div class="wish-top"><div class="avatar">${m.photo?`<img src="${escapeHtml(m.photo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`:initial(m.name)}</div><div><strong>${escapeHtml(m.name)}${mine?' · lời nhắn dành cho bạn':''}</strong><small>${escapeHtml(m.team||'Friends With Badminton')} · người gửi bí mật</small></div></div><p class="wish-text">${escapeHtml(w.message)}</p><div class="card-actions"><button data-detail="${escapeHtml(w.id)}">Đọc đầy đủ · Đoán ai viết</button><button class="heart-react" data-react="${escapeHtml(w.id)}" aria-label="Gửi trái tim">♡ ${reactions[w.id]||0}</button></div></article>`}).join(''):'<div class="wish-empty">Chưa có lời chúc trong mục này — hãy là người gửi đầu tiên nhé ♡</div>';
    const personal=recipient;
    $('#recipientBanner').hidden=!personalPage;
    const directoryLink=$('#homeDirectoryLink');
    directoryLink.hidden=recipientMode;
    directoryLink.textContent=personalPage?(returnToDirectory?'Quay lại danh bạ':'Về trang đầu'):'Danh sách thành viên';
    directoryLink.href=personalPage?'./#top':'./#peopleGallery';
    $('#peopleGallery').hidden=personalPage||recipientMode||!members.length;
    $('#teamFilter').hidden=personalPage||recipientMode;
    $('#wishes').hidden=recipientMode;
    document.querySelector('.wish-layout').hidden=recipientMode;
    $('#manageOpen').hidden=personalPage||recipientMode;
    $('#addMemoryOpen').hidden=personalPage||recipientMode;
    $('#writeOpen').hidden=personalPage||recipientMode;
    document.querySelector('.recipient-home-link').hidden=personalPage||recipientMode;
    document.querySelector('.hero-actions a[href="#peopleGallery"]').hidden=personalPage||recipientMode;
    if(personalPage){
      const shownName=personal?.name||'bạn';
      $('#recipientName').textContent=personal?.name||'Đang mở lời chúc dành riêng…';
      $('#recipientHint').textContent=personal?`${visibleWishes.length} lời chúc đã được gửi đúng tới ${personal.name}.`:'Các lời chúc riêng đang được tải.';
      $('#heroTitle').innerHTML=`${escapeHtml(shownName)},<br><em>hôm nay là của bạn</em>`;
      $('#heroLead').textContent='Móc khóa nhỏ này mở ra một góc thương mến mà cả đội đã dành riêng cho bạn.';
      const heroImg=$('#heroPhoto'),placeholder=$('#heroPlaceholder');heroImg.hidden=!personal?.photo;placeholder.hidden=Boolean(personal?.photo);
      if(personal?.photo){heroImg.src=personal.photo;heroImg.alt=`${personal.name}, thành viên Friends With Badminton`;}else placeholder.textContent=personal?initial(personal.name):'♡';
      document.title=`Dành cho ${shownName} • 8/3 FWB`;
    }else{$('#heroTitle').innerHTML='Các bạn nữ FWBadminton,<br><em>hôm nay là của các bạn</em>';$('#heroLead').textContent='Mỗi lời chúc là một điều nhỏ xinh, được gửi từ những người luôn vui vì có bạn trong đội.';const heroImg=$('#heroPhoto'),placeholder=$('#heroPlaceholder');heroImg.hidden=true;heroImg.alt='';placeholder.hidden=false;placeholder.textContent='FWB';document.title='8/3 • Friends With Badminton';}
    $('#wishForm [name=recipient]').innerHTML=(personalPage?(personal?[personal]:[]):members).map(m=>`<option value="${escapeHtml(m.id)}" ${m.id===recipientSlug?'selected':''}>${escapeHtml(m.name)} · ${escapeHtml(m.team||'FWB')}</option>`).join('');
    const memberCard=m=>`<a class="member-portrait member-link" href="${escapeHtml(memberUrl(m.id,true))}" ${m.id===recipientSlug?'aria-current="page"':''} aria-label="Mở trang lời chúc dành cho ${escapeHtml(m.name)}"><div class="member-photo-frame">${m.photo?`<img src="${escapeHtml(m.photo)}" alt="Ảnh cá nhân của ${escapeHtml(m.name)}" loading="lazy" decoding="async">`:`<span class="member-initial">${initial(m.name)}</span>`}</div><span class="member-caption"><strong>${escapeHtml(m.name)}</strong><span>${/\bhead\b/i.test(m.role||'')?'Head':'Member'}</span><small>${m.id===recipientSlug?'Đang xem trang này':'Mở trang lời chúc →'}</small></span></a>`;
    const directoryTeams=[...directoryTeamOrder,...new Set(members.map(m=>m.team||'Friends With Badminton').filter(team=>!directoryTeamOrder.includes(team)))];
    $('#memberGallery').innerHTML=directoryTeams.map(team=>{const teamMembers=members.filter(m=>(m.team||'Friends With Badminton')===team);return `<section class="member-team" aria-labelledby="team-${escapeHtml(team)}"><h3 class="member-team-title" id="team-${escapeHtml(team)}">Team ${escapeHtml(team)}</h3>${teamMembers.length?`<div class="people-grid">${teamMembers.map(memberCard).join('')}</div>`:`<p class="member-team-empty">Chưa có thành viên trong nhóm này ♡</p>`}</section>`;}).join('');
    if(CONFIG.teamPhoto)$('#teamPhoto').src=CONFIG.teamPhoto;
    $('#memoryGrid').innerHTML=memories.length?memories.map(mem=>`<article class="memory-tile">${mediaMarkup(mem.media_url||mem.media,mem.media_type||'') }<p>${escapeHtml(mem.caption)}</p></article>`).join(''):'<div class="memory-empty">Album đang chờ những tấm ảnh, video và lời nhắn đầu tiên ♡</div>';
    $('#memberList').innerHTML=members.map(m=>`<div class="member-row"><span>${escapeHtml(m.name)} · ${escapeHtml(m.team||'FWB')}</span><button data-copy="${escapeHtml(m.id)}">Sao chép link NFC</button></div>`).join('');
  }
  document.addEventListener('click',e=>{
    const memberLink=e.target.closest('a.member-link');
    if(memberLink){const url=new URL(memberLink.href),memberId=url.searchParams.get('to');if(memberId){e.preventDefault();openRecipient(memberId,url.searchParams.get('from')==='home');}return;}
    const confirmation=e.target.closest('a.wish-confirm-link');
    if(confirmation){const url=new URL(confirmation.href),memberId=url.searchParams.get('to');if(memberId){e.preventDefault();openRecipient(memberId,url.searchParams.get('from')==='home');}return;}
    const homeLink=e.target.closest('a.brand, #homeDirectoryLink, .recipient-home-link');
    if(homeLink){e.preventDefault();if(homeLink.id==='homeDirectoryLink'){if(recipientSlug)openHome('top',returnToDirectory?'sender':'recipient');else openHome(recipientMode?'top':'peopleGallery',recipientMode?'recipient':'sender');}else if(homeLink.matches('a.brand')&&recipientSlug)openHome('top',returnToDirectory?'sender':'recipient');else if(homeLink.matches('a.brand')&&recipientMode)openHome('top','recipient');else openHome('top');}
  });
  window.addEventListener('popstate',()=>{const params=new URLSearchParams(location.search);recipientSlug=params.get('to');recipientMode=params.get('view')==='recipient';returnToDirectory=params.get('from')==='home';activeTeam='Tất cả';closeOpenModals();$('#appToast').hidden=true;render();if(location.hash==='#wishes')$('#wishes').scrollIntoView();else if(location.hash==='#top'||!location.hash)window.scrollTo(0,0);});
  function mediaMarkup(url,type){if(!url)return '';const ext=type.split('/')[0];if(ext==='video'||/\.mp4($|\?)/i.test(url))return `<video controls playsinline src="${escapeHtml(url)}"></video>`;if(ext==='audio'||/\.(mp3|m4a|wav|ogg)($|\?)/i.test(url))return `<audio controls src="${escapeHtml(url)}"></audio>`;return `<img loading="lazy" src="${escapeHtml(url)}" alt="Kỷ niệm Friends With Badminton">`;}
  function openModal(selector){$(selector).hidden=false;document.body.style.overflow='hidden';const focus=$(selector+' input, '+selector+' textarea, '+selector+' select, '+selector+' button');focus?.focus();}
  function closeModal(modal){modal.hidden=true;document.body.style.overflow='';}
  function closeOpenModals(){document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);}
  function showToast(message,link){$('#appToastMessage').textContent=message;const anchor=$('#appToastLink');anchor.hidden=!link;if(link){anchor.href=link;anchor.textContent='Mở trang nhận lời chúc →';}$('#appToast').hidden=false;}
  document.addEventListener('click',e=>{const close=e.target.closest('[data-close]');if(close)closeModal(close.closest('.modal'));});
  document.addEventListener('click',e=>{if(e.target.closest('#appToastClose'))$('#appToast').hidden=true;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeOpenModals();$('#appToast').hidden=true;}});
  $('#writeOpen').onclick=()=>openModal('#wishModal');$('#manageOpen').onclick=()=>openModal('#manageModal');$('#groupWishOpen').onclick=()=>openModal('#groupModal');$('#addMemoryOpen').onclick=()=>openModal('#manageModal');$('#bannerClose').onclick=()=>$('#recipientBanner').hidden=true;
  $('#teamFilter').addEventListener('click',e=>{const b=e.target.closest('[data-team]');if(b){activeTeam=b.dataset.team;render();}});
  $('#memberList').addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;const link=new URL(CONFIG.publicBaseUrl||location.href);link.search='';link.hash='';link.searchParams.set('to',b.dataset.copy);try{await navigator.clipboard.writeText(link.href);b.textContent='Đã sao chép ♡';}catch{window.prompt('Sao chép đường dẫn NFC này:',link.href);}});
  $('#wishGrid').addEventListener('click',e=>{const detail=e.target.closest('[data-detail]'),react=e.target.closest('[data-react]');if(detail){activeWish=wishes.find(w=>w.id===detail.dataset.detail);showWish(activeWish);}if(react)sendAction('reaction',{wishId:react.dataset.react},react);});
  function showWish(w){if(!w)return;activeWish=w;const m=memberFor(w);$('#detailTitle').textContent=m.name;$('#detailBody').innerHTML=`<div class="detail-body">${escapeHtml(w.message)}</div>${w.media_url||w.media?mediaMarkup(w.media_url||w.media,w.media_type||''):''}<p class="modal-hint">Người gửi đang được giấu đi — thử đoán trước khi bật mí nha.</p>`;$('#guessResult').textContent='';$('#guessReward').hidden=true;$('#guessReward').textContent='';$('#guessBox').classList.remove('guess-correct','guess-wrong');$('#guessForm').reset();$('#guessForm').querySelectorAll('input,button').forEach(control=>control.disabled=false);$('#guessBox').hidden=true;$('#detailModal').dataset.wishId=w.id;renderComments();openModal('#detailModal');}
  $('#guessButton').onclick=()=>{$('#guessBox').hidden=false;$('#guessInput').focus();};
  const normalizeGuess=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]/g,'');
  $('#guessForm').addEventListener('submit',e=>{e.preventDefault();if(!activeWish)return;const guessed=$('#guessInput').value,author=activeWish.author||'một người bạn bí mật',correct=normalizeGuess(guessed)===normalizeGuess(author);$('#guessInput').disabled=true;$('#guessForm').querySelector('button').disabled=true;$('#guessBox').classList.toggle('guess-correct',correct);$('#guessBox').classList.toggle('guess-wrong',!correct);$('#guessResult').innerHTML=correct?`🎉 Đoán trúng rồi! Người viết là <strong>${escapeHtml(author)}</strong> ♡`:`Chưa trúng mất rồi! Người viết là <strong>${escapeHtml(author)}</strong>. Cười một cái rồi thử lời chúc khác nhé ♡`;if(correct){const reward=String(CONFIG.guessReward||'').trim();$('#guessReward').innerHTML=`<strong>Phần quà dành cho bạn 🎁</strong><p>${escapeHtml(reward||'Phần quà sẽ được bật mí sớm nha!')}</p>`;$('#guessReward').hidden=false;}});
  $('#reactButton').onclick=()=>activeWish&&sendAction('reaction',{wishId:activeWish.id},$('#reactButton'));
  function renderComments(){const items=comments.filter(c=>c.wish_id===activeWish?.id);$('#commentList').innerHTML=items.map(c=>{const media=c.media_items|| (c.media_url?[{url:c.media_url,type:c.media_type}]:[]);return `<div class="comment-line"><strong>${escapeHtml(c.author||c.name)}:</strong> ${escapeHtml(c.message||c.text)}${media.length?`<div class="comment-media">${media.map(item=>commentMediaMarkup(item.url,item.type)).join('')}</div>`:''}</div>`;}).join('');}
  function commentMediaMarkup(url,type){const safeUrl=escapeHtml(url);return type.startsWith('video/')?`<video controls playsinline preload="metadata" src="${safeUrl}" aria-label="Video đính kèm"></video>`:`<a href="${safeUrl}" target="_blank" rel="noopener"><img loading="lazy" src="${safeUrl}" alt="Ảnh đính kèm lời nhắn"></a>`;}
  const commentTypes=new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']),MAX_COMMENT_FILES=5,MAX_COMMENT_FILE=24*1024*1024;
  $('#commentForm [name=media]').addEventListener('change',e=>{const files=[...e.target.files];$('#commentUploadHint').textContent=files.length?`${files.length} tệp đã chọn · tối đa 5 · 24 MB mỗi tệp`:'Đính kèm tối đa 5 ảnh/video · 24 MB mỗi tệp';});
  $('#commentForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),files=f.getAll('media').filter(file=>file.size),button=form.querySelector('button:not([type])');if(files.length>MAX_COMMENT_FILES){alert('Mỗi lời nhắn đính kèm tối đa 5 ảnh/video.');return;}if(files.some(file=>file.size>MAX_COMMENT_FILE)){alert('Mỗi tệp đính kèm tối đa 24 MB.');return;}if(files.some(file=>!commentTypes.has(file.type))){alert('Chỉ hỗ trợ ảnh JPG, PNG, WebP, GIF và video MP4, MOV, WebM.');return;}button.disabled=true;const uploaded=[];try{if(files.length&&!db)throw new Error('Tải ảnh/video cần mở website có kết nối mạng.');for(const file of files){const ext=file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g,'')||'bin',path=`comments/${activeWish.id}/${id()}.${ext}`,{error}=await db.storage.from('fwb-media').upload(path,file,{contentType:file.type,upsert:false});if(error)throw new Error('Không tải đủ tệp lên được. Hãy thử lại hoặc chọn tệp nhỏ hơn.');uploaded.push({url:db.storage.from('fwb-media').getPublicUrl(path).data.publicUrl,type:file.type});}const result=await sendAction('comment',{wishId:activeWish.id,author:f.get('name'),message:f.get('text'),mediaItems:uploaded});if(result){form.reset();$('#commentUploadHint').textContent='Đính kèm tối đa 5 ảnh/video · 24 MB mỗi tệp';renderComments();}}catch(err){alert(err.message||'Chưa gửi được lời nhắn.');}finally{button.disabled=false;}});
  async function sendAction(action,payload,button){
    if(CONFIG.actionEndpoint){try{const r=await fetch(CONFIG.actionEndpoint,{method:'POST',headers:{...apiHeaders(),'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});if(!r.ok)throw new Error(await r.text());const data=await r.json();if(action==='reaction'){reactions[payload.wishId]=data.count??((reactions[payload.wishId]||0)+1);if(button)button.innerHTML=`♡ <span>${reactions[payload.wishId]}</span>`;}else if(action==='comment'){comments.push(data.comment);write('comments',comments);}return true;}catch(err){alert('Chưa gửi được. Hãy thử lại khi kết nối ổn định.');return false;}}
    if(action==='reaction'){reactions[payload.wishId]=(reactions[payload.wishId]||0)+1;write('reactions',reactions);render();return true;}
    if(action==='comment'){comments.push({id:id(),wish_id:payload.wishId,author:payload.author,message:payload.message,created_at:new Date().toISOString()});write('comments',comments);return true;}return false;
  }
  function validCode(code){return CONFIG.demoAccessCode&&code===CONFIG.demoAccessCode;}
  const MAX_FILE=12*1024*1024;
  $('#wishForm [name=accessCode]').value=rememberedAccessCode();
  $('#wishForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,fd=new FormData(form),status=$('#wishStatus'),file=fd.get('media');status.textContent='Đang gửi…';const code=fd.get('accessCode');if(!CONFIG.submitEndpoint&&!validCode(code)){status.textContent='Mã truy cập chưa đúng.';return;}if(file.size>MAX_FILE){status.textContent='Tệp lớn hơn 24 MB, vui lòng chọn tệp khác.';return;}
    const person=members.find(m=>m.id===fd.get('recipient'));if(!person){status.textContent='Chọn người nhận trong danh sách.';return;}
    try{let media='';if(file.size&&!CONFIG.submitEndpoint)media=await fileData(file);const payload={accessCode:code,memberId:person.id,author:fd.get('author'),message:fd.get('message'),team:person.team,media:CONFIG.submitEndpoint?file:null};
      let sentWish;
      if(CONFIG.submitEndpoint){const upload=new FormData();Object.entries(payload).forEach(([k,v])=>{if(v!==null)upload.append(k,v);});if(file.size)upload.append('media',file);const response=await fetch(CONFIG.submitEndpoint,{method:'POST',headers:apiHeaders(),body:upload});const data=await response.json();if(!response.ok){if(response.status===401){forgetAccessCode();form.elements.accessCode.value='';}throw new Error(data.error||'Không gửi được.');}sentWish=data.wish;if(sentWish.member_id!==person.id)throw new Error('Hệ thống chưa xác nhận đúng người nhận. Hãy liên hệ nhóm quản lý trước khi gửi lại.');wishes.unshift(sentWish);}
      else {sentWish={id:id(),member_id:person.id,author:payload.author,message:payload.message,team:person.team,media,media_type:file.type,created_at:new Date().toISOString()};wishes.unshift(sentWish);write('wishes',wishes);}
      rememberAccessCode(code);render();form.reset();form.elements.accessCode.value=rememberedAccessCode();closeModal($('#wishModal'));showToast(`Đã gửi lời chúc tới ${person.name} thành công.`,memberUrl(person.id,true));
    }catch(err){status.textContent=err.message||'Có lỗi khi gửi lời chúc.';}
  });
  $('#memberForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),status=$('#manageStatus'),file=f.get('photo');if(!CONFIG.submitEndpoint&&!validCode(f.get('accessCode'))){status.textContent='Mã truy cập chưa đúng.';return;}if(file.size>MAX_FILE){status.textContent='Ảnh lớn hơn 24 MB.';return;}try{let photo=file.size?await fileData(file):'';let member={id:id(),name:String(f.get('name')).trim(),team:String(f.get('team')).trim()||'Friends With Badminton',photo};if(CONFIG.submitEndpoint){const up=new FormData();up.append('action','member');up.append('accessCode',f.get('accessCode'));up.append('name',member.name);up.append('team',member.team);if(file.size)up.append('media',file);const r=await fetch(CONFIG.submitEndpoint,{method:'POST',headers:apiHeaders(),body:up});const data=await r.json();if(!r.ok)throw new Error(data.error||'Không thêm được thành viên.');member=data.member;}members=sortMembers([...members,member]);if(!CONFIG.submitEndpoint)write('members',members);form.reset();status.textContent='Đã thêm thành viên. Mã NFC thử: ?to='+member.id;render();}catch(err){status.textContent=err.message||'Có lỗi khi thêm thành viên.';}});
  $('#memoryForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),file=f.get('media'),status=$('#manageStatus');if(!CONFIG.submitEndpoint&&!validCode(f.get('accessCode'))){status.textContent='Mã truy cập chưa đúng.';return;}if(file.size>MAX_FILE){status.textContent='Tệp lớn hơn 24 MB.';return;}try{const media=CONFIG.submitEndpoint?'':await fileData(file);let memory={id:id(),caption:String(f.get('caption')).trim(),media,media_type:file.type,created_at:new Date().toISOString()};if(CONFIG.submitEndpoint){const up=new FormData();up.append('accessCode',f.get('accessCode'));up.append('action','memory');up.append('caption',memory.caption);up.append('media',file);const r=await fetch(CONFIG.submitEndpoint,{method:'POST',headers:apiHeaders(),body:up});const data=await r.json();if(!r.ok)throw new Error(data.error||'Không đăng được kỷ niệm.');memory=data.memory;}else{memories.unshift(memory);write('memories',memories);}render();form.reset();status.textContent='Kỷ niệm đã vào album ♡';}catch(err){status.textContent=err.message||'Có lỗi khi đăng kỷ niệm.';}});
  const audio=$('#audio'), musicButton=$('#musicToggle');
  const syncMusicButton=()=>{const playing=!audio.paused;musicButton.classList.toggle('music-playing',playing);musicButton.setAttribute('aria-label',playing?'Tạm dừng nhạc':'Phát nhạc');musicButton.setAttribute('aria-pressed',String(playing));};
  audio.addEventListener('play',syncMusicButton);audio.addEventListener('pause',syncMusicButton);audio.addEventListener('ended',syncMusicButton);
  const startMusic=()=>audio.play().then(syncMusicButton).catch(()=>{musicButton.title='Trình duyệt chặn tự phát nhạc; chạm vào trang để thử phát.';});
  startMusic();
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#musicToggle')&&audio.paused)startMusic();},{once:true});
  document.addEventListener('keydown',e=>{if(!e.target.closest('#musicToggle')&&audio.paused)startMusic();},{once:true});
  musicButton.onclick=()=>{if(audio.paused)startMusic();else audio.pause();};
  for(let i=0;i<13;i++){const h=document.createElement('span');h.className='heart';h.textContent=['♡','✿','♥'][i%3];h.style.left=Math.random()*100+'vw';h.style.fontSize=(14+Math.random()*19)+'px';h.style.animationDuration=(11+Math.random()*10)+'s';h.style.animationDelay=(-Math.random()*15)+'s';$('#hearts').append(h);}
  render();refreshRemote();
})();
