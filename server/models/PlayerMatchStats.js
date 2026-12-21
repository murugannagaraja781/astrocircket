const mongoose = require('mongoose');

const playerMatchStatsSchema = new mongoose.Schema({
    matchId: { type: String, required: true },
    date: { type: String, default: '' },
    matchType: { type: String, default: '' }, // T20, ODI, Test, etc.
    event: { type: String, default: '' },
    venue: { type: String, default: '' },
    team: { type: String, default: '' },
    opponent: { type: String, default: '' },
    winner: { type: String, default: '' },
    playerName: { type: String, required: true },
    playerNameLower: { type: String, required: true, index: true },
    lastName: { type: String, default: '', index: true },
    firstInitial: { type: String, default: '' },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    moonSign: { type: String, default: '' },
    moonNak: { type: String, default: '', index: true }
}, {
    versionKey: false,
    collection: 'playermatchstats'
});

playerMatchStatsSchema.index({ lastName: 1, firstInitial: 1 });
playerMatchStatsSchema.index({ playerNameLower: 1, moonNak: 1 });

module.exports = mongoose.model('PlayerMatchStats', playerMatchStatsSchema);

