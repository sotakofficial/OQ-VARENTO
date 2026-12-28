export const userWorkspaceEnhancementsHtml = String.raw`
<style>
:root{--oq-bg:#090909;--oq-surface:#141414;--oq-gold:#D4AF37;--oq-blue:#B99A57;--oq-violet:#8B7CFF;--oq-muted:#AAA397}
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
#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:180px minmax(0,1fr)}
#userChatPanel .oq-workspace-preview{grid-column:1/-1;min-width:0;min-height:0;padding:14px;border-top:1px solid rgba(255,255,255,.08);background:rgba(8,8,8,.45)}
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
@media(max-width:900px){#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:minmax(0,1fr)}#userChatPanel .oq-user-chat-list{border-left:0;border-bottom:1px solid rgba(255,255,255,.08)}#userChatPanel .oq-workspace-preview{grid-column:1/-1;border-right:0;border-top:1px solid rgba(255,255,255,.08);min-height:0}}
@media(max-width:760px){#userChatPanel .oq-user-chat-body.oq-user-split-view{grid-template-columns:minmax(0,1fr)}#userChatPanel .oq-workspace-preview{grid-column:1/-1;padding:12px}#userChatPanel .oq-user-chat-head{flex-wrap:wrap;align-items:flex-start}#userChatPanel .oq-user-chat-head-tools{width:100%;justify-content:flex-start}#userChatPanel .oq-mode-bar{padding-inline:10px}#userChatPanel .oq-mode-choice{flex:1;min-width:0}}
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
</script>`;
