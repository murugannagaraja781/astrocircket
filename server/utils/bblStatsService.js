const fs = require('fs');
const path = require('path');

const CSV_PATH = path.join(__dirname, '..', 'data', 'bbl_663_matches_player_wise_data.csv');

let cachedRows = null;

// Normalize nakshatra variants (English / Tamil / alternate spellings) to canonical CSV English name
const NAKSHATRA_ALIASES = {
    'ashwini': 'ashwini', 'aswini': 'ashwini', 'அஸ்வினி': 'ashwini', 'அசுவினி': 'ashwini',
    'bharani': 'bharani', 'பரணி': 'bharani',
    'krittika': 'krittika', 'karthigai': 'krittika', 'கார்த்திகை': 'krittika',
    'rohini': 'rohini', 'ரோகிணி': 'rohini',
    'mrigashirsha': 'mrigashirsha', 'mrigashira': 'mrigashirsha', 'mrigasirisa': 'mrigashirsha', 'மிருகசீரிஷம்': 'mrigashirsha',
    'ardra': 'ardra', 'thiruvathirai': 'ardra', 'திருவாதிரை': 'ardra',
    'punarvasu': 'punarvasu', 'punarpusam': 'punarvasu', 'புனர்பூசம்': 'punarvasu',
    'pushya': 'pushya', 'poosam': 'pushya', 'பூசம்': 'pushya',
    'ashlesha': 'ashlesha', 'ayilyam': 'ashlesha', 'ஆயில்யம்': 'ashlesha',
    'magha': 'magha', 'magam': 'magha', 'makam': 'magha', 'மகம்': 'magha',
    'purva phalguni': 'purva phalguni', 'pooram': 'purva phalguni', 'பூரம்': 'purva phalguni',
    'uttara phalguni': 'uttara phalguni', 'uthiram': 'uttara phalguni', 'உத்திரம்': 'uttara phalguni',
    'hasta': 'hasta', 'hastham': 'hasta', 'அஸ்தம்': 'hasta',
    'chitra': 'chitra', 'chithirai': 'chitra', 'சித்திரை': 'chitra',
    'swati': 'swati', 'swathi': 'swati', 'svati': 'swati', 'சுவாதி': 'swati',
    'vishakha': 'vishakha', 'visakam': 'vishakha', 'விசாகம்': 'vishakha',
    'anuradha': 'anuradha', 'anusham': 'anuradha', 'அனுஷம்': 'anuradha',
    'jyeshtha': 'jyeshtha', 'kettai': 'jyeshtha', 'கேட்டை': 'jyeshtha',
    'mula': 'mula', 'moola': 'mula', 'moolam': 'mula', 'மூலம்': 'mula',
    'purva ashadha': 'purva ashadha', 'pooradam': 'purva ashadha', 'பூராடம்': 'purva ashadha',
    'uttara ashadha': 'uttara ashadha', 'uthiradam': 'uttara ashadha', 'உத்திராடம்': 'uttara ashadha',
    'shravana': 'shravana', 'thiruvonam': 'shravana', 'திருவோணம்': 'shravana',
    'dhanishta': 'dhanishta', 'avittam': 'dhanishta', 'அவிட்டம்': 'dhanishta',
    'shatabhisha': 'shatabhisha', 'sathayam': 'shatabhisha', 'சதயம்': 'shatabhisha',
    'purva bhadrapada': 'purva bhadrapada', 'poorattathi': 'purva bhadrapada', 'பூரட்டாதி': 'purva bhadrapada',
    'uttara bhadrapada': 'uttara bhadrapada', 'uthirattathi': 'uttara bhadrapada', 'உத்திரட்டாதி': 'uttara bhadrapada',
    'revati': 'revati', 'revathi': 'revati', 'ரேவதி': 'revati'
};

function normalizeNakshatra(name) {
    if (!name) return '';
    const cleaned = String(name).replace(/\(.*?\)/g, '').trim().toLowerCase();
    return NAKSHATRA_ALIASES[cleaned] || cleaned;
}

function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
}

function loadRows() {
    if (cachedRows) return cachedRows;
    if (!fs.existsSync(CSV_PATH)) {
        cachedRows = [];
        return cachedRows;
    }

    const content = fs.readFileSync(CSV_PATH, 'utf8');
    const lines = content.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
        cachedRows = [];
        return cachedRows;
    }

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.length < 15) continue;
        const playerTeam = cols[10];
        const team1 = cols[3];
        const team2 = cols[4];
        const opponent = playerTeam === team1 ? team2 : team1;

        rows.push({
            matchId: cols[0],
            date: cols[1],
            venue: cols[2],
            team1,
            team2,
            tossWinner: cols[5],
            firstBatting: cols[6],
            winner: cols[7],
            moonSign: cols[8],
            moonNakshatra: cols[9],
            moonNakshatraNorm: normalizeNakshatra(cols[9]),
            playerTeam,
            opponent,
            playerName: cols[11],
            playerNameLower: cols[11].toLowerCase(),
            runs: parseInt(cols[12], 10) || 0,
            balls: parseInt(cols[13], 10) || 0,
            wickets: parseInt(cols[14], 10) || 0
        });
    }

    cachedRows = rows;
    return cachedRows;
}

