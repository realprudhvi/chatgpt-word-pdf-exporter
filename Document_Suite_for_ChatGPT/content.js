const PATH_DL_DARK     = "animated_svgs/animated_download_dark.svg";
const PATH_DL_LIGHT    = "animated_svgs/animated_download_light.svg";
const PATH_CHECK_DARK  = "animated_svgs/animated_check_dark.svg";
const PATH_CHECK_LIGHT = "animated_svgs/animated_check_light.svg";

const PATH_DELETE_ICON  = "static_svgs/delete.svg";
const PATH_NEW_FOLDER_ICON = "static_svgs/new_folder.svg";
const PATH_ADD_ALL_ICON = "static_svgs/checkbox_chat.svg"; 
const PATH_SWAP_ICON = "static_svgs/swap.svg";          
const PATH_ADD_LIST_ICON = "static_svgs/add_list.svg";
const PATH_EDIT_ICON     = "static_svgs/edit.svg";
const PATH_RENAME_ICON = "static_svgs/edit.svg";
const PATH_EXPAND_ICON = "static_svgs/expand.svg";
const PATH_CONTRACT_ICON = "static_svgs/contract.svg";
const PATH_PREVIEW_ON  = "static_svgs/preview_on.svg";
const PATH_PREVIEW_OFF = "static_svgs/preview_off.svg";

const getImgIcon = (path) => `<img src="${chrome.runtime.getURL(path)}" style="width:100%; height:100%; display:block;" />`;
const getMaskIcon = (path, size="100%") => `<div style="width:${size}; height:${size}; background-color:currentColor; -webkit-mask: url(${chrome.runtime.getURL(path)}) no-repeat center / contain; mask: url(${chrome.runtime.getURL(path)}) no-repeat center / contain;"></div>`;

const PDF_ICON_SVG      = getImgIcon('static_svgs/pdf_icon.svg');
const DOCX_ICON_SVG     = getImgIcon('static_svgs/docx_icon.svg');
const SETTINGS_ICON_SVG = getMaskIcon('static_svgs/settings.svg', '18px');
const SVG_CHECK_BLANK   = getMaskIcon('static_svgs/checkbox_blank.svg');
const SVG_CHECK_TICK    = getMaskIcon('static_svgs/checkbox_tick.svg');
const SVG_CLOSE         = getMaskIcon('static_svgs/close.svg');
const CHEVRON_DOWN_SVG  = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
const LOCAL_EXPORT_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
const EDIT_FOLDER_ICON_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
const CHEV_UP_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
const CHEV_DOWN_FOLDER_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
const DELETE_FOLDER_ICON_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;


const expandedGroups = new Set(); 
let isExportInProgress = false; 
let activeExportBtn = null; 
let activeExportFormat = null;
let hasShownShortcutTip = false;
let isSelectionMode = false;
let isSectionSelectionEnabled = true; 
let stateLoop = null; 

const DEFAULT_STATE = {
    lists: [{ 
        id: 'default', 
        name: 'Default List', 
        items: [], 
        folders: [{ id: "folder_" + Date.now(), name: "Default Folder" }] 
    }],
    activeListId: 'default',
    isSelectionMode: false,
    isSectionSelectionEnabled: true,
    exportScopeId: 'all',
    
    settings: {
        theme: 'auto', // 'auto' | 'light' | 'dark'
        shortcuts: {
            docx: 'KeyW',
            pdf: 'KeyP',
            select: 'KeyS'
        },
        showTooltip: false,
        enablePreview: false,
        previewInTab: false,
        removeHorizontalLines: false,
        removeEmojis: false,
        parseLatexTable: false,
        ignoreUserPrompts: false
    }
};

const SecurityManager = {
    
    getKey: async () => {
        
        return new Promise((resolve) => {
            chrome.storage.local.get(['encryption_key_jwk'], async (result) => {
                let key;
                if (result.encryption_key_jwk) {
                    
                    key = await window.crypto.subtle.importKey(
                        "jwk",
                        result.encryption_key_jwk,
                        { name: "AES-GCM" },
                        true,
                        ["encrypt", "decrypt"]
                    );
                } else {
                    
                    key = await window.crypto.subtle.generateKey(
                        { name: "AES-GCM", length: 256 },
                        true,
                        ["encrypt", "decrypt"]
                    );
                    
                    const jwk = await window.crypto.subtle.exportKey("jwk", key);
                    chrome.storage.local.set({ encryption_key_jwk: jwk });
                }
                resolve(key);
            });
        });
    },

    
    encrypt: async (dataObject) => {
        try {
            const key = await SecurityManager.getKey();
            const encodedData = new TextEncoder().encode(JSON.stringify(dataObject));
            
            
            const iv = window.crypto.getRandomValues(new Uint8Array(12));
            
            const encryptedBuffer = await window.crypto.subtle.encrypt(
                { name: "AES-GCM", iv: iv },
                key,
                encodedData
            );
            const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
            combined.set(iv);
            combined.set(new Uint8Array(encryptedBuffer), iv.length);

            return SecurityManager.bufferToBase64(combined);
        } catch (e) {
            console.error("Encryption failed:", e);
            return null;
        }
    },

    decrypt: async (base64String) => {
        try {
            if (!base64String) return null;
            const key = await SecurityManager.getKey();
            const combined = SecurityManager.base64ToBuffer(base64String);

            
            const iv = combined.slice(0, 12);
            const data = combined.slice(12);

            const decryptedBuffer = await window.crypto.subtle.decrypt(
                { name: "AES-GCM", iv: iv },
                key,
                data
            );

            const decodedString = new TextDecoder().decode(decryptedBuffer);
            return JSON.parse(decodedString);
        } catch (e) {
            console.error("Decryption failed (Passphrase wrong or data corrupted):", e);
            return null;
        }
    },

    bufferToBase64: (buffer) => {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return window.btoa(binary);
    },
    base64ToBuffer: (base64) => {
        const binary_string = window.atob(base64);
        const len = binary_string.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binary_string.charCodeAt(i);
        }
        return bytes;
    }
};


let lists = [];
let activeListId = '';
let exportScopeId = 'all';
let globalSettings = JSON.parse(JSON.stringify(DEFAULT_STATE.settings)); 
let isRecordingShortcut = false; 
let isPreviewMode = false;

const AsyncStorage = {
    save: async () => {
        const payload = {
            lists: lists, 
            activeListId: activeListId,
            isSelectionMode: isSelectionMode,
            isSectionSelectionEnabled: isSectionSelectionEnabled,
            exportScopeId: exportScopeId,
            settings: globalSettings
        };

        const encryptedData = await SecurityManager.encrypt(payload);

        return new Promise((resolve) => {
            chrome.storage.local.set({ 
                encrypted_vault: encryptedData,
                visible_settings: globalSettings 
            }, () => {
                if (chrome.runtime.lastError) console.error("Save Error:", chrome.runtime.lastError);
                resolve();
            });
        });
    },

    load: async () => {
        return new Promise((resolve) => {
            chrome.storage.local.get(null, async (result) => {
                const data = result || {};
                
                if (data.visible_settings) {
                    globalSettings = { ...DEFAULT_STATE.settings, ...data.visible_settings };
                    if (!globalSettings.shortcuts.docx) {
                        globalSettings.shortcuts.docx = 'KeyW';
                    }
                }

                let decryptedPayload = null;
                if (data.encrypted_vault) {
                    decryptedPayload = await SecurityManager.decrypt(data.encrypted_vault);
                } 
                else if (data.lists) {
                    console.log("Migrating unencrypted data to encrypted vault...");
                    decryptedPayload = data; 
                }

                const finalData = decryptedPayload || DEFAULT_STATE;

                lists = (finalData.lists && finalData.lists.length > 0) ? finalData.lists : DEFAULT_STATE.lists;
                activeListId = finalData.activeListId || DEFAULT_STATE.activeListId;
                isSelectionMode = finalData.isSelectionMode || DEFAULT_STATE.isSelectionMode;
                isSectionSelectionEnabled = finalData.isSectionSelectionEnabled || DEFAULT_STATE.isSectionSelectionEnabled;
                exportScopeId = finalData.exportScopeId || 'all'; 

                const activeList = lists.find(l => l.id === activeListId) || lists[0];
                if (activeList && activeList.folders && activeList.folders.length > 0) {
                    selectedFolderId = activeList.folders[0].id;
                }
                applyTheme(globalSettings.theme || 'auto');
                resolve();
            });
        });
    }
};

function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'light') {
        if (root.classList.contains('ex-theme-dark')) root.classList.remove('ex-theme-dark');
        if (!root.classList.contains('ex-theme-light')) root.classList.add('ex-theme-light');
    } else if (theme === 'dark') {
        if (root.classList.contains('ex-theme-light')) root.classList.remove('ex-theme-light');
        if (!root.classList.contains('ex-theme-dark')) root.classList.add('ex-theme-dark');
    } else {
        // 'auto': only remove our custom classes if they are present
        if (root.classList.contains('ex-theme-light')) root.classList.remove('ex-theme-light');
        if (root.classList.contains('ex-theme-dark')) root.classList.remove('ex-theme-dark');
    }
    // Update theme pill buttons in settings popup if present
    document.querySelectorAll('.theme-pill-btn, .theme-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === theme);
    });
}

function cleanSourceCitations(container) {
    if (!container) return;
    // Strip SVGs and favicon images inside source citation pills, links, buttons, and search badges
    const sourceIcons = container.querySelectorAll(
        'a svg, button svg, [data-testid*="citation"] svg, [class*="citation"] svg, ' +
        '[class*="source"] svg, [class*="pill"] svg, span.rounded-full svg, span[class*="rounded"] svg, ' +
        '[data-testid*="source"] svg, .attribution svg, a[data-testid*="citation"] img, img[src*="favicon"]'
    );
    sourceIcons.forEach(icon => icon.remove());
}

function getActiveConversationRoot() {
    const activePage = document.querySelector('[data-app-shell-active-page="true"]');
    if (activePage) return activePage;

    const mains = Array.from(document.querySelectorAll('main'));
    const visibleMains = mains.filter(m => !m.closest('[data-app-shell-active-page="false"]') && !m.closest('[aria-hidden="true"]') && !m.hasAttribute('hidden'));
    if (visibleMains.length > 0) return visibleMains[visibleMains.length - 1];

    return document;
}

function isElementActive(el) {
    if (!el) return false;
    if (el.closest('[data-app-shell-active-page="false"]')) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    if (el.parentElement?.closest('[hidden]')) return false;
    if (el.hasAttribute('hidden') && !el.hasAttribute('data-chatgpt-agent-turn-start')) return false;
    return true;
}

const USER_MSG_SELECTOR = '[data-message-author-role="user"], [data-conversation-role="user"], [data-user-message-bubble], .user-message, [class~="group/user-message"], [class^="user-message-"], [class*=" user-message-"]';

function getAssistantMessages() {
    const root = getActiveConversationRoot();

    // 1. Modern ChatGPT role headers (data-conversation-role="assistant")
    const roleHeaders = Array.from(root.querySelectorAll('[data-conversation-role="assistant"]')).filter(isElementActive);
    if (roleHeaders.length > 0) {
        return roleHeaders.map(h => {
            return h.closest('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])') ||
                   h.closest('[data-ex-stable-id]') ||
                   h.closest('[data-chatgpt-assistant-response]')?.parentElement ||
                   h.parentElement?.parentElement ||
                   h;
        });
    }

    // 1b. Modern ChatGPT DIL assistant response containers without explicit role header
    const dilResponses = Array.from(root.querySelectorAll('[data-chatgpt-assistant-response], [data-content-search-unit-key$=":assistant"]')).filter(isElementActive);
    if (dilResponses.length > 0) {
        return dilResponses.map(box => {
            return box.closest('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])') ||
                   box.closest('[data-ex-stable-id]') ||
                   box.parentElement ||
                   box;
        });
    }

    // 2. Modern ChatGPT agent turn starts (data-chatgpt-agent-turn-start)
    const agentTurnStarts = Array.from(root.querySelectorAll('[data-chatgpt-agent-turn-start]')).filter(isElementActive);
    if (agentTurnStarts.length > 0) {
        return agentTurnStarts.map(span => {
            return span.closest('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])') || span.parentElement || span;
        });
    }

    // 3. Direct match on assistant role attribute on any tag (legacy)
    let msgs = Array.from(root.querySelectorAll('[data-message-author-role="assistant"]')).filter(isElementActive);
    if (msgs.length > 0) return msgs;

    // 4. Fallback for turn containers (article, [data-testid^="conversation-turn-"], [data-turn-key])
    const turns = Array.from(root.querySelectorAll('article[data-testid^="conversation-turn-"], [data-testid^="conversation-turn-"], [data-turn-key], [data-content-search-turn-key]')).filter(isElementActive);
    const assistantTurns = turns.map(turn => {
        if (turn.querySelector('[data-conversation-role="user"]') || turn.querySelector('[data-user-message-bubble]')) {
            const asstBlock = turn.querySelector('[data-conversation-role="assistant"], [data-chatgpt-assistant-response], [data-chatgpt-agent-turn-start], [class*="MarkdownRoot"], .markdown');
            if (asstBlock) {
                return asstBlock.closest('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])') ||
                       asstBlock.closest('[data-ex-stable-id]') ||
                       asstBlock.parentElement ||
                       asstBlock;
            }
            return null;
        }
        return (turn.querySelector('.markdown') || turn.querySelector('[class*="MarkdownRoot"]') || turn.querySelector('[data-response-body]') || turn.querySelector('[data-message-id]')) ? turn : null;
    }).filter(Boolean);
    if (assistantTurns.length > 0) return assistantTurns;

    // 5. Fallback: all .markdown, MarkdownRoot, or [data-response-body] blocks not inside a user turn
    const markdowns = Array.from(root.querySelectorAll('.markdown, [class*="MarkdownRoot"], [data-response-body]')).filter(isElementActive);
    const filtered = markdowns.filter(m => !m.closest(USER_MSG_SELECTOR));
    if (filtered.length > 0) return filtered;

    return [];
}

function getUserMessages() {
    const root = getActiveConversationRoot();
    let bubbles = Array.from(root.querySelectorAll('[data-user-message-bubble]')).filter(isElementActive);
    if (bubbles.length > 0) return bubbles;
    let roles = Array.from(root.querySelectorAll('[data-conversation-role="user"]')).filter(isElementActive);
    if (roles.length > 0) {
        return roles.map(h => h.closest('[class~="group/user-message"]') || h.closest('[class*="block-"]') || h.parentElement || h);
    }
    let msgs = Array.from(root.querySelectorAll('[data-message-author-role="user"]')).filter(isElementActive);
    if (msgs.length > 0) return msgs;
    return Array.from(root.querySelectorAll('.user-message, [class~="group/user-message"], [class^="user-message-"], [class*=" user-message-"]')).filter(isElementActive);
}

function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function getAssistantMessageFromNode(target) {
    if (!target) return null;
    if (target.closest?.(USER_MSG_SELECTOR)) {
        return null;
    }

    // Modern ChatGPT DIL / hashed-class DOM (`data-chatgpt-assistant-response` / `data-response-body` sibling to `data-conversation-role="assistant"`)
    const respBox = target.closest?.('[data-chatgpt-assistant-response], [data-content-search-unit-key$=":assistant"]') ||
                    target.closest?.('[data-response-body]')?.parentElement;
    if (respBox) {
        const roleHeader = respBox.querySelector?.('[data-conversation-role="assistant"], [data-chatgpt-agent-turn-start]');
        const byRole = roleHeader?.closest?.('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])');
        return byRole ||
               target.closest('[data-ex-stable-id]') ||
               respBox.closest('[data-ex-stable-id]') ||
               respBox.parentElement ||
               respBox;
    }

    const directStable = target.closest?.('[data-ex-stable-id]');
    if (directStable && !directStable.querySelector('[data-conversation-role="user"], [data-user-message-bubble]')) {
        return directStable;
    }

    return target.closest('[data-message-author-role="assistant"]') || 
           target.closest('[data-conversation-role="assistant"]') ||
           target.closest('article[data-testid^="conversation-turn-"]') || 
           target.closest('.agent-turn') ||
           target.closest('[class*="block-"]:not([class*="writing-block"]):not([class*="intrinsic-block"])') ||
           target.closest('[data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface]') ||
           target.closest('.markdown, [class*="MarkdownRoot"]');
}

function findMessageToolbar(msgBlock) {
    if (!msgBlock) return null;

    const isUserContainer = (el) => {
        if (!el) return false;
        return !!(
            el.closest?.(USER_MSG_SELECTOR) ||
            el.querySelector?.('button[aria-label="Copy message"]')
        );
    };

    const isContentContainer = (el) => {
        if (!el) return false;
        return !!(
            el.closest?.('.markdown') ||
            el.closest?.('[class*="MarkdownRoot"]') ||
            el.closest?.('[data-response-body]') ||
            el.closest?.('pre') ||
            el.closest?.('table')
        );
    };

    // 1. Direct search within the message block
    const directToolbars = msgBlock.querySelectorAll('[data-testid="conversation-turn-actions"], .turn-action-controls, div[class*="turn-action-controls"], div[class*="actionRow"]');
    for (const tb of directToolbars) {
        if (!isUserContainer(tb) && !isContentContainer(tb)) return tb;
    }

    // 2. Walk up ancestor tree to find the assistant turn container and its toolbar
    let curr = msgBlock;
    for (let level = 0; level < 8 && curr && curr !== document.body; level++) {
        const turnToolbars = curr.querySelectorAll('.turn-action-controls, [data-testid="conversation-turn-actions"], div[class*="turn-action-controls"], div[class*="actionRow"]');
        for (const tb of turnToolbars) {
            if (!isUserContainer(tb) && !isContentContainer(tb)) {
                const btns = tb.querySelectorAll('button');
                for (const b of btns) {
                    const l = b.getAttribute('aria-label') || '';
                    if (l === 'Copy' || l === 'Read aloud' || l === 'Share' || l === 'Regenerate response' || l === 'More actions') {
                        return tb;
                    }
                }
            }
        }

        // Also check for assistant Copy button (exact label 'Copy', not 'Copy message')
        const copyBtns = curr.querySelectorAll('button[aria-label="Copy"], button[data-testid="copy-turn-action-button"]');
        for (const btn of copyBtns) {
            if (!isUserContainer(btn) && !isContentContainer(btn)) {
                let bar = btn.parentElement;
                while (bar && bar !== curr && !bar.classList.contains('flex') && !bar.className.includes('turn-action-controls') && !bar.className.includes('actionRow')) {
                    bar = bar.parentElement;
                }
                return bar || btn.parentElement;
            }
        }

        curr = curr.parentElement;
    }

    // 3. Fallback: closest turn container or article
    const turn = msgBlock.closest('[data-turn-key]') ||
                 msgBlock.closest('article') || 
                 msgBlock.closest('[data-testid^="conversation-turn-"]') || 
                 msgBlock.closest('.agent-turn');
    if (turn && !isUserContainer(turn)) {
        const tb = turn.querySelector('.turn-action-controls:not([class*="user"]), [data-testid="conversation-turn-actions"], div[class*="actionRow"]');
        if (tb && !isUserContainer(tb) && !isContentContainer(tb)) return tb;
    }

    return null;
}

let saveTimeout;
function saveState() {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
        AsyncStorage.save();
    }, 1000); 
}

function getActiveItems() {
    const list = lists.find(l => l.id === activeListId);
    return list ? list.items : [];
}

function setActiveItems(newItems) {
    const listIndex = lists.findIndex(l => l.id === activeListId);
    if (listIndex > -1) {
        
        const seen = new Set();
        lists[listIndex].items = newItems.filter(item => {
            if (seen.has(item.uniqueId)) return false;
            seen.add(item.uniqueId);
            return true;
        });
        saveState();
    }
}

function getPreviewText(htmlContent) {
    if (!htmlContent) return "(No text content)";
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    tempDiv.querySelectorAll('button').forEach(b => b.remove());
    let clean = tempDiv.textContent || tempDiv.innerText || "";
    clean = clean.replace(/[\n\r\s]+/g, ' ').trim();
    if (!clean) return "(Visual Content / Code)"; 
    return clean.length > 120 ? clean.substring(0, 120) + "..." : clean;
}

function hashString32(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
}

const _itemFpCache = new WeakMap();
function getContentFingerprint(nodeOrHtml) {
    if (!nodeOrHtml) return "";
    if (typeof nodeOrHtml === 'object' && _itemFpCache.has(nodeOrHtml)) {
        return _itemFpCache.get(nodeOrHtml);
    }
    let root;
    if (typeof nodeOrHtml === 'string') {
        root = document.createElement('div');
        root.innerHTML = nodeOrHtml;
    } else {
        root = nodeOrHtml.cloneNode(true);
    }
    root.querySelectorAll('.msg-checkbox, .custom-share-page-toolbar, button, svg, .section-number-badge, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .sr-only').forEach(el => el.remove());
    cleanSourceCitations(root);
    const text = (root.textContent || "").replace(/\s+/g, ' ').trim();
    const imgs = Array.from(root.querySelectorAll('img')).map(img => {
        const src = img.getAttribute('src') || '';
        return src.startsWith('data:') ? '' : src;
    }).filter(Boolean).join('|');
    const fp = text + (imgs ? `|imgs:${imgs}` : '');
    if (typeof nodeOrHtml === 'object') {
        _itemFpCache.set(nodeOrHtml, fp);
    }
    return fp;
}

