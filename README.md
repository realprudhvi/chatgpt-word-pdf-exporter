# Document Suite — ChatGPT to Word (.docx) & PDF Exporter with Lossless LaTeX & Tables

<p align="center">
  <img src="Document_Suite_for_ChatGPT/logo.png" width="380" height="380" alt="Document Suite for ChatGPT Logo">
</p>

<p align="center">
  <strong>The open-source Chrome extension to export ChatGPT conversations into publication-ready Microsoft Word (.docx) and PDF documents with 100% mathematical and structural fidelity.</strong>
</p>

<p align="center">
  <a href="https://github.com/realprudhvi/Documentation_Suite_For_ChatGPT/stargazers"><img src="https://img.shields.io/github/stars/realprudhvi/Documentation_Suite_For_ChatGPT?style=flat-square&color=yellow" alt="GitHub Stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT%20%2F%20Apache--2.0-blue.svg?style=flat-square" alt="License"></a>
  <a href="Document_Suite_for_ChatGPT/manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-brightgreen.svg?style=flat-square" alt="Manifest V3"></a>
  <a href="https://huggingface.co/spaces/realprudhvi/chatgpt-exporter-server"><img src="https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-Server%20Backend-orange?style=flat-square" alt="Hugging Face Server"></a>
</p>

---

## 🚀 Overview: Why Document Suite?

Tired of copying and pasting from ChatGPT only to end up with broken LaTeX math equations, distorted tables, and missing borders in Microsoft Word or PDF?

**Document Suite for ChatGPT** is a powerful, free, and open-source **ChatGPT exporter Chrome extension** specifically built to solve the formatting breakdowns of standard ChatGPT exports. While ChatGPT renders KaTeX equations and multi-column layouts on-screen, default browser printing and basic exporters strip critical LaTeX rules (such as `\hline`, `\cline`, and matrix brackets) and corrupt table formatting.

With Document Suite, you can organize, curate, reorder, and export single answers, custom selections, or entire ChatGPT threads into beautifully formatted **Microsoft Word (`.docx`)** and **print-ready PDF** documents.

---

## ⚖️ Why Document Suite vs. Standard ChatGPT Exporters

| Feature | Standard Exporters / Browser Print | Document Suite for ChatGPT |
| :--- | :---: | :---: |
| **LaTeX & Math Equations** | ❌ Stripped or raw text | ✅ **Native Word OMML & Lossless KaTeX** |
| **Matrix Brackets `[ ]` & Norms** | ❌ Faint gray or broken | ✅ **Solid crisp vector rendering** |
| **Table Formatting & Borders** | ❌ Missing borders / collapsed rows | ✅ **Full border grid & alignment preservation** |
| **Output Formats** | Plain Markdown / TXT | ✅ **Microsoft Word (`.docx`) & Lossless PDF** |
| **Selective Block Export** | ❌ All or nothing | ✅ **Granular section-by-section selection** |
| **Conversation Organization** | ❌ Linear thread only | ✅ **Hierarchical Lists, Folders & Drag-and-Drop** |
| **Multi-Turn Ordering (X.Y)** | ❌ Chronological only | ✅ **Strict logic-based sequencing** |
| **Self-Hosted Conversion Backend** | ❌ Closed third-party servers | ✅ **1-Click Free Private Hugging Face Space** |
| **Privacy & Local Storage** | ⚠️ Often stores chat data | ✅ **100% Encrypted Local Storage (Stateless Server)** |

---

## 📄 1. Export Capabilities: ChatGPT to Word & PDF

Stop relying on manual copy-pasting or screenshotting formulas. The suite offers flexible, one-click export options directly inside the ChatGPT interface.

* **Export Individual Responses:** Easily save a single specific response (including code blocks, tables, and math) to Word (.docx) or PDF without exporting the rest of the conversation.
* **Export Entire Chat:** Convert your full conversation history into a polished, multi-page technical document with a single click.
* **Custom Selection Export:** Bundle chosen sections across different responses and export them into a unified report.

<p align="center">
  <img src="images/1-export-options.png" alt="ChatGPT Export Options Sidebar">
</p>

---

## 📁 2. Organization: Lists, Folders & Drag-and-Drop Reordering

Manage complex technical research and brainstorming across multiple chats using a built-in hierarchical file system.

* **Lists:** High-level containers (Topics or Projects) that organize related research folders.
* **Folders:** Store an ordered sequence of ChatGPT responses or extracted technical sections.
* **Active Folder:** The currently selected folder is highlighted with an active border. Any content you select in the chat is automatically added to this **Active Folder**.

<p align="center">
  <img src="images/2-organize-lists-folders.png" alt="Active Folder UI and Hierarchical Organization">
</p>

### Drag-and-Drop Reordering
Effortlessly reorganize your document before export:
* **Reorder Sections:** Drag specific responses up or down within a folder to customize their sequence.
* **Move Between Folders:** Drag a response from one folder and drop it into another to restructure your document instantly.
* **Folder Actions:** Expand/collapse views, swap items, or rename folders with quick-action controls.

---

## ✂️ 3. Advanced Selection Mode: Cut Conversational Fillers

Gain granular control over what you export. Most ChatGPT responses contain conversational fluff (*"Sure! Here is the code you requested..."* or *"I hope this helps!"*).

