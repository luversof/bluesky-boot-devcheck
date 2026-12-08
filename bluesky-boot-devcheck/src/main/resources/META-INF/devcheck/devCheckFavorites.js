/* Favorites shared by the dev-check pages (index, util).
   Each page defines before calling these: PAGE_FAV_SCOPE ('controller' or 'util'),
   FAV_ROW_SELECTOR, FAV_CONTAINER_SELECTOR, FAV_EDIT_MODE, __draggedFavId. */
/* Favorites import/export (JSON) - client-side
   storage format (single localStorage key `devcheck_favorites`):
   { controllers: [...], utils: [...] }
   - Per-page helpers use scope 'controller' or 'util'.
   - Clipboard export/import uses the combined object above.
*/
const DEVCHK_FAV_KEY = 'devcheck_favorites';

function readAllFavorites(){
  try{
    var raw = localStorage.getItem(DEVCHK_FAV_KEY);
    if(!raw) return { controllers: [], utils: [] };
    var parsed = JSON.parse(raw);
    if(Array.isArray(parsed)) parsed = { controllers: parsed, utils: [] }; // legacy -> normalize
    // sanitize labels: remove any leading emoji that may have been stored accidentally
    try{
      var sanitize = function(list){
        (list||[]).forEach(function(i){
          if(!i) return;
          if(i.label && typeof i.label === 'string'){
            var lead = extractLeadingEmoji(i.label);
            if(lead) i.label = (i.label.replace(lead,'')||'').trim();
            else i.label = (i.label||'').toString().trim();
          } else {
            // no label stored -> derive from id to ensure visible text
            var derived = computeFavoriteText(i);
            if(derived) i.label = derived;
          }
        });
      };
      sanitize(parsed.controllers || []);
      sanitize(parsed.utils || []);
      // persist sanitized back
      try{ localStorage.setItem(DEVCHK_FAV_KEY, JSON.stringify(parsed)); }catch(e){}
    }catch(e){}
    return { controllers: parsed.controllers || [], utils: parsed.utils || [] };
  }catch(e){ return { controllers: [], utils: [] }; }
}

function saveAllFavorites(all){
  try{ localStorage.setItem(DEVCHK_FAV_KEY, JSON.stringify(all)); return true; }catch(e){ return false; }
}

function getFavoritesFromStorage(scope){
  var all = readAllFavorites();
  if(!scope) return (all.controllers || []).concat(all.utils || []);
  if(scope === 'controller') return all.controllers || [];
  if(scope === 'util') return all.utils || [];
  return [];
}

function saveFavoritesToStorage(list, scope){
  if(!scope) scope = PAGE_FAV_SCOPE;
  var all = readAllFavorites();
  if(scope === 'controller') all.controllers = list || [];
  else if(scope === 'util') all.utils = list || [];
  return saveAllFavorites(all);
}

function mergeFavorites(existingAll, imported){
  var existing = existingAll || { controllers: [], utils: [] };
  var ctrlMap = new Map(); (existing.controllers||[]).forEach(function(i){ if(i && i.id) ctrlMap.set(i.id, i); });
  var utilMap = new Map(); (existing.utils||[]).forEach(function(i){ if(i && i.id) utilMap.set(i.id, i); });
  if(Array.isArray(imported)){
    imported.forEach(function(i){ if(i && i.id && !ctrlMap.has(i.id)) ctrlMap.set(i.id, i); });
  } else if(imported && typeof imported === 'object'){
    var ic = imported.controllers || imported.items || imported.controller || [];
    var iu = imported.utils || imported.util || [];
    (ic||[]).forEach(function(i){ if(i && i.id && !ctrlMap.has(i.id)) ctrlMap.set(i.id, i); });
    (iu||[]).forEach(function(i){ if(i && i.id && !utilMap.has(i.id)) utilMap.set(i.id, i); });
  }
  return { controllers: Array.from(ctrlMap.values()), utils: Array.from(utilMap.values()) };
}

function exportFavorites(){
  var all = readAllFavorites();
  return { origin: location.hostname, exportedAt: new Date().toISOString(), controllers: all.controllers || [], utils: all.utils || [] };
}

