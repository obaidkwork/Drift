'use strict';
const status = document.querySelector('#status');
const buttons = [...document.querySelectorAll('button')];
async function openMode(mode) {
  buttons.forEach(b => b.disabled = true);
  status.textContent = 'Opening controls on this tab…';
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (!tab?.id || !/^https?:/.test(tab.url || '')) throw new Error('Open a webpage containing a video first.');
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['core.js','content.js']});
    await chrome.scripting.executeScript({target:{tabId:tab.id},func:(m) => globalThis.__drift.open(m),args:[mode]});
    window.close();
  } catch(err) {
    status.textContent = err?.message?.includes('Open a webpage') ? err.message : 'Could not access this page. Open a normal video webpage and try again.';
    buttons.forEach(b => b.disabled = false);
  }
}
document.querySelector('#video').addEventListener('click', () => openMode('video'));
document.querySelector('#feed').addEventListener('click', () => openMode('feed'));