function getStableMessageId(msgElement) {
    if (msgElement.dataset.exStableId) {
        return msgElement.dataset.exStableId;
    }

    // 1. Prefer ChatGPT's immutable server-issued message/turn UUIDs so refreshes & browser restarts never drift
    let persistentKey = msgElement.getAttribute('data-message-id') || msgElement.getAttribute('data-response-body') || msgElement.getAttribute('data-chatgpt-selection-message-id') || msgElement.getAttribute('data-dil-message-id');
    if (persistentKey) {
        persistentKey = `mid:${persistentKey}`;
    } else {
        const msgIdEls = Array.from(msgElement.querySelectorAll('[data-message-id], [data-response-body], [data-chatgpt-selection-message-id], [data-dil-message-id]'));
        const distinctMsgIds = [...new Set(msgIdEls.map(el => el.getAttribute('data-message-id') || el.getAttribute('data-response-body') || el.getAttribute('data-chatgpt-selection-message-id') || el.getAttribute('data-dil-message-id')).filter(Boolean))];
        if (distinctMsgIds.length === 1) persistentKey = `mid:${distinctMsgIds[0]}`;
    }

    if (!persistentKey) {
        const selfUnit = msgElement.getAttribute('data-content-search-unit-key') || msgElement.getAttribute('data-chatgpt-search-unit-key');
        const unitEls = Array.from(msgElement.querySelectorAll('[data-content-search-unit-key$=":assistant"], [data-chatgpt-search-unit-key$=":assistant"]'));
        const unitKeys = [...new Set([selfUnit, ...unitEls.map(el => el.getAttribute('data-content-search-unit-key') || el.getAttribute('data-chatgpt-search-unit-key'))].filter(k => k && k.endsWith(':assistant')))];
        if (unitKeys.length === 1) persistentKey = `unit:${unitKeys[0]}`;
    }

    if (!persistentKey) {
        const turnContainer = msgElement.hasAttribute('data-turn-key') ? msgElement : msgElement.closest('[data-turn-key]');
        const turnKey = turnContainer?.getAttribute('data-turn-key');
        if (turnKey) {
            const assistantMsgsInTurn = getAssistantMessages().filter(m => (m.hasAttribute('data-turn-key') ? m : m.closest('[data-turn-key]')) === turnContainer);
            const idxInTurn = Math.max(0, assistantMsgsInTurn.indexOf(msgElement));
            persistentKey = `tk:${turnKey}:${idxInTurn}`;
        }
    }

    if (persistentKey) {
        const finalId = "msg_" + hashString32(persistentKey);
        msgElement.dataset.exStableId = finalId;
        return finalId;
    }

    // 2. Deterministic content fallback (normalized text + image srcs, avoiding volatile React/Radix attributes)
    const contentNode = msgElement.querySelector('.markdown, [class*="MarkdownRoot"], [data-response-body], [data-chatgpt-assistant-response]') || msgElement;
    const fp = getContentFingerprint(contentNode);
    const finalId = "msg_" + hashString32(fp || contentNode.tagName);
    msgElement.dataset.exStableId = finalId;
    return finalId;
}
const SECTION_SELECTORS = 'p, pre, ul, ol, table, [data-d-component="grid"], [data-d-component="image-group"], [data-d-component="image"], [data-d-component="box"][data-d-has-border], [data-d-component="code-block"], h1, h2, h3, h4:not([data-conversation-role]):not(.sr-only), h5, h6, blockquote, .katex-display, .math-display, div.overflow-x-auto, .group\\/imagegen-image, img, [data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface], [class*="CodeSurface"], [data-markdown-copy="code-block"], [data-code-block="true"], [class*="CodeBlock-"], [class*="TableWrapper"], div[class*="table-wrapper"], div[class*="Box-"]:has(> svg)';

function cleanHtmlForPreview(rawHtml) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = rawHtml;

    // 1. Remove specific selection classes from ALL elements (descendants)
    const classesToRemove = ['section-selected-active', 'section-hover-active', 'generated-image-wrapper-active'];
    classesToRemove.forEach(cls => {
        // Remove from descendants
        tempDiv.querySelectorAll(`.${cls}`).forEach(el => el.classList.remove(cls));
        // Remove from the root children (in case the wrapper itself is selected)
        Array.from(tempDiv.children).forEach(el => el.classList.remove(cls));
    });

    // 2. Remove UI artifacts (badges, checkboxes, buttons, table grab handles)
    tempDiv.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .sr-only, .writing-block-table-grab-handle, .writing-block-table-grab-menu, [class*="tableFloatingUi"]').forEach(el => el.remove());

    // 3. Clean search source citation SVGs
    cleanSourceCitations(tempDiv);

    // 4. Force 100% width on tables and images for preview
    tempDiv.querySelectorAll('table, img, .math-block').forEach(el => {
        el.style.maxWidth = "100%";
        el.style.width = "100%"; 
        el.style.boxSizing = "border-box";
        el.style.margin = "10px 0";
    });

    // 5. Handle Table Wrappers
    tempDiv.querySelectorAll('.table-export-wrapper').forEach(el => {
        el.style.width = "100%";
        el.style.overflowX = "auto";
        el.style.display = "block";
    });

    return tempDiv.innerHTML;
}

function createSidebar() {
    const existing = document.getElementById('export-sidebar');
    if (existing) existing.remove();
    if (!chrome.runtime?.id) return;
    const sidebar = document.createElement('div');
    sidebar.id = 'export-sidebar';
        sidebar.innerHTML = `
            <div class="list-manager-header">
                <div class="lm-title">Active Response List</div>
                <div class="lm-controls">
                    <div class="custom-select-wrapper" id="list-wrapper">
                        <input type="text" id="active-list-input" value="Default List" readonly autocomplete="off">
                        <span class="chevron">▼</span>
                        <div class="dropdown-menu" id="list-options"></div>
                    </div>
                    <button id="btn-toggle-preview" class="lm-btn" title="Toggle Preview" style="display: none;"><img src="${chrome.runtime.getURL(PATH_PREVIEW_ON)}" /></button>
                    <button id="btn-create-list" class="lm-btn add" title="Create New List"><img src="${chrome.runtime.getURL(PATH_ADD_LIST_ICON)}" /></button>
                    <button id="btn-rename-list" class="lm-btn" title="Rename List"><img src="${chrome.runtime.getURL(PATH_EDIT_ICON)}" /></button>
                    <button id="btn-delete-list" class="lm-btn del" title="Delete Current List"><img src="${chrome.runtime.getURL(PATH_DELETE_ICON)}" /></button>
                </div>
            </div>
            <div class="queue-header">
                <div id="queue-label" class="qh-label">Items</div>
                <div class="qh-actions">
                    <button id="btn-export-list" class="clear-btn dl-list-btn" title="Export Entire List" style="padding:4px; display:inline-flex; align-items:center; justify-content:center; color:var(--ex-text-color);"><span class="anim-target dl-list-btn" style="width:16px; height:16px; display:inline-flex; align-items:center; justify-content:center;">${LOCAL_EXPORT_ICON_SVG}</span></button>
                    <button id="btn-create-folder" class="clear-btn" title="Add New Folder to current list" style="padding:4px;"><img src="${chrome.runtime.getURL(PATH_NEW_FOLDER_ICON)}" style="width:16px; height:16px; opacity: 0.7;" /></button>
                    <button id="sb-btn-reverse" class="clear-btn" title="Reverse Order" style="padding:4px;"><img src="${chrome.runtime.getURL(PATH_SWAP_ICON)}" style="width:16px; height:16px; opacity: 0.7;" /></button>
                    <button id="sb-btn-add-all" class="clear-btn" title="Toggle: Add/Remove all visible responses" style="padding:4px;"><img src="${chrome.runtime.getURL(PATH_ADD_ALL_ICON)}" style="width:16px; height:16px; opacity: 0.7;" /></button>
                    <button id="sb-btn-clear" class="clear-btn" title="Clear All Items in List" style="padding:4px;"><img src="${chrome.runtime.getURL(PATH_DELETE_ICON)}" style="width:16px; height:16px; opacity: 0.7;" /></button>
                </div>
            </div>
            <div class="sidebar-content" id="sidebar-queue"><div style="text-align:center; padding:20px; opacity:0.5; font-style:italic;">Select responses from the chat</div></div>
        `;
        document.body.appendChild(sidebar);
        
        const btnExportList = document.getElementById('btn-export-list');
        if (btnExportList) {
            btnExportList.addEventListener('click', (e) => {
                e.stopPropagation();
                const activeList = lists.find(l => l.id === activeListId);
                if (!activeList || !activeList.items || activeList.items.length === 0) return;
                showFloatingExportMenu(
                    btnExportList,
                    () => exportEntireList('docx', btnExportList),
                    () => exportEntireList('pdf', btnExportList)
                );
            });
        }
        
        document.getElementById('btn-create-folder').addEventListener('click', () => {
            if(isPreviewMode) return;
            const activeList = lists.find(l => l.id === activeListId);
            ensureListStructure(activeList);
            const newFolderId = "folder_" + Date.now();
            activeList.folders.push({ id: newFolderId, name: "New Folder" });
            expandedGroups.add(newFolderId);
            selectedFolderId = newFolderId; 
            saveState(); updateQueueUI();
            setTimeout(() => { const fr = document.querySelector(`[data-folder-id="${newFolderId}"]`); if(fr) fr.querySelector('.edit-group-btn')?.click(); }, 50);
        });

        document.getElementById('btn-create-list').addEventListener('click', () => {
            const newId = Date.now().toString();
            const defaultFolderId = "folder_" + Date.now();
            lists.push({ id: newId, name: 'New List', items: [], folders: [{ id: defaultFolderId, name: "Default Folder" }] });
            activeListId = newId; selectedFolderId = defaultFolderId; expandedGroups.add(defaultFolderId);
            if(isPreviewMode) isPreviewMode = false; 
            saveState(); updateQueueUI(); startEditingList();
        });

        document.getElementById('btn-rename-list').addEventListener('click', startEditingList);
        
        document.getElementById('btn-delete-list').addEventListener('click', () => {
            const activeList = lists.find(l => l.id === activeListId);
            if (lists.length <= 1) { 
                if (confirm(`Reset '${activeList.name}' to empty?`)) { 
                    const defId = "folder_" + Date.now(); 
                    lists = [{ id: 'default', name: 'Default List', items: [], folders: [{id: defId, name: "Default Folder"}] }]; 
                    activeListId = 'default'; expandedGroups.add(defId); 
                    saveState(); updateQueueUI(); scanMessagesForCheckboxes(); 
                } return; 
            }
            if (confirm(`Delete list '${activeList.name}'?`)) { 
                const idx = lists.findIndex(l => l.id === activeListId); 
                lists.splice(idx, 1); activeListId = lists[0].id; 
                saveState(); updateQueueUI(); scanMessagesForCheckboxes(); 
            }
        });
        
        // --- FIX: Correctly clear the Set instead of reassigning it ---
        document.getElementById('sb-btn-clear').addEventListener('click', () => { 
            if(isPreviewMode) return;
            if(confirm('Are you sure you want to clear all items and folders in this list?')) {
                const activeList = lists.find(l => l.id === activeListId);
                const defId = "folder_" + Date.now();
                activeList.items = [];
                activeList.folders = [{ id: defId, name: "Default Folder" }];
                
                selectedFolderId = defId;
                
                // ERROR FIX: Use .clear() and .add() because expandedGroups is const
                expandedGroups.clear();
                expandedGroups.add(defId);
                
                saveState();
                updateQueueUI();
                scanMessagesForCheckboxes();
            }
        });

        document.getElementById('sb-btn-add-all').addEventListener('click', handleSelectAllToggle);
        
        document.getElementById('sb-btn-reverse').addEventListener('click', () => {
            if (isPreviewMode) return;
            const activeList = lists.find(l => l.id === activeListId);
            if (!activeList) return;
            ensureListStructure(activeList);

            const hasMultipleFolders = activeList.folders && activeList.folders.length > 1;
            const hasItems = activeList.items && activeList.items.length > 0;

            if (!hasMultipleFolders && !hasItems) return;

            if (hasMultipleFolders) {
                // 1. Reverse folder order in active list
                activeList.folders.reverse();

                // 2. Re-order items to match the reversed folder sequence (and reverse items within each folder)
                const newItems = [];
                activeList.folders.forEach(folder => {
                    const fItems = activeList.items.filter(item => item.folderId === folder.id);
                    fItems.reverse();
                    newItems.push(...fItems);
                });
                const trackedIds = new Set(newItems.map(i => i.uniqueId));
                const orphans = activeList.items.filter(i => !trackedIds.has(i.uniqueId));
                activeList.items = [...newItems, ...orphans];
            } else if (hasItems) {
                // Single folder: reverse items inside that folder
                activeList.items.reverse();
            }

            saveState();
            updateQueueUI();
            scanMessagesForCheckboxes();
        });

        const inputEl = document.getElementById('active-list-input');
        const optionsEl = document.getElementById('list-options');
        inputEl.addEventListener('click', () => { if (inputEl.hasAttribute('readonly')) optionsEl.classList.toggle('show'); });
        inputEl.addEventListener('blur', () => { inputEl.setAttribute('readonly', 'true'); const activeList = lists.find(l => l.id === activeListId); if (inputEl.value.trim() !== "") { activeList.name = inputEl.value.trim(); } else { inputEl.value = activeList.name; } saveState(); updateQueueUI(); });
        inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inputEl.blur(); } });
        
        document.addEventListener('click', (e) => { 
            if (!e.target.closest('#list-wrapper')) optionsEl.classList.remove('show'); 
        });

        initDragAndDrop();

    const previewBtn = document.getElementById('btn-toggle-preview');
    if (globalSettings.enablePreview) {
        previewBtn.style.display = 'flex';
    } else {
        previewBtn.style.display = 'none';
    }

    previewBtn.onclick = (e) => {
        e.stopPropagation();
        if (globalSettings.previewInTab) {
            openPreviewInNewTab();
        } else {
            isPreviewMode = !isPreviewMode;
            const icon = previewBtn.querySelector('img');
            if (icon) {
                icon.src = chrome.runtime.getURL(isPreviewMode ? PATH_PREVIEW_OFF : PATH_PREVIEW_ON);
            }
            updateQueueUI();
        }
    };

    updateQueueUI(); 
}

let lastHoveredTarget = null;
let hoverThrottle = null; 
let isDelegatedEventsAttached = false;

function initDelegatedEvents() {
    if (isDelegatedEventsAttached) return;
    isDelegatedEventsAttached = true;
    if (document.body) document.body.dataset.delegatedEventsAttached = "true";

    document.addEventListener('click', async (e) => {
        if (!isSectionSelectionEnabled || !isSelectionMode) return;
        if (e.target.closest('button, a, .msg-checkbox, .custom-select-wrapper, #export-sidebar, #global-export-bar, .custom-local-export-wrapper')) return;

        const target = getValidSectionTarget(e.target);
        if (!target) return;

        e.preventDefault(); 
        e.stopPropagation();

        const msgBlock = getAssistantMessageFromNode(target);
        if (!msgBlock) return;
        
        const isSelected = target.classList.contains('section-selected-active');
        if(isSelected) target.classList.remove('section-selected-active');
        else target.classList.add('section-selected-active');

        const msgId = getStableMessageId(msgBlock);
        try {
            await toggleSectionSelection(msgId, target);
        } catch (err) {
            console.error("toggleSectionSelection error:", err);
        } finally {
            updateSectionVisuals(); 
        }
    }, true);

    document.addEventListener('mouseover', (e) => {
        if (!isSectionSelectionEnabled || !isSelectionMode) return;
        if (hoverThrottle) return; 

        hoverThrottle = requestAnimationFrame(() => {
            handleHover(e);
            hoverThrottle = null;
        });
    });

    document.addEventListener('mouseout', (e) => {
        if (!e.relatedTarget && lastHoveredTarget) {
            removeHoverStyles(lastHoveredTarget);
            lastHoveredTarget = null;
        }
    });
}

function handleHover(e) {
    if (e.target.id === 'export-sidebar' || e.target.closest('#export-sidebar, #global-export-bar, .custom-local-export-wrapper')) return;

    const target = getValidSectionTarget(e.target);

    if (target && target !== lastHoveredTarget) {
        if (lastHoveredTarget) removeHoverStyles(lastHoveredTarget);
        addHoverStyles(target);
        lastHoveredTarget = target;
    } 
    else if (!target && lastHoveredTarget) {
        removeHoverStyles(lastHoveredTarget);
        lastHoveredTarget = null;
    }
}

function getValidSectionTarget(node) {
    if (!node || node === document.body) return null;
    let target = node.closest(SECTION_SELECTORS);
    if (!target) return null;

    const msgBlock = getAssistantMessageFromNode(target);
    if (!msgBlock) return null;

    let parent = target.parentElement;
    while (parent && parent !== msgBlock && msgBlock.contains(parent)) {
        if (parent.matches(SECTION_SELECTORS)) {
            target = parent;
        }
        parent = parent.parentElement;
    }
    return target;
}

function addHoverStyles(el) {
    if (el.classList.contains('group/imagegen-image')) el.classList.add('generated-image-wrapper-active');
    else el.classList.add('section-hover-active');
}

function removeHoverStyles(el) {
    if(!el) return;
    el.classList.remove('section-hover-active', 'generated-image-wrapper-active');
}

let currentFloatingMenu = null;

function closeFloatingMenu() {
    if (currentFloatingMenu) {
        currentFloatingMenu.remove();
        currentFloatingMenu = null;
    }
}

document.addEventListener('click', (e) => {
    if (currentFloatingMenu && !currentFloatingMenu.contains(e.target)) {
        closeFloatingMenu();
    }
});
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFloatingMenu();
});
window.addEventListener('resize', closeFloatingMenu);

