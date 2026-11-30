import './style.css';
import { isZip } from './core';
import { OPENAI_ORIGIN } from './openai';

const form = document.getElementById('settingsForm')!;
const zip = document.getElementById('zip') as HTMLInputElement;
const key = document.getElementById('openaiKey') as HTMLInputElement;
const enable = document.getElementById('enable') as HTMLButtonElement;
const message = document.getElementById('message')!;
const origins = [OPENAI_ORIGIN];
const ready = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

async function init() {
  await ready;
  const { settings, openAIKey, aiUsage } = await chrome.storage.local.get(['settings','openAIKey','aiUsage']) as {
    settings?: {zip?: string};
    openAIKey?: string;
    aiUsage?: {day: string; calls: number; estimatedUSD: number};
  };
  zip.value = settings?.zip ?? '';
  key.placeholder = openAIKey ? 'Key saved. Enter a new key to replace it.' : 'Enter an OpenAI API key';
  key.required = !openAIKey;
  enable.hidden = await chrome.permissions.contains({ origins });
  if (aiUsage?.day === new Date().toISOString().slice(0,10)) {
    document.getElementById('usage')!.textContent =
      aiUsage.calls + ' AI requests today · ~$' + aiUsage.estimatedUSD.toFixed(3) + ' estimated usage';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void (async () => {
    await ready;
    const value = key.value.trim();
    const { settings, openAIKey } = await chrome.storage.local.get(['settings','openAIKey']);
    if (!isZip(zip.value) || (value ? !/^sk-[A-Za-z0-9_-]+$/.test(value) : !openAIKey)) {
      message.textContent = 'Enter a five-digit ZIP and a valid OpenAI key.';
      return;
    }
    // Keep the original storage shape so existing ZIP and key settings survive an update.
    await chrome.storage.local.set({
      settings: { ...(settings as object | undefined), zip: zip.value },
      ...(value ? { openAIKey: value } : {}),
    });
    await chrome.storage.session.remove('comparisons-v2');
    key.value = '';
    await init();
    message.textContent = enable.hidden ? 'Saved.' : 'Saved. Enable OpenAI access to start comparing.';
  })().catch(() => { message.textContent = 'Could not save settings.'; });
});

enable.addEventListener('click', () => {
  void chrome.permissions.request({ origins }).then(granted => {
    enable.hidden = granted;
    message.textContent = granted ? 'OpenAI access enabled.' : 'OpenAI access is needed to compare offers.';
  }).catch(() => { message.textContent = 'Could not enable OpenAI access.'; });
});

void init().catch(() => { message.textContent = 'Could not load settings.'; });
