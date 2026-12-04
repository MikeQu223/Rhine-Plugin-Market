'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const manifest = require('../plugins/netease/manifest.json');
const { create } = require('../plugins/netease/plugin.cjs');

async function resolveMv(bitrates, preferred, playable, videoID = '42') {
    const requested = [];
    const routes = [];
    const plugin = create({
        manifest,
        cookies: () => ({}),
        acceptCookies() {},
        secretState: () => ({}),
        env: () => ({}),
    }, {
        transport: {
            configure() {},
            async dispatch({ route, params }) {
                routes.push(route);
                if (route === '/song/detail') {
                    return { body: { code: 200, songs: [{ id: Number(params.ids), mv: 42 }] }, cookies: [] };
                }
                let data = { name: 'MV', brs: bitrates };
                if (route !== '/mv/detail') {
                    assert.equal(route, '/mv/url');
                    requested.push(params.r);
                    data = playable.includes(params.r)
                        ? { r: params.r, url: 'https://videos.example.test/mv.mp4' }
                        : {};
                }
                return { body: { code: 200, data }, cookies: [] };
            },
        },
    });
    const request = { id: '12', videoID, title: '歌曲' };
    if (preferred !== undefined) {
        request.videoResolution = preferred;
    }
    return { result: await plugin.dispatchNative('mv', [request]), requested, routes };
}

test('自动清晰度沿用最高可播放级别，并公布排序去重的清晰度', async () => {
    const { result, requested, routes } = await resolveMv(
        [{ br: '720' }, null, { br: 1080 }, { br: 480 }, { br: 720 }, { br: 2160 }],
        undefined,
        [720],
        '',
    );
    assert.deepEqual(routes, ['/song/detail', '/mv/detail', '/mv/url', '/mv/url']);
    assert.deepEqual(requested, [1080, 720]);
    assert.deepEqual(result.availableResolutions, [1080, 720, 480]);
    assert.equal(result.resolution, 720);
    assert.equal(result.id, '42');
});

test('手动优先选不超过指定清晰度的最高档，可继续降级', async () => {
    const bitrates = { 1080: 1, 720: 1, 480: 1 };
    const { result, requested } = await resolveMv(bitrates, 720, [480, 1080]);
    assert.deepEqual(requested, [720, 480]);
    assert.deepEqual(result.availableResolutions, [1080, 720, 480]);
    assert.equal(result.resolution, 480);
    const belowLowest = await resolveMv(bitrates, 240, [480]);
    assert.deepEqual(belowLowest.requested, [480]);
});

test('未公布清晰度时保留原有探测，探测档位不显示为可选清晰度', async () => {
    const { result, requested } = await resolveMv(undefined, 0, [480]);
    assert.deepEqual(requested, [1080, 720, 480]);
    assert.deepEqual(result.availableResolutions, []);
    assert.equal(result.resolution, 480);
});