function showFloatingExportMenu(triggerBtn, onDocx, onPdf) {
    if (currentFloatingMenu && currentFloatingMenu._trigger === triggerBtn) {
        closeFloatingMenu();
        return;
    }
    closeFloatingMenu();

    const menu = document.createElement('div');
    menu.className = 'floating-export-dropdown';
    menu._trigger = triggerBtn;
    menu.style.cssText = `
        position: fixed;
        z-index: 2147483647;
        background: var(--ex-card-bg, #212121);
        border: 1px solid var(--ex-border-color, #424242);
        border-radius: 8px;
        padding: 4px;
        box-shadow: 0 10px 28px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.3);
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 110px;
        backdrop-filter: blur(12px);
    `;

    menu.innerHTML = `
        <div class="custom-local-menu-item fl-menu-docx" style="font-size:12px; font-weight:500; padding:6px 10px; gap:8px; border-radius:5px; cursor:pointer; display:flex; align-items:center; color:var(--ex-text-color, #eee); transition:background-color 0.15s;">
            <span style="width:16px; height:16px; display:inline-flex; align-items:center; justify-content:center;">${DOCX_ICON_SVG}</span>
            <span>DOCX</span>
        </div>
        <div class="custom-local-menu-item fl-menu-pdf" style="font-size:12px; font-weight:500; padding:6px 10px; gap:8px; border-radius:5px; cursor:pointer; display:flex; align-items:center; color:var(--ex-text-color, #eee); transition:background-color 0.15s;">
            <span style="width:16px; height:16px; display:inline-flex; align-items:center; justify-content:center;">${PDF_ICON_SVG}</span>
            <span>PDF</span>
        </div>
    `;

    menu.querySelectorAll('.custom-local-menu-item').forEach(item => {
        item.addEventListener('mouseenter', () => { item.style.backgroundColor = 'var(--ex-item-hover, rgba(255,255,255,0.08))'; });
        item.addEventListener('mouseleave', () => { item.style.backgroundColor = 'transparent'; });
    });

    menu.querySelector('.fl-menu-docx').addEventListener('click', (e) => {
        e.stopPropagation();
        closeFloatingMenu();
        if (onDocx) onDocx();
    });

    menu.querySelector('.fl-menu-pdf').addEventListener('click', (e) => {
        e.stopPropagation();
        closeFloatingMenu();
        if (onPdf) onPdf();
    });

    menu.addEventListener('click', (e) => e.stopPropagation());

    document.body.appendChild(menu);
    currentFloatingMenu = menu;

    const rect = triggerBtn.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || 110;
    const menuHeight = menu.offsetHeight || 72;

    let left = rect.right - menuWidth;
    if (left < 10) left = 10;
    if (left + menuWidth > window.innerWidth - 10) {
        left = window.innerWidth - menuWidth - 10;
    }

    let top = rect.bottom + 4;
    if (top + menuHeight > window.innerHeight - 10) {
        top = rect.top - menuHeight - 4;
    }
    if (top < 10) top = 10;

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

function updateQueueUI() {
    closeFloatingMenu();
    const queueContainer = document.getElementById('sidebar-queue');
    if (!queueContainer || !chrome.runtime?.id) return;

    let activeList = lists.find(l => l.id === activeListId);
    
    // Ensure active list exists
    if (!activeList) {
        if (lists.length > 0) {
            activeList = lists[0];
            activeListId = activeList.id;
        } else {
             const defFolderId = "folder_" + Date.now();
             activeList = { 
                id: 'default', 
                name: 'Default List', 
                items: [], 
                folders: [{ id: defFolderId, name: "Default Folder" }] 
            };
            lists = [activeList];
            activeListId = 'default';
        }
        saveState();
    }

    ensureListStructure(activeList);
    
    const optionsEl = document.getElementById('list-options');
    const queueLabel = document.getElementById('queue-label');
    const inputEl = document.getElementById('active-list-input');
    const previewBtn = document.getElementById('btn-toggle-preview');

    // Update List Dropdown
    if(optionsEl) {
        optionsEl.innerHTML = '';
        lists.forEach(list => {
            const item = document.createElement('div');
            item.className = 'dropdown-item';
            item.textContent = list.name;
            if(list.id === activeListId) { item.style.fontWeight='bold'; item.style.backgroundColor='var(--ex-item-bg)'; }
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                if(list.id !== activeListId) { 
                    activeListId = list.id; 
                    selectedFolderId = null; 
                    exportScopeId = 'all';
                    isPreviewMode = false;
                    if(previewBtn) previewBtn.querySelector('img').src = chrome.runtime.getURL(PATH_PREVIEW_ON);
                    saveState(); 
                    updateQueueUI(); 
                    scanMessagesForCheckboxes(); 
                }
                optionsEl.classList.remove('show');
            });
            optionsEl.appendChild(item);
        });
    }

    const allItems = activeList.items || [];
    if(queueLabel) queueLabel.innerText = `${allItems.length} Selections`;
    if (inputEl && inputEl.hasAttribute('readonly')) inputEl.value = activeList.name;

    const btnExportList = document.getElementById('btn-export-list');
    if (btnExportList) {
        if (allItems.length === 0) {
            btnExportList.style.opacity = '0.35';
            btnExportList.style.cursor = 'not-allowed';
            btnExportList.title = 'No items to export in current list';
        } else {
            btnExportList.style.opacity = '0.85';
            btnExportList.style.cursor = 'pointer';
            btnExportList.title = `Export Entire List (${allItems.length} items)`;
        }
    }

    queueContainer.innerHTML = '';

    if (isPreviewMode) {
        queueContainer.style.padding = "10px";
        queueContainer.style.background = "var(--ex-sidebar-bg)";
        
        if (allItems.length === 0) {
            queueContainer.innerHTML = `<div style="text-align:center; padding:20px; opacity:0.5; font-style:italic;">No items to preview</div>`;
        } else {
            let previewHtml = "";
            activeList.folders.forEach((folder, folderIndex) => {
                const folderItems = allItems.filter(i => i.folderId === folder.id);
                if (folderItems.length > 0) {
                    previewHtml += `<div style="font-weight:700; font-size:14px; margin: 15px 0 8px 0; border-bottom:1px solid var(--ex-border-color); padding-bottom:4px; width:100%; box-sizing:border-box;">${folder.name}</div>`;
                    
                    folderItems.forEach((item, itemIndex) => {
                        const cleanHtml = cleanHtmlForPreview(item.html);
                        const numberLabel = `${folderIndex + 1}.${itemIndex + 1}`;
                        
                        previewHtml += `
                            <div style="display:flex; gap:8px; margin-bottom:15px; width:100%;">
                                <div style="font-size:11px; font-weight:bold; opacity:0.6; min-width:20px; text-align:right;">${numberLabel}</div>
                                <div style="flex:1; width:100%; min-width:0; box-sizing:border-box; font-size:12px;">${cleanHtml}</div>
                            </div>`;
                    });
                }
            });
            queueContainer.innerHTML = previewHtml;
            
            // Inject CSS to force full width and handle overflow in sidebar
            const styleFix = document.createElement('style');
            styleFix.textContent = `
                #sidebar-queue table, #sidebar-queue img, #sidebar-queue .math-block { 
                    max-width: 100% !important; 
                    width: 100% !important; 
                    box-sizing: border-box !important;
                    margin: 5px 0 !important;
                }
                #sidebar-queue .table-export-wrapper {
                    overflow-x: auto !important;
                    width: 100% !important;
                    display: block !important;
                }
                #sidebar-queue .section-selected-active { outline: none !important; }
                #sidebar-queue p { margin-bottom: 8px !important; }
            `;
            queueContainer.appendChild(styleFix);
        }
        return; 
    }
    // Standard List Mode Styles
    queueContainer.style.padding = "15px";

    const folders = activeList.folders || [];

    if (folders.length === 0 && allItems.length === 0) {
        queueContainer.innerHTML = `<div style="text-align:center; padding:20px; opacity:0.5; font-style:italic;">Select responses from the chat</div>`;
    } else {
        folders.forEach((folder, folderIndex) => {
            const folderItems = allItems.filter(i => i.folderId === folder.id);
            const isExpanded = expandedGroups.has(folder.id);
            const isActive = (selectedFolderId === folder.id);
            
            const row = document.createElement('div');
            row.className = `q-group-row ${isActive ? 'active-folder' : ''}`;
            row.dataset.folderId = folder.id; 

            row.innerHTML = `
                <div class="q-group-header" title="Click to select, Dbl-Click to toggle">
                    <div class="handle">${folderIndex + 1}</div>
                    <div class="group-info">
                        <div class="group-name-wrapper">
                            <input type="text" class="group-name-input" value="${escapeHtml(folder.name)}" readonly spellcheck="false">
                        </div>
                        <span class="group-subtitle">${folderItems.length} items</span>
                    </div>
                    <div class="action-cluster">
                        <div class="sidebar-action-btn dl-folder-btn" title="Export Folder (${folderItems.length} items)">${LOCAL_EXPORT_ICON_SVG}</div>
                        <div class="sidebar-action-btn edit-group-btn" title="Rename Folder">${EDIT_FOLDER_ICON_SVG}</div>
                        <div class="sidebar-action-btn toggle-btn chev-toggle" title="Toggle Folder">${isExpanded ? CHEV_UP_SVG : CHEV_DOWN_FOLDER_SVG}</div>
                        <div class="sidebar-action-btn del-btn" title="Remove Folder">${DELETE_FOLDER_ICON_SVG}</div>
                    </div>
                </div>
                <div class="q-group-children ${isExpanded ? 'expanded' : ''}"></div>
            `;

            row.querySelector('.q-group-header').addEventListener('click', () => { selectedFolderId = folder.id; updateQueueUI(); });
            row.querySelector('.group-name-wrapper')?.addEventListener('mousedown', (e) => e.stopPropagation());
            
            const dlFolderBtn = row.querySelector('.dl-folder-btn');
            if (dlFolderBtn) {
                dlFolderBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (folderItems.length === 0) return;
                    showFloatingExportMenu(
                        dlFolderBtn,
                        () => exportFolder(folder.id, 'docx', dlFolderBtn),
                        () => exportFolder(folder.id, 'pdf', dlFolderBtn)
                    );
                });
            }

            const toggleExpand = (e) => { 
                e.stopPropagation(); 
                if (expandedGroups.has(folder.id)) expandedGroups.delete(folder.id); else expandedGroups.add(folder.id); 
                updateQueueUI(); 
            };
            row.querySelector('.chev-toggle').addEventListener('click', toggleExpand);
            row.querySelector('.q-group-header').addEventListener('dblclick', toggleExpand);
            
            const nameInput = row.querySelector('.group-name-input');
            row.querySelector('.edit-group-btn').addEventListener('click', (e) => { e.stopPropagation(); nameInput.removeAttribute('readonly'); nameInput.focus(); nameInput.select(); });
            nameInput.addEventListener('blur', () => { nameInput.setAttribute('readonly', 'true'); if (nameInput.value.trim()) { folder.name = nameInput.value.trim(); saveState(); } else { nameInput.value = folder.name; } });
            nameInput.addEventListener('keydown', (e) => { if(e.key==='Enter') nameInput.blur(); });

            row.querySelector('.del-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                if(!confirm('Delete folder and all contents?')) return;
                activeList.items = activeList.items.filter(i => i.folderId !== folder.id);
                activeList.folders = activeList.folders.filter(f => f.id !== folder.id);
                saveState(); updateQueueUI(); scanMessagesForCheckboxes();
            });

            const childrenContainer = row.querySelector('.q-group-children');
            if (childrenContainer) {
                folderItems.forEach((item, itemIndex) => {
                    const childRow = document.createElement('div');
                    childRow.className = 'q-child-row';
                    childRow.setAttribute('draggable', 'true');
                    childRow.dataset.id = item.uniqueId;
                    
                    childRow.innerHTML = `
                        <div class="child-handle">${folderIndex + 1}.${itemIndex + 1}</div>
                        <div class="child-box" title="${escapeHtml(item.previewText)}">${escapeHtml(item.previewText)}</div>
                        <div class="child-actions" style="display:flex; gap:4px; align-items:center;">
                            <button class="sidebar-action-btn export-child-btn" title="Export this response" type="button" style="width:22px; height:22px; min-width:22px; min-height:22px;">
                                ${LOCAL_EXPORT_ICON_SVG}
                            </button>
                            <button class="sidebar-action-btn del-btn del-btn-small" title="Remove Item" type="button" style="width:22px; height:22px; min-width:22px; min-height:22px;">
                                ${SVG_CLOSE}
                            </button>
                        </div>
                    `;

                    const expBtn = childRow.querySelector('.export-child-btn');
                    expBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        showFloatingExportMenu(
                            expBtn,
                            () => exportSingleItem(item, 'docx', expBtn),
                            () => exportSingleItem(item, 'pdf', expBtn)
                        );
                    });
                    
                    childRow.querySelector('.del-btn').addEventListener('click', (e) => {
                        e.stopPropagation();
                        removeItemById(item.uniqueId);
                    });
                    
                    childrenContainer.appendChild(childRow);
                });
            }
            queueContainer.appendChild(row);
        });
    }
    
    bindDragEvents();
    updateSectionVisuals();
}

let selectedFolderId = null; 

function ensureListStructure(list) {
    if (!list.folders) list.folders = [];
    if (!list.items) list.items = [];

    if (list.folders.length === 0) {
        const defId = "folder_" + Date.now();
        list.folders.push({ id: defId, name: "Default Folder" });
        selectedFolderId = defId; 
    }

    let targetId = selectedFolderId;
    if (!targetId || !list.folders.find(f => f.id === targetId)) {
        targetId = list.folders[list.folders.length - 1].id;
        selectedFolderId = targetId;
    }

    list.items.forEach(item => {
        if (!item.folderId || !list.folders.find(f => f.id === item.folderId)) {
            item.folderId = targetId;
        }
    });

    return list;
}

function initDragAndDrop() {
    const queue = document.getElementById('sidebar-queue');
    if(!queue) return;

    // Clone to reset listeners
    const newQueue = queue.cloneNode(true);
    queue.parentNode.replaceChild(newQueue, queue);
    const safeQueue = document.getElementById('sidebar-queue');

    let isDragging = false;
    let dragFrame = null;

    safeQueue.addEventListener('dragover', (e) => {
        e.preventDefault(); 
        
        // Performance Fix: Throttle drag calculations with requestAnimationFrame
        if (dragFrame) return;

        dragFrame = requestAnimationFrame(() => {
            const draggingGroup = document.querySelector('.q-group-row.dragging');
            const draggingChild = document.querySelector('.q-child-row.dragging');

            if (draggingGroup) {
                const afterElement = getDragAfterElement(safeQueue, e.clientY, '.q-group-row');
                if (afterElement) {
                    if (afterElement !== draggingGroup.nextSibling) safeQueue.insertBefore(draggingGroup, afterElement);
                } else {
                    if (draggingGroup !== safeQueue.lastChild) safeQueue.appendChild(draggingGroup);
                }
            }

            else if (draggingChild) {
                const folderRow = e.target.closest('.q-group-row');
                if (folderRow) {
                    const childrenContainer = folderRow.querySelector('.q-group-children');
                    if (childrenContainer) {
                        if (!childrenContainer.classList.contains('expanded')) {
                            childrenContainer.classList.add('expanded');
                            const toggleBtn = folderRow.querySelector('.chev-toggle img');
                            if(toggleBtn) toggleBtn.src = chrome.runtime.getURL(PATH_CONTRACT_ICON); 
                        }

                        const afterElement = getDragAfterElement(childrenContainer, e.clientY, '.q-child-row');
                        if (afterElement) {
                            if (afterElement !== draggingChild.nextSibling) childrenContainer.insertBefore(draggingChild, afterElement);
                        } else {
                            if (draggingChild !== childrenContainer.lastChild) childrenContainer.appendChild(draggingChild);
                        }
                    }
                }
            }
            dragFrame = null;
        });
    });
}

function syncOrderFromDOM() {
    const container = document.getElementById('sidebar-queue');
    if (!container) return;

    const activeList = lists.find(l => l.id === activeListId);
    if (!activeList) return;

    const newFolders = [];
    let newItems = [];
    let visibleFolderIndex = 0; 

    Array.from(container.children).forEach(child => {
        if (child.classList.contains('q-group-row')) {
            visibleFolderIndex++; 
            
            const folderHandle = child.querySelector('.handle');
            if (folderHandle) folderHandle.innerText = visibleFolderIndex;

            const folderId = child.dataset.folderId;
            let folderObj = activeList.folders.find(f => f.id === folderId);
            
            if (!folderObj) {
                const nameInput = child.querySelector('.group-name-input');
                folderObj = { id: folderId, name: nameInput ? nameInput.value : "Unknown Folder" };
            }
            newFolders.push(folderObj);

            const childrenContainer = child.querySelector('.q-group-children');
            if (childrenContainer) {
                const childRows = Array.from(childrenContainer.querySelectorAll('.q-child-row'));
                
                const countLabel = child.querySelector('.group-subtitle');
                if (countLabel) countLabel.innerText = `${childRows.length} items`;
                
                childRows.forEach((row, childIndex) => {
                    const itemHandle = row.querySelector('.child-handle');
                    if (itemHandle) itemHandle.innerText = `${visibleFolderIndex}.${childIndex + 1}`;
                    
                    const itemId = row.dataset.id;
                    const item = activeList.items.find(i => i.uniqueId === itemId);
                    if (item) {
                        item.folderId = folderId; 
                        newItems.push(item);     
                    }
                });
            }
        }
    });

    // Reattach any orphaned items that weren't in the DOM (safeguard)
    const trackedIds = new Set(newItems.map(i => i.uniqueId));
    const orphans = activeList.items.filter(i => !trackedIds.has(i.uniqueId));
    
    activeList.folders = newFolders;
    activeList.items = [...newItems, ...orphans];
    
    saveState();
    
    const queueLabel = document.getElementById('queue-label');
    if(queueLabel) queueLabel.innerText = `${activeList.items.length} Selections`;

    scanMessagesForCheckboxes();
}

function bindDragEvents() {
    const queue = document.getElementById('sidebar-queue');
    if(!queue) return;

    queue.querySelectorAll('.q-group-row').forEach(el => {
        const header = el.querySelector('.q-group-header');
        header.addEventListener('mousedown', () => { el.setAttribute('draggable', 'true'); });
        el.addEventListener('mouseup', () => { el.setAttribute('draggable', 'false'); });
        el.addEventListener('dragstart', (e) => { 
            e.stopPropagation(); 
            e.dataTransfer.effectAllowed = 'move'; 
            el.classList.add('dragging'); 
        });
        el.addEventListener('dragend', () => { 
            el.classList.remove('dragging'); 
            el.setAttribute('draggable', 'false'); 
            syncOrderFromDOM(); 
        });
    });

    queue.querySelectorAll('.q-child-row').forEach(el => {
        el.addEventListener('dragstart', (e) => { 
            e.stopPropagation(); 
            e.dataTransfer.effectAllowed = 'move'; 
            el.classList.add('dragging'); 
        });
        el.addEventListener('dragend', () => { 
            el.classList.remove('dragging'); 
            syncOrderFromDOM(); 
        });
    });
}

function startEditingList() {
    const inputEl = document.getElementById('active-list-input');
    const optionsEl = document.getElementById('list-options');
    optionsEl.classList.remove('show');
    inputEl.removeAttribute('readonly');
    inputEl.focus();
    inputEl.select();
}

function getDragAfterElement(container, y, selector) {
    const draggableElements = [...container.querySelectorAll(`${selector}:not(.dragging)`)];
    
    let closest = { offset: Number.NEGATIVE_INFINITY, element: null };
    
    for (let i = 0; i < draggableElements.length; i++) {
        const child = draggableElements[i];
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        
        if (offset < 0 && offset > closest.offset) {
            closest = { offset: offset, element: child };
        }
    }
    
    return closest.element;
}

function isNestedInList(node, nodeList) {
    const nodes = Array.isArray(nodeList) ? nodeList : Array.from(nodeList);
    let parent = node.parentElement;
    while (parent) {
        if (nodes.includes(parent)) return true;
        parent = parent.parentElement;
    }
    return false;
}

let selectionLock = Promise.resolve();

async function toggleSectionSelection(parentMsgId, sectionElement) {
    return (selectionLock = selectionLock.catch(() => {}).then(async () => {
        const sectionId = getSectionId(parentMsgId, sectionElement);
        if (!sectionId) return;

        let currentItems = getActiveItems();
        const activeList = lists.find(l => l.id === activeListId) || lists[0];
        if (!activeList.folders || activeList.folders.length === 0) {
            const defFolderId = "folder_" + Date.now();
            activeList.folders = [{ id: defFolderId, name: "Default Folder" }];
            expandedGroups.add(defFolderId);
        }
        let targetFolderId = selectedFolderId;
        if (!targetFolderId || !activeList.folders.some(f => f.id === targetFolderId)) {
            targetFolderId = activeList.folders[0].id;
            selectedFolderId = targetFolderId;
        }

        const parentIndex = currentItems.findIndex(m => m.uniqueId === parentMsgId);
        const isParentSelected = parentIndex > -1;
        
        const existingIndex = currentItems.findIndex(m => m.uniqueId === sectionId);

        if (isParentSelected) {
            const turnContainer = getAssistantMessageFromNode(sectionElement) || sectionElement.closest('article') || sectionElement.closest('.agent-turn');
            if (!turnContainer) return;
            const allSelectables = Array.from(turnContainer.querySelectorAll(SECTION_SELECTORS));
            
            const validSelectables = allSelectables.filter(el => 
                !isNestedInList(el, allSelectables) && 
                !el.classList.contains('sr-only') && 
                el.innerText.trim() !== "ChatGPT said:"
            );

            const newParts = [];

            for (const el of validSelectables) {
                const sid = getSectionId(parentMsgId, el);
                if (sid === sectionId) continue; 

                const contentData = await captureSectionContent(el);
                if (contentData) {
                    newParts.push({ 
                        uniqueId: sid, 
                        previewText: contentData.preview, 
                        html: contentData.html, 
                        folderId: targetFolderId 
                    });
                }
            }

            currentItems.splice(parentIndex, 1, ...newParts);
        } 
        else {
            if (existingIndex > -1) {
                currentItems.splice(existingIndex, 1);
            } else {
                const contentData = await captureSectionContent(sectionElement);
                if (contentData) {
                    currentItems.push({ 
                        uniqueId: sectionId, 
                        previewText: contentData.preview, 
                        html: contentData.html,
                        folderId: targetFolderId 
                    });
                }
            }
        }

        setActiveItems(currentItems);
        updateQueueUI(); 
        scanMessagesForCheckboxes(); 
    }));
}

async function captureSectionContent(element) {
    let htmlContent = "";
    let previewText = "";

    if (element.classList.contains('group/imagegen-image')) {
        const rawImg = element.querySelector('img[alt="Generated image"]') || element.querySelector('img');
        if (rawImg && rawImg.src) {
            const base64 = await urlToBase64(rawImg.src);
            if (base64) {
                htmlContent = `<img src="${base64}" style="display: block; width: 100%; max-width: 600px; height: auto; margin: 14px auto; clear: both; border-radius: 8px;">`;
                previewText = "[Generated Image]";
            }
        }
    }
    else if (element.tagName.toLowerCase() === 'img') {
        const base64 = await urlToBase64(element.src);
        if (base64) {
            htmlContent = `<img src="${base64}" style="display: block; width: 100%; max-width: 600px; height: auto; margin: 14px auto; clear: both; border-radius: 8px;">`;
            previewText = "[Image]";
        }
    }
    else if (element.tagName.toLowerCase() === 'table' || element.classList.contains('overflow-x-auto') || element.matches?.('[class*="TableWrapper"], div[class*="table-wrapper"], [data-d-component="table"]')) {
        const clone = element.cloneNode(true);
        clone.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar').forEach(el => el.remove());
        cleanSourceCitations(clone);
        
        let headerText = "";
        const headers = element.querySelectorAll('th');
        if (headers.length > 0) {
            headerText = Array.from(headers).map(h => h.innerText).join(' | ');
        } else {
            const firstRow = element.querySelector('tr');
            if (firstRow) headerText = firstRow.innerText;
        }

        headerText = headerText.replace(/[\n\r\s]+/g, ' ').trim();
        if (headerText.length > 50) headerText = headerText.substring(0, 50) + "...";
        
        previewText = headerText ? `Table: ${headerText}` : "[Table]";
        htmlContent = `<div class="table-export-wrapper" style="margin: 15px 0; width: 100%; overflow: visible; border-collapse: collapse;">${clone.outerHTML}</div>`;
    }
    else {
        const clone = element.cloneNode(true);
        clone.querySelectorAll('.section-number-badge, .msg-checkbox, button, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar').forEach(el => el.remove());
        cleanSourceCitations(clone);
        normalizeCodeBlocks(clone);

        for (const img of Array.from(clone.querySelectorAll('img'))) {
            if (img.src && !img.src.startsWith('data:')) {
                try {
                    const base64 = await urlToBase64(img.src);
                    if (base64) img.src = base64;
                } catch (_) {}
            }
            if (img.closest('[data-d-component="grid"], [data-d-component="image-group"], [data-d-component="row"], [data-d-component="image"]')) {
                img.setAttribute('data-preserve-layout', '1');
                const container = img.closest('[data-d-component="grid"], [data-d-component="image-group"], [data-d-component="row"], [data-d-component="image"]');
                if (container) container.setAttribute('data-preserve-layout', '1');
            }
        }
        
        if (clone.tagName === 'UL') {
            clone.style.listStyleType = 'disc';
            clone.style.paddingLeft = '20px';
            clone.style.marginLeft = '10px';
        }
        if (clone.tagName === 'OL') {
            clone.style.listStyleType = 'decimal';
            clone.style.paddingLeft = '20px';
            clone.style.marginLeft = '10px';
        }

        if (element.matches?.('[data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface]')) {
             const origTextareas = element.querySelectorAll('textarea');
             const cloneTextareas = clone.querySelectorAll('textarea');
             origTextareas.forEach((ta, idx) => {
                 if (cloneTextareas[idx]) cloneTextareas[idx].textContent = ta.value || ta.textContent;
             });

             const titleEl = element.querySelector('textarea, [name="subject"], [class*="title"], header div');
             const titleText = (titleEl?.value || titleEl?.textContent || "").replace(/[\n\r\s]+/g, ' ').trim();
             previewText = titleText ? `Writing Block: ${titleText}` : "[Writing Block]";
             htmlContent = clone.outerHTML;
        } else if (element.classList.contains('katex-display') || element.classList.contains('math-display')) {
             htmlContent = `<div class="math-block" style="margin: 1em 0; padding: 0.5em; overflow-x: auto;">${clone.outerHTML}</div>`;
             
             let mathText = element.textContent || element.innerText || "";
             mathText = mathText.replace(/[\n\r\s]+/g, ' ').trim();
             if (mathText.length > 50) mathText = mathText.substring(0, 50) + "...";
             
             previewText = mathText ? `Math: ${mathText}` : "[Math Formula]";
        } else {
             htmlContent = clone.outerHTML;
             previewText = getPreviewText(htmlContent);
        }
    }

    if (!htmlContent) return null;
    return { html: htmlContent, preview: previewText };
}