function findPlayerRows(rawName) {
    const rows = loadRows();
    const cleaned = String(rawName || '')
        .replace(/\(.*?\)/g, '')
        .replace(/\*/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

    if (!cleaned) return [];

    // 1. Exact match
    let matched = rows.filter(r => r.playerNameLower === cleaned);
    if (matched.length > 0) return matched;

    // 2. Initial + Last Name match (e.g. "Cooper Connolly" -> initial "c", last "connolly" -> matches "C Connolly" / "CD Connolly")
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        const firstInitial = parts[0][0];
        const lastName = parts[parts.length - 1];

        matched = rows.filter(r => {
            const csvParts = r.playerNameLower.replace(/\./g, '').split(/\s+/).filter(Boolean);
            if (csvParts.length < 2) return false;
            const csvLast = csvParts[csvParts.length - 1];
            const csvFirst = csvParts[0];
            return csvLast === lastName && csvFirst.startsWith(firstInitial);
        });
        if (matched.length > 0) return matched;
    }

    // 3. Unambiguous last-name fallback
    const last = parts[parts.length - 1];
    if (last && last.length >= 4) {
        const lastMatches = rows.filter(r => {
            const csvParts = r.playerNameLower.split(/\s+/).filter(Boolean);
            return csvParts[csvParts.length - 1] === last;
        });
        const uniqueNames = new Set(lastMatches.map(r => r.playerNameLower));
        if (uniqueNames.size === 1) {
            return lastMatches;
        }
    }

    return [];
}

function aggregateStats(matchList) {
    const matches = matchList.length;
    const runs = matchList.reduce((acc, m) => acc + m.runs, 0);
    const balls = matchList.reduce((acc, m) => acc + m.balls, 0);
    const wickets = matchList.reduce((acc, m) => acc + m.wickets, 0);
    const highestRuns = matchList.reduce((max, m) => Math.max(max, m.runs), 0);
    const bestWickets = matchList.reduce((max, m) => Math.max(max, m.wickets), 0);
    const strikeRate = balls > 0 ? Number(((runs / balls) * 100).toFixed(1)) : 0;
    const average = matches > 0 ? Number((runs / matches).toFixed(1)) : 0;
    return { matches, runs, balls, average, strikeRate, wickets, highestRuns, bestWickets };
}

function getPlayerBblStats(playerName, matchNakshatra = '') {
    const matchedRows = findPlayerRows(playerName);
    const matchedPlayerNames = [...new Set(matchedRows.map(r => r.playerName))];

    const sortedMatches = [...matchedRows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const overall = aggregateStats(sortedMatches);

    // Group by Moon_Nakshatra
    const nakMap = new Map();
    for (const row of sortedMatches) {
        const key = row.moonNakshatra || 'Unknown';
        if (!nakMap.has(key)) nakMap.set(key, []);
        nakMap.get(key).push(row);
    }

    const normTargetNak = normalizeNakshatra(matchNakshatra);
    const byNakshatra = Array.from(nakMap.entries())
        .map(([nakshatra, list]) => ({
            nakshatra,
            moonSigns: [...new Set(list.map(m => m.moonSign).filter(Boolean))],
            isCurrentMatchNakshatra: Boolean(normTargetNak && normalizeNakshatra(nakshatra) === normTargetNak),
            ...aggregateStats(list)
        }))
        .sort((a, b) => {
            if (a.isCurrentMatchNakshatra !== b.isCurrentMatchNakshatra) {
                return a.isCurrentMatchNakshatra ? -1 : 1;
            }
            return b.runs - a.runs || b.wickets - a.wickets || b.matches - a.matches;
        });

    const currentNakshatraMatches = normTargetNak
        ? sortedMatches.filter(r => r.moonNakshatraNorm === normTargetNak)
        : [];
    const currentNakshatraStats = normTargetNak
        ? {
            nakshatra: matchNakshatra,
            ...aggregateStats(currentNakshatraMatches)
        }
        : null;

    return {
        queryName: playerName,
        matchedPlayerNames,
        overall,
        currentNakshatraStats,
        byNakshatra,
        matches: sortedMatches.map(m => ({
            matchId: m.matchId,
            date: m.date,
            venue: m.venue,
            opponent: m.opponent,
            playerTeam: m.playerTeam,
            moonSign: m.moonSign,
            moonNakshatra: m.moonNakshatra,
            isCurrentMatchNakshatra: Boolean(normTargetNak && m.moonNakshatraNorm === normTargetNak),
            runs: m.runs,
            balls: m.balls,
            wickets: m.wickets,
            winner: m.winner
        }))
    };
}

module.exports = {
    getPlayerBblStats,
    normalizeNakshatra
};

