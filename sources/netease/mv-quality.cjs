'use strict';

const mediaId = /^[1-9][0-9]{0,19}$/;

/** 只公布详情返回的清晰度，缺失时沿用原有的播放探测顺序。 */
function selectVideoResolutions(bitrates, preferred) {
    const reported = Array.isArray(bitrates)
        ? bitrates.map((entry) => Number(entry?.br ?? entry))
        : Object.keys(bitrates || {}).map(Number);
    const availableResolutions = [...new Set(reported.filter((value) =>
        Number.isSafeInteger(value) && value > 0 && value <= 1080,
    ))].sort((left, right) => right - left);
    const candidates = availableResolutions.length ? availableResolutions : [1080, 720, 480];
    if (!Number.isSafeInteger(preferred) || preferred <= 0) {
        return { availableResolutions, resolutions: candidates };
    }
    const withinPreference = candidates.filter((resolution) => resolution <= preferred);
    return {
        availableResolutions,
        resolutions: withinPreference.length ? withinPreference : candidates.slice(-1),
    };
}

/** 使用兼容基底的请求、会话检查与 Cookie 处理，按指定清晰度解析已关联或手选的视频。 */
async function resolveMv(track, valid = () => true) {
    const songId = String(track?.id ?? '');
    if (!mediaId.test(songId)) {
        throw new Error('歌曲标识无效');
    }
    let id = String(track.videoID ?? '');
    if (id && !mediaId.test(id)) {
        throw new Error('视频标识无效');
    }
    if (!id) {
        const songs = await this.request('/song/detail', { ids: songId }, [200], valid);
        const song = (songs.songs || []).find((entry) => String(entry.id) === songId);
        if (!song) {
            throw new Error('未找到当前歌曲');
        }
        id = String(song.mv ?? song.mvid ?? '');
        if (!mediaId.test(id)) {
            return null;
        }
    }

    const detail = await this.request('/mv/detail', { mvid: id }, [200], valid);
    const data = detail.data || {};
    const { availableResolutions, resolutions } = selectVideoResolutions(data.brs, track.videoResolution);
    for (const resolution of resolutions) {
        const reply = await this.request('/mv/url', { id, r: resolution }, [200], valid);
        const source = reply.data || {};
        if (!source.url) {
            continue;
        }
        const url = new URL(source.url);
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
            throw new Error('MV 播放地址无效');
        }
        return {
            id,
            title: String(data.name || track.title || ''),
            cover: String(data.cover || ''),
            duration: Number(data.duration) || 0,
            resolution: Number(source.r) || resolution,
            availableResolutions,
            url: url.href,
        };
    }
    throw new Error('关联 MV 暂无可用视频，请登录后重试');
}

module.exports = { resolveMv };