// Favorites runtime helpers
function isFavorited(id){
  return getFavoritesFromStorage().some(function(i){ return i.id === id; });
}

function toggleFavorite(id, meta, scope){
  if(!scope) scope = PAGE_FAV_SCOPE;
  var list = getFavoritesFromStorage(scope);
  var idx = list.findIndex(function(i){ return i.id === id; });
  if(idx === -1){
    // ensure label is filled (prefer method name derived from id)
    var derived = computeFavoriteText(Object.assign({ id: id }, meta || {}));
    var labelToUse = (meta && meta.label) ? meta.label : (derived || id);
    list.push(Object.assign({ id: id, label: labelToUse, origin: location.hostname, createdAt: new Date().toISOString(), scope: scope }, meta || {}));
  } else {
    list.splice(idx, 1);
  }
  saveFavoritesToStorage(list, scope);
  applyFavoritesUI(scope);
}

function findMethodRowById(id){
  var rows = Array.from(document.querySelectorAll(FAV_ROW_SELECTOR));
  return rows.find(function(r){ return r.dataset.methodId === id; });
}

function extractLeadingEmoji(text){
  if(!text) return '';
  try{
    var m = text.match(/^\p{Emoji_Presentation}+/u);
    if(m) return m[0];
    m = text.match(/^\p{Emoji}+/u);
    if(m) return m[0];
  }catch(e){}
  var m2 = text.match(/^[\u231A-\u231B\u23E9-\u23F3\u25AA-\u25AB\u25B6\u25C0\u2600-\u26FF\u2700-\u27BF\u1F300-\u1F6FF\u1F900-\u1F9FF]+/);
  return m2 ? m2[0] : '';
}

function getMethodEmojiForFavorite(id){
  var row = findMethodRowById(id);
  if(!row) return '';
  var line = row.querySelector('.method-line') || row;
  var txt = (line.textContent || '').trim();
  var emoji = extractLeadingEmoji(txt);
  return emoji || '';
}