function removeItemById(id) {
    let currentItems = getActiveItems();
    currentItems = currentItems.filter(m => m.uniqueId !== id);
    removeContentFromStore(id);
    setActiveItems(currentItems);
    updateQueueUI();
    scanMessagesForCheckboxes(); 
    if(window.visualUpdateTimeout) clearTimeout(window.visualUpdateTimeout);
    window.visualUpdateTimeout = setTimeout(scanMessagesForCheckboxes, 50);
}

function getItemNumberMap(items, folders) {
    const map = new Map();
    if (!items) return map;

    const assignedIds = new Set();
    if (folders && folders.length > 0) {
        folders.forEach((folder, fIndex) => {
            const folderItems = items.filter(i => i.folderId === folder.id);
            folderItems.forEach((item, iIndex) => {
                map.set(item.uniqueId, `${fIndex + 1}.${iIndex + 1}`);
                assignedIds.add(item.uniqueId);
            });
        });
    }

    let unassignedIndex = 1;
    items.forEach((item) => {
        if (!assignedIds.has(item.uniqueId)) {
            map.set(item.uniqueId, `1.${unassignedIndex++}`);
        }
    });

    return map;
}

function clearAllFromMessage(msgId) {
    let currentItems = getActiveItems();
    currentItems = currentItems.filter(m => 
        m.uniqueId !== msgId && !m.uniqueId.startsWith(msgId + '_')
    );
    removeContentFromStore(msgId);
    setActiveItems(currentItems);
    updateQueueUI();
    scanMessagesForCheckboxes();
}

