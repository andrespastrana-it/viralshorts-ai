const fs = require('fs');
const path = 'c:/Users/andre/Desktop/viralshorts.ai/App.tsx';
const content = fs.readFileSync(path, 'utf8');
const lines = content.split(/\r?\n/);

// Note: Replace lines by index (0-based) based on 1-based line numbers known: 61, 64, 1897, 1984, 2015
// 61 -> 60
if (lines[60].includes('Anime')) {
    lines[60] = "  { id: 'Anime', label: '🍣 Anime' },";
}
// 64 -> 63
if (lines[63].includes('Analog Film')) {
    lines[63] = "  { id: 'Analog Film', label: '🎞️ Vintage Film' },";
}
// 1897 -> 1896
if (lines[1896].includes('Back')) {
    lines[1896] = "                  ← Back";
}
// 1984 -> 1983
if (lines[1983].includes('Voiceover')) {
    lines[1983] = '                        <span className="text-xl">🎙️</span> Voiceover';
}
// 2015 -> 2014
if (lines[2014].includes('Extend Video')) {
    lines[2014] = '                      <span className="text-xl">🎞️</span> Extend Video';
}

fs.writeFileSync(path, lines.join('\n'));
console.log('Fixed encoding issues.');