With **Select Sections** enabled in Preferences, you curate only the valuable technical content:

<p align="center">
  <img src="images/3-section-selection.png" alt="Section Selection Mode in ChatGPT">
</p>

### Interaction Guide:
1. **Double-Click (Select All):** Double-clicking a response frame selects **all** sections within that message.
2. **Single-Click (Select/Unselect Specifics):**
   * Hover over any specific element (Table, Code block, LaTeX formula, or Paragraph).
   * **Click once** to select it individually.
   * **Unselect:** If an entire response is selected, **single-click** unwanted conversational fillers to exclude them from the export while keeping the rest.

---

## 🔢 4. Smart Numbering System (X.Y Hierarchy)

To ensure your document flows logically—even when you select items out of chronological order—the suite implements an automatic numbering system:

> **Format: X.Y**

* **X (Folder ID):** The specific folder the content belongs to.
* **Y (Section ID):** The sequence of the section within that folder.

**Logic:** A section labeled **1.7** will always be placed before **2.3** in the final generated document, guaranteeing clean, textbook-style structure.

---

## 📐 5. Lossless LaTeX Math, Matrices & Clean Table Borders

Understanding how formats handle mathematical notation and complex structures is crucial:

* **Microsoft Word (.docx):** Document Suite reconstructs raw KaTeX DOM elements into **native Word OMML equations**, ensuring mathematical symbols, fractions, superscripts, subscripts, and square roots remain fully editable within Microsoft Word.
* **Vector PDF:** Document Suite utilizes a dedicated server rendering pipeline that preserves all LaTeX formatting, tall matrix brackets `[ ]`, KaTeX fonts, and full table border rules (`\hline`, `\cline`) exactly as they appear on screen.

<p align="center">
  <img src="images/5-comparision.png" alt="Comparison between standard export and Document Suite lossless export">
</p>

---

## 👁️ 6. Visual Preview Mode

Verify your document structure, sequence, and formatting before downloading:

* **In-Tab Visual Preview:** See an exact rendering of how your tables, code blocks, and math formulas are ordered.
* **New Tab Full View:** Open the preview in a standalone window to proofread the full document layout before exporting.

<p align="center">
  <img src="images/6-preview-mode.png" alt="Document Suite Live Preview Mode">
</p>

---

## 🔒 7. Privacy-First Architecture & Stateless Backend

* **Encrypted Local Storage:** All Lists, Folders, and selections are stored strictly inside your browser's local storage.
* **Stateless Conversion Server:** The backend server is used exclusively for converting the DOM into `.docx` and `.pdf`. It **never stores, logs, or tracks** your files; documents are purged immediately after transmission.
* **Persistent Work:** Your folder structure and active selections are preserved automatically between browser sessions.

<p align="center">
  <img src="images/architecture_diagram.svg" width="800" alt="System Architecture Diagram showing local storage and stateless server flow">
</p>

---

## 🛠️ 8. Installation Guide (Chrome, Brave, Edge)

Install Document Suite for ChatGPT in less than 60 seconds:

1. **Download or Clone:**
   ```bash
   git clone https://github.com/realprudhvi/Documentation_Suite_For_ChatGPT.git
   ```
   *(Or click **Code → Download ZIP** and extract it).*
2. **Open Extensions Page:**
   Navigate to `chrome://extensions/` in your browser.
3. **Enable Developer Mode:**
   Toggle on the **Developer mode** switch in the top-right corner.
4. **Load the Extension:**
   Click **Load unpacked** and select the `Document_Suite_for_ChatGPT` folder from the cloned repository.
5. **Open ChatGPT:**
   Refresh [chatgpt.com](https://chatgpt.com) and start exporting!

📄 [**Open Detailed Installation Guide (PDF)**](installation-guide.pdf)

---

## ☁️ 9. Free Private Server Setup (Hugging Face Spaces)

By default, the extension connects to our public conversion server. For maximum speed, zero queuing, and complete privacy, deploy your own dedicated server on **Hugging Face Spaces** for free:

[![Hugging Face Space](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-Server%20Source-yellow?style=for-the-badge)](https://huggingface.co/spaces/realprudhvi/chatgpt-exporter-server)

1. Open the [Official Server Space](https://huggingface.co/spaces/realprudhvi/chatgpt-exporter-server).
2. Click the three dots (⋮) in the top-right corner and select **"Duplicate this Space"**.
3. Set your Space visibility to **Public** (or **Private** with an access token).
4. Paste your Space URL into the extension's configuration.

📂 [**Open Private Server Guide (PDF)**](private-server-guide.pdf)

---

## 🏷️ Keywords & Topics

ChatGPT to Word, ChatGPT to PDF, export ChatGPT conversation, ChatGPT exporter Chrome extension, save ChatGPT as DOCX, convert ChatGPT to PDF, ChatGPT LaTeX export, KaTeX to Word OMML, ChatGPT table export with borders, ChatGPT math equation export, ChatGPT conversation backup, open-source ChatGPT tools.

---

## 📜 License & Acknowledgements

* **License:** Licensed under the **Apache License, Version 2.0** or the **MIT License**, at your option. See [LICENSE](LICENSE) for details.
* **Icons:** Custom-designed with assets from [Google Fonts Icons](https://fonts.google.com/icons).
