// Everything you'd want to turn. Loudness is in dB, 0 = as tuned. Used by the listener (listen.js), the audio thread (dsp.js) and the rumble (rumble.js).
export const SOUND = {
  volume: 0,
  // --- how loud each part is
  glide: 0,       // flat skis running
  carve: 0,       // the edge that holds
  zip: 0,         // ridges of the corduroy under the edge: its pitch follows speed and angle
  bite: 0,        // the shhhk of a new edge
  skid: 0,        // the edge that scrapes
  spray: 0,       // snow thrown up, and falling after a stop
  ice: 0, powder: 0, chop: 0,
  limit: 0,       // the tearing that warns before the edge lets go
  wind: 0, cloth: 0, pass: 0,   // pass = trees and markers rushing by
  breath: 0, body: 0,           // body = landings, falls, poles, boots
  place: 0,       // the mountain itself when all else is still
  song: 0,        // the tone inside a clean arc. -60 = off
  // --- friends
  friends: 0,          // dB     everything they do, together
  friendsAt: 3.2,      // m      up to here they are as loud as they get; from there it falls with distance. Higher = they carry further
  friendsTop: .62,     // 0..1   and that is this loud, against your own skis: yours stay in front
  friendsLoom: .6,     // 0..1   how much louder somebody is while they come nearer: you hear them in time
  friendsFull: 3,      // how many are heard in every detail (the nearest); the others simpler
  rushBy: 0,           // dB     the air somebody drags along when they shoot past
  signs: 0,            // dB     somebody comes, somebody goes, the calls
  // --- characters
  airs: { gold:1, ember:.75, aurora:.5, day:1.3 },   // how much the air moves up there in each light (world.lookName)
  replay: 0,           // dB     your run once more as a tune, at the bottom, together with the light that skis down your tracks. -60 = off
  replayWait: 5, replayFor: 11, // s   when it starts after the skier has stopped, and how long it takes: the same as gleamWait and gleam in skier/tuning.js
  songHang: .55,       //        how long and loud that tone hangs in the light moment after the turn
  loudestTurn: 2.1,    // g      load at which a carve is at full voice
  ridge: .028,         // m      between two ridges of corduroy (sets the pitch of the zip)
  warnFrom: .68,       // share of what the edge can hold where the tearing begins
  foresight: .16,      // s      how far ahead of a fast rising load it warns
  windFull: 30.5,      // m/s    speed at which the wind is at full voice (110 km/h)
  windGrowth: 2.9,     //        higher = quieter slow, more frightening fast
  tuckHush: .3,       // 0..1   how much a tuck calms wind and cloth
  airHush: .55,        // 0..1   how much everything ducks at take-off
  lightHush: .48,      // 0..1   how much the wind steps back in the light moment between two turns
  width: 1,            // 0..1   how far apart left and right ski are heard
  // --- rumble, 0..1 before the motor
  rumble: 1,           // all of it
  biteKick: .85, carveHold: .32, texture: .3, warnBuzz: .55, skidShake: .5, landKick: 1, crashKick: 1, releaseTick: .35, windShake: .1,
  finger: .75,         // the motor under the pressing trigger finger, where the controller has one
  rumbleRate: 28,      // times a second at most
};
// What is sent to the audio thread, once a picture.
export const P = ['speed','on0','on1','glide0','glide1','carve0','carve1','skid0','skid1','edge0','edge1','load0','load1','pan0','pan1','slide','hz','groom','ice','powder','chop','sink','limit','chatter','clean',
  'windL','windR','tuck','air','woods','low','airs','tumble','flow','grow','spray','hush','open','people','cable'];
// For each friend: which player (0..6), then where from, then the same numbers as above.
export const GEO = ['slot','gain','pan','rear','dist','near','rush','full'], GX = Object.fromEntries(GEO.map((k, i) => [k, i])), MATES = 7;
export const IX = Object.fromEntries(P.map((k, i) => [k, i]));