function escapeHtml(str){
  if(str === null || str === undefined) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// compute a clean method name for display: prefer id (::method) then fallback to label
function computeFavoriteText(item){
  if(!item) return '';
  try{
    // prefer deriving from id to guarantee method-only result
    if(item.id && typeof item.id === 'string'){
      var idStr = item.id.toString().trim();
      if(idStr.indexOf('::') !== -1){
        var method = idStr.split('::').pop();
        method = (method || '').toString().trim();
        var lead = extractLeadingEmoji(method);
        if(lead) method = method.replace(lead,'').trim();
        return method || '';
      }
    }
    // fallback to label
    if(item.label && typeof item.label === 'string'){
      var lbl = item.label.toString().trim();
      var lead2 = extractLeadingEmoji(lbl);
      if(lead2) lbl = lbl.replace(lead2,'').trim();
      return lbl || '';
    }
  }catch(e){}
  return '';
}

function renderFavoritesBar(){
  var favs = getFavoritesFromStorage(PAGE_FAV_SCOPE);
  var bar = document.getElementById('favoritesBar');
  if(!bar){
    bar = document.createElement('div'); bar.id = 'favoritesBar';
    var parent = document.querySelector(FAV_CONTAINER_SELECTOR);
    var nav = parent.querySelector('.devcheck-nav');
    parent.insertBefore(bar, nav.nextSibling);
  }
  bar.classList.toggle('editing', FAV_EDIT_MODE);
  bar.innerHTML = '';
  if(!favs || favs.length === 0){ bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  favs.forEach(function(item){
    var itemEl = document.createElement('div');
    itemEl.className = 'fav-item';
    itemEl.dataset.id = item.id;
    // assign scope from item or infer from id
    itemEl.dataset.scope = item.scope || (item.id && item.id.indexOf('::') !== -1 && item.id.split('::')[0].indexOf('Util') !== -1 ? 'util' : (item.id && item.id.indexOf('::') !== -1 ? 'controller' : PAGE_FAV_SCOPE));
    if(FAV_EDIT_MODE && itemEl.dataset.scope === PAGE_FAV_SCOPE) itemEl.setAttribute('draggable', 'true');

    var labelBtn = document.createElement('button');
    labelBtn.className = 'expand-all-btn fav-label';
    // normalize emoji: prefer method-row emoji, fallback to label-leading emoji, ensure only emoji chars
    // always show a single star icon; compute a clean label (method name only)
    var emoji = '★';
    // compute method name robustly (prefer id-derived method name)
    var text = computeFavoriteText(item);
    if(!text && item && item.id){
      try{ text = (item.id||'').toString().split('::').pop().toString().trim(); }catch(e){ text = '';} 
    }
    if(!text) text = (item.label || '') .toString().trim();
    // create star and text spans explicitly to avoid innerHTML issues
    var starSpan = document.createElement('span');
    starSpan.className = 'fav-star';
    starSpan.textContent = emoji;
    var textSpan = document.createElement('span');
    textSpan.className = 'fav-text';
    textSpan.textContent = text;
    // expose the computed method name for debugging and easier inspection
    labelBtn.setAttribute('data-fav-text', text);
    itemEl.setAttribute('data-fav-text', text);
    // ensure button title shows only method name (not full id)
    labelBtn.title = text || (item.id ? (item.id||'').toString().split('::').pop().trim() : '');
    // append star icon first, then the method name
    labelBtn.appendChild(starSpan);
    labelBtn.appendChild(textSpan);
    // set button title to the clean method name (not the full id)
    labelBtn.title = text || item.id || '';
    labelBtn.addEventListener('click', function(e){
      if(FAV_EDIT_MODE) return; // no-op in edit mode
      var input = document.getElementById('devCheckSearchInput');
      if(input){ input.value = text || ''; devCheckSearch(); }
    });
    itemEl.appendChild(labelBtn);
      if(FAV_EDIT_MODE){
        itemEl.classList.add('editing');
        var delBtn = document.createElement('button');
        delBtn.className = 'fav-delete';
        delBtn.title = 'Delete favorite';
        delBtn.textContent = '✖';
        delBtn.addEventListener('click', function(e){
          e.stopPropagation();
          if(!confirm('정말로 즐겨찾기를 삭제하시겠습니까?')) return;
          var list = getFavoritesFromStorage(PAGE_FAV_SCOPE);
          var idx = list.findIndex(function(i){ return i.id === item.id; });
          if(idx !== -1){ list.splice(idx, 1); saveFavoritesToStorage(list, PAGE_FAV_SCOPE); applyFavoritesUI(PAGE_FAV_SCOPE); }
        });
        itemEl.appendChild(delBtn);
        var handle = document.createElement('span');
        handle.className = 'fav-handle';
        handle.textContent = '☰';
        itemEl.appendChild(handle);
      }

    bar.appendChild(itemEl);
  });

  // drag handlers (override existing by assignment)
  bar.ondragstart = function(e){
    var el = e.target.closest('.fav-item');
    if(!el || !FAV_EDIT_MODE) return;
    if(el.dataset.scope !== PAGE_FAV_SCOPE) return; // only allow dragging within current scope
    __draggedFavId = el.dataset.id;
    try{ e.dataTransfer.setData('text/plain', __draggedFavId); }catch(err){}
    el.classList.add('dragging');
  };
  bar.ondragend = function(e){ var el = e.target.closest('.fav-item'); if(el) el.classList.remove('dragging'); __draggedFavId = null; };
  bar.ondragover = function(e){ if(!FAV_EDIT_MODE) return; e.preventDefault(); var afterEl = getDragAfterElement(bar, e.clientX); var draggingEl = bar.querySelector('.fav-item.dragging'); if(!draggingEl) return; if(afterEl == null) bar.appendChild(draggingEl); else bar.insertBefore(draggingEl, afterEl); };
  bar.ondrop = function(e){
    if(!FAV_EDIT_MODE) return; e.preventDefault();
    var draggedId = __draggedFavId || e.dataTransfer.getData('text/plain');
    var draggingEl = bar.querySelector('.fav-item[data-id="' + draggedId + '"]');
    if(!draggingEl) return;
    // determine new order for current scope only
    var newOrderScopeIds = Array.from(bar.querySelectorAll('.fav-item')).filter(function(it){ return it.dataset.scope === PAGE_FAV_SCOPE; }).map(function(it){ return it.dataset.id; });
    var all = readAllFavorites();
    var scopeList = PAGE_FAV_SCOPE === 'controller' ? (all.controllers || []) : (all.utils || []);
    var scopeMap = new Map(); (scopeList || []).forEach(function(i){ if(i && i.id) scopeMap.set(i.id, i); });
    var newList = newOrderScopeIds.map(function(id){ return scopeMap.get(id); }).filter(Boolean);
    // append any remaining items that weren't in the bar
    (scopeList || []).forEach(function(i){ if(!newList.find(function(x){ return x.id === i.id; })) newList.push(i); });
    saveFavoritesToStorage(newList, PAGE_FAV_SCOPE);
    applyFavoritesUI(PAGE_FAV_SCOPE);
  };
}

function getDragAfterElement(container, x){
  var draggableElements = Array.from(container.querySelectorAll('.fav-item:not(.dragging)'));
  var closest = { offset: Number.NEGATIVE_INFINITY, element: null };
  draggableElements.forEach(function(child){
    var box = child.getBoundingClientRect();
    var offset = x - (box.left + box.width/2);
    if(offset < 0 && offset > closest.offset){ closest.offset = offset; closest.element = child; }
  });
  return closest.element;
}

function toggleFavEditMode(){
  FAV_EDIT_MODE = !FAV_EDIT_MODE;
  var btn = document.getElementById('editFavBtn');
  if(btn){
    var lbl = btn.querySelector('.btn-label');
    if(lbl) lbl.textContent = FAV_EDIT_MODE ? 'Done' : 'Edit Favorites';
    else btn.textContent = FAV_EDIT_MODE ? '✏️ Done' : '✏️ Edit Favorites';
  }
  renderFavoritesBar();
}

function applyFavoritesUI(){
  var scope = arguments.length ? arguments[0] : PAGE_FAV_SCOPE;
  var favs = getFavoritesFromStorage(scope).map(function(i){ return i.id; });
  document.querySelectorAll(FAV_ROW_SELECTOR).forEach(function(r){
    var id = r.dataset.methodId;
    var btn = r.querySelector('.fav-btn');
    if(!btn) return;
    if(favs.indexOf(id) !== -1){ btn.classList.add('favorited'); btn.textContent = '★'; }
    else { btn.classList.remove('favorited'); btn.textContent = '☆'; }
  });
  renderFavoritesBar();
}

// Clipboard helpers
async function copyFavoritesToClipboard(){
  var payload = exportFavorites();
  var itemsCount = (payload.controllers ? payload.controllers.length : 0) + (payload.utils ? payload.utils.length : 0);
  var txt = JSON.stringify(payload, null, 2);
  try{
    await navigator.clipboard.writeText(txt);
    alert('Favorites copied to clipboard (' + itemsCount + ')');
  }catch(e){
    var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); alert('Copied (fallback)'); }catch(err){ prompt('Copy this JSON', txt); } ta.remove();
  }
}

async function pasteFavoritesFromClipboard(){
  try{
    var txt = await navigator.clipboard.readText();
    if(!txt){ alert('Clipboard is empty'); return; }
    var data = JSON.parse(txt);
    var existingAll = readAllFavorites();
    var mergedAll = mergeFavorites(existingAll, data);
    saveAllFavorites(mergedAll);
    var importedCount = (data.controllers ? data.controllers.length : (data.items ? data.items.length : 0)) + (data.utils ? data.utils.length : 0);
    var total = (mergedAll.controllers ? mergedAll.controllers.length : 0) + (mergedAll.utils ? mergedAll.utils.length : 0);
    alert('Imported ' + importedCount + ' items. Total now: ' + total);
    applyFavoritesUI(PAGE_FAV_SCOPE);
  }catch(e){ alert('Paste failed: ' + e); }
}
