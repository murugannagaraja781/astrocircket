const fs = require('fs');
const path = require('path');
const readline = require('readline');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const PlayerMatchStats = require('../models/PlayerMatchStats');

const NDJSON_PATH = process.argv[2] || 'C:\\Users\\abina\\.gemini\\antigravity\\brain\\6983dbfc-52be-40cd-b346-bdcac3e8f59b\\scratch\\kp_cricsheet_stats.ndjson';
const BATCH_SIZE = 5000;

async function run() {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
        throw new Error('MONGO_URI is not set in server/.env');
    }

    console.log('Connecting to MongoDB...');
    await mongoose.connect(uri);
    console.log('Connected! Clearing existing playermatchstats collection...');
    await PlayerMatchStats.deleteMany({});

    const rl = readline.createInterface({
        input: fs.createReadStream(NDJSON_PATH, { encoding: 'utf8' }),
        crlfDelay: Infinity
    });

    let batch = [];
    let total = 0;

    for await (const line of rl) {
        if (!line.trim()) continue;
        batch.push(JSON.parse(line));
        if (batch.length >= BATCH_SIZE) {
            await PlayerMatchStats.insertMany(batch, { ordered: false });
            total += batch.length;
            console.log(`Inserted ${total} records...`);
            batch = [];
        }
    }

    if (batch.length > 0) {
        await PlayerMatchStats.insertMany(batch, { ordered: false });
        total += batch.length;
        console.log(`Inserted ${total} records...`);
    }

    console.log('Ensuring indexes...');
    await PlayerMatchStats.syncIndexes();

    const stats = await mongoose.connection.db.command({ collStats: 'playermatchstats' });
    console.log(`Done! Total docs: ${total}, Data size: ${(stats.size / 1024 / 1024).toFixed(2)} MB, Storage size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`);
    await mongoose.disconnect();
}

run().catch(err => {
    console.error('Import failed:', err);
    process.exit(1);
});

