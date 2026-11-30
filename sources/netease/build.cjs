'use strict';

const fs = require('node:fs');
const path = require('node:path');

// 为兼容基底接入罗马音解析，并公开分页所需的请求实现和映射。
const exposeLegacy = {
    name: 'expose-legacy-netease-artist-songs',
    setup(build) {
        build.onLoad({ filter: /[/\\]legacy\.cjs$/ }, async (args) => {
            const source = await fs.promises.readFile(args.path, 'utf8');
            const contents = source.replace(
                /(?<!__rhineTmpdir \|\| )require\(["'](?:node:)?os["']\)\.tmpdir\(\)/g,
                '(globalThis.__rhineTmpdir || require("os").tmpdir())',
            );
            const lyricsExport = 'module2.exports = { parseLrc, parseWordLyrics, normalizeLyrics };';
            if (!contents.includes(lyricsExport)) {
                throw new Error('网易云兼容基底缺少歌词解析入口');
            }
            const withRomanization = contents.replace(
                lyricsExport,
                `module2.exports = {
    parseLrc,
    parseWordLyrics,
    normalizeLyrics: require('./romanization.cjs').withRomanization(normalizeLyrics, {
        parseLrc, parseWordLyrics, parseTags
    })
};`,
            );
            const exports = '\nmodule.exports = { ...module.exports, __rhine: {' +
                ' request: (...args) => require_request()(...args), songItem: parse } };\n';
            return { contents: withRomanization + exports, loader: 'js', resolveDir: path.dirname(args.path) };
        });
        build.onResolve({ filter: /^@neteasecloudmusicapienhanced\/api\/module\/artist_songs\.js$/ }, () => {
            const root = process.env.RHINE_PANEL_ROOT || process.cwd();
            return { path: require.resolve('@neteasecloudmusicapienhanced/api/module/artist_songs.js', {
                paths: [path.join(root, 'MusicBridge')],
            }) };
        });
    },
};

module.exports = { plugins: [exposeLegacy] };
