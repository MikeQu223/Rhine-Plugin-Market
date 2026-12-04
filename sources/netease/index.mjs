import legacy from './legacy.cjs';
import artistSongs from '@neteasecloudmusicapienhanced/api/module/artist_songs.js';
import { wrapCreate } from './artist-songs.cjs';
import { resolveMv } from './mv-quality.cjs';

legacy.__rhine.Api.prototype.mv = resolveMv;

export const create = wrapCreate(legacy.create, artistSongs, legacy.__rhine.request, legacy.__rhine.songItem);
