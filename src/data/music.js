/**
 * music.js — background music track manifest. Each entry is one file in
 * /public/audio, looped while playing. Settings -> Music lists every track
 * here so a player can pick one (or None); add a new entry whenever a new
 * track is dropped into /public/audio.
 */

export const MUSIC_TRACKS = [{ id: 'LoFiBeats', name: 'LoFi Beats', file: '/audio/LoFiBeats.mp3' },
                             { id: 'OneClearTask', name: 'One Clear Task', file: '/audio/OneClearTask.mp3' },
                              { id: 'Ambient1', name: 'Ambient 1', file: '/audio/Ambient1.mp3' },
];

/** @param {string|null} id @returns {{id:string,name:string,file:string}|null} */
export function findMusicTrack(id) {
  return MUSIC_TRACKS.find((t) => t.id === id) || null;
}
