'use client';
import { useState } from 'react';

export default function CopyCaption({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* le texte reste sélectionnable à la main */ }
  }

  return (
    <div>
      <p style={{ whiteSpace: 'pre-wrap', background: '#1a0030', borderRadius: '10px', padding: '12px', margin: '0 0 10px 0', color: '#ddd', fontSize: '14px', lineHeight: 1.6, userSelect: 'all' }}>{text}</p>
      <button onClick={copy} style={{ background: 'transparent', color: '#fff', border: '1px solid #9B59B6', borderRadius: '20px', padding: '8px 16px', cursor: 'pointer', fontSize: '14px' }}>
        {copied ? '✓ Copié' : '📋 Copier le texte'}
      </button>
    </div>
  );
}
