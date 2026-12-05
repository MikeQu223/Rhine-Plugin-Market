'use strict';

const assert = require('node:assert/strict');
const { setImmediate } = require('node:timers/promises');
const test = require('node:test');
const { dispatch, request } = require('../sources/netease/system-proxy.cjs');

const route = '/song/url/v1';
const endpoints = [
    'https://interface.music.163.com/api/bsr/sk/get',
    'https://interface3.music.163.com/xeapi/song/enhance/player/url/v1',
];

test('concurrent Windows playback requests resolve each endpoint in their own host context', async () => {
    await Promise.all(['http://127.0.0.1:8123', 'socks5h://127.0.0.1:1080'].map(async (address) => {
        const observed = [];
        const host = {
            async resolveSystemProxy(url) {
                await setImmediate();
                observed.push(url);
                return url === endpoints[0] ? '' : address;
            },
        };
        await dispatch('win32', host, route, async () => {
            for (const url of endpoints) {
                const config = { url, method: 'POST', data: 'fixture-body', headers: { Cookie: 'fixture=1' }, proxy: false };
                let disposed = false;
                const agent = { destroy() { disposed = true; } };
                const result = await request((options) => {
                    if (url === endpoints[0]) {
                        assert.equal(options, config);
                    } else {
                        assert.deepEqual(options, { ...config, httpsAgent: agent, proxy: false });
                    }
                    return 42;
                }, config, (proxy) => {
                    assert.equal(proxy.origin === 'null' ? proxy.href : proxy.origin, address);
                    return agent;
                });
                assert.equal(result, 42);
                assert.equal(disposed, url === endpoints[1]);
                assert.equal(config.httpsAgent, undefined);
            }
        });
        assert.deepEqual(observed, endpoints);
    }));
});

test('an older host, other platforms, and other routes keep their transport', async () => {
    const resolver = { resolveSystemProxy: () => assert.fail('Unexpected resolution') };
    const config = { url: endpoints[1] };
    for (const [platform, host, path] of [
        ['win32', {}, route], ['linux', resolver, route], ['darwin', resolver, route],
        ['win32', resolver, '/song/detail'],
    ]) {
        await dispatch(platform, host, path, () => request((received) => assert.equal(received, config),
            config, () => assert.fail('Unexpected proxy agent')));
    }
});

test('a failed upstream request releases its proxy tunnel', async () => {
    let disposed = false;
    await assert.rejects(dispatch('win32', { resolveSystemProxy: async () => 'http://127.0.0.1:3128' }, route,
        () => request(async () => { throw new Error('fixture failure'); }, { url: endpoints[1] },
            () => ({ destroy() { disposed = true; } }))), /fixture failure/);
    assert.equal(disposed, true);
});