function addCustomStyles() {
    let style = document.getElementById('export-chat-styles');
    if (!style) {
        style = document.createElement('style');
        style.id = 'export-chat-styles';
        (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `
        main#main { transition: padding-right 0.6s cubic-bezier(0.25, 0.8, 0.25, 1); }
        body.selection-active main#main { padding-right: 240px !important; }
        #global-export-bar { transition: left 0.6s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.25s ease; }
        body.selection-active #global-export-bar { left: calc(50% - 120px) !important; }
        body.selection-active .composer-parent { padding-right: 0 !important; max-width: 100% !important; }

        /* --- THEME TOKENS: Light Theme (Default / Override) --- */
        :root, html.ex-theme-light, body.ex-theme-light {
            --ex-sidebar-bg: #ffffff;
            --ex-border-color: #e5e7eb;
            --ex-text-color: #1f2937;
            --ex-item-bg: #f9fafb;
            --ex-handle-bg: #111827;
            --ex-handle-text: #ffffff;
            --ex-icon-color: #111827;
            --ex-del-bg: #ffffff;
            --ex-del-border: #e5e7eb;
            --ex-bar-bg: rgba(255, 255, 255, 0.94);
            --ex-bar-text: #1f2937;
            --ex-clear-bg: #f3f4f6;
            --ex-clear-hover: #e5e7eb;
            --ex-accent: #18181b;
            --ex-active-border: #18181b; 
            --ex-section-hover: rgba(0, 0, 0, 0.06);
            --ex-section-border: #18181b; 
            --ex-card-bg: #ffffff;
            --ex-card-border: #e5e7eb;
            --ex-menu-hover: #f3f4f6;
            --ex-scroll-thumb: rgba(0, 0, 0, 0.18);
            --ex-scroll-thumb-hover: rgba(0, 0, 0, 0.35);
            --ex-shadow: 0 8px 30px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.06);
        }

        /* --- THEME TOKENS: Dark Theme (Auto Dark / Override) --- */
        :root.dark:not(.ex-theme-light), html.dark, body.dark, html.ex-theme-dark, body.ex-theme-dark {
            --ex-sidebar-bg: #18181b;
            --ex-border-color: #333338;
            --ex-text-color: #ececf1;
            --ex-item-bg: #222226;
            --ex-handle-bg: #ffffff;
            --ex-handle-text: #18181b;
            --ex-icon-color: #ececf1;
            --ex-del-bg: #27272a;
            --ex-del-border: #3f3f46;
            --ex-bar-bg: rgba(24, 24, 27, 0.94);
            --ex-bar-text: #ececf1;
            --ex-clear-bg: #27272a;
            --ex-clear-hover: #38383e;
            --ex-accent: #ffffff;
            --ex-active-border: #ffffff;
            --ex-section-hover: rgba(255, 255, 255, 0.08);
            --ex-section-border: #ffffff;
            --ex-card-bg: #1f1f23;
            --ex-card-border: #333338;
            --ex-menu-hover: #2a2a30;
            --ex-scroll-thumb: rgba(255, 255, 255, 0.18);
            --ex-scroll-thumb-hover: rgba(255, 255, 255, 0.35);
            --ex-shadow: 0 10px 35px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.3);
        }

        /* Invert icons in dark mode */
        :root.dark:not(.ex-theme-light) .clear-btn img, 
        :root.dark:not(.ex-theme-light) .lm-btn img,
        html.dark:not(.ex-theme-light) .clear-btn img, 
        html.dark:not(.ex-theme-light) .lm-btn img,
        body.dark:not(.ex-theme-light) .clear-btn img, 
        body.dark:not(.ex-theme-light) .lm-btn img,
        html.ex-theme-dark .clear-btn img, 
        html.ex-theme-dark .lm-btn img { 
            filter: invert(1) !important; 
            opacity: 0.9 !important; 
        }
        html.ex-theme-light .clear-btn img, 
        html.ex-theme-light .lm-btn img { 
            filter: none !important; 
            opacity: 0.8 !important; 
        }

        #export-sidebar { position: fixed; top: 70px; right: -360px; width: 340px; height: calc(100vh - 90px); background: var(--ex-sidebar-bg); border: 1px solid var(--ex-border-color); border-radius: 12px; box-shadow: var(--ex-shadow); z-index: 100; transition: right 0.6s cubic-bezier(0.25, 0.8, 0.25, 1); display: flex; flex-direction: column; color: var(--ex-text-color); overflow: visible; }
        #export-sidebar.visible { right: 15px; } 
        .sidebar-content { flex: 1; overflow-y: auto; padding: 15px; display: flex; flex-direction: column; gap: 10px; scrollbar-width: thin; scrollbar-color: var(--ex-scroll-thumb) transparent; overflow-x: hidden; border-radius: 0 0 12px 12px; }
        .q-group-children { display: none; flex-direction: column; gap: 4px; background: var(--ex-sidebar-bg); border-top: 1px solid var(--ex-border-color); padding: 8px; min-height: 10px; max-height: 40vh; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--ex-scroll-thumb) transparent; }
        .q-group-children.expanded { display: flex; }
        .sidebar-content::-webkit-scrollbar, .q-group-children::-webkit-scrollbar { width: 6px; }
        .sidebar-content::-webkit-scrollbar-track, .q-group-children::-webkit-scrollbar-track { background: transparent; }
        .sidebar-content::-webkit-scrollbar-thumb, .q-group-children::-webkit-scrollbar-thumb { background-color: var(--ex-scroll-thumb); border-radius: 4px; }
        .sidebar-content::-webkit-scrollbar-thumb:hover, .q-group-children::-webkit-scrollbar-thumb:hover { background-color: var(--ex-scroll-thumb-hover); }
        .list-manager-header { padding: 15px; background-color: var(--ex-item-bg); border-bottom: 1px solid var(--ex-border-color); display: flex; flex-direction: column; gap: 10px; z-index: 20; border-radius: 12px 12px 0 0; }
        .lm-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700; opacity: 0.6; }
        .lm-controls { display: flex; gap: 8px; align-items: center; }
        .custom-select-wrapper { flex: 1; position: relative; }
        #active-list-input { width: 100%; padding: 6px 25px 6px 10px; border-radius: 6px; border: 1px solid var(--ex-border-color); background: var(--ex-sidebar-bg); color: var(--ex-text-color); font-size: 14px; font-weight: 500; outline: none; cursor: pointer; transition: border-color 0.2s; text-overflow: ellipsis; }
        #active-list-input:focus, #active-list-input:active { border-color: var(--ex-active-border); outline: none; box-shadow: none; }
        #active-list-input:not([readonly]) { cursor: text; border-color: var(--ex-active-border); box-shadow: 0 0 0 1px var(--ex-active-border); }
        .chevron { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 10px; opacity: 0.6; pointer-events: none; }
        .dropdown-menu { position: absolute; bottom: 100%; left: 0; right: 0; background: var(--ex-sidebar-bg); border: 1px solid var(--ex-border-color); border-radius: 6px; margin-bottom: 4px; box-shadow: 0 -4px 12px rgba(0,0,0,0.15); display: none; flex-direction: column; max-height: 200px; overflow-y: auto; z-index: 999; }
        #list-options { top: 100%; bottom: auto; margin-top: 4px; margin-bottom: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
        .dropdown-menu.show { display: flex; }
        .dropdown-item { padding: 8px 12px; font-size: 14px; cursor: pointer; border-bottom: 1px solid var(--ex-item-bg); }
        .dropdown-item:last-child { border-bottom: none; }
        .dropdown-item:hover { background-color: var(--ex-item-bg); }
        .lm-btn { width: 32px; height: 32px; border-radius: 6px; border: 1px solid var(--ex-border-color); background: var(--ex-sidebar-bg); color: var(--ex-icon-color); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color 0.2s, border-color 0.2s; }
        .lm-btn:hover { background: var(--ex-clear-hover); border-color: #bbb; }
        .lm-btn img { width: 16px; height: 16px; display: block; opacity: 0.8; }
        .queue-header { padding: 10px 15px; border-bottom: 1px solid var(--ex-border-color); display: flex; justify-content: space-between; align-items: center; background: var(--ex-sidebar-bg); }
        .qh-label { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
        .qh-actions { display: flex; gap: 4px; align-items: center; }
        .clear-btn.dl-list-btn { color: var(--ex-icon-color); }
        .clear-btn.dl-list-btn:hover { color: var(--ex-text-color); }
        
        .q-group-row { display: flex; flex-direction: column; background: var(--ex-item-bg); border: 1px solid transparent; border-radius: 8px; user-select: none; overflow: hidden; flex-shrink: 0; transition: border-color 0.2s, background-color 0.2s; }
        .q-group-row.active-folder { border: 1.5px solid var(--ex-active-border); background-color: var(--ex-sidebar-bg); box-shadow: 0 4px 12px rgba(0,0,0,0.12); }
        .q-group-row:hover { border-color: #bbb; }
        .q-group-header { display: flex; align-items: center; gap: 10px; padding: 10px; cursor: grab; position: relative; }
        .q-group-row.dragging .q-group-header { opacity: 0.5; background: var(--ex-sidebar-bg); }
        
        .q-child-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; background: var(--ex-sidebar-bg); border: 1px solid var(--ex-border-color); border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.03); cursor: grab; flex-shrink: 0; min-height: 30px; transition: transform 0.1s, box-shadow 0.1s; }
        .q-child-row:hover { border-color: var(--ex-active-border); box-shadow: 0 2px 5px rgba(0,0,0,0.05); }
        .q-child-row.dragging { opacity: 0.5; background: var(--ex-item-bg); border-style: dashed; }
        .handle { width: 24px; height: 24px; background: var(--ex-clear-bg); color: var(--ex-text-color); border: 1px solid var(--ex-border-color); border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink: 0; pointer-events: none; }
        .group-info { flex: 1; display: flex; flex-direction: column; pointer-events: auto; min-width: 0; }
        .group-name-wrapper { display: flex; align-items: center; gap: 6px; width: 100%; }
        .group-name-input { font-size: 13px; font-weight: 600; color: var(--ex-text-color); background: transparent; border: 1px solid transparent; padding: 2px 4px; border-radius: 4px; width: 100%; cursor: default; text-overflow: ellipsis; }
        .group-name-input:not([readonly]) { background: var(--ex-sidebar-bg); border-color: var(--ex-active-border); outline: none; cursor: text; box-shadow: 0 0 0 1px var(--ex-active-border); }
        .group-name-input[readonly] { pointer-events: none; user-select: none; }
        .action-cluster { display: flex; gap: 6px; align-items: center; margin-left: auto; }
        .sidebar-action-btn { width: 26px; height: 26px; min-width: 26px; min-height: 26px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color 0.2s, border-color 0.2s, color 0.2s; box-sizing: border-box; padding: 0; color: var(--ex-icon-color) !important; background: var(--ex-clear-bg); border: 1px solid var(--ex-border-color); }
        .sidebar-action-btn:hover { background: var(--ex-clear-hover); border-color: rgba(255, 255, 255, 0.3); color: #ffffff !important; }
        .sidebar-action-btn.del-btn:hover { background: rgba(239, 68, 70, 0.15); border-color: #ef4146; color: #ef4146 !important; }
        .sidebar-action-btn.del-btn:hover svg { stroke: #ef4146; }
        .sidebar-action-btn svg { display: block; pointer-events: none; stroke: currentColor; }
        .group-subtitle { font-size: 11px; opacity: 0.7; margin-top: 2px; padding-left: 4px; pointer-events: none; }
        .child-box { flex: 1; font-size: 11px; white-space: nowrap !important; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; }
        .child-handle { font-size: 10px; font-weight: 600; opacity: 0.6; min-width: 24px; text-align: center; }
        .del-btn-small { width: 22px; height: 22px; min-width: 22px; min-height: 22px; border-radius: 6px; border: 1px solid var(--ex-border-color); background: var(--ex-clear-bg); color: var(--ex-text-color); transition: all 0.2s; display: inline-flex; align-items: center; justify-content: center; }
        .del-btn-small:hover { background: rgba(239, 68, 70, 0.15); border-color: #ef4146; color: #ef4146 !important; }
        .export-child-btn:hover { background: var(--ex-clear-hover); border-color: rgba(255, 255, 255, 0.3); color: #ffffff !important; }
        .clear-btn { background-color: var(--ex-clear-bg); border: 1px solid var(--ex-border-color); transition: background-color 0.2s; border-radius: 6px; cursor: pointer; }
        .clear-btn:hover { background-color: var(--ex-clear-hover); }
        .msg-checkbox { position: absolute; left: -60px; top: 10px; z-index: 50; cursor: pointer; width: 24px; height: 24px; display: none; color: var(--ex-icon-color); transition: transform 0.1s; }
        body.selection-active .msg-checkbox { display: block; }
        .msg-checkbox:hover { transform: scale(1.1); }
        .msg-checkbox svg { width: 100%; height: 100%; pointer-events: none; }
        body.selection-active .msg-checkbox.selected-number { background: var(--ex-handle-bg); color: var(--ex-handle-text); border-radius: 50%; display: flex !important; align-items: center !important; justify-content: center !important; font-size: 12px; font-weight: bold; box-shadow: 0 1px 3px rgba(0,0,0,0.2); line-height: 1; padding: 0; }
        .msg-checkbox.selected-number { display: none; }
        
        body.selection-active [data-message-author-role="assistant"],
        body.selection-active [data-conversation-role="assistant"],
        body.selection-active article[data-testid^="conversation-turn-"],
        body.selection-active [data-turn-key] [class*="block-"]:has([data-chatgpt-agent-turn-start]),
        body.selection-active div:has(> [data-chatgpt-agent-turn-start]) { cursor: pointer; transition: background 0.2s; border-radius: 8px; padding: 4px; }
        body.selection-active [data-message-author-role="assistant"]:hover,
        body.selection-active [data-conversation-role="assistant"]:hover,
        body.selection-active article[data-testid^="conversation-turn-"]:hover,
        body.selection-active [data-turn-key] [class*="block-"]:has([data-chatgpt-agent-turn-start]):hover,
        body.selection-active div:has(> [data-chatgpt-agent-turn-start]):hover { background-color: rgba(0,0,0,0.04); }
        :root.dark body.selection-active [data-message-author-role="assistant"]:hover,
        :root.dark body.selection-active [data-conversation-role="assistant"]:hover,
        :root.dark body.selection-active article[data-testid^="conversation-turn-"]:hover,
        :root.dark body.selection-active [data-turn-key] [class*="block-"]:has([data-chatgpt-agent-turn-start]):hover,
        :root.dark body.selection-active div:has(> [data-chatgpt-agent-turn-start]):hover { background-color: rgba(255,255,255,0.05); }


        body.selection-active .section-hover-active { 
            position: relative !important; 
            box-sizing: border-box !important; 
        }

        body.selection-active .section-selected-active { 
            position: relative !important; 
            box-sizing: border-box !important; 
            background-color: var(--ex-section-hover) !important;
            box-shadow: inset 3px 0 0 var(--ex-active-border) !important;
        }

        body.selection-active :is(p, blockquote, table).section-hover-active,
        body.selection-active :is(p, blockquote, table).section-selected-active {
            overflow: visible !important;
        }

        body.selection-active :is(p, pre, ul, ol, li, h1, h2, h3, h4, h5, h6, blockquote, .katex-display, .katex-block, .math-display, div.overflow-x-auto).section-hover-active,
        body.selection-active :is(p, pre, ul, ol, li, h1, h2, h3, h4, h5, h6, blockquote, .katex-display, .katex-block, .math-display, div.overflow-x-auto).section-selected-active { 
            display: block !important; 
            width: 100% !important; 
        }

        body.selection-active table:not([data-d-table-viewport] table).section-hover-active, 
        body.selection-active table:not([data-d-table-viewport] table).section-selected-active { 
            display: table !important; 
            width: 100% !important; 
            border-collapse: separate !important; 
            margin-left: 0 !important; 
        }

        body.selection-active [data-d-table-viewport]:has(> table.section-hover-active),
        body.selection-active [data-d-table-viewport]:has(> table.section-selected-active) {
            padding-top: 4px !important;
            padding-bottom: 4px !important;
        }

        body.selection-active [data-d-table-viewport] table.section-hover-active,
        body.selection-active [data-d-table-viewport] table.section-selected-active {
            display: table !important;
            border-collapse: separate !important;
        }

        body.selection-active table.section-selected-active {
            position: relative !important;
            outline: 2px dashed var(--ex-active-border) !important;
            outline-offset: 3px !important;
            box-shadow: none !important;
        }

        body.selection-active table.section-hover-active {
            outline: 2px solid var(--ex-section-border) !important;
            outline-offset: 3px !important;
        }

        /* High-visibility active and hover outlines for code blocks, DIL groups & writing blocks */
        body.selection-active [class*="CodeSurface"].section-selected-active,
        body.selection-active [data-markdown-copy="code-block"].section-selected-active,
        body.selection-active [data-d-component="code-block"].section-selected-active,
        body.selection-active [class*="CodeBlock-"].section-selected-active,
        body.selection-active pre.section-selected-active,
        body.selection-active [data-testid="chatgpt-writing-block"].section-selected-active,
        body.selection-active [class*="writing-block-surface"].section-selected-active,
        body.selection-active [data-d-component="grid"].section-selected-active,
        body.selection-active [data-d-component="image-group"].section-selected-active,
        body.selection-active [data-d-component="image"].section-selected-active,
        body.selection-active [data-d-component="box"][data-d-has-border].section-selected-active,
        body.selection-active [class*="TableWrapper"].section-selected-active,
        body.selection-active div[class*="table-wrapper"].section-selected-active {
            position: relative !important;
            outline: 2.5px dashed var(--ex-active-border) !important;
            outline-offset: -2px !important;
            box-shadow: 0 0 0 1px var(--ex-active-border) !important;
        }

        body.selection-active [class*="CodeSurface"].section-hover-active,
        body.selection-active [data-markdown-copy="code-block"].section-hover-active,
        body.selection-active [data-d-component="code-block"].section-hover-active,
        body.selection-active [class*="CodeBlock-"].section-hover-active,
        body.selection-active pre.section-hover-active,
        body.selection-active [data-testid="chatgpt-writing-block"].section-hover-active,
        body.selection-active [class*="writing-block-surface"].section-hover-active,
        body.selection-active [data-d-component="grid"].section-hover-active,
        body.selection-active [data-d-component="image-group"].section-hover-active,
        body.selection-active [data-d-component="image"].section-hover-active,
        body.selection-active [data-d-component="box"][data-d-has-border].section-hover-active,
        body.selection-active [class*="TableWrapper"].section-hover-active,
        body.selection-active div[class*="table-wrapper"].section-hover-active {
            outline: 2px solid var(--ex-section-border) !important;
            outline-offset: -1px !important;
        }

        /* High-visibility active and hover styling for text elements */
        body.selection-active :is(p, blockquote, ul, ol, h1, h2, h3, h4, h5, h6, [data-d-component="grid"], [data-d-component="image-group"], [data-d-component="box"][data-d-has-border], [class*="TableWrapper"], div[class*="table-wrapper"]).section-hover-active { 
            position: relative !important; 
            box-sizing: border-box !important; 
            background-color: var(--ex-section-hover) !important;
            box-shadow: inset 2px 0 0 var(--ex-section-border) !important;
        }

        body.selection-active :is(p, blockquote, ul, ol, h1, h2, h3, h4, h5, h6, [data-d-component="grid"], [data-d-component="image-group"], [data-d-component="box"][data-d-has-border], [class*="TableWrapper"], div[class*="table-wrapper"]).section-selected-active { 
            position: relative !important; 
            box-sizing: border-box !important; 
            background-color: var(--ex-section-hover) !important;
            box-shadow: inset 3px 0 0 var(--ex-active-border) !important;
            outline: 2px dashed var(--ex-active-border) !important;
            outline-offset: 2px !important;
        }

        body.selection-active .generated-image-wrapper-active { 
            display: block !important; 
            width: fit-content !important; 
            outline: 3px dashed var(--ex-section-border) !important; 
            outline-offset: 4px; 
            border-radius: 16px; 
            z-index: 10; 
            cursor: pointer; 
        }
        body.selection-active .generated-image-wrapper-active::after { display: none !important; }
        body.selection-active .generated-image-wrapper-active::before { display: none !important; }

        .section-number-badge { display: none; }
        body.selection-active .section-number-badge { 
            display: inline-flex !important; 
            position: absolute !important; 
            top: 50% !important; 
            left: -34px !important; 
            transform: translateY(-50%) !important; 
            background: var(--ex-handle-bg, #ffffff) !important; 
            color: var(--ex-handle-text, #111827) !important; 
            border: 1.5px solid var(--ex-border-color, #444) !important; 
            min-width: 28px !important; 
            height: 22px !important; 
            border-radius: 6px !important; 
            padding: 0 4px !important; 
            align-items: center !important; 
            justify-content: center !important; 
            font-size: 11px !important; 
            font-weight: 700 !important; 
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important; 
            box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important; 
            z-index: 1000 !important; 
            pointer-events: none !important; 
            white-space: nowrap !important; 
            line-height: 1 !important; 
        }

        .generated-image-badge { 
            top: -15px !important; 
            left: -15px !important; 
            transform: none !important; 
            z-index: 99999 !important; 
        }

        body.selection-active .writing-block-badge,
        body.selection-active [data-testid="chatgpt-writing-block"] > .section-number-badge,
        body.selection-active [class*="writing-block-surface"] > .section-number-badge {
            top: 10px !important;
            left: 14px !important;
            transform: none !important;
            z-index: 99999 !important; 
        }

        /* Code block badge: neatly placed in header bar next to action buttons */
        body.selection-active .code-block-badge,
        body.selection-active [class*="CodeSurface"] > .section-number-badge,
        body.selection-active [data-markdown-copy="code-block"] > .section-number-badge,
        body.selection-active [class*="CodeBlock-"] > .section-number-badge,
        body.selection-active pre > .section-number-badge {
            top: 9px !important;
            right: 86px !important;
            left: auto !important;
            transform: none !important;
            z-index: 1000 !important;
            background: var(--ex-handle-bg, #ffffff) !important;
            color: var(--ex-handle-text, #111827) !important;
            border: 1.5px solid var(--ex-border-color, #444) !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.5) !important;
        }

        /* Grid, Image Group & Bordered DIL Card badges: straddle top-left border */
        body.selection-active .table-block-badge,
        body.selection-active [data-d-component="grid"] > .section-number-badge,
        body.selection-active [data-d-component="image-group"] > .section-number-badge,
        body.selection-active [data-d-component="image"] > .section-number-badge,
        body.selection-active [data-d-component="box"][data-d-has-border] > .section-number-badge {
            top: -12px !important;
            left: 12px !important;
            right: auto !important;
            transform: none !important;
            z-index: 99999 !important;
        }

        /* Tight <table> badge: sits right beside the top-left corner of the table border (falls back to .badge-clamp-left if clipped) */
        body.selection-active .direct-table-badge,
        body.selection-active table > .section-number-badge {
            top: 6px !important;
            left: -40px !important;
            right: auto !important;
            transform: none !important;
            z-index: 99999 !important;
        }

        /* Scroll-clipped table wrappers: keep inside top-left so overflow-x:auto does not clip */
        body.selection-active .overflow-table-badge,
        body.selection-active [class*="TableWrapper"] > .section-number-badge,
        body.selection-active div[class*="table-wrapper"] > .section-number-badge,
        body.selection-active div.overflow-x-auto > .section-number-badge {
            top: 8px !important;
            left: 10px !important;
            right: auto !important;
            transform: none !important;
            z-index: 99999 !important;
        }

        body.selection-active .section-number-badge.badge-clamp-left {
            top: 4px !important;
            left: 6px !important;
            transform: none !important;
            z-index: 99999 !important;
        }

        .switch { position: relative; display: inline-block; width: 34px; height: 18px; }
        .switch input { opacity: 0; width: 0; height: 0; }
        .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: var(--ex-clear-bg); border: 1px solid var(--ex-border-color); transition: .25s; border-radius: 34px; }
        .slider:before { position: absolute; content: ""; height: 12px; width: 12px; left: 2px; bottom: 2px; background-color: var(--ex-bar-text); transition: .25s; border-radius: 50%; opacity: 0.8; }
        input:checked + .slider { background-color: var(--ex-active-border); border-color: var(--ex-active-border); }
        input:checked + .slider:before { transform: translateX(16px); background-color: var(--ex-sidebar-bg); opacity: 1; }

        /* --- SLEEK CAPSULE BAR --- */
        #global-export-bar {
            position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 9999;
            display: flex; align-items: center; gap: 4px; padding: 4px 6px;
            background: var(--ex-bar-bg); color: var(--ex-bar-text);
            border: 1px solid var(--ex-border-color); border-radius: 9999px;
            box-shadow: var(--ex-shadow);
            backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
            opacity: 0.88;
            transition: opacity 0.2s ease, box-shadow 0.2s ease, left 0.6s cubic-bezier(0.25, 0.8, 0.25, 1);
        }
        #global-export-bar:hover, #global-export-bar.active, #global-export-bar:focus-within {
            opacity: 1; box-shadow: 0 10px 35px rgba(0,0,0,0.22);
        }

        .capsule-dropdown-wrapper { position: relative; display: flex; align-items: center; }

        .capsule-btn, .capsule-dropdown-btn {
            display: flex; align-items: center; gap: 6px; padding: 5px 12px;
            border: none; background: transparent; color: var(--ex-bar-text);
            font-size: 13px; font-weight: 600; cursor: pointer; border-radius: 9999px;
            transition: background-color 0.2s, color 0.2s; line-height: 1; user-select: none;
        }
        .capsule-btn:hover, .capsule-dropdown-btn:hover, .capsule-dropdown-wrapper:hover .capsule-btn, .capsule-dropdown-wrapper:hover .capsule-dropdown-btn, .capsule-btn.open, .capsule-dropdown-btn.open {
            background-color: var(--ex-clear-hover);
        }
        .capsule-chevron {
            transition: transform 0.2s ease; opacity: 0.75;
        }
        .capsule-dropdown-wrapper:hover .capsule-chevron, .capsule-btn.open .capsule-chevron, .capsule-dropdown-btn.open .capsule-chevron {
            transform: rotate(180deg); opacity: 1;
        }

        .capsule-divider {
            width: 1px; height: 16px; background-color: var(--ex-border-color); margin: 0 2px; opacity: 0.7;
        }

        .capsule-select-wrapper {
            display: flex; align-items: center; gap: 6px; padding: 3px 6px;
            cursor: pointer; user-select: none;
        }
        .capsule-select-label {
            font-size: 12px; font-weight: 600; opacity: 0.85; color: var(--ex-bar-text);
        }

        .capsule-icon-btn {
            width: 28px; height: 28px; border-radius: 50%; border: none; background: transparent;
            color: var(--ex-bar-text); display: flex; align-items: center; justify-content: center;
            cursor: pointer; opacity: 0.75; transition: opacity 0.2s, background-color 0.2s, transform 0.2s;
        }
        .capsule-icon-btn:hover {
            opacity: 1; background-color: var(--ex-clear-hover); transform: rotate(20deg);
        }

        /* --- GLOBAL EXPORT DROPDOWN MENU --- */
        .export-dropdown-popup, .capsule-dropdown-menu {
            position: absolute; top: calc(100% + 8px); left: 0; min-width: 180px;
            background: var(--ex-sidebar-bg); border: 1px solid var(--ex-border-color);
            border-radius: 12px; padding: 6px; box-shadow: var(--ex-shadow);
            display: none; flex-direction: column; gap: 4px; z-index: 10000;
            backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
            animation: exFadeIn 0.15s ease-out;
        }
        .capsule-dropdown-wrapper:hover .export-dropdown-popup,
        .capsule-dropdown-wrapper:hover .capsule-dropdown-menu,
        .export-dropdown-popup.show,
        .capsule-dropdown-menu.show {
            display: flex;
        }
        @keyframes exFadeIn {
            from { opacity: 0; transform: translateY(-4px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .export-menu-item, .capsule-dropdown-item {
            display: flex; align-items: center; gap: 8px; padding: 8px 12px;
            border-radius: 8px; border: none; background: transparent;
            color: var(--ex-text-color); cursor: pointer; transition: background-color 0.15s;
            text-align: left; width: 100%; box-sizing: border-box; text-decoration: none;
            font-size: 13px; font-weight: 500;
        }
        .export-menu-item:hover, .capsule-dropdown-item:hover {
            background-color: var(--ex-menu-hover);
        }
        .export-menu-item .menu-icon {
            width: 22px; height: 22px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
        }
        .export-menu-item .menu-text-wrap {
            display: flex; flex-direction: column; flex: 1; min-width: 0;
        }
        .export-menu-item .menu-title {
            font-size: 13px; font-weight: 600; color: var(--ex-text-color); line-height: 1.2;
        }
        .export-menu-item .menu-desc {
            font-size: 11px; opacity: 0.65; color: var(--ex-text-color); margin-top: 2px;
        }
        .export-menu-item .menu-shortcut {
            font-size: 10px; font-weight: 600; padding: 2px 5px; border-radius: 4px;
            background: var(--ex-clear-bg); border: 1px solid var(--ex-border-color);
            opacity: 0.7; margin-left: auto; color: var(--ex-text-color);
        }

        /* --- THEME SELECTOR BUTTONS IN PREFERENCES --- */
        .theme-switch-group {
            display: flex; background: var(--ex-clear-bg); border: 1px solid var(--ex-border-color);
            border-radius: 6px; padding: 2px; gap: 2px;
        }
        .theme-pill-btn {
            border: none; background: transparent; color: var(--ex-text-color);
            font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 4px;
            cursor: pointer; transition: background-color 0.15s, color 0.15s; opacity: 0.8;
        }
        .theme-pill-btn.active {
            background: var(--ex-card-bg); color: var(--ex-text-color);
            box-shadow: 0 1px 3px rgba(0,0,0,0.1); font-weight: 700; opacity: 1;
        }

        /* --- LOCAL RESPONSE EXPORT BUTTON & DROPDOWN --- */
        .custom-local-export-wrapper {
            position: relative !important; display: inline-flex !important; align-items: center !important; margin-left: 4px !important; vertical-align: middle !important; height: 32px !important;
        }
        .custom-local-export-btn {
            display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 5px !important; padding: 0 8px !important;
            height: 32px !important; min-height: 32px !important; max-height: 32px !important; width: auto !important; min-width: unset !important; max-width: none !important;
            aspect-ratio: auto !important; box-sizing: border-box !important; border-radius: 6px !important; border: 1px solid transparent !important; background: transparent !important;
            color: var(--ex-text-color) !important; font-size: 12px !important; font-weight: 500 !important; line-height: 1 !important; white-space: nowrap !important; cursor: pointer !important;
            transition: all 0.2s !important; opacity: 0.8 !important; flex-shrink: 0 !important; user-select: none !important;
        }
        .custom-local-export-btn:hover, .custom-local-export-wrapper:hover .custom-local-export-btn, .custom-local-export-wrapper.menu-open .custom-local-export-btn {
            opacity: 1 !important; background: var(--ex-clear-hover) !important; border-color: var(--ex-border-color) !important;
        }
        .custom-local-export-btn .local-btn-icon {
            width: 15px !important; height: 15px !important; display: inline-flex !important; align-items: center !important; justify-content: center !important; flex-shrink: 0 !important;
        }
        .custom-local-export-btn .local-btn-label {
            display: inline !important; font-size: 12px !important; font-weight: 500 !important; color: inherit !important; line-height: 1 !important; white-space: nowrap !important;
        }
        .custom-local-export-btn .local-btn-chevron {
            display: inline-flex !important; align-items: center !important; justify-content: center !important; width: 12px !important; height: 12px !important; opacity: 0.6 !important; transition: transform 0.2s !important; flex-shrink: 0 !important;
        }
        .custom-local-export-wrapper:hover .local-btn-chevron, .custom-local-export-wrapper.menu-open .local-btn-chevron {
            transform: rotate(180deg) !important; opacity: 1 !important;
        }
        .custom-local-export-menu {
            position: absolute; bottom: calc(100% + 6px); left: 0; min-width: 130px;
            background: var(--ex-card-bg); border: 1px solid var(--ex-border-color);
            border-radius: 8px; padding: 4px; box-shadow: var(--ex-shadow);
            display: none; flex-direction: column; gap: 2px; z-index: 1000;
            backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
            animation: exFadeIn 0.15s ease-out;
        }
        .custom-local-export-wrapper:hover .custom-local-export-menu,
        .custom-local-export-menu.show {
            display: flex;
        }
        .custom-local-menu-item, .custom-local-export-item {
            display: flex; align-items: center; gap: 8px; padding: 6px 10px;
            border-radius: 5px; border: none; background: transparent;
            color: var(--ex-text-color); font-size: 12px; font-weight: 600;
            cursor: pointer; transition: background-color 0.15s; text-align: left; width: 100%; box-sizing: border-box;
        }
        .custom-local-menu-item:hover, .custom-local-export-item:hover {
            background-color: var(--ex-menu-hover);
        }
        .custom-local-menu-item .menu-icon, .custom-local-export-item .menu-icon {
            width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;
        }

        .anim-target { transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease; }
        .settings-popup { position: absolute; top: calc(100% + 8px); right: 0; background: var(--ex-sidebar-bg); border: 1px solid var(--ex-border-color); border-radius: 12px; padding: 14px; width: 280px; box-shadow: var(--ex-shadow); display: none; z-index: 10000; backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); animation: exFadeIn 0.15s ease-out; }
        .settings-popup.show { display: block; }
        .settings-row { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 500; color: var(--ex-text-color); }
        .settings-hint { font-size: 11px; opacity: 0.7; margin-top: 4px; line-height: 1.3; }
    `;
    if (!style.parentElement) {
        (document.head || document.documentElement).appendChild(style);
    }
}

function getSectionId(parentMsgId, sectionElement) {
    if (!sectionElement) return null;

    const cachedId = sectionElement.dataset?.exSectionId || 
                     sectionElement.closest?.('[data-ex-section-id]')?.dataset?.exSectionId || 
                     sectionElement.querySelector?.('[data-ex-section-id]')?.dataset?.exSectionId;
    if (cachedId && cachedId.startsWith(parentMsgId + '_')) {
        sectionElement.dataset.exSectionId = cachedId;
        return cachedId;
    }

    const turnContainer = getAssistantMessageFromNode(sectionElement) || 
                          sectionElement.closest('article') || 
                          sectionElement.closest('.agent-turn');
    if (!turnContainer) return null;

    let tag = sectionElement.tagName.toLowerCase();
    
    if (sectionElement.classList.contains('katex-display') || sectionElement.classList.contains('math-display')) tag = 'katex';
    const isTable = sectionElement.tagName.toLowerCase() === 'table' || sectionElement.matches?.('[class*="TableWrapper"], div[class*="table-wrapper"]');
    if (isTable) tag = 'table';
    if (sectionElement.classList.contains('group/imagegen-image')) tag = "gen-img";
    if (sectionElement.matches?.('[data-d-component="grid"]')) tag = 'dil-grid';
    else if (sectionElement.matches?.('[data-d-component="image-group"]')) tag = 'dil-image-group';
    else if (sectionElement.matches?.('[data-d-component="box"][data-d-has-border]')) tag = 'dil-box';
    else if (sectionElement.matches?.('[data-d-component="image"]')) tag = 'dil-image';

    const isWritingBlock = sectionElement.matches?.('[data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface]');
    if (isWritingBlock) tag = 'writing-block';

    const isCodeBlock = sectionElement.matches?.('[class*="CodeSurface"], [data-markdown-copy="code-block"], [data-code-block="true"], [data-d-component="code-block"], [class*="CodeBlock-"], pre');
    if (isCodeBlock) tag = 'code-block';

    let uniqueSuffix = "";
    let globalIndex = -1;
    let canonicalElement = sectionElement;

    if (tag === 'gen-img') {
        const allGen = Array.from(turnContainer.querySelectorAll('.group\\/imagegen-image'));
        globalIndex = allGen.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allGen[globalIndex];
        uniqueSuffix = `gen_${globalIndex}`;
    } 
    else if (tag === 'writing-block') {
        const selector = '[data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface]';
        const allWb = Array.from(turnContainer.querySelectorAll(selector)).filter(el => !el.parentElement?.closest(selector));
        globalIndex = allWb.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allWb[globalIndex];
        const titleEl = canonicalElement.querySelector('textarea, [name="subject"], [class*="title"], header div');
        const text = (canonicalElement.getAttribute('data-markdown-copy-text') || titleEl?.value || titleEl?.textContent || canonicalElement.textContent || "").trim();
        uniqueSuffix = "wb_" + text.replace(/\s+/g, '').replace(/\W/g, '').substring(0, 10);
    }
    else if (tag === 'code-block') {
        const selector = '[class*="CodeSurface"], [data-markdown-copy="code-block"], [data-code-block="true"], [data-d-component="code-block"], [class*="CodeBlock-"], pre';
        const allCode = Array.from(turnContainer.querySelectorAll(selector)).filter(el => !el.parentElement?.closest(selector));
        globalIndex = allCode.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allCode[globalIndex];
        const clone = canonicalElement.cloneNode(true);
        clone.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar').forEach(el => el.remove());
        cleanSourceCitations(clone);
        uniqueSuffix = (clone.textContent || "").replace(/\s+/g, '').replace(/\W/g, '').substring(0, 10);
    }
    else if (tag === 'table') {
        const selector = 'table, [class*="TableWrapper"], div[class*="table-wrapper"]';
        const allTables = Array.from(turnContainer.querySelectorAll(selector)).filter(el => !el.parentElement?.closest(selector));
        globalIndex = allTables.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allTables[globalIndex];
        const clone = canonicalElement.cloneNode(true);
        clone.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar').forEach(el => el.remove());
        cleanSourceCitations(clone);
        uniqueSuffix = (clone.textContent || "").replace(/\s+/g, '').replace(/\W/g, '').substring(0, 10);
    }
    else if (tag === 'dil-grid' || tag === 'dil-image-group' || tag === 'dil-box' || tag === 'dil-image') {
        const dilMap = {
            'dil-grid': '[data-d-component="grid"]',
            'dil-image-group': '[data-d-component="image-group"]',
            'dil-box': '[data-d-component="box"][data-d-has-border]',
            'dil-image': '[data-d-component="image"]'
        };
        const selector = dilMap[tag];
        const allDil = Array.from(turnContainer.querySelectorAll(selector)).filter(el => !el.parentElement?.closest(selector));
        globalIndex = allDil.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allDil[globalIndex];
        const txt = (canonicalElement.textContent || '').replace(/\s+/g, '').replace(/\W/g, '').substring(0, 10);
        uniqueSuffix = txt || `${tag.replace('-', '_')}_${globalIndex}`;
    }
    else {
        let selector = tag;
        if(tag === 'katex') selector = '.katex-display, .math-display';
        
        const allOfTag = Array.from(turnContainer.querySelectorAll(selector)).filter(el => !el.parentElement?.closest(selector));
        globalIndex = allOfTag.findIndex(el => el === sectionElement || el.contains(sectionElement) || sectionElement.contains(el));
        if (globalIndex !== -1) canonicalElement = allOfTag[globalIndex];
        
        if (tag === 'img') {
            const src = canonicalElement.getAttribute('src') || "";            
            let hash = 0;
            for (let i = 0; i < src.length; i++) {
                hash = ((hash << 5) - hash) + src.charCodeAt(i);
                hash |= 0;
            }
            uniqueSuffix = "img_" + Math.abs(hash);
        } else {
            const clone = canonicalElement.cloneNode(true);
            clone.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar').forEach(el => el.remove());
            cleanSourceCitations(clone);
            uniqueSuffix = (clone.textContent || "").replace(/\s+/g, '').replace(/\W/g, '').substring(0, 10);
        }
    }

    if (globalIndex === -1) return null;
    
    const finalId = `${parentMsgId}_${tag}_${globalIndex}_${uniqueSuffix}`;
    sectionElement.dataset.exSectionId = finalId;
    if (canonicalElement && canonicalElement !== sectionElement && canonicalElement.dataset) {
        canonicalElement.dataset.exSectionId = finalId;
    }
    return finalId;
}

function updateSectionVisuals() {
    if (!isSelectionMode) {
        document.querySelectorAll('.section-selected-active').forEach(el => el.classList.remove('section-selected-active'));
        document.querySelectorAll('.section-number-badge').forEach(el => el.remove());
        return;
    }

    const activeList = lists.find(l => l.id === activeListId) || lists[0];
    if (!activeList) return;

    const currentItems = activeList.items;
    const folders = activeList.folders;
    const itemNumberMap = getItemNumberMap(currentItems, folders); 
    const selectedIds = new Set(currentItems.map(i => i.uniqueId));

    const turns = getAssistantMessages();

    turns.forEach(msgBlock => {
        const msgId = getStableMessageId(msgBlock);
        const isParentSelected = selectedIds.has(msgId);
        const allSelectables = Array.from(msgBlock.querySelectorAll(SECTION_SELECTORS));
        const validSelectables = allSelectables.filter(el => 
            !isNestedInList(el, allSelectables) && 
            !el.classList.contains('sr-only') && 
            el.innerText.trim() !== "ChatGPT said:"
        );

        validSelectables.forEach(block => {
            const secId = getSectionId(msgId, block);
            if (!secId) return;

            const badgeText = itemNumberMap.get(secId);
            const isSelected = !!badgeText || isParentSelected;

            if (isSelected) {
                if (block.classList.contains('group/imagegen-image')) block.classList.add('generated-image-wrapper-active');
                else block.classList.add('section-selected-active');
            } else {
                if (block.classList.contains('group/imagegen-image')) block.classList.remove('generated-image-wrapper-active');
                else block.classList.remove('section-selected-active');
            }

            let badge = block.querySelector(':scope > .section-number-badge');
            if (badgeText && !isParentSelected) {
                if (!badge) {
                    badge = document.createElement('div');
                    let extraCls = '';
                    if (block.classList.contains('group/imagegen-image')) extraCls = ' generated-image-badge';
                    else if (block.matches?.('[data-testid="chatgpt-writing-block"], .group\\/writing-block-surface, [class*="writing-block-surface"], [data-oai-writing-block-surface]')) extraCls = ' writing-block-badge';
                    else if (block.matches?.('[class*="CodeSurface"], [data-markdown-copy="code-block"], [data-d-component="code-block"], [class*="CodeBlock-"], pre')) extraCls = ' code-block-badge';
                    else if (block.matches?.('[data-d-component="grid"], [data-d-component="image-group"], [data-d-component="image"], [data-d-component="box"][data-d-has-border]')) extraCls = ' table-block-badge';
                    else if (block.matches?.('[class*="TableWrapper"], div[class*="table-wrapper"], div.overflow-x-auto')) extraCls = ' overflow-table-badge';
                    else if (block.tagName === 'TABLE') extraCls = ' direct-table-badge';
                    badge.className = 'section-number-badge' + extraCls;
                    if (block.classList.contains('group/imagegen-image') || extraCls.includes('code-block-badge') || extraCls.includes('writing-block-badge') || extraCls.includes('table-block-badge') || extraCls.includes('overflow-table-badge') || extraCls.includes('direct-table-badge')) {
                        block.appendChild(badge);
                    } else {
                        block.insertBefore(badge, block.firstChild);
                    }
                }
                if (!badge.classList.contains('table-block-badge') && !badge.classList.contains('overflow-table-badge') && !badge.classList.contains('code-block-badge') && !badge.classList.contains('writing-block-badge') && !badge.classList.contains('generated-image-badge')) {
                    const rect = block.getBoundingClientRect();
                    let clampLeft = rect.left < 38;
                    if (!clampLeft && badge.classList.contains('direct-table-badge')) {
                        const scrollVp = block.closest('[data-d-table-viewport], div.overflow-x-auto');
                        if (scrollVp && (rect.left - scrollVp.getBoundingClientRect().left) < 38) {
                            clampLeft = true;
                        }
                    }
                    badge.classList.toggle('badge-clamp-left', clampLeft);
                }
                if (badge.innerText !== badgeText) badge.innerText = badgeText;
            } else {
                if (badge) badge.remove();
            }
        });
    });
}

let _lastReconcileKey = "";
function reconcileStoredSectionIds(messageBlocks) {
    if (!lists || lists.length === 0 || !messageBlocks || messageBlocks.length === 0) return false;
    const activeList = lists.find(l => l.id === activeListId) || lists[0];
    if (!activeList || !activeList.items || activeList.items.length === 0) return false;

    const liveMsgIds = new Set();
    const liveSecIds = new Set();
    const msgEntries = [];
    const secEntries = [];

    messageBlocks.forEach(msg => {
        const msgId = getStableMessageId(msg);
        liveMsgIds.add(msgId);
        msgEntries.push({ msg, msgId });

        const turnContainer = getAssistantMessageFromNode(msg) || msg.closest('[data-turn-key]') || msg.closest('article') || msg.closest('.agent-turn') || msg;
        const allSelectables = Array.from(turnContainer.querySelectorAll(SECTION_SELECTORS));
        const validSelectables = allSelectables.filter(el =>
            !isNestedInList(el, allSelectables) &&
            !el.classList.contains('sr-only') &&
            el.innerText.trim() !== "ChatGPT said:"
        );
        validSelectables.forEach(block => {
            const secId = getSectionId(msgId, block);
            if (secId) {
                liveSecIds.add(secId);
                secEntries.push({ block, secId, msgId });
            }
        });
    });

    const reconcileKey = `${location.href}|${liveMsgIds.size}|${liveSecIds.size}|${activeList.items.map(i => i.uniqueId).join(',')}`;
    if (reconcileKey === _lastReconcileKey) return false;
    _lastReconcileKey = reconcileKey;

    const hasDupIds = new Set(activeList.items.map(i => i.uniqueId)).size !== activeList.items.length;
    const hasUnmatched = activeList.items.some(i => !liveMsgIds.has(i.uniqueId) && !liveSecIds.has(i.uniqueId));
    if (!hasDupIds && !hasUnmatched) return false;

    let changed = false;

    if (hasUnmatched) {
        const getSuffix = (id) => {
            const secondUnderscore = id.indexOf('_', 4);
            return secondUnderscore > -1 ? id.slice(secondUnderscore) : '';
        };
        const getImgSuffix = (id) => {
            const m = id.match(/_(gen-img_gen_\d+|dil-image_[^_]+_.*|img_\d+_img_\d+)$/);
            return m ? m[1] : '';
        };

        const msgFpMap = new Map();
        const secFpMap = new Map();
        const secImgSuffixMap = new Map();

        msgEntries.forEach(({ msg, msgId }) => {
            const contentNode = msg.querySelector('.markdown, [class*="MarkdownRoot"], [data-response-body], [data-chatgpt-assistant-response]') || msg;
            const fp = getContentFingerprint(contentNode);
            if (fp && fp.length >= 12) {
                if (!msgFpMap.has(fp)) msgFpMap.set(fp, []);
                msgFpMap.get(fp).push(msgId);
            }
        });

        secEntries.forEach(({ block, secId }) => {
            const fp = getContentFingerprint(block);
            const suffix = getSuffix(secId);
            if (fp && fp.length >= 12) {
                if (!secFpMap.has(fp)) secFpMap.set(fp, []);
                secFpMap.get(fp).push({ secId, suffix });
            }
            const imgSuf = getImgSuffix(secId);
            if (imgSuf) {
                if (!secImgSuffixMap.has(imgSuf)) secImgSuffixMap.set(imgSuf, []);
                secImgSuffixMap.get(imgSuf).push(secId);
            }
        });

        activeList.items.forEach(item => {
            if (!item.uniqueId || liveMsgIds.has(item.uniqueId) || liveSecIds.has(item.uniqueId)) return;
            const suffix = getSuffix(item.uniqueId);
            const isSectionItem = !!suffix;

            if (!isSectionItem) {
                const fp = item.html ? getContentFingerprint(item.html) : '';
                const matches = fp ? (msgFpMap.get(fp) || []) : [];
                if (matches.length === 1) {
                    item.uniqueId = matches[0];
                    changed = true;
                }
                return;
            }

            const fp = item.html ? getContentFingerprint(item.html) : '';
            const matches = fp ? (secFpMap.get(fp) || []) : [];
            if (matches.length === 1) {
                item.uniqueId = matches[0].secId;
                changed = true;
            } else if (matches.length > 1) {
                const exactSuffixMatches = matches.filter(m => m.suffix === suffix);
                if (exactSuffixMatches.length === 1) {
                    item.uniqueId = exactSuffixMatches[0].secId;
                    changed = true;
                }
            } else if (!fp) {
                const imgSuf = getImgSuffix(item.uniqueId);
                const imgMatches = imgSuf ? (secImgSuffixMap.get(imgSuf) || []) : [];
                if (imgMatches.length === 1) {
                    item.uniqueId = imgMatches[0];
                    changed = true;
                }
            }
        });
    }

    const seen = new Set();
    const deduped = [];
    for (const item of activeList.items) {
        if (seen.has(item.uniqueId)) {
            changed = true;
            continue;
        }
        seen.add(item.uniqueId);
        deduped.push(item);
    }

    if (changed) {
        activeList.items = deduped;
        _lastReconcileKey = `${location.href}|${liveMsgIds.size}|${liveSecIds.size}|${activeList.items.map(i => i.uniqueId).join(',')}`;
        saveState();
        updateQueueUI();
    }
    return changed;
}

function scanMessagesForCheckboxes() {
    let activeList = lists.find(l => l.id === activeListId);
    if (!activeList && lists.length > 0) activeList = lists[0];

    const messageBlocks = getAssistantMessages();
    reconcileStoredSectionIds(messageBlocks);
    const currentItems = activeList ? activeList.items : [];
    
    
    const selectedSet = new Set(currentItems.map(i => i.uniqueId));
    const itemNumberMap = getItemNumberMap(currentItems, activeList ? activeList.folders : []);

    messageBlocks.forEach((msg) => {
        const msgId = getStableMessageId(msg);
        
        
        let cb = msg.querySelector('.msg-checkbox');
        if (!cb) {
            cb = createCheckboxForMsg(msg);
        }

        
        if (selectedSet.has(msgId)) {
            const num = itemNumberMap.get(msgId) || "✓";
            if(cb.innerText !== num || !cb.classList.contains('selected-number')) {
                cb.className = 'msg-checkbox selected-number';
                cb.innerHTML = num;
                cb.style.display = 'flex';
            }
        } else {
            
            if(cb.classList.contains('selected-number') || cb.innerHTML.trim() === "") {
                cb.className = 'msg-checkbox';
                cb.innerHTML = SVG_CHECK_BLANK; 
                cb.style.display = ''; 
            }
        }

        
        if (!msg.dataset.dblClickAttached) {
            msg.dataset.dblClickAttached = "true";
            
            msg.addEventListener('dblclick', (e) => {
                
                if (!isSelectionMode) return;
                e.preventDefault(); 
                e.stopPropagation();
                window.getSelection()?.removeAllRanges();
                toggleSelection(msg, cb);
            });
        }
    });

    if (isSelectionMode) {
        updateSectionVisuals();
    }
}

function createCheckboxForMsg(msg) {
    const cb = document.createElement('div');
    cb.className = 'msg-checkbox';
    cb.innerHTML = SVG_CHECK_BLANK; 
    if (msg.style.position !== 'relative' && msg.style.position !== 'absolute') {
        msg.style.position = 'relative';
    }
    
    msg.appendChild(cb);
    cb.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        toggleSelection(msg, cb); 
    });
    return cb;
}

