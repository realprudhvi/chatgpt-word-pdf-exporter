chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "export") {
        
        if (sender.tab && sender.tab.id) {
            chrome.tabs.sendMessage(sender.tab.id, { action: "status_update", step: "processing" }).catch(() => {});
        }

        const PUBLIC_URL = "https://realprudhvi-chatgpt-exporter-server.hf.space/export";
        const PRIVATE_URL = "https://realprudhvi-private-exporter-server.hf.space/export";
        const LOCAL_URL = "http://127.0.0.1:5000/export";
        const HF_TOKEN = ""; 

        async function executeExport() {
            let serverUrl = PUBLIC_URL;
            
            // Check if local exporter server is available (e.g. port 5000 or 7860)
            const localPorts = [5000, 7860];
            for (const port of localPorts) {
                try {
                    const controller = new AbortController();
                    const tid = setTimeout(() => controller.abort(), 350);
                    const check = await fetch(`http://127.0.0.1:${port}/`, { method: 'GET', signal: controller.signal });
                    clearTimeout(tid);
                    if (check.ok) {
                        serverUrl = `http://127.0.0.1:${port}/export`;
                        console.log(`Using local exporter server at 127.0.0.1:${port}`);
                        break;
                    }
                } catch (_) {
                    // Try next local port
                }
            }

            const headers = { 'Content-Type': 'application/json' };
            if (HF_TOKEN && serverUrl === PRIVATE_URL) headers['Authorization'] = `Bearer ${HF_TOKEN}`;

            const payload = {
                html: request.html,
                filename: request.filename,
                removeEmojis: request.removeEmojis,
                parse_latex_table: request.parse_latex_table,
                ignoreUserPrompts: request.ignoreUserPrompts
            };
            // Only send format if explicitly 'pdf'.
            // For DOCX, omitting format causes the remote Hugging Face server (defaulting to 'word')
            // and the local server (defaulting to 'docx') to both reliably execute their DOCX pipelines.
            if (request.format === 'pdf') {
                payload.format = 'pdf';
            }

            let response;
            try {
                response = await fetch(serverUrl, {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify(payload)
                });
            } catch (netErr) {
                // If primary public server failed and was used, attempt fallback to private server
                if (serverUrl === PUBLIC_URL) {
                    console.warn("Primary public server fetch failed, attempting fallback to private server:", netErr);
                    serverUrl = PRIVATE_URL;
                    const fallbackHeaders = { 'Content-Type': 'application/json' };
                    if (HF_TOKEN) fallbackHeaders['Authorization'] = `Bearer ${HF_TOKEN}`;
                    response = await fetch(serverUrl, {
                        method: 'POST',
                        headers: fallbackHeaders,
                        body: JSON.stringify(payload)
                    });
                } else {
                    throw netErr;
                }
            }

            if (!response.ok) {
                const errDetail = await response.text().catch(() => "");
                throw new Error(`Server error: ${response.status} ${errDetail}`.trim());
            }
            const originalBlob = await response.blob();

            const isDocx = (request.format !== 'pdf');
            const finalBlob = isDocx
                ? new Blob([originalBlob], {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
                : new Blob([originalBlob], {type: 'application/pdf'});

            // Properly await FileReader inside Promise to prevent service worker premature termination
            const base64data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = () => reject(new Error("Failed to read converted file as Data URL"));
                reader.readAsDataURL(finalBlob);
            });

            const now = new Date();
            const timeStr = now.toISOString().slice(0,19).replace(/:/g,"-").replace("T", "_");
            const ext = isDocx ? 'docx' : 'pdf';
            let finalFilename = `ChatGPT_Exporter_${timeStr}.${ext}`;
            if (request.filename) {
                const safeName = request.filename.replace(/[^a-z0-9_\-\s]/gi, '_').trim();
                if (safeName) {
                    finalFilename = `${safeName}.${ext}`;
                }
            }

            // Await downloads API with explicit runtime.lastError checking
            await new Promise((resolve, reject) => {
                chrome.downloads.download({
                    url: base64data,
                    filename: finalFilename,
                    saveAs: true,
                    conflictAction: 'overwrite'
                }, (downloadId) => {
                    if (chrome.runtime.lastError) {
                        return reject(new Error(chrome.runtime.lastError.message));
                    }
                    if (downloadId === undefined) {
                        return reject(new Error("Download failed to initiate"));
                    }
                    resolve(downloadId);
                });
            });

            if (sender.tab && sender.tab.id) {
                chrome.tabs.sendMessage(sender.tab.id, { action: "status_update", step: "success" }).catch(() => {});
            }
        }

        executeExport()
            .then(() => {
                sendResponse({ success: true });
            })
            .catch(error => {
                console.error("Export failed:", error);
                if (sender.tab && sender.tab.id) {
                    chrome.tabs.sendMessage(sender.tab.id, { action: "status_update", step: "error", message: error.message }).catch(() => {});
                }
                sendResponse({ success: false, error: error.message });
            });

        return true; // Keep message channel open for async sendResponse
    }
});
