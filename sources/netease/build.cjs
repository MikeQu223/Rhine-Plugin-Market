'use strict';

const fs = require('node:fs');
const path = require('node:path');

// 保留兼容基底与上游请求，接入歌手分页和 MV 清晰度选择。
const exposeLegacy = {
    name: 'expose-legacy-netease-artist-songs',
    setup(build) {
        build.onLoad({ filter: /[/\\]legacy\.cjs$/ }, async (args) => {
            const source = await fs.promises.readFile(args.path, 'utf8');
            const contents = source.replace(
                /(?<!__rhineTmpdir \|\| )require\(["'](?:node:)?os["']\)\.tmpdir\(\)/g,
                '(globalThis.__rhineTmpdir || require("os").tmpdir())',
            );
            const exports = '\nmodule.exports = { ...module.exports, __rhine: {' +
                ' Api: API, request: (...args) => require_request()(...args), songItem: parse } };\n';
            return { contents: contents + exports, loader: 'js', resolveDir: path.dirname(args.path) };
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