function addGlobalButtons() {
    const existing = document.getElementById('global-export-bar');
    if (existing) existing.remove();

    const globalContainer = document.createElement("div");
    globalContainer.id = 'global-export-bar';
    globalContainer.className = 'capsule-bar';

    const isMac = typeof navigator !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const modPrefix = isMac ? "Opt + " : "Alt + ";
    const fmtKey = (code) => code ? modPrefix + code.replace('Key', '').replace('Digit', '') : '?';

    const currentTheme = globalSettings.theme || 'auto';

    globalContainer.innerHTML = `
        <div class="capsule-dropdown-wrapper" id="global-export-dropdown-wrapper">
            <button class="capsule-dropdown-btn" id="global-export-dropdown-btn" title="Export Full Chat" type="button">
                <span class="capsule-status-target" style="display:inline-flex; align-items:center; justify-content:center; width:16px; height:16px;">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                </span>
                <span style="font-weight:600; font-size:13px; letter-spacing:0.2px;">Export</span>
                <span class="capsule-chevron" style="display:inline-flex; align-items:center;">${CHEVRON_DOWN_SVG}</span>
            </button>
            <div class="capsule-dropdown-menu" id="global-export-dropdown-menu">
                <div class="capsule-dropdown-item global-btn-docx" title="Export Full Chat to DOCX">
                    <span class="anim-target" style="width:20px; height:20px; display:inline-flex; align-items:center; justify-content:center;">${DOCX_ICON_SVG}</span>
                    <span style="font-weight:500;">DOCX</span>
                </div>
                <div class="capsule-dropdown-item global-btn-pdf" title="Export Full Chat to PDF">
                    <span class="anim-target" style="width:20px; height:20px; display:inline-flex; align-items:center; justify-content:center;">${PDF_ICON_SVG}</span>
                    <span style="font-weight:500;">PDF Document</span>
                </div>
            </div>
        </div>

        <div class="capsule-divider"></div>

        <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:13px; font-weight:500;">Select</span>
            <label class="switch"><input type="checkbox" id="selection-toggle"><span class="slider"></span></label>
        </div>

        <div class="capsule-divider"></div>

        <div style="position:relative; display:flex; align-items:center;">
            <button id="global-settings-btn" class="capsule-icon-btn" title="Preferences" type="button">
                ${SETTINGS_ICON_SVG}
            </button>
            <div id="global-settings-popup" class="settings-popup" style="width: 290px;">
                <div class="settings-header" style="font-weight:700; margin-bottom:12px; padding-bottom:6px; border-bottom:1px solid var(--ex-border-color); display:flex; justify-content:space-between; align-items:center;">
                    <span>Preferences</span>
                </div>

                <div class="settings-row" style="margin-bottom:14px; flex-direction:column; align-items:stretch; gap:6px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-weight:600; font-size:13px;">Appearance</span>
                    </div>
                    <div class="theme-toggle-group" style="display:flex; gap:4px; background:var(--ex-bg-hover); padding:3px; border-radius:6px; border:1px solid var(--ex-border-color);">
                        <button class="theme-btn ${currentTheme === 'auto' ? 'active' : ''}" data-theme="auto" type="button" style="flex:1; padding:4px 6px; font-size:11px; font-weight:600; border:none; border-radius:4px; cursor:pointer; background:${currentTheme === 'auto' ? 'var(--ex-item-bg)' : 'transparent'}; color:var(--ex-text); box-shadow:${currentTheme === 'auto' ? '0 1px 3px rgba(0,0,0,0.15)' : 'none'};">Auto</button>
                        <button class="theme-btn ${currentTheme === 'light' ? 'active' : ''}" data-theme="light" type="button" style="flex:1; padding:4px 6px; font-size:11px; font-weight:600; border:none; border-radius:4px; cursor:pointer; background:${currentTheme === 'light' ? 'var(--ex-item-bg)' : 'transparent'}; color:var(--ex-text); box-shadow:${currentTheme === 'light' ? '0 1px 3px rgba(0,0,0,0.15)' : 'none'};">Light</button>
                        <button class="theme-btn ${currentTheme === 'dark' ? 'active' : ''}" data-theme="dark" type="button" style="flex:1; padding:4px 6px; font-size:11px; font-weight:600; border:none; border-radius:4px; cursor:pointer; background:${currentTheme === 'dark' ? 'var(--ex-item-bg)' : 'transparent'}; color:var(--ex-text); box-shadow:${currentTheme === 'dark' ? '0 1px 3px rgba(0,0,0,0.15)' : 'none'};">Dark</button>
                    </div>
                </div>

                <div class="settings-row" style="margin-bottom:12px; align-items: flex-start;">
                    <div style="display:flex; flex-direction:column; line-height:1.2;">
                        <span style="font-weight:600;">Select Sections</span>
                        <span style="font-size:11px; opacity:0.7; margin-top:2px;">(Tables, Code, LaTeX, etc.)</span>
                    </div>
                    <label class="switch" style="transform:scale(0.8); margin-top:2px;">
                        <input type="checkbox" id="section-select-toggle">
                        <span class="slider"></span>
                    </label>
                </div>
                
                <div class="settings-row" style="margin-bottom:12px;">
                    <span style="font-weight:600;">Enable Preview Button</span>
                    <label class="switch" style="transform:scale(0.8);">
                        <input type="checkbox" id="preview-btn-toggle">
                        <span class="slider"></span>
                    </label>
                </div>

                <div style="font-size:12px; font-weight:600; opacity:0.8; margin-bottom:8px; border-top:1px solid var(--ex-border-color); padding-top:10px;">KEYBOARD SHORTCUTS (${modPrefix.trim()})</div>
                
                <div class="shortcut-row" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                    <span style="font-size:13px;">Export DOCX</span>
                    <button class="shortcut-btn" data-action="docx" style="font-size:12px; font-weight:bold; padding:4px 8px; border-radius:4px; border:1px solid var(--ex-border-color); background:var(--ex-item-bg); min-width:40px; cursor:pointer;">${fmtKey(globalSettings.shortcuts.docx || 'KeyW')}</button>
                </div>
                <div class="shortcut-row" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                    <span style="font-size:13px;">Export PDF</span>
                    <button class="shortcut-btn" data-action="pdf" style="font-size:12px; font-weight:bold; padding:4px 8px; border-radius:4px; border:1px solid var(--ex-border-color); background:var(--ex-item-bg); min-width:40px; cursor:pointer;">${fmtKey(globalSettings.shortcuts.pdf)}</button>
                </div>
                <div class="shortcut-row" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                    <span style="font-size:13px;">Toggle Selection</span>
                    <button class="shortcut-btn" data-action="select" style="font-size:12px; font-weight:bold; padding:4px 8px; border-radius:4px; border:1px solid var(--ex-border-color); background:var(--ex-item-bg); min-width:40px; cursor:pointer;">${fmtKey(globalSettings.shortcuts.select)}</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(globalContainer);

    // --- Dropdown Menu & Button Event Listeners ---
    const dropBtn = document.getElementById('global-export-dropdown-btn');
    const dropMenu = document.getElementById('global-export-dropdown-menu');

    if (dropBtn && dropMenu) {
        dropBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            dropMenu.classList.toggle('show');
        });
    }

    const docxItem = globalContainer.querySelector('.global-btn-docx');
    if (docxItem) {
        docxItem.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dropMenu) dropMenu.classList.remove('show');
            activeExportBtn = globalContainer.querySelector('.capsule-status-target') || docxItem.querySelector('.anim-target');
            activeExportFormat = 'docx';
            exportFullChat('docx');
        });
    }

    const pdfItem = globalContainer.querySelector('.global-btn-pdf');
    if (pdfItem) {
        pdfItem.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dropMenu) dropMenu.classList.remove('show');
            activeExportBtn = globalContainer.querySelector('.capsule-status-target') || pdfItem.querySelector('.anim-target');
            activeExportFormat = 'pdf';
            exportFullChat('pdf');
        });
    }

    const toggle = document.getElementById('selection-toggle');
    if (toggle) {
        toggle.checked = isSelectionMode;
        toggle.addEventListener('change', (e) => {
            isSelectionMode = e.target.checked;
            if (isSelectionMode) {
                isSectionSelectionEnabled = true;
                const secTog = document.getElementById('section-select-toggle');
                if (secTog) secTog.checked = true;
            }
            saveState();
            toggleSelectionModeUI();
        });
    }

    // Settings Menu
    const settingsBtn = document.getElementById('global-settings-btn');
    const settingsPopup = document.getElementById('global-settings-popup');
    
    if (settingsBtn && settingsPopup) {
        settingsBtn.addEventListener('click', (e) => { 
            e.stopPropagation(); 
            settingsPopup.classList.toggle('show'); 
        });
    }

    document.addEventListener('click', (e) => { 
        if(!e.target.closest('#global-settings-popup') && !e.target.closest('#global-settings-btn')) {
            if (settingsPopup) settingsPopup.classList.remove('show');
            if(isRecordingShortcut) isRecordingShortcut = false; 
        }
        if(!e.target.closest('#global-export-dropdown-wrapper')) {
            if (dropMenu) dropMenu.classList.remove('show');
        }
        if(!e.target.closest('.custom-local-export-wrapper')) {
            document.querySelectorAll('.custom-local-export-menu.show').forEach(m => {
                m.classList.remove('show');
                m.closest('.custom-local-export-wrapper')?.classList.remove('menu-open');
            });
        }
    });

    // Theme Toggle Buttons
    const themeBtns = globalContainer.querySelectorAll('.theme-btn');
    themeBtns.forEach(tBtn => {
        tBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const selectedTheme = tBtn.dataset.theme;
            globalSettings.theme = selectedTheme;
            applyTheme(selectedTheme);
            saveState();
            themeBtns.forEach(b => {
                const isActive = b.dataset.theme === selectedTheme;
                b.classList.toggle('active', isActive);
                b.style.background = isActive ? 'var(--ex-item-bg)' : 'transparent';
                b.style.boxShadow = isActive ? '0 1px 3px rgba(0,0,0,0.15)' : 'none';
            });
        });
    });
    
    // Toggles
    const sectionToggle = document.getElementById('section-select-toggle');
    if (sectionToggle) {
        sectionToggle.checked = isSectionSelectionEnabled;
        sectionToggle.addEventListener('change', (e) => {
            isSectionSelectionEnabled = e.target.checked;
            saveState();
            if(isSectionSelectionEnabled && !isSelectionMode) {
                isSelectionMode = true; 
                if (toggle) toggle.checked = true; 
                toggleSelectionModeUI();
            }
            scanMessagesForCheckboxes(); 
            updateSectionVisuals();
        });
    }

    const previewToggle = document.getElementById('preview-btn-toggle');
    if (previewToggle) {
        previewToggle.checked = globalSettings.enablePreview;
        previewToggle.addEventListener('change', (e) => {
            globalSettings.enablePreview = e.target.checked;
            const btn = document.getElementById('btn-toggle-preview');
            if (btn) btn.style.display = globalSettings.enablePreview ? 'flex' : 'none';
            if (!globalSettings.enablePreview && isPreviewMode) {
                isPreviewMode = false;
                if(btn) btn.querySelector('img').src = chrome.runtime.getURL(PATH_PREVIEW_ON);
                updateQueueUI();
            }
            saveState();
        });
    }

    // Shortcut Recording logic
    const shortcutBtns = globalContainer.querySelectorAll('.shortcut-btn');
    shortcutBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            shortcutBtns.forEach(b => {
                const a = b.dataset.action;
                b.innerText = fmtKey(globalSettings.shortcuts[a]);
                b.style.borderColor = 'var(--ex-border-color)'; b.style.color = '';
            });
            isRecordingShortcut = true;
            btn.innerText = '...'; btn.style.borderColor = 'var(--ex-active-border)'; btn.style.color = 'var(--ex-active-border)';
            
            const handleRecord = (ev) => {
                ev.preventDefault(); ev.stopPropagation();
                if (ev.code === 'Escape') {
                    isRecordingShortcut = false; btn.innerText = fmtKey(globalSettings.shortcuts[btn.dataset.action]);
                } else if (!ev.key.startsWith('Alt') && !ev.key.startsWith('Control') && !ev.key.startsWith('Shift') && !ev.key.startsWith('Meta')) {
                    const action = btn.dataset.action; globalSettings.shortcuts[action] = ev.code;
                    saveState(); btn.innerText = fmtKey(ev.code); isRecordingShortcut = false;
                }
                btn.style.borderColor = 'var(--ex-border-color)'; btn.style.color = '';
                document.removeEventListener('keydown', handleRecord, true); 
            };
            document.addEventListener('keydown', handleRecord, true);
        });
    });

    createSidebar(); 
    if (!hasShownShortcutTip && globalSettings.showTooltip) { showShortcutTip(); hasShownShortcutTip = true; }
    toggleSelectionModeUI(); 
}

function openPreviewInNewTab() {
    const activeList = lists.find(l => l.id === activeListId);
    if (!activeList || activeList.items.length === 0) {
        alert("List is empty. Add items to preview.");
        return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    
    // 1. Build the HTML content string
    let innerHtml = "";
    activeList.folders.forEach((folder, folderIndex) => {
        const folderItems = activeList.items.filter(i => i.folderId === folder.id);
        if (folderItems.length > 0) {
            innerHtml += `<h2 class="folder-title">${folder.name}</h2>`;
            folderItems.forEach((item, itemIndex) => {
                const cleanHtml = cleanHtmlForPreview(item.html);
                const numberLabel = `${folderIndex + 1}.${itemIndex + 1}`;
                innerHtml += `
                    <div class="response-wrapper">
                        <div class="response-number">${numberLabel}</div>
                        <div class="response-block">${cleanHtml}</div>
                    </div>`;
            });
        }
    });

    // 2. Prepare Data Object
    const previewData = {
        title: activeList.name,
        content: innerHtml,
        isDark: isDark
    };

    // 3. Save to Storage & Open Wrapper
    // We save to storage because we can't pass huge HTML strings in a URL parameter
    chrome.storage.local.set({ 'previewData': previewData }, () => {
        const wrapperUrl = chrome.runtime.getURL("wrapper.html");
        window.open(wrapperUrl, "_blank");
    });
}

async function urlToBase64(url) {
    if (!url) return null;
    if (url.startsWith('data:')) return url;
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!response.ok) return null;
        const blob = await response.blob();
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        return null;
    }
}

async function exportFullChat(format) {
    if(isExportInProgress) return;
    
    const messageBlocks = getAssistantMessages();
    if(messageBlocks.length === 0) {
        console.warn("No assistant messages found to export.");
        return;
    }

    isExportInProgress = true;
    window.lastExportStart = Date.now();

    try {
        let fullHtml = "";
        const userBlocks = (!globalSettings.ignoreUserPrompts) ? getUserMessages() : [];
        const maxTurns = Math.max(userBlocks.length, messageBlocks.length);

        for (let i = 0; i < maxTurns; i++) {
            if (!globalSettings.ignoreUserPrompts && i < userBlocks.length) {
                const userText = userBlocks[i].innerText?.trim() || userBlocks[i].textContent?.trim() || "";
                if (userText) {
                    fullHtml += `
                        <div class="user-prompt-card" style="margin: 16px 0 14px 0; padding: 10px 14px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; page-break-inside: avoid;">
                            <div class="user-prompt-badge" style="display: block; color: #64748b; font-weight: 600; font-size: 7.5pt; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 4px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">USER</div>
                            <div class="user-prompt-text" style="font-size: 10pt; font-weight: 500; color: #1e293b; line-height: 1.5;">${escapeHtml(userText)}</div>
                        </div>
                    `;
                }
            }

            if (i < messageBlocks.length) {
                const richContent = await getRichMessageContentAsync(messageBlocks[i]);
                fullHtml += `<div class="response-block" style="margin-bottom: 25px;">${richContent}</div>`;
                if (i < messageBlocks.length - 1) {
                    fullHtml += `<hr class="chat-separator" style="margin: 20px 0; border: 0; border-top: 1px solid #ccc;">`;
                }
            }
        }
        let customFilename = document.title ? document.title.replace(' - ChatGPT', '').trim() : 'ChatGPT_Export';
        sendToBackground(fullHtml, format, customFilename);
    } catch (e) {
        console.error("Export failed:", e);
        isExportInProgress = false;
        activeExportBtn = null;
    }
}

async function handleSelectAllToggle() {
    const messages = getAssistantMessages();
    if (messages.length === 0) return;

    let currentItems = getActiveItems();
    let newItemsToAdd = [];
    let visibleIds = [];

    for (const msg of messages) {
        const uniqueId = getStableMessageId(msg);
        visibleIds.push(uniqueId);
        
        if (!currentItems.some(i => i.uniqueId === uniqueId)) {
            const richContent = await getRichMessageContentAsync(msg); 
            const preview = getPreviewText(richContent);
            
            newItemsToAdd.push({
                uniqueId: uniqueId,
                previewText: preview,
                html: richContent, 
                folderId: selectedFolderId || (lists.find(l=>l.id===activeListId)?.folders[0]?.id)
            });
        }
    }

    const allVisibleSelected = visibleIds.every(vid => currentItems.some(i => i.uniqueId === vid));

    if (allVisibleSelected) {
        currentItems = currentItems.filter(item => {
            if (visibleIds.includes(item.uniqueId) || visibleIds.some(vid => item.uniqueId.startsWith(vid + '_'))) {
                return false;
            }
            return true;
        });
    } else {
        currentItems = currentItems.filter(item => !visibleIds.some(vid => item.uniqueId.startsWith(vid + '_')));
        currentItems = [...currentItems, ...newItemsToAdd];
    }

    setActiveItems(currentItems);
    updateQueueUI();
    scanMessagesForCheckboxes();
}

function exportSingleItem(item, format, btnElement) {
    if (isExportInProgress) return;
    isExportInProgress = true;
    activeExportBtn = btnElement;
    activeExportFormat = format;
    handleStatusUpdate("processing", format);

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = item.html || '';
    tempDiv.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .sr-only').forEach(el => el.remove());
    cleanSourceCitations(tempDiv);
    normalizeCodeBlocks(tempDiv);
    tempDiv.querySelectorAll('.section-selected-active').forEach(el => el.classList.remove('section-selected-active'));
    if (globalSettings.removeHorizontalLines) {
        tempDiv.querySelectorAll('hr').forEach(el => el.remove());
    }
    const imgWrapper = tempDiv.querySelector('.image-badge-wrapper');
    if (imgWrapper) tempDiv.innerHTML = imgWrapper.innerHTML;

    let exportHtml = `<div class="response-block" style="margin-bottom: 20px;">${tempDiv.innerHTML}</div>`;
    let filename = (item.previewText || 'ChatGPT_Response').replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 40) || 'ChatGPT_Response';
    sendToBackground(exportHtml, format, filename);
}

function exportFolder(folderId, format, btnElement) {
    if (isExportInProgress) return;
    const activeList = lists.find(l => l.id === activeListId);
    if (!activeList) return;
    const folder = activeList.folders.find(f => f.id === folderId);
    const items = activeList.items.filter(i => i.folderId === folderId);
    if (items.length === 0) return;

    isExportInProgress = true;
    activeExportBtn = btnElement;
    activeExportFormat = format;
    handleStatusUpdate("processing", format);

    let exportHtml = "";
    const mergedBlocks = [];
    let currentBlock = null;

    const getParentId = (id) => {
        const parts = id.split('_');
        if (parts.length >= 2) return parts[0] + '_' + parts[1];
        return id;
    };

    items.forEach((item) => {
        const html = item.html;
        if (!html) return;

        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        tempDiv.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .sr-only').forEach(el => el.remove());
        cleanSourceCitations(tempDiv);
        normalizeCodeBlocks(tempDiv);
        tempDiv.querySelectorAll('.section-selected-active').forEach(el => el.classList.remove('section-selected-active'));
        if (globalSettings.removeHorizontalLines) {
            tempDiv.querySelectorAll('hr').forEach(el => el.remove());
        }
        const imgWrapper = tempDiv.querySelector('.image-badge-wrapper');
        if (imgWrapper) tempDiv.innerHTML = imgWrapper.innerHTML;

        const cleanHtml = tempDiv.innerHTML;
        const pId = getParentId(item.uniqueId);

        if (currentBlock && currentBlock.parentId === pId) {
            currentBlock.content += cleanHtml;
        } else {
            if (currentBlock) mergedBlocks.push(currentBlock);
            currentBlock = { parentId: pId, content: cleanHtml };
        }
    });

    if (currentBlock) mergedBlocks.push(currentBlock);

    mergedBlocks.forEach((block, index) => {
        exportHtml += `<div class="response-block" style="margin-bottom: 20px;">${block.content}</div>`;
        if (index < mergedBlocks.length - 1) {
            exportHtml += `<hr class="chat-separator" style="margin: 20px 0; border: 0; border-top: 1px solid #ccc;">`;
        }
    });

    const folderTitle = (folder?.name || 'ChatGPT_Folder').replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 35) || 'ChatGPT_Folder';
    sendToBackground(exportHtml, format, folderTitle);
}

function exportEntireList(format, btnElement) {
    if (isExportInProgress) return;
    const activeList = lists.find(l => l.id === activeListId);
    if (!activeList) return;
    const items = activeList.items || [];
    if (items.length === 0) return;

    isExportInProgress = true;
    activeExportBtn = btnElement?.querySelector('.anim-target') || btnElement;
    activeExportFormat = format;
    handleStatusUpdate("processing", format);

    let exportHtml = "";
    const mergedBlocks = [];
    let currentBlock = null;

    const getParentId = (id) => {
        const parts = id.split('_');
        if (parts.length >= 2) return parts[0] + '_' + parts[1];
        return id;
    };

    items.forEach((item) => {
        const html = item.html; 
        if (!html) return;

        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        
        tempDiv.querySelectorAll('.section-number-badge, .msg-checkbox, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .sr-only').forEach(el => el.remove());
        cleanSourceCitations(tempDiv);
        normalizeCodeBlocks(tempDiv);
        tempDiv.querySelectorAll('.section-selected-active').forEach(el => el.classList.remove('section-selected-active'));
        if (globalSettings.removeHorizontalLines) {
            tempDiv.querySelectorAll('hr').forEach(el => el.remove());
        }
        
        const imgWrapper = tempDiv.querySelector('.image-badge-wrapper');
        if(imgWrapper) tempDiv.innerHTML = imgWrapper.innerHTML; 

        const cleanHtml = tempDiv.innerHTML;
        const pId = getParentId(item.uniqueId);

        if (currentBlock && currentBlock.parentId === pId) {
            currentBlock.content += cleanHtml;
        } else {
            if (currentBlock) mergedBlocks.push(currentBlock);
            currentBlock = { parentId: pId, content: cleanHtml };
        }
    });
    
    if (currentBlock) mergedBlocks.push(currentBlock);

    mergedBlocks.forEach((block, index) => {
        exportHtml += `<div class="response-block" style="margin-bottom: 20px;">${block.content}</div>`;
        if (index < mergedBlocks.length - 1) {
            exportHtml += `<hr class="chat-separator" style="margin: 20px 0; border: 0; border-top: 1px solid #ccc;">`;
        }
    });

    const customFilename = (activeList.name || 'ChatGPT_Export').replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 35) || 'ChatGPT_Export';
    sendToBackground(exportHtml, format, customFilename);
}

async function toggleSelection(msgElement, checkboxElement) {
    await toggleAllSectionsInMessage(msgElement);
}

async function toggleAllSectionsInMessage(msgElement) {
    const parentMsgId = getStableMessageId(msgElement);
    
    let currentItems = getActiveItems();
    
    const isFullMessageSelected = currentItems.some(item => item.uniqueId === parentMsgId);
    const hasPartialSelection = currentItems.some(item => item.uniqueId.startsWith(parentMsgId + '_'));

    const shouldClear = isFullMessageSelected || hasPartialSelection;
    let newItems = [...currentItems];

    if (shouldClear) {
        newItems = newItems.filter(item => 
            item.uniqueId !== parentMsgId && 
            !item.uniqueId.startsWith(parentMsgId + '_')
        );
    } 
    else {
        const fullHtml = await getRichMessageContentAsync(msgElement);
        if (fullHtml) {
            const preview = getPreviewText(fullHtml);
            const activeList = lists.find(l => l.id === activeListId);
            const targetFolderId = selectedFolderId || (activeList?.folders[0]?.id);

            newItems.push({ 
                uniqueId: parentMsgId, 
                previewText: preview, 
                html: fullHtml,
                folderId: targetFolderId 
            });
        }
    }

    setActiveItems(newItems);
    updateQueueUI();
    scanMessagesForCheckboxes();
}

function toggleSelectionModeUI() {
    const sidebar = document.getElementById('export-sidebar');
    const toggle = document.getElementById('selection-toggle');
    const body = document.body;
    if (toggle) toggle.checked = isSelectionMode; 
    
    if (isSelectionMode) {
        body.classList.add('selection-active'); 
        if(sidebar) sidebar.classList.add('visible'); 
        scanMessagesForCheckboxes(); 
        updateSectionVisuals();
    } else {
        body.classList.remove('selection-active'); 
        if(sidebar) sidebar.classList.remove('visible');
        updateSectionVisuals();
    }
}

async function sendToBackground(htmlContent, format, customFilename = null) {
    if (!chrome.runtime?.id) {
        console.error("Extension context invalidated. Please reload the ChatGPT tab.");
        isExportInProgress = false;
        activeExportBtn = null;
        window.lastExportStart = null;
        return;
    }
    handleStatusUpdate("processing", format);
    window.lastExportStart = Date.now();
    
    let pageStyles = "";
    document.querySelectorAll('style').forEach(style => {
        const txt = style.textContent;
        if (!txt) return;
        if (txt.includes('#global-export-bar') || txt.includes('.custom-local-export') || txt.includes('#export-sidebar') || txt.includes('#export-shortcut-tip')) {
            return;
        }
        pageStyles += `<style>${txt}</style>`;
    });
    const finalHtml = pageStyles + htmlContent;
    
    try {
        const response = await chrome.runtime.sendMessage({ 
            action: "export", 
            html: finalHtml, 
            format: format, 
            filename: customFilename, 
            removeEmojis: globalSettings.removeEmojis, 
            parse_latex_table: globalSettings.parseLatexTable,
            ignoreUserPrompts: globalSettings.ignoreUserPrompts
        });

        if (response && response.success) {
            handleStatusUpdate("success", format);
        } else if (response && !response.success) {
            console.error("Export failed:", response.error);
            handleStatusUpdate("error", format);
        }
    } catch (err) {
        console.error("Export communication error with background worker:", err);
        handleStatusUpdate("error", format);
    }
}

function handleStatusUpdate(state, format) {
    const target = activeExportBtn;
    if (!target) {
        if (state === "error" || state === "success") {
            isExportInProgress = false;
            activeExportFormat = null;
            window.lastExportStart = null;
        }
        return;
    }
    if (!chrome.runtime?.id) {
        isExportInProgress = false;
        activeExportFormat = null;
        window.lastExportStart = null;
        return;
    }

    const isDark = document.documentElement.classList.contains('dark') || document.documentElement.classList.contains('ex-theme-dark');
    const getImgTag = (path) => `<img src="${chrome.runtime.getURL(path)}" style="width:100%; height:100%; display:block;" />`;

    let restoreHtml = (format === 'pdf') ? PDF_ICON_SVG : DOCX_ICON_SVG;
    if (target.classList.contains('capsule-status-target')) {
        restoreHtml = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
    } else if (target.classList.contains('local-btn-icon') || target.classList.contains('export-child-btn') || target.classList.contains('dl-folder-btn') || target.classList.contains('dl-list-btn')) {
        restoreHtml = LOCAL_EXPORT_ICON_SVG;
    }

    if (state === "processing") {
        updateActiveBtnTarget(target, getImgTag(isDark ? PATH_DL_DARK : PATH_DL_LIGHT));
    } else if (state === "success") {
        updateActiveBtnTarget(target, getImgTag(isDark ? PATH_CHECK_DARK : PATH_CHECK_LIGHT));
        setTimeout(() => {
            updateActiveBtnTarget(target, restoreHtml);
            setTimeout(() => { activeExportBtn = null; isExportInProgress = false; activeExportFormat = null; }, 200);
        }, 1500);
    } else if (state === "error") {
        target.innerHTML = "❌";
        setTimeout(() => {
            updateActiveBtnTarget(target, restoreHtml);
            isExportInProgress = false;
            activeExportBtn = null;
            activeExportFormat = null;
        }, 2000);
    }
}

function updateActiveBtnTarget(target, htmlContent) {
    target.style.transform = "scale(0)";
    target.style.opacity = "0";
    setTimeout(() => {
        target.innerHTML = htmlContent;
        target.style.transform = "scale(1)";
        target.style.opacity = "1";
    }, 150);
}

chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "status_update") {
        const fmt = request.format || activeExportFormat || 'docx'; 
        handleStatusUpdate(request.step, fmt);
        if (request.step === "error") isExportInProgress = false;
    }
});

async function getRichMessageContentAsync(msgElement) {
    const turnContainer = getAssistantMessageFromNode(msgElement) || msgElement.closest('article') || msgElement.closest('.agent-turn') || msgElement.closest('[class^="block-"]:not([class*="writing-block"])') || msgElement.parentElement?.parentElement;
    const contentNode = msgElement.querySelector('.markdown, [class*="MarkdownRoot"], [data-response-body], [data-chatgpt-assistant-response]') || msgElement;
    
    const exportWrapper = document.createElement('div');
    exportWrapper.className = 'response-combined-block';
    exportWrapper.style.marginBottom = "20px";

    if (turnContainer) {
        // Only extract images from turnContainer that are NOT already inside contentNode (avoids duplicating in-line images)
        const rawImages = Array.from(turnContainer.querySelectorAll('img[alt="Generated image"], .group\\/imagegen-image img, img[src*="files"]'))
            .filter(img => !contentNode || !contentNode.contains(img));
        const seenSrcs = new Set();
        const validImgs = rawImages.filter(img => {
            if (img.naturalWidth < 50 || img.naturalHeight < 50) return false;
            if (seenSrcs.has(img.src)) return false;
            seenSrcs.add(img.src);
            return true;
        });

        const base64Results = await Promise.all(validImgs.map(img => urlToBase64(img.src)));
        base64Results.forEach(base64Data => {
            if (base64Data) {
                const imgClone = document.createElement('img');
                imgClone.src = base64Data;
                imgClone.style.cssText = "display: block !important; max-width: 100% !important; height: auto !important; margin: 15px auto !important; border-radius: 8px; border: 1px solid #ccc; clear: both !important; position: static !important; float: none !important;";
                exportWrapper.appendChild(imgClone);
            }
        });
    }

    if (contentNode) {
        const textClone = contentNode.cloneNode(true);

        // Convert and normalize all inline/body images to base64 and ensure block display without collapsing containers
        try {
            const cloneImgs = Array.from(textClone.querySelectorAll('img'));
            for (const img of cloneImgs) {
                if (img.src && !img.src.startsWith('data:')) {
                    try {
                        const base64 = await urlToBase64(img.src);
                        if (base64) img.src = base64;
                    } catch (err) {}
                }
                const preservedLayout = img.closest('[data-d-component="grid"], [data-d-component="image-group"], [data-d-component="row"]');
                if (preservedLayout) {
                    img.setAttribute('data-preserve-layout', '1');
                    preservedLayout.setAttribute('data-preserve-layout', '1');
                    const imgBox = img.closest('[data-d-component="image"]');
                    if (imgBox) imgBox.setAttribute('data-preserve-layout', '1');
                    continue;
                }
                img.style.cssText = "display: block !important; max-width: 100% !important; height: auto !important; margin: 6px auto !important; clear: both !important; position: static !important; float: none !important; border-radius: 8px;";
                
                // Clear any collapsing or fixed height parent wrappers and prevent margin stacking
                let parent = img.parentElement;
                for (let d = 0; d < 3 && parent && parent !== textClone; d++) {
                    if (parent.style) {
                        parent.style.height = "auto";
                        parent.style.minHeight = "0";
                        parent.style.maxHeight = "none";
                        parent.style.overflow = "visible";
                        parent.style.position = "static";
                        parent.style.clear = "both";
                        parent.style.float = "none";
                        parent.style.padding = "0";
                        parent.style.paddingBottom = "0";
                        parent.style.margin = d === 0 ? "6px 0" : "0";
                    }
                    parent = parent.parentElement;
                }
            }
        } catch (e) {}

        // Reset non-grid DIL / ChatGPT image containers inside message body
        textClone.querySelectorAll('[data-d-component="image"], [class*="imagegen"], [class*="MediaFrame"]').forEach(el => {
            if (el.getAttribute('data-preserve-layout') === '1' || el.closest('[data-preserve-layout="1"]')) return;
            el.style.display = "block";
            el.style.height = "auto";
            el.style.minHeight = "0";
            el.style.maxHeight = "none";
            el.style.overflow = "visible";
            el.style.position = "static";
            el.style.clear = "both";
            el.style.float = "none";
            el.style.padding = "0";
            el.style.paddingBottom = "0";
            el.style.margin = "6px 0";
        });

        // Clean empty div, p, span elements that create phantom gaps (protect KaTeX/math DOM struts & lines)
        textClone.querySelectorAll('div, p, span').forEach(el => {
            if (el.closest('.katex, .katex-display, .math-display, [data-d-component="math"], math, [class*="katex"]')) return;
            if (!el.textContent?.trim() && !el.querySelector('img, svg, table, iframe, canvas, hr')) {
                el.remove();
            }
        });

        // Inline computed styles on SVGs so vector colors, fills, and fonts are preserved identically
        try {
            const liveSvgs = contentNode.querySelectorAll('svg');
            const cloneSvgs = textClone.querySelectorAll('svg');
            const svgProps = [
                'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap',
                'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'opacity',
                'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing',
                'text-anchor', 'text-decoration', 'rx', 'ry', 'color'
            ];
            for (let sIdx = 0; sIdx < liveSvgs.length && sIdx < cloneSvgs.length; sIdx++) {
                const liveElements = [liveSvgs[sIdx], ...liveSvgs[sIdx].querySelectorAll('*')];
                const cloneElements = [cloneSvgs[sIdx], ...cloneSvgs[sIdx].querySelectorAll('*')];
                for (let eIdx = 0; eIdx < liveElements.length && eIdx < cloneElements.length; eIdx++) {
                    const liveEl = liveElements[eIdx];
                    const cloneEl = cloneElements[eIdx];
                    if (cloneEl.tagName && cloneEl.tagName.toLowerCase() === 'style') continue;
                    try {
                        const computed = window.getComputedStyle(liveEl);
                        let additions = [];
                        svgProps.forEach(prop => {
                            const val = computed.getPropertyValue(prop);
                            if (val && val !== 'none' && val !== 'normal' && val !== 'auto' && !cloneEl.getAttribute(prop)) {
                                if (!cloneEl.style.getPropertyValue(prop)) {
                                    additions.push(`${prop}: ${val};`);
                                }
                            }
                        });
                        if (additions.length > 0) {
                            cloneEl.style.cssText = (cloneEl.style.cssText || '') + '; ' + additions.join(' ');
                        }
                    } catch (err) {}
                }
            }
        } catch (e) {}

        // Convert interactive card pressables to divs so images & card links are preserved
        textClone.querySelectorAll('button[data-d-component="pressable"]').forEach(btn => {
            const div = document.createElement('div');
            Array.from(btn.attributes).forEach(attr => div.setAttribute(attr.name, attr.value));
            div.innerHTML = btn.innerHTML;
            btn.parentNode.replaceChild(div, btn);
        });

        textClone.querySelectorAll('.msg-checkbox, .custom-share-page-toolbar, button, .section-number-badge, .sr-only, .custom-export-buttons, .custom-local-export-wrapper, .custom-export-toolbar, .writing-block-table-grab-handle, .writing-block-table-grab-menu, [class*="tableFloatingUi"], [class*="Edges-"], [class*="Edges"]').forEach(el => el.remove());
        textClone.querySelectorAll('[class*="TableFrame-"], [class*="TableViewport-"]').forEach(frame => {
            frame.querySelectorAll('div').forEach(d => { if (!d.textContent?.trim() && !d.querySelector('table')) d.remove(); });
        });
        cleanSourceCitations(textClone);
        normalizeCodeBlocks(textClone);
        textClone.querySelectorAll('.section-selected-active').forEach(el => el.classList.remove('section-selected-active'));
        if (globalSettings.removeHorizontalLines) {
            textClone.querySelectorAll('hr').forEach(el => el.remove());
        }
        exportWrapper.appendChild(textClone);
    }
    return exportWrapper.outerHTML;
}

function normalizeCodeBlocks(root) {
    if (!root) return;
    const containers = root.querySelectorAll('[data-markdown-copy="code-block"], [data-code-block="true"], [class*="CodeBlock-"], [class*="CodeSurface-"], [class*="chatgpt-code-scrollport"]');
    const processedContainers = new Set();

    containers.forEach(container => {
        const topContainer = container.closest('[data-markdown-copy="code-block"], [class*="CodeBlock-"]') || container.closest('[class*="CodeSurface-"]') || container;
        if (processedContainers.has(topContainer)) return;
        processedContainers.add(topContainer);

        // 1. Extract language
        let lang = "";
        const header = topContainer.querySelector('[class*="StickyActionBar"], [data-markdown-copy="exclude"], [class*="justify-between"]');
        if (header) {
            const labelEl = header.querySelector('[class*="truncate"], [class*="capitalize"], span');
            if (labelEl) {
                let fullTxt = labelEl.textContent.trim();
                fullTxt = fullTxt.replace(/Show\s*source$/i, '').replace(/run$/i, '').replace(/copy\s*code$/i, '').trim();
                if (['plain text', 'plaintext', 'plain', 'text', 'code', 'copy'].includes(fullTxt.toLowerCase())) {
                    lang = "";
                } else {
                    lang = fullTxt.split(/\s+/)[0];
                    lang = lang.replace(/Show\s*source$/i, '').replace(/run$/i, '').trim();
                }
            }
        }

        // 2. Extract code element and preserve syntax spans
        const codeEl = topContainer.querySelector('code');
        const cmEditor = topContainer.querySelector('.cm-editor');
        
        let rawText = "";
        if (codeEl) {
            rawText = (codeEl.innerText || codeEl.textContent || "").replace(/\u00a0/g, ' ');
        } else if (cmEditor) {
            const cmLines = cmEditor.querySelectorAll('.cm-line');
            if (cmLines.length > 0) {
                rawText = Array.from(cmLines).map(l => l.innerText || l.textContent || "").join('\n').replace(/\u00a0/g, ' ');
            }
            if (!rawText.trim()) {
                rawText = (cmEditor.innerText || cmEditor.textContent || "").replace(/\u00a0/g, ' ');
            }
        } else {
            const anyPre = topContainer.querySelector('pre') || topContainer.querySelector('[class*="chatgpt-code-scrollport"]') || topContainer.querySelector('[class*="InlineCodePane"]');
            if (anyPre) {
                rawText = (anyPre.innerText || anyPre.textContent || "").replace(/\u00a0/g, ' ');
            }
        }

        if (!rawText.trim() && !codeEl && !cmEditor) return;

        let newCode = document.createElement('code');
        if (lang && !['code', 'text', 'copy', 'plaintext'].includes(lang.toLowerCase())) {
            newCode.className = `language-${lang.toLowerCase()}`;
        }

        let hasSpans = false;

        if (cmEditor) {
            const cmLines = cmEditor.querySelectorAll('.cm-line');
            if (cmLines.length > 0) {
                cmLines.forEach((line, idx) => {
                    const childNodes = Array.from(line.childNodes);
                    if (childNodes.length > 0) {
                        childNodes.forEach(node => {
                            if (node.nodeType === 1 && (node.className || node.querySelector?.('[class*="syntax"], [class*="hljs"], [class*="cm-"]'))) {
                                hasSpans = true;
                            }
                            const nodeCloned = node.cloneNode(true);
                            if (nodeCloned.nodeType === 1 && !nodeCloned.style?.color) {
                                const cls = (nodeCloned.className || '').toLowerCase();
                                if (cls.includes('keyword') || cls.includes('operator')) {
                                    nodeCloned.style.cssText = 'color: #cf222e !important; font-weight: bold;';
                                } else if (cls.includes('string')) {
                                    nodeCloned.style.cssText = 'color: #116329 !important;';
                                } else if (cls.includes('literal') || cls.includes('number')) {
                                    nodeCloned.style.cssText = 'color: #0550ae !important; font-weight: bold;';
                                } else if (cls.includes('function') || cls.includes('variable')) {
                                    nodeCloned.style.cssText = 'color: #8250df !important;';
                                } else if (cls.includes('comment')) {
                                    nodeCloned.style.cssText = 'color: #6e7781 !important; font-style: italic;';
                                }
                            }
                            newCode.appendChild(nodeCloned);
                        });
                    }
                    if (idx < cmLines.length - 1) {
                        newCode.appendChild(document.createTextNode('\n'));
                    }
                });
            } else {
                newCode.textContent = rawText;
            }
        } else if (codeEl) {
            const childNodes = Array.from(codeEl.childNodes);
            if (childNodes.length > 0) {
                childNodes.forEach(node => {
                    if (node.nodeType === 1 && (node.className || node.querySelector?.('[class*="syntax"], [class*="hljs"]'))) {
                        hasSpans = true;
                    }
                    const nodeCloned = node.cloneNode(true);
                    if (nodeCloned.nodeType === 1 && !nodeCloned.style?.color) {
                        const cls = (nodeCloned.className || '').toLowerCase();
                        if (cls.includes('keyword') || cls.includes('operator')) {
                            nodeCloned.style.cssText = 'color: #cf222e !important; font-weight: bold;';
                        } else if (cls.includes('string')) {
                            nodeCloned.style.cssText = 'color: #116329 !important;';
                        } else if (cls.includes('literal') || cls.includes('number')) {
                            nodeCloned.style.cssText = 'color: #0550ae !important; font-weight: bold;';
                        } else if (cls.includes('function') || cls.includes('variable')) {
                            nodeCloned.style.cssText = 'color: #8250df !important;';
                        } else if (cls.includes('comment')) {
                            nodeCloned.style.cssText = 'color: #6e7781 !important; font-style: italic;';
                        }
                    }
                    newCode.appendChild(nodeCloned);
                });
            } else {
                newCode.textContent = rawText;
            }
        } else {
            newCode.textContent = rawText;
        }

        // CRITICAL: If newCode has no text or is empty, ALWAYS populate with rawText!
        if (!newCode.textContent || !newCode.textContent.trim()) {
            newCode.textContent = rawText;
            hasSpans = false;
        }

        // 3. Create standardized wrapper card
        const wrapper = document.createElement('div');
        wrapper.style.cssText = 'margin: 14px 0; page-break-inside: avoid; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #f8fafc;';

        // Add language header bar if language is identified
        if (lang && !['code', 'text', 'copy', 'plaintext', 'plain'].includes(lang.toLowerCase())) {
            const headerBar = document.createElement('div');
            headerBar.className = 'code-header';
            headerBar.style.cssText = 'display: flex; align-items: center; gap: 6px; background: #f1f5f9; padding: 6px 14px; border-bottom: 1px solid #e2e8f0; font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace; font-size: 8.5pt; font-weight: 600; color: #475569;';
            headerBar.innerHTML = `<span style="color: #64748b; font-family: monospace; font-size: 9pt;">&lt;/&gt;</span><span> ${lang.toUpperCase()}</span>`;
            wrapper.appendChild(headerBar);
        }

        // 4. Create standardized pre element
        const pre = document.createElement('pre');
        pre.className = lang ? `language-${lang.toLowerCase()} highlight` : 'highlight';
        if (hasSpans) {
            pre.setAttribute('data-code-processed', 'true');
        }
        pre.style.cssText = 'white-space: pre-wrap; font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace; background: transparent; padding: 12px 16px; margin: 0; line-height: 1.45; font-size: 9pt; border: none;';
        
        // Compatibility wrapper: wrap code in div.cm-content
        const cmDiv = document.createElement('div');
        cmDiv.className = 'cm-content';
        cmDiv.appendChild(newCode);
        pre.appendChild(cmDiv);

        wrapper.appendChild(pre);
        topContainer.replaceWith(wrapper);
    });
}

function addLocalButtons() {
    const messageBlocks = getAssistantMessages();
    
    messageBlocks.forEach((msgBlock) => {
        const toolbar = findMessageToolbar(msgBlock);
        if (!toolbar) return;
        
        if (!toolbar.querySelector('.custom-local-export-wrapper') && !toolbar.querySelector('.custom-export-buttons')) {
            const wrapper = document.createElement("div");
            wrapper.className = "custom-local-export-wrapper";
            wrapper.innerHTML = `
                <button class="custom-local-export-btn" data-turn-action-width="content" title="Export this response" type="button">
                    <span class="local-btn-icon">${LOCAL_EXPORT_ICON_SVG}</span>
                    <span class="local-btn-label">Export</span>
                    <span class="local-btn-chevron">${CHEVRON_DOWN_SVG}</span>
                </button>
                <div class="custom-local-export-menu">
                    <div class="custom-local-export-item export-item-docx" title="Export to DOCX">
                        <span class="anim-target" style="width:16px; height:16px; display:inline-flex; align-items:center; justify-content:center;">${DOCX_ICON_SVG}</span>
                        <span>DOCX</span>
                    </div>
                    <div class="custom-local-export-item export-item-pdf" title="Export to PDF">
                        <span class="anim-target" style="width:16px; height:16px; display:inline-flex; align-items:center; justify-content:center;">${PDF_ICON_SVG}</span>
                        <span>PDF</span>
                    </div>
                </div>
            `;
            
            const btn = wrapper.querySelector('.custom-local-export-btn');
            const menu = wrapper.querySelector('.custom-local-export-menu');
            
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                document.querySelectorAll('.custom-local-export-menu.show').forEach(m => {
                    if (m !== menu) {
                        m.classList.remove('show');
                        m.closest('.custom-local-export-wrapper')?.classList.remove('menu-open');
                    }
                });
                const isOpen = menu.classList.toggle('show');
                wrapper.classList.toggle('menu-open', isOpen);
            });
            
            const docxItem = wrapper.querySelector('.export-item-docx');
            docxItem.addEventListener('click', async (e) => {
                e.stopPropagation();
                menu.classList.remove('show');
                wrapper.classList.remove('menu-open');
                if (isExportInProgress) return;
                isExportInProgress = true; 
                activeExportBtn = wrapper.querySelector('.local-btn-icon') || docxItem.querySelector('.anim-target'); 
                activeExportFormat = 'docx';
                
                try {
                    const finalHtml = await getRichMessageContentAsync(msgBlock);
                    let firstHeader = msgBlock.querySelector('h1, h2, h3, p')?.innerText?.trim() || '';
                    if (firstHeader) firstHeader = firstHeader.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 35);
                    let customFilename = firstHeader || (document.title ? document.title.replace(' - ChatGPT', '').trim() : 'ChatGPT_Response'); 
                    sendToBackground(finalHtml, 'docx', customFilename);
                } catch (err) {
                    console.error("Local DOCX export failed:", err);
                    isExportInProgress = false;
                }
            });
            
            const pdfItem = wrapper.querySelector('.export-item-pdf');
            pdfItem.addEventListener('click', async (e) => {
                e.stopPropagation();
                menu.classList.remove('show');
                wrapper.classList.remove('menu-open');
                if (isExportInProgress) return;
                isExportInProgress = true; 
                activeExportBtn = wrapper.querySelector('.local-btn-icon') || pdfItem.querySelector('.anim-target'); 
                activeExportFormat = 'pdf';

                try {
                    const finalHtml = await getRichMessageContentAsync(msgBlock);
                    let firstHeader = msgBlock.querySelector('h1, h2, h3, p')?.innerText?.trim() || '';
                    if (firstHeader) firstHeader = firstHeader.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 35);
                    let customFilename = firstHeader || (document.title ? document.title.replace(' - ChatGPT', '').trim() : 'ChatGPT_Response'); 
                    sendToBackground(finalHtml, 'pdf', customFilename);
                } catch (err) {
                    console.error("Local PDF export failed:", err);
                    isExportInProgress = false;
                }
            });

            toolbar.appendChild(wrapper);
        }
    });
}

function removeUpgradePromo() {
    const buttons = document.querySelectorAll('button');
    buttons.forEach(btn => {
        if (btn.innerText && btn.innerText.includes("Free offer")) {
            const container = btn.closest('.rounded-full') || btn.closest('.block.lg\\:hidden');
            if (container) container.remove();
        }
    });
}

function showShortcutTip() {
    if (!globalSettings.showTooltip) return;

    const isDark = document.documentElement.classList.contains('dark') || document.documentElement.classList.contains('ex-theme-dark');
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const bg = isDark ? '#2D2D2F' : '#F7F7F8'; 
    const text = isDark ? '#ECECF1' : '#333333';
    const border = isDark ? '#565869' : '#D1D5DB';
    const modKey = isMac ? "Opt" : "Alt"; 
    
    const shortcutDocx = globalSettings.shortcuts.docx || 'KeyW';
    const kDocx = shortcutDocx.replace('Key', '').replace('Digit', '');
    const kPdf = globalSettings.shortcuts.pdf.replace('Key', '').replace('Digit', '');
    const kSel = globalSettings.shortcuts.select.replace('Key', '').replace('Digit', '');

    const KEYBOARD_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 8px; opacity: 0.8;"><rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect><line x1="6" y1="8" x2="6" y2="8"></line><line x1="10" y1="8" x2="10" y2="8"></line><line x1="14" y1="8" x2="14" y2="8"></line><line x1="18" y1="8" x2="18" y2="12"></line><line x1="6" y1="12" x2="6" y2="12"></line><line x1="10" y1="12" x2="10" y2="12"></line><line x1="14" y1="12" x2="14" y2="12"></line><line x1="18" y1="12" x2="18" y2="12"></line><line x1="6" y1="16" x2="18" y2="16"></line></svg>`;

    const tip = document.createElement('div');
    tip.id = 'export-shortcut-tip';
    tip.innerHTML = `<div style="display: flex; align-items: center;">${KEYBOARD_ICON}<span style="font-weight: 500; margin-right: 6px;">Quick Export:</span><span style="opacity: 0.9;"><b>${modKey}+${kDocx}</b> (DOCX) • <b>${modKey}+${kPdf}</b> (PDF) • <b>${modKey}+${kSel}</b> (Select)</span></div>`;
    tip.style.cssText = `position: fixed; top: 75px; left: 50%; transform: translateX(-50%) translateY(-10px); opacity: 0; z-index: 9998; background-color: ${bg}; color: ${text}; border: 1px solid ${border}; padding: 8px 14px; border-radius: 6px; font-family: sans-serif; font-size: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); pointer-events: none; transition: 0.5s;`;
    
    document.body.appendChild(tip);
    
    setTimeout(() => { tip.style.opacity = '1'; tip.style.transform = 'translateX(-50%) translateY(0)'; }, 100);
    setTimeout(() => { tip.style.opacity = '0'; tip.style.transform = 'translateX(-50%) translateY(-10px)'; setTimeout(() => tip.remove(), 500); }, 8000);
}

