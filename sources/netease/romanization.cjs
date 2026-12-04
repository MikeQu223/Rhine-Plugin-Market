'use strict';

function validTiming({ startMs, endMs }) {
    return (
        Number.isSafeInteger(startMs) &&
        startMs >= 0 &&
        (endMs === null || (Number.isSafeInteger(endMs) && endMs >= startMs))
    );
}

function readTrack(content, parse, parseTags) {
    if (typeof content !== 'string' || !content) {
        return undefined;
    }
    const lines = parse(content)
        .filter((line) => line.text && validTiming(line) && line.words.every(validTiming))
        .map(({ startMs, endMs, text, words }) => ({ startMs, endMs, text, words }));
    if (lines.length === 0) {
        return undefined;
    }
    const offset = Number(parseTags(content).offset || 0);
    return {
        offsetMs: Number.isFinite(offset) && Math.abs(offset) <= 10000 ? offset : 0,
        lines,
    };
}

/** 保留各自的时间轴，罗马音分段不一定与原文的逐字分段对应。 */
function withRomanization(normalizeLyrics, { parseLrc, parseWordLyrics, parseTags }) {
    return function normalize(provider, body, metadata) {
        const result = normalizeLyrics(provider, body, metadata);
        if (provider !== 'netease' || !result.document) {
            return result;
        }
        const raw = body.response || body;
        const line = readTrack(raw.romalrc?.lyric, parseLrc, parseTags);
        const word = readTrack(
            raw.yromalrc?.lyric,
            (content) => parseWordLyrics(content, 'yrc'),
            parseTags,
        );
        if (line || word) {
            result.document.romanization = {
                ...(line && { line }),
                ...(word && { word }),
            };
        }
        return result;
    };
}

module.exports = { withRomanization };
