document.getElementById("options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

document.getElementById("reroll").addEventListener("click", async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length) {
    chrome.runtime.sendMessage({ type: "reroll", tabId: tabs[0].id });
  }
  window.close();
});