document.addEventListener('keydown', (e) => {
    if (isRecordingShortcut) return;

    if (e.altKey) {
        const shortcutDocx = globalSettings.shortcuts.docx || 'KeyW';
        if (e.code === globalSettings.shortcuts.select) { 
            e.preventDefault(); 
            isSelectionMode = !isSelectionMode; 
            saveState(); 
            toggleSelectionModeUI(); 
        } 
        else if (e.code === shortcutDocx) { 
            e.preventDefault(); 
            if (!isExportInProgress) { 
                const btn = document.querySelector('.capsule-status-target') || document.querySelector('.global-btn-docx .anim-target'); 
                if(btn) { activeExportBtn = btn; activeExportFormat = 'docx'; exportFullChat('docx'); } 
            } 
        } 
        else if (e.code === globalSettings.shortcuts.pdf) { 
            e.preventDefault(); 
            if (!isExportInProgress) { 
                const btn = document.querySelector('.capsule-status-target') || document.querySelector('.global-btn-pdf .anim-target'); 
                if(btn) { activeExportBtn = btn; activeExportFormat = 'pdf'; exportFullChat('pdf'); } 
            } 
        }
    }
});

let isAppInitialized = false;
async function initApp() {
    if (isAppInitialized) return;
    if (!chrome || !chrome.storage || !chrome.storage.local) return;

    await AsyncStorage.load();
    applyTheme(globalSettings.theme || 'auto');
    initDelegatedEvents();
    addGlobalButtons();
    createSidebar();
    addCustomStyles();

    const observerTarget = document.body;
    if (!observerTarget) return;

    let lastUrl = location.href;
    window.addEventListener('popstate', () => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            scanMessagesForCheckboxes();
            addLocalButtons();
            if (isSelectionMode) {
                updateSectionVisuals();
            }
        }
    });

    const observer = new MutationObserver((mutations) => {
        let shouldScan = false;

        if (location.href !== lastUrl) {
            lastUrl = location.href;
            shouldScan = true;
        }
        
        for (const m of mutations) {
            for (const node of m.addedNodes) {
                if (node.nodeType === 1) {
                    if (node.id === 'global-export-bar' || 
                        node.id === 'export-sidebar' || 
                        node.id === 'global-settings-popup' ||
                        node.classList?.contains('custom-local-export-wrapper') || 
                        node.classList?.contains('msg-checkbox') ||
                        node.classList?.contains('section-number-badge') ||
                        node.classList?.contains('section-selected-active') ||
                        node.classList?.contains('section-hover-active') ||
                        node.classList?.contains('custom-export-buttons')) {
                        continue;
                    }
                    shouldScan = true;
                    break;
                }
            }
            if (shouldScan) break;
        }

        if (shouldScan) {
            if (window._scanTimeout) clearTimeout(window._scanTimeout);
            window._scanTimeout = setTimeout(() => {
                scanMessagesForCheckboxes();
                addLocalButtons();
                removeUpgradePromo();
                if (isSelectionMode) {
                    updateSectionVisuals();
                }
            }, 500);
        }
    });

    observer.observe(observerTarget, { childList: true, subtree: true });
    
    // Restore selection mode UI and visual highlights if active on startup
    if (isSelectionMode) {
        toggleSelectionModeUI();
    } else {
        scanMessagesForCheckboxes();
    }
    addLocalButtons();
    removeUpgradePromo();

    isAppInitialized = true;
    console.log("Chat Export Optimized: Event-Driven Mode.");
}

