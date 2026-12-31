export const userWorkspaceEnhancementsHtml = String.raw`
<style>
:root{--oq-bg:#070A12;--oq-surface:#0F1422;--oq-gold:#D4AF37;--oq-blue:#38BDF8;--oq-violet:#8B7CFF;--oq-muted:#A5B1C3}
#userChatPanel .oq-mode-bar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:9px 14px 0}
#userChatPanel .oq-mode-label{font-size:10px;color:#91a2b7;margin-inline-end:3px}
#userChatPanel .oq-mode-choice{border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.035);color:#aebcd0;border-radius:9px;padding:7px 11px;font-size:11px;cursor:pointer}
#userChatPanel .oq-mode-choice[aria-pressed="true"]{border-color:rgba(56,189,248,.48);background:rgba(56,189,248,.1);color:#c5edff}
#userChatPanel .oq-mode-choice[data-mode="execute"][aria-pressed="true"]{border-color:rgba(212,175,55,.52);background:rgba(212,175,55,.1);color:#f4e3aa}
#userChatPanel .oq-mode-hint{flex-basis:100%;font-size:10px;color:#8192a8;line-height:1.7;margin-inline-start:2px}
#userChatPanel .oq-user-chat-head{background:linear-gradient(110deg,rgba(56,189,248,.055),rgba(139,124,255,.045),rgba(212,175,55,.04))}
#userChatPanel .oq-user-chat-head-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#userChatPanel .oq-workspace-action{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(139,124,255,.38);background:rgba(139,124,255,.09);color:#dcd7ff;border-radius:11px;padding:9px 12px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
#userChatPanel .oq-workspace-action:hover{border-color:var(--oq-blue);background:rgba(56,189,248,.1)}
#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:190px minmax(0,1fr) minmax(250px,.72fr)}
#userChatPanel .oq-workspace-preview{min-width:0;min-height:420px;padding:14px;border-right:1px solid rgba(255,255,255,.08);background:linear-gradient(180deg,rgba(139,124,255,.045),rgba(8,13,23,.25))}
#userChatPanel .oq-workspace-preview[hidden]{display:none}
.oq-preview-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
.oq-preview-head strong{color:#e6e1ff;font-size:13px}
.oq-preview-close{border:1px solid rgba(255,255,255,.12);background:transparent;color:#b8c5d5;border-radius:8px;padding:5px 8px;cursor:pointer}
.oq-preview-empty{display:grid;place-items:center;min-height:220px;text-align:center;color:var(--oq-muted);font-size:12px;line-height:1.9;border:1px dashed rgba(139,124,255,.3);border-radius:13px;padding:16px}
.oq-preview-content{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.9;font-size:13px;color:#e7edf5;background:rgba(5,9,16,.55);border:1px solid rgba(255,255,255,.09);border-radius:12px;padding:14px;max-height:390px;overflow:auto}
.oq-preview-meta{font-size:10px;color:#8fa0b5;line-height:1.8;margin-top:10px}
.oq-preview-state{margin-top:12px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:9px;color:#aebcd0;font-size:11px}
.oq-preview-state summary{cursor:pointer;color:#d8c990;font-weight:700}
.oq-preview-state p{font-size:11px;margin:8px 0 0}
.oq-message-preview-action{border:1px solid rgba(139,124,255,.28)!important;color:#dcd7ff!important}
#userChatMic.oq-voice-orb{width:42px;height:42px;min-width:42px;padding:0;border-radius:50%;display:inline-grid;place-items:center;font-size:18px;background:radial-gradient(circle at 35% 28%,#304c77,#111a2d 72%);border:1px solid rgba(56,189,248,.5);box-shadow:0 0 0 3px rgba(56,189,248,.055),inset 0 1px rgba(255,255,255,.1)}
#userChatMic.oq-voice-orb:disabled{border-color:var(--oq-gold);box-shadow:0 0 0 5px rgba(212,175,55,.1),0 0 24px rgba(212,175,55,.22);animation:oqVoicePulse 1.25s ease-in-out infinite}
@keyframes oqVoicePulse{50%{transform:scale(1.06);box-shadow:0 0 0 9px rgba(212,175,55,.04),0 0 30px rgba(212,175,55,.32)}}
.oq-command-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:start center;padding:12vh 16px 20px;background:rgba(2,5,12,.76);backdrop-filter:blur(12px)}
.oq-command-overlay[hidden]{display:none}
.oq-command-dialog{width:min(620px,100%);border:1px solid rgba(212,175,55,.34);border-radius:18px;background:linear-gradient(145deg,#111a2a,#080e18);box-shadow:0 24px 90px rgba(0,0,0,.55);overflow:hidden}
.oq-command-top{padding:15px;border-bottom:1px solid rgba(255,255,255,.08)}
.oq-command-top label{display:block;color:#d9c27f;font-size:11px;margin-bottom:8px}
.oq-command-search{width:100%;background:#080f1a;color:#f4f7fb;border:1px solid rgba(255,255,255,.15);border-radius:11px;padding:13px;font:inherit;outline:none}
.oq-command-search:focus{border-color:var(--oq-blue);box-shadow:0 0 0 3px rgba(56,189,248,.1)}
.oq-command-list{max-height:min(55vh,460px);overflow:auto;padding:8px}
.oq-command-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;text-align:right;background:transparent;border:1px solid transparent;color:#e6edf7;border-radius:10px;padding:11px 12px;cursor:pointer}
.oq-command-item:hover,.oq-command-item:focus-visible{background:rgba(56,189,248,.08);border-color:rgba(56,189,248,.3);outline:none}
.oq-command-item small{display:block;color:#8fa0b5;font-size:10px;margin-top:3px}
.oq-command-shortcut{font-size:10px;color:#8fa0b5;white-space:nowrap}
.oq-command-foot{display:flex;justify-content:space-between;gap:8px;padding:10px 14px;border-top:1px solid rgba(255,255,255,.08);color:#8090a5;font-size:10px}
@media(max-width:900px){#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:170px minmax(0,1fr)}#userChatPanel .oq-workspace-preview{grid-column:1/-1;border-right:0;border-top:1px solid rgba(255,255,255,.08);min-height:0}}
@media(max-width:760px){#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:1fr}#userChatPanel .oq-workspace-preview{grid-column:auto;padding:12px}#userChatPanel .oq-user-chat-head-tools{width:100%;justify-content:flex-start}}
</style>
<script>
(function(){
 const root=document.getElementById('userChatPanel');
 if(!root||root.dataset.oqEnhanced==='true')return;
 root.dataset.oqEnhanced='true';
 const head=root.querySelector('.oq-user-chat-head');
 const body=root.querySelector('.oq-user-chat-body');
 const messages=root.querySelector('#userChatMessages');
 const input=root.querySelector('#userChatInput');
 const mic=root.querySelector('#userChatMic');
 if(!head||!body||!messages)return;
 const composer=root.querySelector('#userChatForm');
 if(composer){
   composer.dataset.mode='conversation';
   const modeBar=document.createElement('div');modeBar.className='oq-mode-bar';
   const modeLabel=document.createElement('span');modeLabel.className='oq-mode-label';modeLabel.textContent='نوع الطلب';
   const conversationMode=document.createElement('button');conversationMode.type='button';conversationMode.className='oq-mode-choice';conversationMode.dataset.mode='conversation';conversationMode.textContent='نقاش ومحادثة';conversationMode.setAttribute('aria-pressed','true');
   const executeMode=document.createElement('button');executeMode.type='button';executeMode.className='oq-mode-choice';executeMode.dataset.mode='execute';executeMode.textContent='تنفيذ مهمة شخصية';executeMode.setAttribute('aria-pressed','false');
   const modeHint=document.createElement('small');modeHint.className='oq-mode-hint';modeHint.textContent='وضع النقاش لا ينشئ مهامًا ولا يشغّل إجراءات.';
   function setRequestMode(mode){
     composer.dataset.mode=mode;
     conversationMode.setAttribute('aria-pressed',String(mode==='conversation'));
     executeMode.setAttribute('aria-pressed',String(mode==='execute'));
     modeHint.textContent=mode==='conversation'
       ?'وضع النقاش: حوار وتحليل فقط، دون إنشاء مهام أو تنفيذ إجراءات.'
       :'وضع التنفيذ الحالي يسجل أو يحدّث مهامك الشخصية فقط؛ لا يشغّل موظفي المنصة ولا ينفّذ نشرًا أو مدفوعات أو إجراءات خارجية.';
   }
   conversationMode.addEventListener('click',()=>setRequestMode('conversation'));
   executeMode.addEventListener('click',()=>setRequestMode('execute'));
   modeBar.append(modeLabel,conversationMode,executeMode,modeHint);
   composer.insertBefore(modeBar,composer.firstChild);
 }
 const newChat=root.querySelector('#newUserChat');
 const tools=document.createElement('div');
 tools.className='oq-user-chat-head-tools';
 const paletteButton=document.createElement('button');
 paletteButton.type='button';paletteButton.className='oq-workspace-action';paletteButton.textContent='⌘ أوامر';
 paletteButton.setAttribute('aria-label','فتح لوحة الأوامر');
 const splitButton=document.createElement('button');
 splitButton.type='button';splitButton.className='oq-workspace-action';splitButton.textContent='▣ مساحة العمل';
 splitButton.setAttribute('aria-expanded','false');
 tools.append(paletteButton,splitButton);
 head.appendChild(tools);
 if(mic){mic.classList.add('oq-voice-orb');mic.title='إملاء صوتي يحوّل كلامك إلى نص على الجهاز؛ ليس مكالمة صوتية مباشرة.';mic.setAttribute('aria-label','إملاء صوتي');}
 const preview=document.createElement('aside');
 preview.className='oq-workspace-preview';preview.hidden=true;preview.setAttribute('aria-label','مساحة العمل والمعاينة');
 const previewHead=document.createElement('div');previewHead.className='oq-preview-head';
 const previewTitle=document.createElement('strong');previewTitle.textContent='مساحة العمل';
 const closePreview=document.createElement('button');closePreview.type='button';closePreview.className='oq-preview-close';closePreview.textContent='إغلاق';
 previewHead.append(previewTitle,closePreview);
 const previewEmpty=document.createElement('div');previewEmpty.className='oq-preview-empty';previewEmpty.textContent='اختَر ردًا من المحادثة لعرضه هنا. هذه معاينة نصية آمنة؛ تشغيل الكود أو معاينة موقع منشور غير متاحين بعد.';
 const previewContent=document.createElement('div');previewContent.className='oq-preview-content';previewContent.hidden=true;
 const previewMeta=document.createElement('p');previewMeta.className='oq-preview-meta';previewMeta.textContent='المحتوى من المحادثة الحالية فقط. لا يتم تحميل مواقع خارجية أو تنفيذ تعليمات مضمّنة داخل الرد.';
 const stateDetails=document.createElement('details');stateDetails.className='oq-preview-state';
 const stateSummary=document.createElement('summary');stateSummary.textContent='حالة المساعد';
 const stateText=document.createElement('p');stateText.textContent='لا توجد عملية جارية الآن.';
 stateDetails.append(stateSummary,stateText);
 preview.append(previewHead,previewEmpty,previewContent,previewMeta,stateDetails);
 body.appendChild(preview);
 function setSplit(open){
   preview.hidden=!open;body.classList.toggle('oq-user-split-view',open);
   splitButton.setAttribute('aria-expanded',String(open));
   splitButton.textContent=open?'▣ إخفاء مساحة العمل':'▣ مساحة العمل';
 }
 splitButton.addEventListener('click',()=>setSplit(preview.hidden));
 closePreview.addEventListener('click',()=>setSplit(false));
 function showPreview(text){
   previewTitle.textContent='معاينة الرد';
   previewEmpty.hidden=true;previewContent.hidden=false;
   previewContent.textContent=String(text||'');
   setSplit(true);
 }
 function addPreviewAction(node){
   if(!node||node.dataset.oqPreviewAction==='true')return;
   const actions=node.querySelector('.oq-user-message-actions');
   const content=node.querySelector('.oq-user-message-content');
   if(!actions||!content)return;
   node.dataset.oqPreviewAction='true';
   const button=document.createElement('button');button.type='button';button.className='oq-message-preview-action';button.textContent='عرض في مساحة العمل';
   button.addEventListener('click',()=>showPreview(content.innerText||content.textContent||''));
   actions.appendChild(button);
 }
 messages.querySelectorAll('.oq-user-message.assistant').forEach(addPreviewAction);
 const observer=new MutationObserver(records=>{
   for(const record of records)for(const node of record.addedNodes){
     if(node.nodeType!==1)continue;
     if(node.matches&&node.matches('.oq-user-message.assistant'))addPreviewAction(node);
     if(node.querySelectorAll)node.querySelectorAll('.oq-user-message.assistant').forEach(addPreviewAction);
   }
 });
 observer.observe(messages,{childList:true,subtree:true});
 const status=root.querySelector('#userChatStatus');
 if(status){const statusObserver=new MutationObserver(()=>{stateText.textContent=status.textContent||'لا توجد عملية جارية الآن.'});statusObserver.observe(status,{childList:true,subtree:true,characterData:true});}
 const overlay=document.createElement('div');overlay.className='oq-command-overlay';overlay.hidden=true;
 overlay.innerHTML='<section class="oq-command-dialog" role="dialog" aria-modal="true" aria-label="لوحة الأوامر"><div class="oq-command-top"><label for="oqCommandSearch">ابحث عن صفحة أو إجراء</label><input id="oqCommandSearch" class="oq-command-search" type="search" autocomplete="off" placeholder="اكتب اسم الأداة أو الأمر..."></div><div class="oq-command-list" id="oqCommandList"></div><div class="oq-command-foot"><span>Enter للتنفيذ</span><span>Esc للإغلاق · Ctrl/⌘ + K للفتح</span></div></section>';
 document.body.appendChild(overlay);
 const search=overlay.querySelector('#oqCommandSearch');
 const list=overlay.querySelector('#oqCommandList');
 const commands=[
  {label:'محادثة جديدة',detail:'ابدأ حوارًا جديدًا مع مديرك الشخصي',keywords:'chat conversation new',run:()=>newChat&&newChat.click()},
  {label:'التركيز على مربع الرسالة',detail:'اكتب سؤالًا أو فكرة جديدة',keywords:'message write prompt',run:()=>input&&input.focus()},
  {label:'مساحة العمل والمعاينة',detail:'اعرض ردًا نصيًا في اللوحة الجانبية',keywords:'split preview canvas workspace',run:()=>setSplit(preview.hidden)},
  {label:'ذاكرتي الشخصية',detail:'عرض أو إدارة المعلومات التي حفظتها صراحةً',keywords:'memory saved',run:()=>{const button=Array.from(head.querySelectorAll('button')).find(x=>x.textContent.trim()==='ذاكرتي');if(button)button.click()}},
  {label:'المشاريع',detail:'الانتقال إلى مساحة المشاريع',keywords:'projects work',run:()=>document.getElementById('projects')?.scrollIntoView({behavior:'smooth'})},
  {label:'استوديو الإبداع والفيديو',detail:'الانتقال إلى أدوات الإبداع',keywords:'video creator studio',run:()=>document.getElementById('creator')?.scrollIntoView({behavior:'smooth'})},
  {label:'الترندات',detail:'الانتقال إلى استخبارات الترندات',keywords:'trends research',run:()=>document.getElementById('trends')?.scrollIntoView({behavior:'smooth'})},
  {label:'المحفظة والخطط',detail:'عرض المحفظة والامتيازات',keywords:'wallet billing plans',run:()=>document.getElementById('wallet')?.scrollIntoView({behavior:'smooth'})}
 ];
 function renderCommands(){
   const query=search.value.trim().toLocaleLowerCase();
   list.replaceChildren();
   const matches=commands.filter(item=>(item.label+' '+item.detail+' '+item.keywords).toLocaleLowerCase().includes(query));
   if(!matches.length){const empty=document.createElement('p');empty.textContent='لا توجد أوامر مطابقة.';empty.style.cssText='padding:14px;color:#91a2b7;text-align:center';list.appendChild(empty);return}
   matches.forEach(item=>{
     const button=document.createElement('button');button.type='button';button.className='oq-command-item';
     const text=document.createElement('span');text.textContent=item.label;
     const detail=document.createElement('small');detail.textContent=item.detail;text.appendChild(detail);
     const shortcut=document.createElement('span');shortcut.className='oq-command-shortcut';shortcut.textContent='فتح';
     button.append(text,shortcut);
     button.addEventListener('click',()=>{closePalette();item.run()});
     list.appendChild(button);
   });
 }
 function openPalette(){overlay.hidden=false;search.value='';renderCommands();search.focus();}
 function closePalette(){overlay.hidden=true;paletteButton.focus();}
 paletteButton.addEventListener('click',openPalette);
 overlay.addEventListener('click',event=>{if(event.target===overlay)closePalette()});
 search.addEventListener('input',renderCommands);
 search.addEventListener('keydown',event=>{if(event.key==='Enter'){const first=list.querySelector('button');if(first)first.click()}if(event.key==='Escape'){event.preventDefault();closePalette()}});
 document.addEventListener('keydown',event=>{
   if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openPalette()}
   else if(event.key==='Escape'&&!overlay.hidden)closePalette();
 });
})();
</script>
<style>
body:has(#userChatPanel) > header,body:has(#userChatPanel) .foot{display:none!important}
body:has(#userChatPanel) main.wrap{max-width:none!important;width:100%;margin:0!important;padding:0!important}
body:has(#userChatPanel) .apphero{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
body:has(#userChatPanel) .apphero > .ey,body:has(#userChatPanel) .apphero > h1,body:has(#userChatPanel) .apphero > p{display:none!important}
#userChatPanel{display:flex;flex-direction:column;min-height:calc(100dvh - 54px);margin:0;border:0;border-radius:0;background:#0A0D14;box-shadow:none}
#userChatPanel .oq-user-chat-head{display:none!important}
#userChatPanel .oq-user-chat-body{flex:1;min-height:0;grid-template-columns:minmax(0,1fr)}
#userChatPanel .oq-user-chat-list{display:none}
#userChatPanel .oq-v3-drawer .oq-user-chat-list{display:block!important;max-height:260px;overflow:auto;padding:0;border:0;background:transparent}
#userChatPanel .oq-v3-drawer .oq-user-chat-list-items{display:flex;flex-direction:column;overflow:auto}
#userChatPanel .oq-v3-drawer .oq-user-conv{width:100%;max-width:100%}
#userChatPanel .oq-user-chat-main{min-height:0}
#userChatPanel .oq-user-messages{flex:1;min-height:0;max-height:none}
#userChatPanel .oq-v3-header{height:54px;display:flex;align-items:center;padding:6px 12px;background:#0A0D14;border-bottom:1px solid rgba(212,175,90,.16)}
#userChatPanel .oq-v3-logo{width:42px;height:42px;border:1px solid rgba(212,175,90,.45);border-radius:13px;background:#111622;color:#D4AF5A;font-size:27px;font-weight:900;cursor:pointer}
#userChatPanel .oq-v3-drawer-layer{position:fixed;inset:0;z-index:1001;background:rgba(3,6,11,.62);backdrop-filter:blur(3px)}
#userChatPanel .oq-v3-drawer-layer[hidden]{display:none}
#userChatPanel .oq-v3-drawer{width:min(340px,88vw);height:100%;overflow:auto;padding:16px;background:#111622;border-inline-end:1px solid rgba(212,175,90,.4);box-shadow:0 18px 55px rgba(0,0,0,.5)}
#userChatPanel .oq-v3-drawer-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
#userChatPanel .oq-v3-drawer-head strong{color:#D4AF5A}
#userChatPanel .oq-v3-close,#userChatPanel .oq-v3-setting{display:block;width:100%;margin:6px 0;padding:10px 12px;text-align:start;border:1px solid rgba(255,255,255,.1);border-radius:10px;background:#171E2E;color:#F3F5F8;cursor:pointer;font:inherit}
#userChatPanel .oq-v3-close{width:auto;margin:0}
#userChatPanel .oq-v3-section{display:block;margin:18px 0 7px;color:#D4AF5A;font-size:11px;font-weight:800}
#userChatPanel .oq-v3-drawer a{display:block;margin:5px 0;padding:10px;border:1px solid rgba(255,255,255,.08);border-radius:9px;color:#e5eaf1;text-decoration:none}
#userChatPanel .oq-v3-locked{opacity:.55;cursor:not-allowed}
#userChatPanel .oq-v3-header + .oq-user-chat-head{display:none}
#userChatPanel .oq-user-composer{flex-shrink:0}
@media(max-width:760px){#userChatPanel{min-height:calc(100dvh - 58px)}#userChatPanel .oq-user-messages{min-height:0;max-height:none}}
html[data-theme="light"] #userChatPanel{background:#F3F5F9;color:#0F172A}
html[data-theme="light"] #userChatPanel .oq-user-chat-main,html[data-theme="light"] #userChatPanel .oq-user-composer{background:#fff}
html[data-theme="light"] #userChatPanel .oq-user-message{color:#0F172A}
</style>
<script>
(function(){
 const root=document.getElementById('userChatPanel');
 if(!root||root.dataset.oqV3Drawer==='true')return;
 root.dataset.oqV3Drawer='true';
 const siteHeader=document.querySelector('body > header');if(siteHeader)siteHeader.hidden=true;
 const siteFooter=document.querySelector('main.wrap > .foot');if(siteFooter)siteFooter.hidden=true;
 const pageWrap=document.querySelector('main.wrap');if(pageWrap){pageWrap.style.maxWidth='none';pageWrap.style.width='100%';pageWrap.style.margin='0';pageWrap.style.padding='0';}
 const oldHead=root.querySelector('.oq-user-chat-head');
 const tools=oldHead&&oldHead.querySelector('.oq-user-chat-head-tools');
 const newChat=root.querySelector('#newUserChat');
 const memory=oldHead&&oldHead.querySelector('button[aria-expanded]');
 const previewToggle=tools&&tools.querySelector('button[aria-expanded]');
 const previewAction=tools&&tools.querySelector('button');
 if(oldHead)oldHead.hidden=true;
 let before=root.previousElementSibling;while(before){before.hidden=true;before=before.previousElementSibling;}
 if(tools)tools.remove();
 const top=document.createElement('header');top.className='oq-v3-header';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='oq-v3-logo';toggle.textContent='V';toggle.setAttribute('aria-label','فتح الستارة');toggle.setAttribute('aria-expanded','false');
 top.appendChild(toggle);root.prepend(top);
 const layer=document.createElement('div');layer.className='oq-v3-drawer-layer';layer.hidden=true;
 const drawer=document.createElement('aside');drawer.className='oq-v3-drawer';drawer.setAttribute('aria-label','إعدادات مساحة المستخدم');
 const head=document.createElement('div');head.className='oq-v3-drawer-head';
 const title=document.createElement('strong');title.textContent='مساحة المستخدم';
 const close=document.createElement('button');close.type='button';close.className='oq-v3-close';close.textContent='إغلاق';
 head.append(title,close);drawer.appendChild(head);
 const section=(label)=>{const el=document.createElement('strong');el.className='oq-v3-section';el.textContent=label;drawer.appendChild(el)};
 const nav=document.querySelector('.appaside');
 if(nav){section('التنقل');drawer.appendChild(nav);nav.style.display='block';}
 const conversations=root.querySelector('.oq-user-chat-list');
 if(conversations){section('محادثاتك');drawer.appendChild(conversations);}
 section('المحادثة وCanvas');
 if(newChat)drawer.appendChild(newChat);
 if(previewToggle)drawer.appendChild(previewToggle);
 if(memory)drawer.appendChild(memory);
 const canvasNote=document.createElement('p');canvasNote.textContent='Canvas يعرض معاينة آمنة لردود المحادثة فقط؛ لا يشغّل شيفرات أو تعليمات مضمنة.';canvasNote.style.cssText='color:#9AA5B4;font-size:11px;line-height:1.8';drawer.appendChild(canvasNote);
 section('الملكية والعلامة المائية');
 const ownership=document.createElement('p');ownership.textContent='العلامة الإلزامية في الخطة المجانية: OQ VARENTO.';ownership.style.cssText='color:#cbd5e1;font-size:12px;line-height:1.8';drawer.appendChild(ownership);
 const watermark=document.createElement('button');watermark.type='button';watermark.className='oq-v3-setting oq-v3-locked';watermark.disabled=true;watermark.textContent='إزالة العلامة — مقفلة حتى تأكيد استحقاق مدفوع من الخادم';drawer.appendChild(watermark);
 section('العرض');
 const theme=document.createElement('button');theme.type='button';theme.className='oq-v3-setting';theme.textContent='داكن / فاتح';theme.addEventListener('click',()=>{const html=document.documentElement;html.dataset.theme=html.dataset.theme==='light'?'dark':'light'});drawer.appendChild(theme);
 const dir=document.createElement('button');dir.type='button';dir.className='oq-v3-setting';dir.textContent='RTL / LTR';dir.addEventListener('click',()=>{document.documentElement.dir=document.documentElement.dir==='rtl'?'ltr':'rtl'});drawer.appendChild(dir);
 layer.appendChild(drawer);root.appendChild(layer);
 function closeDrawer(){layer.hidden=true;toggle.setAttribute('aria-expanded','false')}
 toggle.addEventListener('click',()=>{layer.hidden=!layer.hidden;toggle.setAttribute('aria-expanded',String(!layer.hidden))});
 close.addEventListener('click',closeDrawer);
 layer.addEventListener('click',e=>{if(e.target===layer)closeDrawer()});
 drawer.addEventListener('click',e=>{if(e.target.closest('a,.oq-user-conv,#newUserChat'))closeDrawer()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layer.hidden)closeDrawer()});
})();
</script><script>
(function(){
 const root=document.getElementById('userChatPanel');if(!root||root.dataset.oqFeedbackBound==='true')return;root.dataset.oqFeedbackBound='true';
 const status=root.querySelector('#userChatStatus');const key='oqv:assistant-feedback:v1';let ratings={},speakNext=false;try{ratings=JSON.parse(sessionStorage.getItem(key)||'{}')||{}}catch{}
 const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(ratings))}catch{}};
 function speak(text,button){const g=window;if(button.dataset.speaking==='true'){try{g.speechSynthesis?.cancel();g.OQVARENTO_VOICE_PROVIDER?.stopSpeaking?.()}catch{}button.dataset.speaking='false';button.textContent='◖ استماع';return}
  if(g.OQVARENTO_VOICE_PROVIDER&&typeof g.OQVARENTO_VOICE_PROVIDER.speak==='function'){button.dataset.speaking='true';button.textContent='■ إيقاف';Promise.resolve(g.OQVARENTO_VOICE_PROVIDER.speak(text,{language:'ar-EG',style:'young-egyptian-professional'})).catch(()=>{}).finally(()=>{button.dataset.speaking='false';button.textContent='◖ استماع'});return}
  if(!('speechSynthesis'in g)||typeof SpeechSynthesisUtterance==='undefined'){if(status)status.textContent='الاستماع غير مدعوم؛ يمكن تهيئة OQVARENTO_VOICE_PROVIDER.';return}
  try{g.speechSynthesis.cancel();const utter=new SpeechSynthesisUtterance(text);utter.lang='ar-EG';utter.rate=.97;utter.pitch=.98;const voices=g.speechSynthesis.getVoices();utter.voice=voices.find(v=>/^ar[-_]eg/i.test(v.lang))||voices.find(v=>/^ar/i.test(v.lang))||null;button.dataset.speaking='true';button.textContent='■ إيقاف';utter.onend=()=>{button.dataset.speaking='false';button.textContent='◖ استماع'};utter.onerror=utter.onend;g.speechSynthesis.speak(utter)}catch{button.dataset.speaking='false';button.textContent='◖ استماع'}
 }
 function attach(node){if(!node||node.dataset.oqFeedbackReady==='true'||node.classList.contains('typing'))return;const body=node.querySelector('.oq-user-message-content')||node.querySelector('.user-chat-message-content');if(!body)return;node.dataset.oqFeedbackReady='true';
  const id=node.dataset.messageId||((window.crypto&&crypto.randomUUID)?crypto.randomUUID():'ai-'+Date.now()+'-'+Math.random().toString(36).slice(2));node.dataset.messageId=id;
  let actions=node.querySelector('.oq-user-message-actions,.user-chat-message-actions');if(!actions){actions=document.createElement('div');actions.className='user-chat-message-actions';node.appendChild(actions)}actions.classList.add('oq-feedback-actions');
  const priorListen=Array.from(actions.querySelectorAll('button')).find(b=>/استمع|إيقاف/.test(b.textContent||''));if(priorListen)priorListen.remove();const listen=document.createElement('button');listen.type='button';listen.textContent='◖ استماع';listen.className='oq-feedback-listen';listen.addEventListener('click',()=>speak(body.innerText||body.textContent||'',listen));actions.prepend(listen);
  for(const [rating,label] of [['like','👍'],['dislike','👎']]){if(actions.querySelector('[data-oq-rating="'+rating+'"]'))continue;const button=document.createElement('button');button.type='button';button.dataset.oqRating=rating;button.textContent=label;button.setAttribute('aria-label',rating==='like'?'تقييم إيجابي':'تقييم سلبي');const render=()=>{const active=ratings[id]===rating;button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active)};button.addEventListener('click',()=>{ratings[id]=ratings[id]===rating?null:rating;save();render();const adapter=window.OQVARENTO_FEEDBACK_ADAPTER;if(typeof adapter==='function')Promise.resolve(adapter({messageId:id,rating:ratings[id],role:'assistant'})).catch(()=>{})});render();actions.appendChild(button)}
 }
 const logs=[root.querySelector('#userChatMessages'),root.querySelector('#userMessages')].filter(Boolean);logs.forEach(log=>{log.querySelectorAll('.oq-user-message.assistant,.user-chat-message.assistant').forEach(attach);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType!==1)return;if(node.matches?.('.oq-user-message.assistant,.user-chat-message.assistant'))attach(node);node.querySelectorAll?.('.oq-user-message.assistant,.user-chat-message.assistant').forEach(attach);const target=node.matches?.('.oq-user-message.assistant,.user-chat-message.assistant')?node:node.querySelector?.('.oq-user-message.assistant,.user-chat-message.assistant');if(speakNext&&target){speakNext=false;target.querySelector('.oq-feedback-listen')?.click()}}))).observe(log,{childList:true,subtree:true})});
 const form=root.querySelector('#userChatForm'),field=root.querySelector('#userChatInput')||root.querySelector('#userMessage');let mic=root.querySelector('#userChatMic')||root.querySelector('#userMic'),micRec=null;const micLabel=mic?.textContent||'🎙';if(mic){const replacement=mic.cloneNode(true);mic.replaceWith(replacement);mic=replacement;const MicSR=window.SpeechRecognition||window.webkitSpeechRecognition;mic.addEventListener('click',()=>{if(micRec){try{micRec.stop()}catch{}return}if(!MicSR){if(status)status.textContent='الإملاء الصوتي غير مدعوم في هذا المتصفح.';return}try{micRec=new MicSR();micRec.lang='ar-EG';micRec.continuous=false;micRec.interimResults=false;micRec.onstart=()=>{mic.textContent='■';if(status)status.textContent='استمع إليك الآن… اضغط مرة أخرى للإيقاف.'};micRec.onresult=e=>{const spoken=e.results?.[0]?.[0]?.transcript||'';if(spoken){field.value=(field.value+' '+spoken).trim();field.dispatchEvent(new Event('input',{bubbles:true}));}};micRec.onerror=()=>{if(status)status.textContent='تعذر تشغيل الإملاء الصوتي.'};micRec.onend=()=>{micRec=null;mic.textContent=micLabel};micRec.start()}catch{micRec=null;mic.textContent=micLabel;if(status)status.textContent='تعذر بدء الإملاء الصوتي.'}})}
 if(form&&field&&mic&&!root.querySelector('#oqUserLiveVoice')){const live=document.createElement('button');live.type='button';live.id='oqUserLiveVoice';live.className=mic.className;live.textContent='LIVE';live.setAttribute('aria-label','محادثة صوتية مباشرة');mic.insertAdjacentElement('afterend',live);let active=false,rec=null,providerSession=null;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  live.addEventListener('click',()=>{if(active){active=false;try{providerSession?.stop?.()}catch{}providerSession=null;try{rec?.stop()}catch{}rec=null;window.OQVARENTO_VOICE_PROVIDER?.stopSpeaking?.();live.textContent='LIVE';if(status)status.textContent='تم إنهاء جلسة الصوت.';return}const provider=window.OQVARENTO_VOICE_PROVIDER;if(provider&&typeof provider.startLive==='function'){active=true;live.textContent='■ إنهاء';Promise.resolve(provider.startLive({language:'ar-EG',style:'young-egyptian-professional',onTranscript:spoken=>{if(spoken){speakNext=true;field.value=(field.value+' '+spoken).trim();field.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit()}},onState:state=>{if(state==='closed'||state==='error'){active=false;live.textContent='LIVE'}}})).then(session=>{providerSession=session}).catch(()=>{active=false;live.textContent='LIVE';if(status)status.textContent='تعذر تشغيل مزوّد الصوت؛ استخدم الإملاء الصوتي.'});return}if(!SR){if(status)status.textContent='الصوت المباشر غير مدعوم في هذا المتصفح؛ استخدم الإملاء أو هيّئ مزوّدًا صوتيًا.';return}try{rec=new SR();rec.lang='ar-EG';rec.continuous=false;rec.interimResults=false;rec.onstart=()=>{active=true;live.textContent='■ إنهاء';if(status)status.textContent='جلسة صوتية نشطة — تحدث الآن.'};rec.onresult=e=>{const spoken=e.results?.[0]?.[0]?.transcript||'';if(spoken){speakNext=true;field.value=(field.value+' '+spoken).trim();field.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit()}};rec.onerror=()=>{if(status)status.textContent='تعذر التعرف على الصوت.'};rec.onend=()=>{active=false;rec=null;live.textContent='LIVE'};rec.start()}catch{active=false;live.textContent='LIVE';if(status)status.textContent='تعذر بدء جلسة الصوت.'}});window.addEventListener('pagehide',()=>{active=false;try{rec?.stop();micRec?.stop()}catch{}providerSession?.stop?.();window.speechSynthesis?.cancel()},{once:true})}
})();
</script>
<style>
#oqTopAdBanner{display:none;box-sizing:border-box;width:100%;padding:9px 14px;margin:0;background:#171A22;border-bottom:1px solid rgba(212,175,55,.38);color:#E9D28C;text-align:center;font:700 12px/1.6 system-ui,sans-serif;overflow-wrap:anywhere}
#oqTopAdBanner[data-visible="true"]{display:block}
#oqTopAdBanner .oq-top-ad-description{display:block;color:#AEB8C8;font-size:10px;font-weight:400}
</style>
<script>
(function(){
 const enabled=window.OQVARENTO_TOP_ADS_ENABLED===true;
 const source=Array.isArray(window.OQVARENTO_TOP_ADS)?window.OQVARENTO_TOP_ADS:[];
 const root=document.getElementById('userChatPanel');
 if(!root||!enabled||!source.length)return;
 const banner=document.createElement('div');
 banner.id='oqTopAdBanner';banner.setAttribute('role','region');banner.setAttribute('aria-live','polite');banner.setAttribute('aria-label','إعلانات المستخدم');
 const title=document.createElement('span');
 const description=document.createElement('span');description.className='oq-top-ad-description';
 banner.append(title,description);
 const body=root.querySelector('.oq-user-chat-body');
 root.insertBefore(banner,body||root.firstChild);
 let currentId=null,timer=null,index=0,active=true;
 const expiryOf=ad=>{if(ad.expiresAt===undefined||ad.expiresAt===null)return null;const n=typeof ad.expiresAt==='number'?ad.expiresAt:Date.parse(ad.expiresAt);return Number.isFinite(n)?n:0};
 const valid=now=>source.filter(ad=>ad&&typeof ad.id==='string'&&ad.id&&typeof ad.title==='string'&&ad.title.trim()&&Number.isFinite(ad.durationSec)&&ad.durationSec>0&&(expiryOf(ad)===null||expiryOf(ad)>now));
 const clear=()=>{if(timer!==null){clearTimeout(timer);timer=null}};
 const hide=()=>{clear();currentId=null;banner.dataset.visible='false';title.textContent='';description.textContent=''};
 const render=()=>{
  clear();
  if(!active||document.visibilityState!=='visible'){return}
  const now=Date.now(),items=valid(now);
  if(!items.length){hide();return}
  if(index>=items.length)index=0;
  const ad=items[index];currentId=ad.id;title.textContent=ad.title;description.textContent=ad.description||'';banner.dataset.visible='true';
  const expiry=expiryOf(ad),duration=Math.max(1000,Math.floor(ad.durationSec*1000));
  const delay=expiry===null?duration:Math.max(0,Math.min(duration,expiry-now));
  timer=setTimeout(()=>{
   const fresh=valid(Date.now());
   const previous=fresh.findIndex(item=>item.id===currentId);
   if(previous<0){index=0}else{index=(previous+1)%fresh.length}
   render();
  },delay);
 };
 const visibility=()=>{active=document.visibilityState==='visible';if(active)render();else clear()};
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',()=>{active=false;hide();document.removeEventListener('visibilitychange',visibility)},{once:true});
 render();
})();
</script>
`;
