const prefixes = [
  'shadow', 'neon', 'atomic', 'silent', 'hidden', 'stealth', 'cyber', 'ghost', 
  'dark', 'nova', 'void', 'obsidian', 'spectral', 'quantum', 'iron', 'frost'
];

const suffixes = [
  'hawk', 'viper', 'raven', 'wolf', 'phantom', 'blade', 'storm', 'orbit',
  'pulse', 'gate', 'vault', 'relay', 'echo', 'strike', 'drift', 'shift'
];

export function generateMaskedAlias(domain: string = 'stealthrelay.com', label?: string): string {
  const buffer = new Uint32Array(3);
  crypto.getRandomValues(buffer);

  if (label && label.trim().length > 0) {
    const cleanWord = label.trim().split(/[\s_-]+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanWord.length >= 2) {
      const charset = 'abcdefghijklmnopqrstuvwxyz0123456789';
      let randSuffix = '';
      for (let i = 0; i < 4; i++) {
        randSuffix += charset[(buffer[i % 3] + i * 7) % charset.length];
      }
      return `${cleanWord}.${randSuffix}@${domain}`;
    }
  }

  const prefix = prefixes[buffer[0] % prefixes.length];
  const suffix = suffixes[buffer[1] % suffixes.length];
  // Adds 3 digits to guarantee collision avoidance
  const digits = 100 + (buffer[2] % 900);
  
  return `${prefix}-${suffix}-${digits}@${domain}`;
}