// Immediately inject styles and attach delegated event listeners so user interactions are never dropped
addCustomStyles();
initDelegatedEvents();

initApp();

setInterval(() => {
    if (isExportInProgress) {
        const now = Date.now();
        if (!window.lastExportStart) window.lastExportStart = now;
        if (now - window.lastExportStart > 90000) {            
            console.warn("Export timed out. Resetting lock.");
            if (activeExportBtn && activeExportFormat) {
                let originalIcon = (activeExportFormat === 'pdf') ? PDF_ICON_SVG : DOCX_ICON_SVG;
                if (activeExportBtn.classList.contains('capsule-status-target')) {
                    originalIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
                } else if (activeExportBtn.classList.contains('local-btn-icon') || activeExportBtn.classList.contains('export-child-btn') || activeExportBtn.classList.contains('dl-folder-btn')) {
                    originalIcon = LOCAL_EXPORT_ICON_SVG;
                }
                updateActiveBtnTarget(activeExportBtn, originalIcon);
            }
            isExportInProgress = false;
            activeExportBtn = null;
            activeExportFormat = null; 
            window.lastExportStart = null;
        }
    } else {
        window.lastExportStart = null;
    }
}, 1000);

let _themeDebounceTimer = null;
const themeObserver = new MutationObserver((mutations) => {
    let hasClassChange = false;
    for (const mutation of mutations) {
        if (mutation.attributeName === 'class') {
            hasClassChange = true;
            break;
        }
    }
    if (hasClassChange) {
        if (_themeDebounceTimer) clearTimeout(_themeDebounceTimer);
        _themeDebounceTimer = setTimeout(() => {
            if (globalSettings.theme && globalSettings.theme !== 'auto') {
                applyTheme(globalSettings.theme);
            }
            scanMessagesForCheckboxes();
        }, 300);
    }
});

themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
});

const STORAGE_PREFIX = "ex_msg_";

function findElementById(targetId) {
    const messages = getAssistantMessages();
    for (const msg of messages) {
        const msgId = getStableMessageId(msg);
        
        if (msgId === targetId) return msg.querySelector('.markdown, [class*="MarkdownRoot"], [data-response-body], [data-chatgpt-assistant-response]') || msg;
        
        if (targetId.startsWith(msgId + '_')) {
            const turnContainer = getAssistantMessageFromNode(msg) || msg.closest('[data-turn-key]') || msg.closest('article') || msg.closest('.agent-turn') || msg;
            const selectables = Array.from(turnContainer.querySelectorAll(SECTION_SELECTORS));
            for (const sec of selectables) {
                if (getSectionId(msgId, sec) === targetId) return sec;
            }
        }
    }
    return null;
}

function saveContentToStore(id, html) {  }
function loadContentFromStore(id) { return null; }
function removeContentFromStore(id) {  }